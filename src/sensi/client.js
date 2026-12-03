// -----------------------------------------------------------------------------
// Sensi cloud client: OAuth refresh token + Socket.IO real-time channel.
//
// Protocol (reverse-engineered by the Home Assistant "sensi" integration, no
// public documentation): after the connection the cloud pushes a `state` event
// per thermostat (and again on every change); commands are events with an
// acknowledgement. Thermostats are discovered from those `state` events, the
// friendly name from the optional `info` event.
//
// Everything network-related is injectable (`socket`, `authenticate`) so the
// tests never touch the network.
// -----------------------------------------------------------------------------

import { EventEmitter } from 'node:events';
import { createLogger } from '@gladysassistant/integration-sdk';
import { SocketIoClient } from './socketio.js';
import { refreshAccessToken, AuthenticationError } from './auth.js';

const logger = createLogger({ name: 'sensi-client' });

export const SOCKET_URL = 'https://rt.sensiapi.io';
export const SOCKET_PATH = '/thermostat';
const CAPABILITIES = 'display_humidity,operating_mode_settings,fan_mode_settings';
const RECONNECT_DELAY_MS = 30_000;

export const OPERATING_MODES = ['off', 'heat', 'cool', 'auto', 'aux'];
export const FAN_MODES = ['auto', 'on', 'smart'];

/** Normalise the raw `state` object of a thermostat. */
export function parseState(raw = {}) {
  const num = (value) => (value === null || value === undefined ? null : Number(value));
  const scale = String(raw.display_scale ?? 'f').toLowerCase() === 'c' ? 'c' : 'f';
  const mode = String(raw.operating_mode ?? raw.current_operating_mode ?? '').toLowerCase();
  const demand = raw.demand_status ?? {};
  return {
    online: String(raw.status ?? '').toLowerCase() === 'online',
    mode: OPERATING_MODES.includes(mode) ? mode : null,
    scale,
    temperature: num(raw.display_temp),
    humidity: num(raw.humidity),
    heatSetpoint: num(raw.current_heat_temp),
    coolSetpoint: num(raw.current_cool_temp),
    fanMode: FAN_MODES.includes(raw.fan_mode) ? raw.fan_mode : null,
    batteryVoltage: num(raw.battery_voltage),
    heating: Number(demand.heat ?? 0) > 0 || Number(demand.aux ?? 0) > 0,
    cooling: Number(demand.cool ?? 0) > 0,
  };
}

export class SensiClient extends EventEmitter {
  constructor({ createSocket, authenticate = refreshAccessToken, storage } = {}) {
    super();
    this.createSocket = createSocket ?? (() => new SocketIoClient());
    this.authenticate = authenticate;
    this.storage = storage ?? { load: async () => undefined, save: async () => {} };
    this.rawStates = new Map(); // icd_id -> merged raw state
    this.names = new Map(); // icd_id -> friendly name
    this.socket = null;
    this.reconnectTimer = null;
    this.credentials = null;
    this.stopped = true;
    this.connected = false;
  }

  /** Thermostats known so far: `[{ id, name, state }]`. */
  getThermostats() {
    return [...this.rawStates.entries()].map(([id, raw]) => ({
      id,
      name: this.names.get(id) ?? `Sensi ${id}`,
      state: parseState(raw),
    }));
  }

  getThermostat(id) {
    return this.getThermostats().find((thermostat) => thermostat.id === id);
  }

  async start({ refreshToken, clientSecret }) {
    this.stop();
    this.stopped = false;
    // A rotated token saved by a previous run wins over the configured one,
    // unless the user just pasted a new one.
    const saved = await this.storage.load();
    this.credentials = {
      refreshToken: saved?.configured === refreshToken ? saved.refreshToken : refreshToken,
      configured: refreshToken,
      clientSecret,
    };
    await this.open();
  }

  async open() {
    try {
      const auth = await this.authenticate({
        refreshToken: this.credentials.refreshToken,
        clientSecret: this.credentials.clientSecret,
      });
      this.credentials.refreshToken = auth.refreshToken;
      await this.storage.save({
        configured: this.credentials.configured,
        refreshToken: auth.refreshToken,
      });
      const socket = this.createSocket();
      this.socket = socket;
      socket.on('event', (name, data) => this.onEvent(name, data));
      socket.on('disconnect', () => {
        this.connected = false;
        this.emit('disconnected');
        this.scheduleReconnect();
      });
      await socket.connect(SOCKET_URL, {
        path: SOCKET_PATH,
        headers: { Authorization: `Bearer ${auth.accessToken}` },
        query: { capabilities: CAPABILITIES },
      });
      this.connected = true;
      this.emit('connected');
    } catch (err) {
      this.connected = false;
      if (err instanceof AuthenticationError) {
        // Retrying with a refused token would only hammer the service.
        this.stopped = true;
        this.emit('auth_error', err);
        throw err;
      }
      logger.error(`Sensi connection failed: ${err.message}`);
      this.scheduleReconnect();
      throw err;
    }
  }

  scheduleReconnect() {
    if (this.stopped || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.open().catch(() => {});
    }, RECONNECT_DELAY_MS);
    this.reconnectTimer.unref?.();
  }

  onEvent(name, data) {
    if (name === 'state' && Array.isArray(data)) {
      for (const item of data) this.applyState(item);
    } else if (name === 'state' && data) {
      this.applyState(data);
    } else if ((name === 'info' || name === 'capabilities') && data?.icd_id) {
      const label = data.name ?? data.info?.name;
      if (label && this.names.get(data.icd_id) !== label) {
        this.names.set(data.icd_id, label);
        this.emit('devices');
      }
    }
  }

  applyState(item) {
    if (!item?.icd_id || !item.state) return;
    const isNew = !this.rawStates.has(item.icd_id);
    const before = isNew ? null : parseState(this.rawStates.get(item.icd_id));
    const merged = { ...(this.rawStates.get(item.icd_id) ?? {}), ...item.state };
    this.rawStates.set(item.icd_id, merged);
    this.emit('state', { id: item.icd_id, state: parseState(merged), before, isNew });
  }

  /** Ask the cloud for the name and capabilities of a thermostat. */
  requestInfo(id) {
    this.socket?.emitEvent('get_info', { icd_id: id });
  }

  async command(name, payload) {
    if (!this.connected) throw new Error('Not connected to the Sensi cloud');
    const answer = await this.socket.emitWithAck(name, payload);
    if (answer && typeof answer === 'object' && answer.error) {
      throw new Error(answer.error.description ?? 'The Sensi cloud refused the command');
    }
    return answer;
  }

  setTemperature(id, value, mode, scale) {
    return this.command('set_temperature', { icd_id: id, scale, mode, value });
  }

  setOperatingMode(id, mode) {
    return this.command('set_operating_mode', { icd_id: id, value: mode });
  }

  setFanMode(id, mode) {
    return this.command('set_fan_mode', { icd_id: id, value: mode });
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.connected = false;
    this.socket?.removeAllListeners();
    this.socket?.close();
    this.socket = null;
  }
}

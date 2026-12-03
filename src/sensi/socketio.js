// -----------------------------------------------------------------------------
// Minimal Socket.IO v4 client over the WebSocket transport.
//
// The integration has a single runtime dependency (the Gladys SDK), so instead
// of pulling socket.io-client we speak the small subset the Sensi cloud needs:
// Engine.IO v4 framing (open, ping/pong), the default namespace, events with
// acknowledgements. Node 22 ships a global WebSocket (undici), which accepts
// request headers as a second argument.
//
// Wire format (text frames): `0{...}` open, `2` ping -> reply `3`,
// `40` namespace connected, `41` namespace closed, `44{...}` connect error,
// `42["event", data]` event, `42<id>[...]` event wanting an ack,
// `43<id>[...]` ack.
// -----------------------------------------------------------------------------

import { EventEmitter } from 'node:events';

const ACK_TIMEOUT_MS = 10_000;

export class SocketIoClient extends EventEmitter {
  /**
   * @param {{ createWebSocket?: (url: string, options: object) => any }} [options]
   *   `createWebSocket` is injectable so the tests never open a network socket.
   */
  constructor({ createWebSocket } = {}) {
    super();
    this.createWebSocket =
      createWebSocket ?? ((url, options) => new globalThis.WebSocket(url, options));
    this.ws = null;
    this.nextAckId = 1;
    this.pendingAcks = new Map();
    this.connected = false;
  }

  /** Open the socket and resolve once the default namespace is connected. */
  connect(url, { headers = {}, path = '/socket.io', query = {} } = {}) {
    const target = new URL(url);
    target.pathname = `${path.replace(/\/$/, '')}/`;
    target.searchParams.set('EIO', '4');
    target.searchParams.set('transport', 'websocket');
    for (const [key, value] of Object.entries(query)) {
      target.searchParams.set(key, value);
    }
    target.protocol = target.protocol === 'http:' ? 'ws:' : 'wss:';

    return new Promise((resolve, reject) => {
      let settled = false;
      const settle = (fn, value) => {
        if (!settled) {
          settled = true;
          fn(value);
        }
      };
      const ws = this.createWebSocket(target.toString(), { headers });
      this.ws = ws;
      ws.onmessage = (message) => {
        const event = this.handleFrame(String(message.data));
        if (event === 'connected') settle(resolve);
        if (event?.error) settle(reject, event.error);
      };
      ws.onerror = () => settle(reject, new Error('WebSocket error'));
      ws.onclose = () => {
        const wasConnected = this.connected;
        this.connected = false;
        this.failPendingAcks(new Error('Connection closed'));
        settle(reject, new Error('Connection closed'));
        if (wasConnected) this.emit('disconnect');
      };
    });
  }

  /** Parse one frame. Returns 'connected' or `{ error }` for the handshake. */
  handleFrame(frame) {
    const type = frame[0];
    if (type === '2') {
      this.ws.send('3');
    } else if (type === '0') {
      // Engine.IO open: join the default namespace.
      this.ws.send('40');
    } else if (frame.startsWith('40')) {
      this.connected = true;
      this.emit('connect');
      return 'connected';
    } else if (frame.startsWith('44')) {
      const data = safeParse(frame.slice(2));
      const error = new Error(data?.message ?? 'Connection refused');
      this.emit('connect_error', error);
      return { error };
    } else if (frame.startsWith('42')) {
      const [, id, body] = frame.match(/^42(\d*)(.*)$/s);
      const [name, ...args] = safeParse(body) ?? [];
      if (typeof name === 'string') {
        const ack = id ? (...reply) => this.ws.send(`43${id}${JSON.stringify(reply)}`) : undefined;
        this.emit('event', name, args[0], ack);
      }
    } else if (frame.startsWith('43')) {
      const [, id, body] = frame.match(/^43(\d+)(.*)$/s);
      const pending = this.pendingAcks.get(Number(id));
      if (pending) {
        this.pendingAcks.delete(Number(id));
        clearTimeout(pending.timer);
        pending.resolve((safeParse(body) ?? [])[0]);
      }
    }
    return undefined;
  }

  /** Emit an event and resolve with the server acknowledgement payload. */
  emitWithAck(name, data) {
    if (!this.connected) {
      return Promise.reject(new Error('Not connected'));
    }
    const id = this.nextAckId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingAcks.delete(id);
        reject(new Error(`No answer to ${name}`));
      }, ACK_TIMEOUT_MS);
      this.pendingAcks.set(id, { resolve, reject, timer });
      this.ws.send(`42${id}${JSON.stringify([name, data])}`);
    });
  }

  emitEvent(name, data) {
    if (!this.connected) throw new Error('Not connected');
    this.ws.send(`42${JSON.stringify([name, data])}`);
  }

  failPendingAcks(error) {
    for (const pending of this.pendingAcks.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pendingAcks.clear();
  }

  close() {
    this.connected = false;
    this.ws?.close();
  }
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

// Shared test helpers: a fake Sensi client (no network) fed with canned states.
import { SensiClient } from '../src/sensi/client.js';

export const rawState = (overrides = {}) => ({
  status: 'Online',
  operating_mode: 'heat',
  display_scale: 'c',
  display_temp: 20.5,
  humidity: 45,
  current_heat_temp: 21,
  current_cool_temp: 25,
  fan_mode: 'auto',
  demand_status: { heat: 100, cool: 0, fan: 100, aux: 0 },
  ...overrides,
});

/** A client that never connects: states are injected with feed(). */
export function createTestClient(states = { abc123: rawState() }) {
  const client = new SensiClient();
  client.connected = true;
  client.sent = [];
  client.socket = {
    emitWithAck: async (name, payload) => {
      client.sent.push({ name, payload });
      return 'accepted';
    },
    emitEvent() {},
    removeAllListeners() {},
    close() {},
  };
  for (const [id, state] of Object.entries(states)) {
    client.onEvent('state', [{ icd_id: id, state }]);
  }
  return client;
}

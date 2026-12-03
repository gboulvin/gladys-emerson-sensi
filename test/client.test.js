import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { SensiClient, parseState } from '../src/sensi/client.js';
import { AuthenticationError, refreshAccessToken } from '../src/sensi/auth.js';
import { createTestClient, rawState } from './helpers.js';

test('parseState normalises the raw cloud state', () => {
  const state = parseState(rawState());
  assert.equal(state.online, true);
  assert.equal(state.mode, 'heat');
  assert.equal(state.scale, 'c');
  assert.equal(state.temperature, 20.5);
  assert.equal(state.heatSetpoint, 21);
  assert.equal(state.heating, true);
  assert.equal(state.cooling, false);
  assert.equal(parseState({}).mode, null);
});

test('state events create thermostats and merge partial updates', () => {
  const client = createTestClient();
  const seen = [];
  client.on('state', (update) => seen.push(update));
  client.onEvent('state', [{ icd_id: 'abc123', state: { display_temp: 22 } }]);
  client.onEvent('info', { icd_id: 'abc123', name: 'Living room' });
  const [thermostat] = client.getThermostats();
  assert.equal(thermostat.name, 'Living room');
  assert.equal(thermostat.state.temperature, 22);
  assert.equal(thermostat.state.humidity, 45, 'untouched fields are kept');
  assert.equal(seen[0].isNew, false);
  assert.equal(seen[0].before.temperature, 20.5);
});

test('commands go through the socket and surface the cloud errors', async () => {
  const client = createTestClient();
  await client.setTemperature('abc123', 22, 'heat', 'c');
  await client.setOperatingMode('abc123', 'cool');
  assert.deepEqual(
    client.sent.map((s) => s.name),
    ['set_temperature', 'set_operating_mode'],
  );
  client.socket.emitWithAck = async () => ({ error: { description: 'Too hot' } });
  await assert.rejects(client.setFanMode('abc123', 'on'), /Too hot/);
  client.connected = false;
  await assert.rejects(client.setFanMode('abc123', 'on'), /Not connected/);
});

test('start authenticates, saves the rotated token and connects with the bearer', async () => {
  const saved = [];
  const socket = new EventEmitter();
  let options;
  socket.connect = async (url, opts) => {
    options = { url, ...opts };
  };
  socket.close = () => {};
  const client = new SensiClient({
    createSocket: () => socket,
    authenticate: async ({ refreshToken }) => {
      assert.equal(refreshToken, 'r1');
      return { accessToken: 'access', refreshToken: 'r2' };
    },
    storage: { load: async () => undefined, save: async (v) => saved.push(v) },
  });
  await client.start({ refreshToken: 'r1', clientSecret: 's' });
  assert.equal(client.connected, true);
  assert.equal(options.headers.Authorization, 'Bearer access');
  assert.deepEqual(saved, [{ configured: 'r1', refreshToken: 'r2' }]);
  client.stop();
});

test('a refused token stops the retries and reports an auth error', async () => {
  const client = new SensiClient({
    authenticate: async () => {
      throw new AuthenticationError('Invalid token');
    },
  });
  let reported = false;
  client.on('auth_error', () => (reported = true));
  await assert.rejects(client.start({ refreshToken: 'x', clientSecret: 'y' }));
  assert.equal(reported, true);
  assert.equal(client.reconnectTimer, null);
});

test('refreshAccessToken maps the HTTP outcomes', async () => {
  const ok = await refreshAccessToken({
    refreshToken: 'r',
    clientSecret: 's',
    fetchFn: async (url, init) => {
      assert.equal(init.body.get('grant_type'), 'refresh_token');
      return {
        ok: true,
        status: 200,
        json: async () => ({ access_token: 'a', refresh_token: 'n', user_id: 'u', expires_in: 60 }),
      };
    },
  });
  assert.equal(ok.accessToken, 'a');
  assert.equal(ok.refreshToken, 'n');
  await assert.rejects(
    refreshAccessToken({
      refreshToken: 'r',
      clientSecret: 's',
      fetchFn: async () => ({ ok: false, status: 401 }),
    }),
    AuthenticationError,
  );
  await assert.rejects(
    refreshAccessToken({
      refreshToken: 'r',
      clientSecret: 's',
      fetchFn: async () => ({ ok: false, status: 503 }),
    }),
    /HTTP 503/,
  );
});

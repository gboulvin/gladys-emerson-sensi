import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SocketIoClient } from '../src/sensi/socketio.js';

function fakeSocket() {
  const ws = { sent: [], send: (data) => ws.sent.push(data), close: () => ws.onclose?.() };
  return ws;
}

test('the handshake joins the namespace, answers pings and dispatches events', async () => {
  const ws = fakeSocket();
  let url;
  const client = new SocketIoClient({
    createWebSocket: (u) => {
      url = u;
      return ws;
    },
  });
  const events = [];
  client.on('event', (name, data) => events.push([name, data]));
  const connecting = client.connect('https://rt.example', {
    path: '/thermostat',
    query: { capabilities: 'a,b' },
    headers: { Authorization: 'Bearer x' },
  });
  assert.match(
    url,
    /^wss:\/\/rt\.example\/thermostat\/\?EIO=4&transport=websocket&capabilities=a%2Cb$/,
  );
  ws.onmessage({ data: '0{"sid":"1","pingInterval":25000}' });
  assert.deepEqual(ws.sent, ['40']);
  ws.onmessage({ data: '40{"sid":"2"}' });
  await connecting;
  ws.onmessage({ data: '2' });
  assert.equal(ws.sent.at(-1), '3');
  ws.onmessage({ data: '42["state",[{"icd_id":"x"}]]' });
  assert.deepEqual(events, [['state', [{ icd_id: 'x' }]]]);
});

test('emitWithAck resolves with the acknowledgement payload', async () => {
  const ws = fakeSocket();
  const client = new SocketIoClient({ createWebSocket: () => ws });
  const connecting = client.connect('https://rt.example');
  ws.onmessage({ data: '40' });
  await connecting;
  const answer = client.emitWithAck('set_fan_mode', { icd_id: 'x' });
  assert.equal(ws.sent.at(-1), '421["set_fan_mode",{"icd_id":"x"}]');
  ws.onmessage({ data: '431["accepted"]' });
  assert.equal(await answer, 'accepted');
});

test('a refused connection rejects, and a close fails the pending acknowledgements', async () => {
  const refused = fakeSocket();
  const client = new SocketIoClient({ createWebSocket: () => refused });
  const connecting = client.connect('https://rt.example');
  refused.onmessage({ data: '44{"message":"jwt expired"}' });
  await assert.rejects(connecting, /jwt expired/);

  const ws = fakeSocket();
  const live = new SocketIoClient({ createWebSocket: () => ws });
  const ok = live.connect('https://rt.example');
  ws.onmessage({ data: '40' });
  await ok;
  const pending = live.emitWithAck('x', {});
  ws.onclose();
  await assert.rejects(pending, /Connection closed/);
});

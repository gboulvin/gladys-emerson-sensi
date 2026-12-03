import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { DEVICE_TYPE } from '../src/devices/thermostat.js';
import { createTestClient } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const gladys = createFakeGladys();
const device = gladys.externalIds(DEVICE_TYPE, 'abc123').device;
const outputKeys = (key) =>
  manifest.scene_actions.find((a) => a.key === key).outputs.map((o) => o.key);

test('set_mode sends the mode and returns the declared output', async () => {
  const client = createTestClient();
  const outputs = await SCENE_ACTIONS.set_mode(gladys, {
    fields: { device, mode: 'cool' },
    client,
  });
  assert.deepEqual(outputs, { mode: 'cool' });
  assert.deepEqual(client.sent[0], {
    name: 'set_operating_mode',
    payload: { icd_id: 'abc123', value: 'cool' },
  });
  assert.deepEqual(Object.keys(outputs), outputKeys('set_mode'));
});

test('set_fan_mode sends the fan mode', async () => {
  const client = createTestClient();
  const outputs = await SCENE_ACTIONS.set_fan_mode(gladys, {
    fields: { device, fan_mode: 'on' },
    client,
  });
  assert.deepEqual(outputs, { fan_mode: 'on' });
  assert.equal(client.sent[0].name, 'set_fan_mode');
});

test('set_setpoint sends the setpoint in the thermostat scale', async () => {
  const client = createTestClient();
  const outputs = await SCENE_ACTIONS.set_setpoint(gladys, {
    fields: { device, mode: 'cool', temperature: '24' },
    client,
  });
  assert.deepEqual(outputs, { temperature: 24 });
  assert.deepEqual(client.sent[0].payload, {
    icd_id: 'abc123',
    scale: 'c',
    mode: 'cool',
    value: 24,
  });
});

test('an unknown thermostat fails the action', async () => {
  await assert.rejects(
    SCENE_ACTIONS.set_mode(gladys, {
      fields: { device: 'nope', mode: 'off' },
      client: createTestClient(),
    }),
    /Unknown thermostat/,
  );
});

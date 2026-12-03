import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_FEATURE_UNITS } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  MODE_CHANGED_TRIGGER,
  THERMOSTAT_OFFLINE_TRIGGER,
  buildDiscoveredDevices,
  findThermostatId,
  handleStateUpdate,
  setFeatureValue,
} from '../src/devices/index.js';
import { publishThermostatState, FEATURE, DEVICE_TYPE } from '../src/devices/thermostat.js';
import { parseState } from '../src/sensi/client.js';
import { createTestClient, rawState } from './helpers.js';

test('each thermostat is published once, with the mandatory feature fields', () => {
  const gladys = createFakeGladys();
  const client = createTestClient({ abc123: rawState(), def456: rawState({ display_scale: 'f' }) });
  const devices = buildDiscoveredDevices(gladys, client);
  assert.equal(devices.length, 2);
  assert.equal(devices[0].external_id, gladys.externalIds(DEVICE_TYPE, 'abc123').device);
  assert.equal(devices[0].features[0].unit, DEVICE_FEATURE_UNITS.CELSIUS);
  assert.equal(devices[1].features[0].unit, DEVICE_FEATURE_UNITS.FAHRENHEIT);
  for (const feature of devices.flatMap((d) => d.features)) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.external_id} lacks ${key}`);
    }
  }
});

test('publishing a state sends the temperature, humidity and active setpoint', async () => {
  const gladys = createFakeGladys();
  await publishThermostatState(gladys, 'abc123', parseState(rawState()));
  const ids = gladys.externalIds(DEVICE_TYPE, 'abc123');
  const byFeature = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.state]),
  );
  assert.equal(byFeature[ids.feature(FEATURE.TEMPERATURE)], 20.5);
  assert.equal(byFeature[ids.feature(FEATURE.HUMIDITY)], 45);
  assert.equal(byFeature[ids.feature(FEATURE.TARGET)], 21);
  gladys.fake.states.length = 0;
  await publishThermostatState(gladys, 'abc123', parseState(rawState({ operating_mode: 'cool' })));
  assert.ok(
    gladys.fake.states.some((s) => s.state === 25),
    'cool mode follows the cool setpoint',
  );
});

test('setting the target temperature sends the right setpoint command', async () => {
  const gladys = createFakeGladys();
  const client = createTestClient();
  const ids = gladys.externalIds(DEVICE_TYPE, 'abc123');
  await setFeatureValue(gladys, client, {
    device: { external_id: ids.device },
    feature: { external_id: ids.feature(FEATURE.TARGET) },
    value: 22,
  });
  assert.deepEqual(client.sent[0], {
    name: 'set_temperature',
    payload: { icd_id: 'abc123', scale: 'c', mode: 'heat', value: 22 },
  });
  await assert.rejects(
    setFeatureValue(gladys, client, {
      device: { external_id: ids.device },
      feature: { external_id: ids.feature(FEATURE.HUMIDITY) },
      value: 1,
    }),
    /read-only/,
  );
  assert.equal(findThermostatId(gladys, client, 'nope'), undefined);
});

test('scene triggers fire on transitions only, with declared data', async () => {
  const gladys = createFakeGladys();
  const noop = async () => {};
  const before = parseState(rawState());
  // Same mode, still online: nothing fires.
  await handleStateUpdate(gladys, { id: 'abc123', state: before, before }, noop);
  assert.equal(gladys.fake.sceneEvents.length, 0);
  // First sight of a thermostat fires nothing either.
  await handleStateUpdate(gladys, { id: 'abc123', state: before, before: null }, noop);
  assert.equal(gladys.fake.sceneEvents.length, 0);

  await handleStateUpdate(
    gladys,
    { id: 'abc123', state: parseState(rawState({ operating_mode: 'cool' })), before },
    noop,
  );
  assert.equal(gladys.fake.sceneEvents[0].key, MODE_CHANGED_TRIGGER);
  assert.deepEqual(gladys.fake.sceneEvents[0].data, {
    device: gladys.externalIds(DEVICE_TYPE, 'abc123').device,
    mode: 'cool',
  });

  await handleStateUpdate(
    gladys,
    { id: 'abc123', state: parseState(rawState({ status: 'Offline' })), before },
    noop,
  );
  assert.equal(gladys.fake.sceneEvents.at(-1).key, THERMOSTAT_OFFLINE_TRIGGER);
});

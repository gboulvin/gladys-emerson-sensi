import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { THERMOSTATS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { createTestClient } from './helpers.js';

const gladys = createFakeGladys();
const get = (client) =>
  WIDGETS[THERMOSTATS_WIDGET].get(gladys, {
    settings: {},
    language: 'en',
    units: 'metric',
    client,
  });

test('the thermostats content is valid and its live tiles reference published features', async () => {
  const client = createTestClient();
  const content = await get(client);
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, client).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = content.components.filter((c) => c.device_feature);
  assert.ok(tiles.length > 0);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature));
});

test('without thermostat the widget explains what to check', async () => {
  const content = await get(createTestClient({}));
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});

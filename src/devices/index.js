// -----------------------------------------------------------------------------
// Device registry: Sensi thermostats <-> Gladys devices, and the scene
// triggers the thermostats fire.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { DEVICE_TYPE, FEATURE, buildDevice, activeSetpoint } from './thermostat.js';

const logger = createLogger({ name: 'devices' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
// Keys are forever: scenes store them.
export const MODE_CHANGED_TRIGGER = 'mode_changed';
export const THERMOSTAT_OFFLINE_TRIGGER = 'thermostat_offline';
export const SCENE_TRIGGER_KEYS = [MODE_CHANGED_TRIGGER, THERMOSTAT_OFFLINE_TRIGGER];

export function buildDiscoveredDevices(gladys, client) {
  return client.getThermostats().map((thermostat) => buildDevice(gladys, thermostat));
}

/** Resolve the thermostat `icd_id` behind a Gladys device external_id. */
export function findThermostatId(gladys, client, externalId) {
  return client
    .getThermostats()
    .find((thermostat) => gladys.externalIds(DEVICE_TYPE, thermostat.id).device === externalId)?.id;
}

/**
 * Handle a user command on a feature. Only the target temperature is writable.
 */
export async function setFeatureValue(gladys, client, { device, feature, value }) {
  const id = findThermostatId(gladys, client, device.external_id);
  if (!id) throw new Error(`Unknown thermostat ${device.external_id}`);
  if (feature.external_id !== gladys.externalIds(DEVICE_TYPE, id).feature(FEATURE.TARGET)) {
    throw new Error(`Feature ${feature.external_id} is read-only`);
  }
  const { state } = client.getThermostat(id);
  await setSetpoint(client, id, Number(value), state.mode === 'cool' ? 'cool' : 'heat');
  await gladys.publishState(feature.external_id, Number(value));
}

/** Change the heat or cool setpoint of a thermostat. */
export async function setSetpoint(client, id, value, mode) {
  const thermostat = client.getThermostat(id);
  if (!thermostat) throw new Error(`Unknown thermostat ${id}`);
  await client.setTemperature(id, value, mode, thermostat.state.scale);
}

/**
 * React to a state pushed by the cloud: publish the values, and fire the scene
 * triggers on a real TRANSITION only (the core admits 300 events per minute,
 * and the cloud re-sends full states).
 */
export async function handleStateUpdate(gladys, { id, state, before }, publish) {
  await publish(gladys, id, state);
  if (!before) return;
  const device = gladys.externalIds(DEVICE_TYPE, id).device;
  try {
    if (state.mode && state.mode !== before.mode) {
      await gladys.publishSceneEvent(MODE_CHANGED_TRIGGER, { device, mode: state.mode });
    }
    if (before.online && !state.online) {
      await gladys.publishSceneEvent(THERMOSTAT_OFFLINE_TRIGGER, { device });
    }
  } catch (err) {
    logger.error('Scene event publication failed', err);
  }
}

export { activeSetpoint };

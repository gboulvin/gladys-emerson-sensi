// -----------------------------------------------------------------------------
// Device type: SENSI THERMOSTAT.
//
// One Gladys device per thermostat of the Sensi account, keyed on the `icd_id`
// the cloud gives it (never on the label: external ids are forever). Features:
//   - temperature      : read-only, in the unit the thermostat displays;
//   - humidity         : read-only, percent;
//   - target-temperature: the setpoint that matches the current mode (the cool
//     setpoint in `cool`, the heat setpoint otherwise), writable.
// The operating mode and the fan mode are changed by the `set_mode` and
// `set_fan_mode` scene actions (Gladys has no generic feature for them yet).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'thermostat';

export const FEATURE = {
  TEMPERATURE: 'temperature',
  HUMIDITY: 'humidity',
  TARGET: 'target-temperature',
};

// Setpoint range the thermostats accept, per display scale.
const RANGES = { c: { min: 4, max: 35 }, f: { min: 40, max: 95 } };

export const unitOf = (scale) =>
  scale === 'c' ? DEVICE_FEATURE_UNITS.CELSIUS : DEVICE_FEATURE_UNITS.FAHRENHEIT;

/** The setpoint the target feature follows for a given state. */
export function activeSetpoint(state) {
  return state.mode === 'cool' ? state.coolSetpoint : state.heatSetpoint;
}

export function buildDevice(gladys, { id, name, state }) {
  const ids = gladys.externalIds(DEVICE_TYPE, id);
  const unit = unitOf(state.scale);
  const range = RANGES[state.scale];
  return {
    name,
    external_id: ids.device,
    // Push device: the cloud sends every change, no polling.
    should_poll: false,
    features: [
      {
        name: 'Temperature',
        external_id: ids.feature(FEATURE.TEMPERATURE),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit,
        min: -40,
        max: 150,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Humidity',
        external_id: ids.feature(FEATURE.HUMIDITY),
        category: DEVICE_FEATURE_CATEGORIES.HUMIDITY_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Target temperature',
        external_id: ids.feature(FEATURE.TARGET),
        category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
        type: DEVICE_FEATURE_TYPES.THERMOSTAT.TARGET_TEMPERATURE,
        unit,
        min: range.min,
        max: range.max,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
    ],
  };
}

/** Publish the values a state carries; unchanged ones are skipped by the SDK. */
export async function publishThermostatState(gladys, id, state) {
  const ids = gladys.externalIds(DEVICE_TYPE, id);
  const target = activeSetpoint(state);
  const states = [
    [FEATURE.TEMPERATURE, state.temperature],
    [FEATURE.HUMIDITY, state.humidity],
    [FEATURE.TARGET, target],
  ]
    .filter(([, value]) => value !== null && value !== undefined && Number.isFinite(value))
    .map(([feature, value]) => ({
      device_feature_external_id: ids.feature(feature),
      state: value,
    }));
  if (states.length > 0) {
    await gladys.publishChangedStates(states, { heartbeat: 30 * 60 * 1000 });
  }
}

// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`): operations a scene author places in
// a scene. Each handler receives the RESOLVED fields and returns the declared
// scalar `outputs`; throwing fails this action only. Scene TRIGGERS are the
// other direction: see src/devices/index.js (handleStateUpdate).
//
// Never fire a scene event as a consequence of an action received here: a scene
// bound to it would loop through the integration.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { findThermostatId, setSetpoint } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

function resolveThermostat(gladys, client, externalId) {
  const id = findThermostatId(gladys, client, externalId);
  if (!id) throw new Error(`Unknown thermostat ${externalId}`);
  return id;
}

export const SCENE_ACTIONS = {
  async set_mode(gladys, { fields, client }) {
    logger.info(`Scene action set_mode <- ${fields.mode}`);
    const id = resolveThermostat(gladys, client, fields.device);
    await client.setOperatingMode(id, fields.mode);
    return { mode: fields.mode };
  },

  async set_fan_mode(gladys, { fields, client }) {
    logger.info(`Scene action set_fan_mode <- ${fields.fan_mode}`);
    const id = resolveThermostat(gladys, client, fields.device);
    await client.setFanMode(id, fields.fan_mode);
    return { fan_mode: fields.fan_mode };
  },

  async set_setpoint(gladys, { fields, client }) {
    logger.info(`Scene action set_setpoint <- ${fields.mode} ${fields.temperature}`);
    const id = resolveThermostat(gladys, client, fields.device);
    const temperature = Number(fields.temperature);
    await setSetpoint(client, id, temperature, fields.mode);
    return { temperature };
  },
};

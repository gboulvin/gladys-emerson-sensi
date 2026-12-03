// -----------------------------------------------------------------------------
// Wiring between the Sensi cloud client and the Gladys SDK. Kept out of
// index.js so the tests can drive it with a fake Gladys and a fake client.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { hasCredentials, normalizeConfig } from './config.js';
import { buildDiscoveredDevices, handleStateUpdate, setFeatureValue } from './devices/index.js';
import { publishThermostatState } from './devices/thermostat.js';
import { refreshWidgets } from './widgets.js';

const logger = createLogger({ name: 'app' });

const MESSAGES = {
  missing: {
    en: 'Fill in the refresh token and the client secret, then save.',
    fr: 'Renseignez le refresh token et le client secret, puis enregistrez.',
    de: 'Refresh-Token und Client-Secret eintragen und speichern.',
    es: 'Indique el refresh token y el client secret y guarde.',
  },
  refused: {
    en: 'The Sensi cloud refused the token: copy a fresh refresh token.',
    fr: 'Le cloud Sensi a refusé le jeton : copiez un nouveau refresh token.',
    de: 'Die Sensi-Cloud hat das Token abgelehnt: neues Refresh-Token kopieren.',
    es: 'La nube de Sensi rechazó el token: copie un refresh token nuevo.',
  },
  unreachable: {
    en: 'Cannot reach the Sensi cloud, retrying.',
    fr: 'Cloud Sensi injoignable, nouvelle tentative en cours.',
    de: 'Sensi-Cloud nicht erreichbar, neuer Versuch läuft.',
    es: 'No se puede acceder a la nube de Sensi, reintentando.',
  },
  ok: (count) => ({
    en: `Connected to the Sensi cloud: ${count} thermostat(s) found.`,
    fr: `Connecté au cloud Sensi : ${count} thermostat(s) trouvé(s).`,
    de: `Mit der Sensi-Cloud verbunden: ${count} Thermostat(e) gefunden.`,
    es: `Conectado a la nube de Sensi: ${count} termostato(s) encontrado(s).`,
  }),
};

// How long to wait for the first `state` events after connecting.
const FIRST_STATE_WAIT_MS = 3000;

/**
 * Register every handler on `gladys` (BEFORE connect()) and return the
 * lifecycle controls.
 */
export function createApp({ gladys, client, sceneActions, widgets }) {
  let config = normalizeConfig();

  const publishDevices = () =>
    gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, client));

  client.on('state', async (update) => {
    try {
      if (update.isNew) {
        await publishDevices();
      }
      await handleStateUpdate(gladys, update, publishThermostatState);
      refreshWidgets(gladys);
    } catch (err) {
      logger.error('State handling failed', err);
    }
  });
  client.on('devices', () => publishDevices().catch((err) => logger.error('Publish failed', err)));
  client.on('connected', () => gladys.setConnectionStatus(true).catch(() => {}));
  client.on('disconnected', () =>
    gladys.setConnectionStatus(false, MESSAGES.unreachable).catch(() => {}),
  );
  client.on('auth_error', () =>
    gladys.setConnectionStatus(false, MESSAGES.refused).catch(() => {}),
  );

  gladys.onScanRequest(async () => {
    await publishDevices();
  });

  gladys.onSetValue(async (device, feature, value) => {
    logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
    await setFeatureValue(gladys, client, { device, feature, value });
  });

  gladys.onAction('test_connection', async () => {
    if (!hasCredentials(config)) return MESSAGES.missing;
    if (!client.connected) return MESSAGES.unreachable;
    return MESSAGES.ok(client.getThermostats().length);
  });

  for (const [key, handler] of Object.entries(sceneActions)) {
    gladys.onSceneAction(key, (fields) => handler(gladys, { fields, config, client }));
  }

  for (const [key, widget] of Object.entries(widgets)) {
    gladys.onWidgetGet(key, (request) => widget.get(gladys, { ...request, config, client }));
  }

  /** Start (or restart) the cloud session with a configuration. */
  async function applyConfig(raw) {
    config = normalizeConfig(raw);
    client.stop();
    if (!hasCredentials(config)) {
      await gladys.setConnectionStatus(false, MESSAGES.missing);
      return;
    }
    try {
      await client.start({
        refreshToken: config.refresh_token,
        clientSecret: config.client_secret,
      });
      await new Promise((resolve) => setTimeout(resolve, FIRST_STATE_WAIT_MS));
      await publishDevices();
    } catch (err) {
      // The client already reported the status and schedules its own retry.
      logger.error(`Cloud session not started: ${err.message}`);
    }
  }

  gladys.onConfigUpdated((newConfig) => applyConfig(newConfig));
  gladys.on('connected', async () => {
    try {
      await applyConfig(await gladys.getConfig());
    } catch (err) {
      logger.error('Post-connection initialization failed', err);
    }
  });

  gladys.handleShutdown((signal) => {
    logger.info(`Received ${signal} -> graceful shutdown`);
    client.stop();
  });

  return { applyConfig, getConfig: () => config };
}

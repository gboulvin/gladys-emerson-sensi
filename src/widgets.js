// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`). The `thermostats` widget lists every
// Sensi thermostat: live temperature and humidity tiles bound to the device
// features (they follow the published states in real time), plus a computed
// status row (mode, connection) served from the core cache until the TTL or a
// nudge (see refreshWidgets).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { DEVICE_TYPE, FEATURE } from './devices/thermostat.js';

const logger = createLogger({ name: 'widgets' });

export const THERMOSTATS_WIDGET = 'thermostats';

// A widget content has a size budget: show the first thermostats only.
const MAX_THERMOSTATS = 3;

const MODE_LABELS = {
  off: { en: 'Off', fr: 'Arrêt', de: 'Aus', es: 'Apagado' },
  heat: { en: 'Heat', fr: 'Chauffage', de: 'Heizen', es: 'Calefacción' },
  aux: {
    en: 'Auxiliary heat',
    fr: 'Chauffage d’appoint',
    de: 'Zusatzheizung',
    es: 'Calor auxiliar',
  },
  cool: { en: 'Cool', fr: 'Climatisation', de: 'Kühlen', es: 'Refrigeración' },
  auto: { en: 'Auto', fr: 'Auto', de: 'Auto', es: 'Automático' },
};
const UNKNOWN = { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' };
const ONLINE = { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' };
const OFFLINE = { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' };

export const WIDGETS = {
  [THERMOSTATS_WIDGET]: {
    async get(gladys, { client }) {
      logger.debug(`onWidgetGet <- ${THERMOSTATS_WIDGET}`);
      const thermostats = client.getThermostats().slice(0, MAX_THERMOSTATS);
      if (thermostats.length === 0) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: {
                en: 'No thermostat yet: check the connection in the integration settings.',
                fr: 'Aucun thermostat : vérifiez la connexion dans la configuration.',
                de: 'Noch kein Thermostat: Verbindung in den Einstellungen prüfen.',
                es: 'Aún no hay termostatos: revise la conexión en la configuración.',
              },
            },
          ],
        };
      }
      const components = [];
      for (const { id, name, state } of thermostats) {
        const ids = gladys.externalIds(DEVICE_TYPE, id);
        components.push(
          { type: 'text', variant: 'heading', text: name },
          {
            type: 'value',
            label: { en: 'Temperature', fr: 'Température', de: 'Temperatur', es: 'Temperatura' },
            icon: 'thermometer',
            device_feature: ids.feature(FEATURE.TEMPERATURE),
          },
          {
            type: 'value',
            label: { en: 'Humidity', fr: 'Humidité', de: 'Luftfeuchtigkeit', es: 'Humedad' },
            icon: 'droplet',
            device_feature: ids.feature(FEATURE.HUMIDITY),
          },
          {
            type: 'status',
            items: [
              {
                label: { en: 'Mode', fr: 'Mode', de: 'Modus', es: 'Modo' },
                icon: 'settings',
                value: MODE_LABELS[state.mode] ?? UNKNOWN,
                color: state.heating
                  ? WIDGET_COLORS.WARNING
                  : state.cooling
                    ? WIDGET_COLORS.INFO
                    : WIDGET_COLORS.NEUTRAL,
              },
              {
                label: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
                icon: 'wifi',
                value: state.online ? ONLINE : OFFLINE,
                color: state.online ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
              },
            ],
          },
        );
      }
      // The computed rows change when a state arrives: index.js nudges the
      // widget then, the TTL is only a safety net.
      return { ttl_seconds: 300, components };
    },
  },
};

/** Ask the core to re-pull every widget now (fire-and-forget, rate-limited). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}

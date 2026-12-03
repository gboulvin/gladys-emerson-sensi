// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of `gladys-assistant-integration.json`. This module provides
// the defaults and normalizes the received object.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  refresh_token: '',
  client_secret: '',
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    refresh_token: String(raw.refresh_token ?? '').trim(),
    client_secret: String(raw.client_secret ?? '').trim(),
  };
}

/** Whether the credentials the cloud needs are all there. */
export function hasCredentials(config) {
  return config.refresh_token !== '' && config.client_secret !== '';
}

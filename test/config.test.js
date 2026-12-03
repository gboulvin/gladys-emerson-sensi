import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, hasCredentials, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig trims the pasted credentials', () => {
  const config = normalizeConfig({ refresh_token: ' abc \n', client_secret: ' s ' });
  assert.equal(config.refresh_token, 'abc');
  assert.equal(config.client_secret, 's');
});

test('hasCredentials needs both the token and the secret', () => {
  assert.equal(hasCredentials(normalizeConfig()), false);
  assert.equal(hasCredentials(normalizeConfig({ refresh_token: 'a' })), false);
  assert.equal(hasCredentials(normalizeConfig({ refresh_token: 'a', client_secret: 'b' })), true);
});

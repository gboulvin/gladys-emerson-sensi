// -----------------------------------------------------------------------------
// Sensi cloud authentication.
//
// The Sensi app now sits behind a reCAPTCHA, so a password login is not
// possible: the user copies the `refresh_token` of their Sensi session once
// (see docs) and the integration exchanges it for short-lived access tokens.
// The service rotates the refresh token on every exchange: the latest one is
// kept in memory (and in /data, see src/sensi/client.js) so a restart works.
// Never log any token.
// -----------------------------------------------------------------------------

export const OAUTH_URL = 'https://oauth.sensiapi.io/token';
export const OAUTH_CLIENT_ID = 'fleet';

export class AuthenticationError extends Error {}

/**
 * Exchange a refresh token for an access token.
 * @param {{ refreshToken: string, clientSecret: string, fetchFn?: typeof fetch }} params
 * @returns {Promise<{ accessToken: string, refreshToken: string, userId: string, expiresAt: number }>}
 */
export async function refreshAccessToken({ refreshToken, clientSecret, fetchFn = fetch }) {
  const response = await fetchFn(OAUTH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8',
      accept: '*/*',
    },
    body: new URLSearchParams({
      client_id: OAUTH_CLIENT_ID,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status >= 400 && response.status < 500) {
    throw new AuthenticationError('Invalid token');
  }
  if (!response.ok) {
    throw new Error(`Sensi authentication failed (HTTP ${response.status})`);
  }
  const body = await response.json();
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token ?? refreshToken,
    userId: body.user_id,
    expiresAt: Date.now() + Number(body.expires_in ?? 0) * 1000,
  };
}

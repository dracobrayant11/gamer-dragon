import { EPIC, userAgent } from '../config.ts';
import type { EpicSession } from '../types.ts';

const basicAuth = Buffer.from(`${EPIC.clientId}:${EPIC.clientSecret}`).toString('base64');

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  account_id?: string;
  errorCode?: string;
  errorMessage?: string;
  continuationUrl?: string;
}

export function loginUrl(): string {
  return `https://www.epicgames.com/id/login?redirectUrl=${encodeURIComponent(EPIC.redirect)}`;
}

async function exchange(grant: Record<string, string>): Promise<EpicSession> {
  const body = new URLSearchParams({ token_type: 'eg1', ...grant });
  const response = await fetch(`https://${EPIC.oauthHost}/account/api/oauth/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': userAgent,
    },
    body,
  });
  const payload = await response.json() as TokenResponse;

  if (payload.errorCode) {
    const action = payload.continuationUrl ? ` Continuation: ${payload.continuationUrl}` : '';
    throw new Error(`Epic OAuth ${payload.errorCode}: ${payload.errorMessage ?? ''}${action}`);
  }
  if (!response.ok) throw new Error(`Epic OAuth HTTP ${response.status}`);
  if (!payload.access_token || !payload.refresh_token || !payload.expires_in) {
    throw new Error('Epic OAuth: respuesta sin tokens (formato cambiado?)');
  }

  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    expiresAt: Date.now() + payload.expires_in * 1000,
    accountId: payload.account_id ?? 'unknown',
  };
}

export const loginWithCode = (code: string): Promise<EpicSession> =>
  exchange({ grant_type: 'authorization_code', code });

export const refreshSession = (refreshToken: string): Promise<EpicSession> =>
  exchange({ grant_type: 'refresh_token', refresh_token: refreshToken });

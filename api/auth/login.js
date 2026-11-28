// /api/auth/login.js
import { generatePkcePair, serializeCookie, signSession } from './_lib.js';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const provider = (req.query?.provider || 'xbox').toLowerCase();
  const gamertag = (req.query?.gamertag || 'DOMSWOOZ').trim();
  const isLocal = (req.headers?.host || '').includes('localhost') || (req.headers?.host || '').includes('127.0.0.1');
  const proto = isLocal ? 'http' : 'https';
  const baseUrl = process.env.APP_BASE_URL || `${proto}://${req.headers.host}`;

  if (provider === 'xbox' || provider === 'microsoft') {
    const clientId = process.env.MICROSOFT_CLIENT_ID;
    if (!clientId) {
      const sessionCookie = serializeCookie(
        'cz_session',
        signSession({
          gamertag,
          provider: 'xbox',
          xuid: null,
          iat: Date.now(),
          exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
        }),
        { maxAge: 7 * 24 * 60 * 60, secure: !isLocal }
      );
      res.setHeader('Set-Cookie', sessionCookie);
      return res.redirect(
        302,
        `/?auth_success=${encodeURIComponent(gamertag)}&provider=xbox`
      );
    }

    const { verifier, challenge, state } = generatePkcePair();
    const oauthCookie = serializeCookie(
      'cz_oauth_tx',
      signSession({
        provider,
        state,
        verifier,
        exp: Date.now() + 10 * 60 * 1000,
      }),
      { maxAge: 600, secure: !isLocal }
    );
    res.setHeader('Set-Cookie', oauthCookie);

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: `${baseUrl}/api/auth/callback`,
      response_mode: 'query',
      scope: 'XboxLive.signin offline_access',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });

    return res.redirect(
      302,
      `https://login.live.com/oauth20_authorize.srf?${params.toString()}`
    );
  }

  if (provider === 'discord') {
    const clientId = process.env.DISCORD_CLIENT_ID;
    if (!clientId) {
      const sessionCookie = serializeCookie(
        'cz_session',
        signSession({
          gamertag,
          provider: 'discord',
          xuid: null,
          iat: Date.now(),
          exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
        }),
        { maxAge: 7 * 24 * 60 * 60, secure: !isLocal }
      );
      res.setHeader('Set-Cookie', sessionCookie);
      return res.redirect(
        302,
        `/?auth_success=${encodeURIComponent(gamertag)}&provider=discord`
      );
    }

    const { verifier, challenge, state } = generatePkcePair();
    const oauthCookie = serializeCookie(
      'cz_oauth_tx',
      signSession({
        provider,
        state,
        verifier,
        exp: Date.now() + 10 * 60 * 1000,
      }),
      { maxAge: 600, secure: !isLocal }
    );
    res.setHeader('Set-Cookie', oauthCookie);

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: `${baseUrl}/api/auth/callback`,
      scope: 'identify',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });

    return res.redirect(
      302,
      `https://discord.com/api/oauth2/authorize?${params.toString()}`
    );
  }

  return res.status(400).json({ error: 'Unsupported provider' });
}

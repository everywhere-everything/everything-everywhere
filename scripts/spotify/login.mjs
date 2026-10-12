#!/usr/bin/env node
// Logs in to Spotify once, on the Mac, and saves a refresh token for the Pi in ignored .local/spotify.json.
// Usage: node scripts/spotify/login.mjs <client id>
// The Spotify app (developer.spotify.com/dashboard) needs the redirect URI http://127.0.0.1:8888/callback;
// Spotify only allows plain http for a loopback address. `yarn deploy` copies the token to the Pi.
import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const clientId = process.argv[2] ?? process.env.SPOTIFY_CLIENT_ID;
if (!clientId || !/^[A-Za-z0-9]{16,64}$/.test(clientId)) {
  console.error('Usage: node scripts/spotify/login.mjs <client id from the Spotify developer dashboard>');
  process.exit(1);
}
const PORT = 8888;
const REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const SCOPES = 'user-read-playback-state user-modify-playback-state playlist-read-private playlist-read-collaborative';
const base64url = buffer => buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const verifier = base64url(randomBytes(48));
const state = base64url(randomBytes(16));
const challenge = base64url(createHash('sha256').update(verifier).digest());
const authorize = `https://accounts.spotify.com/authorize?${new URLSearchParams({
  client_id: clientId, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPES,
  code_challenge_method: 'S256', code_challenge: challenge, state,
})}`;

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', REDIRECT);
  if (url.pathname !== '/callback') { response.writeHead(404).end(); return; }
  const finish = (status, text) => { response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }).end(text); server.close(); };
  if (url.searchParams.get('state') !== state || !url.searchParams.get('code')) {
    finish(400, 'Spotify login did not complete. Close this tab and run the script again.');
    console.error(`Login failed: ${url.searchParams.get('error') ?? 'unexpected answer'}`);
    process.exitCode = 1;
    return;
  }
  const token = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier }),
  });
  const body = await token.json();
  if (!token.ok || !body.refresh_token) {
    finish(500, 'Spotify did not hand out a token. See the terminal.');
    console.error(`Token request failed (${token.status}): ${body.error_description ?? body.error ?? 'no refresh token'}`);
    process.exitCode = 1;
    return;
  }
  const file = path.resolve('.local/spotify.json');
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ clientId, refreshToken: body.refresh_token }), { mode: 0o600 });
  finish(200, 'Spotify is linked to the Machine Room. You can close this tab.');
  console.log(`Saved ${path.relative(process.cwd(), file)}. Run yarn deploy --spotify to copy it to the Pi.`);
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Opening Spotify in the browser. If it does not open, visit:\n${authorize}`);
  execFile('open', [authorize], () => {});
});

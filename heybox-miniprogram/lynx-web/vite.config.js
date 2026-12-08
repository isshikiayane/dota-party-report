import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { cp } from 'node:fs/promises';
import upstream from '../../server/web-upstream.js';
import config from '../src/config.js';
import { createSteamAuth } from './steam-auth.js';

function api(server) {
  const handle = upstream.createWebUpstream({ fetchImpl: (input, options) => {
    const source = new URL(input);
    const pathname = source.origin === 'https://api.opendota.com' ? '/api/opendota' + source.pathname.slice(4) : source.pathname;
    return fetch(new URL(pathname + source.search, config.serviceBaseUrl), options);
  } });
  const auth = createSteamAuth({ friends: (req, res, steamId) => {
    const url = new URL('/api/steam/friends', 'http://localhost');
    url.searchParams.set('steamId', steamId);
    return handle(req, res, url);
  } });
  server.middlewares.use(async (req, res, next) => {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/')) return next();
    if (await auth(req, res, url)) return;
    if (await handle(req, res, url)) return;
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ message: '查询接口不存在。' }));
  });
}
export default defineConfig({
  plugins: [{ name: 'shared-hero-assets', async buildStart() { await cp('../public/assets', 'public/assets', { recursive: true }); await cp('../node_modules/@lynx-js/web-core/dist/client_prod', 'public/runtime', { recursive: true }); } }, { name: 'existing-public-data-service', configureServer: api, configurePreviewServer: api }],
  publicDir: 'public',
  server: { fs: { allow: [fileURLToPath(new URL('../../', import.meta.url))] } },
});




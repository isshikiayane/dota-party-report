import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import upstream from '../../server/web-upstream.js';

function configureApi(server) {
  const handle = upstream.createWebUpstream();
  server.middlewares.use(async (req, res, next) => {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/')) return next();
    if (await handle(req, res, url)) return;
    res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ message: '查询接口不存在。' }));
  });
}

export default defineConfig({
  base: '/',
  plugins: [{ name: 'local-query-api', configureServer: configureApi, configurePreviewServer: configureApi }],
  resolve: { alias: [{ find: /^@heybox\/hb-sdk$/, replacement: fileURLToPath(new URL('./browser.js', import.meta.url)) }] },
  define: { 'import.meta.env.VITE_TARGET': JSON.stringify('web') },
  build: { outDir: 'dist-web', emptyOutDir: true },
});

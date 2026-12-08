'use strict';
const fs = require('node:fs');
const path = require('node:path');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8' };

async function serveWeb(req, res, url, root) {
  if (!root || !['GET', 'HEAD'].includes(req.method)) return false;
  const documentRoute = ['/', '/report', '/export'].includes(url.pathname);
  if (!documentRoute && !/^\/(assets|fonts)\//.test(url.pathname) && !/^\/[A-Z_]+LICENSE$/.test(url.pathname)) return false;
  let file;
  try {
    file = documentRoute ? path.join(root, 'index.html') : path.resolve(root, '.' + decodeURIComponent(url.pathname));
    if (!file.startsWith(root + path.sep)) throw new Error();
    if (!(await fs.promises.stat(file)).isFile()) throw new Error();
    const body = await fs.promises.readFile(file);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff', 'cache-control': documentRoute ? 'no-store' : 'public, max-age=3600' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Not Found');
  }
  return true;
}

module.exports = { serveWeb };

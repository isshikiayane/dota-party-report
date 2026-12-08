'use strict';
const { toAccountId } = require('./accounts');

function createWebUpstream({ fetchImpl = fetch, now = Date.now } = {}) {
  const cache = new Map(), pending = new Map();
  let start = now(), calls = 0;
  return async function handle(req, res, url) {
    const isFriends = url.pathname === '/api/steam/friends';
    const isOpenDota = url.pathname.startsWith('/api/opendota/');
    if (!isFriends && !isOpenDota) return false;
    const send = (status, payload) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
      return true;
    };
    if (req.method !== 'GET') return send(405, { message: '只支持读取公开数据。' });
    let target;
    try {
      if (isFriends) {
        const steamId = url.searchParams.get('steamId');
        if (!/^\d{17}$/.test(steamId || '')) throw new Error();
        toAccountId(steamId);
        if ([...url.searchParams.keys()].some(key => key !== 'steamId')) throw new Error();
        target = new URL('http://127.0.0.1:5182/api/steam/friends');
        target.searchParams.set('steamId', steamId);
      } else {
        const route = url.pathname.slice('/api/opendota'.length);
        const player = route.match(/^\/players\/([1-9]\d{0,9})(\/matches)?$/);
        const match = /^\/matches\/[1-9]\d{0,19}$/.test(route);
        if (!player && !match) throw new Error();
        if (player) toAccountId(player[1]);
        target = new URL('https://api.opendota.com/api' + route);
        if (player?.[2]) {
          if ([...url.searchParams.keys()].some(key => !['limit', 'significant'].includes(key))) throw new Error();
          if (url.searchParams.has('limit') && url.searchParams.get('limit') !== '5000') throw new Error();
          if (url.searchParams.has('significant') && url.searchParams.get('significant') !== '0') throw new Error();
          target.search = '?significant=0&limit=5000';
        } else if (url.search) throw new Error();
      }
    } catch { return send(400, { message: '查询参数不正确。' }); }
    const key = target.href;
    const cached = cache.get(key);
    if (!isFriends && cached && now() - cached.time < 12 * 60 * 60 * 1000) return send(200, cached.body);
    if (!pending.has(key)) {
      if (now() - start >= 60000) { start = now(); calls = 0; }
      if (++calls > 60 || pending.size >= 4) return send(429, { message: '请求较多，请稍后重试。' });
      pending.set(key, (async () => {
        const upstream = await fetchImpl(target, { signal: AbortSignal.timeout(isFriends ? 30000 : 10000), redirect: 'error', headers: { accept: 'application/json' } });
        const payload = await upstream.json();
        const body = JSON.stringify(payload);
        if (!isFriends && upstream.status === 200) {
          cache.set(key, { time: now(), body });
          if (cache.size > 140) cache.delete(cache.keys().next().value);
        }
        return { status: upstream.status, body };
      })());
    }
    const task = pending.get(key);
    try { const result = await task; return send(result.status, result.body); }
    catch { return send(502, { message: '暂时无法读取公开数据，请稍后重试。' }); }
    finally { if (pending.get(key) === task) pending.delete(key); }
  };
}

module.exports = { createWebUpstream };

import http from 'node:http';
import { pathToFileURL } from 'node:url';

export function steamId(value) {
  const text = String(value ?? '');
  if (!/^\d{17}$/.test(text) || BigInt(text) <= 76561197960265728n || BigInt(text) > 76561202255233023n) throw Object.assign(new Error('Steam 账号格式不正确。'), { status: 400 });
  return text;
}

export function createFriendsHandler({ key, fetchImpl = fetch, now = Date.now } = {}) {
  const cache = new Map();
  let windowStart = now(), calls = 0;
  async function get(method, params) {
    // This Steam API alias avoids the main domain's stalled route from our server.
    const url = new URL(`https://community.steam-api.com/ISteamUser/${method}/`);
    url.search = new URLSearchParams({ key, ...params });
    let response;
    try { response = await fetchImpl(url, { signal: AbortSignal.timeout(10000), redirect: 'error' }); }
    catch { throw Object.assign(new Error('暂时无法连接 Steam，请稍后重试。'), { status: 502 }); }
    if (response.status === 401 && method.startsWith('GetFriendList')) throw Object.assign(new Error('好友列表未公开。请在 Steam 隐私设置中将好友列表设为公开后重试。'), { status: 403 });
    if (response.status === 429) throw Object.assign(new Error('Steam 请求过于频繁，请稍后重试。'), { status: 429 });
    if (!response.ok) throw Object.assign(new Error('Steam 好友读取失败，请稍后重试。'), { status: 502 });
    try { return await response.json(); }
    catch { throw Object.assign(new Error('Steam 返回的数据无法识别。'), { status: 502 }); }
  }
  return async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/health' && req.method === 'GET') {
      res.writeHead(key ? 200 : 503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ ready: Boolean(key) }));
      return true;
    }
    if (url.pathname !== '/api/steam/friends') return false;
    const send = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      res.end(JSON.stringify(data));
    };
    try {
      if (req.method !== 'GET') return send(405, { message: '只支持读取好友列表。' });
      const owner = steamId(url.searchParams.get('steamId'));
      if (!key) return send(503, { message: '好友读取服务尚未启用，暂时可手动输入账号。' });
      if (now() - windowStart >= 60000) { windowStart = now(); calls = 0; }
      if (++calls > 30) return send(429, { message: '读取次数过多，请一分钟后重试。' });
      const cached = cache.get(owner);
      if (cached && now() - cached.time < 300000) return send(200, cached.data);
      const result = await get('GetFriendList/v1', { steamid: owner, relationship: 'friend' });
      if (!Array.isArray(result?.friendslist?.friends)) throw new Error('Steam 好友列表格式异常。');
      const ids = [...new Set(result.friendslist.friends.map(friend => steamId(friend.steamid)))].filter(id => id !== owner);
      if (ids.length > 2000) throw new Error('好友列表过大，当前暂不支持。');
      const profiles = new Map();
      for (let start = 0; start < ids.length; start += 100) {
        const data = await get('GetPlayerSummaries/v2', { steamids: ids.slice(start, start + 100).join(',') });
        if (!Array.isArray(data?.response?.players)) throw new Error('Steam 好友资料格式异常。');
        for (const player of data.response.players) profiles.set(String(player.steamid), player);
      }
      const data = { ownerSteamId: owner, friends: ids.map(id => {
        const player = profiles.get(id);
        const avatar = player?.avatarmedium || player?.avatar || '';
        return { steamId: id, name: String(player?.personaname || id).slice(0, 100), avatar: /^https:\/\/avatars\.steamstatic\.com\/[a-zA-Z0-9_.-]+$/.test(avatar) ? avatar : '' };
      }) };
      cache.set(owner, { time: now(), data });
      if (cache.size > 20) cache.delete(cache.keys().next().value);
      send(200, data);
    } catch (error) {
      send(error.status || 502, { message: error.status ? error.message : 'Steam 好友数据暂时无法读取，请稍后重试。' });
    }
    return true;
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const handler = createFriendsHandler({ key: process.env.STEAM_WEB_API_KEY });
  http.createServer(async (req, res) => {
    if (await handler(req, res) === false) { res.writeHead(404); res.end(); }
  }).listen(Number(process.env.PORT || 5182), process.env.HOST || '127.0.0.1');
}

import { randomBytes } from 'node:crypto';
import openid from 'openid';
import { steamId } from '../server/steam-friends.mjs';

const PREFIX = '/api/auth/steam';
const PROVIDER = 'https://steamcommunity.com/openid';
const ENDPOINT = PROVIDER + '/login';
const NS = 'http://specs.openid.net/auth/2.0';
const FLOW_MS = 10 * 60 * 1000, SESSION_MS = 8 * 60 * 60 * 1000;
const token = () => randomBytes(32).toString('hex');
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(part => part.trim().split('=')));
const call = (party, method, arg) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Steam authentication timed out')), 15000);
  party[method](arg, ...(method === 'authenticate' ? [false] : []), (error, value) => {
    clearTimeout(timer); error ? reject(error) : resolve(value);
  });
});

export function createSteamAuth({ origin = process.env.STEAM_AUTH_ORIGIN, friends, now = Date.now,
  createParty = (callback, realm) => new openid.RelyingParty(callback, realm, true, true, []) } = {}) {
  // shortcut: 会话仅存于单进程内存；多实例部署时改用共享会话存储。
  const flows = new Map(), sessions = new Map();
  let windowStart = now(), loginCalls = 0;
  const prune = map => { for (const [key, value] of map) if (value.expires <= now()) map.delete(key); };
  return async function handle(req, res, url) {
    if (!url.pathname.startsWith(PREFIX)) return false;
    const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(JSON.stringify(body)); return true; };
    let base;
    try {
      base = new URL(origin || 'http://' + req.headers.host);
      if (base.origin !== (origin || 'http://' + req.headers.host) || base.username || base.password || (base.protocol !== 'https:' && !(base.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname)))) throw new Error();
    } catch { return send(503, { message: 'Steam 登录地址尚未配置。' }); }
    const cookie = (name, value, age) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${base.protocol === 'https:' ? '; Secure' : ''}`;
    const redirect = (location, values = []) => { res.writeHead(302, { location, 'set-cookie': values, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }); res.end(); return true; };
    prune(flows); prune(sessions);
    const jar = cookies(req), session = sessions.get(jar.steam_session);
    if (url.pathname === PREFIX + '/session') return req.method === 'GET' ? send(200, { steamId: session?.steamId || null }) : send(405, { message: '请求方法不受支持。' });
    if (url.pathname === PREFIX + '/logout') {
      if (req.method !== 'POST') return send(405, { message: '请求方法不受支持。' });
      if (req.headers.origin !== base.origin) return send(403, { message: '请求来源不正确。' });
      sessions.delete(jar.steam_session); flows.delete(jar.steam_login);
      res.setHeader('set-cookie', [cookie('steam_session', '', 0), cookie('steam_login', '', 0)]);
      return send(200, { steamId: null });
    }
    if (req.method !== 'GET') return send(405, { message: '请求方法不受支持。' });
    if (url.pathname === PREFIX + '/friends') {
      if (!session) return send(401, { message: '请先登录 Steam。' });
      if (url.search) return send(400, { message: '查询参数不正确。' });
      if (!friends) return send(503, { message: '好友读取服务暂不可用。' });
      return friends(req, res, session.steamId);
    }
    if (url.pathname === PREFIX) {
      if (now() - windowStart >= 60000) { windowStart = now(); loginCalls = 0; }
      if (++loginCalls > 30) return send(429, { message: '登录请求较多，请稍后重试。' });
      if (flows.size >= 1000 || sessions.size >= 10000) return send(429, { message: '登录请求较多，请稍后重试。' });
      const state = token(), callback = base.origin + PREFIX + '/callback?state=' + state;
      const party = createParty(callback, base.origin + '/');
      flows.delete(jar.steam_login);
      flows.set(state, { party, callback, expires: now() + FLOW_MS });
      try {
        const location = await call(party, 'authenticate', PROVIDER);
        const target = new URL(location);
        if (target.origin + target.pathname !== ENDPOINT) throw new Error();
        return redirect(location, [cookie('steam_login', state, FLOW_MS / 1000)]);
      } catch { flows.delete(state); return redirect('/?steamLogin=failed', [cookie('steam_login', '', 0)]); }
    }
    if (url.pathname === PREFIX + '/callback') {
      const state = url.searchParams.get('state'), flow = flows.get(state);
      const failure = reason => redirect('/?steamLogin=' + reason, [cookie('steam_login', '', 0)]);
      if (!flow || state !== jar.steam_login) return failure('failed');
      flows.delete(state);
      if (url.searchParams.get('openid.mode') === 'cancel') return failure('cancelled');
      try {
        if (req.url.length > 16000 || [...new Set(url.searchParams.keys())].some(key => url.searchParams.getAll(key).length !== 1)) throw new Error();
        const get = key => url.searchParams.get('openid.' + key);
        if (get('ns') !== NS || get('mode') !== 'id_res' || get('op_endpoint') !== ENDPOINT || get('return_to') !== flow.callback || get('identity') !== get('claimed_id')) throw new Error();
        const match = get('claimed_id')?.match(/^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/);
        const id = steamId(match?.[1]);
        const signed = (get('signed') || '').split(',');
        if (!['op_endpoint', 'claimed_id', 'identity', 'return_to', 'response_nonce', 'assoc_handle'].every(key => signed.includes(key))) throw new Error();
        const result = await call(flow.party, 'verifyAssertion', base.origin + req.url);
        if (!result?.authenticated || result.claimedIdentifier !== get('claimed_id')) throw new Error();
        sessions.delete(jar.steam_session);
        const sid = token(); sessions.set(sid, { steamId: id, expires: now() + SESSION_MS });
        return redirect('/', [cookie('steam_login', '', 0), cookie('steam_session', sid, SESSION_MS / 1000)]);
      } catch { return failure('failed'); }
    }
    return send(404, { message: '登录接口不存在。' });
  };
}

import account from './generated/account.js';
import aggregation from './generated/data.js';
import heroesRaw from './generated/od_heroes.json' with { type: 'json' };
import officialHeroNames from './generated/official_hero_names.json' with { type: 'json' };
export const HISTORY_LIMIT = 5000;
const TTL = 12 * 60 * 60 * 1000;
export function normalizeIds(values) {
  if (!Array.isArray(values) || values.length < 2 || values.length > 5) throw new Error('请填写 2–5 个账号。');
  const ids = values.map(account.toAccountId);
  if (new Set(ids).size !== ids.length) throw new Error('账号不能重复，Steam64 和数字 ID 也可能指向同一账号。');
  return ids;
}
export function errorText(error) {
  if (['PERMISSION_DENIED', 'PERMISSION_NOT_IN_SNAPSHOT'].includes(error?.code)) return '网络权限尚不可用，请在小黑盒开放平台开通 network 权限后重试。';
  if (['METHOD_FORBIDDEN', 'METHOD_NOT_FOUND'].includes(error?.code)) return '当前客户端未开放此能力，请使用手机最新版小黑盒，或选择复制入口链接。';
  if (error?.code === 'REQUEST_TIMEOUT') return '请求超时，请稍后重试。';
  if (error?.status === 429) return 'OpenDota 请求次数达到限制，请稍后重试。';
  if (error?.status) return 'OpenDota 请求失败（HTTP ' + error.status + '），请稍后重试。';
  return error?.message || '操作失败，请稍后重试。';
}
// shortcut: 缓存只在当前页面内存中保留，需跨启动复用时再接入持久化存储。
export function createApi(request, now = Date.now) {
  const accounts = new Map(), details = new Map();
  async function get(path, params) {
    const response = await request({ url: 'https://api.opendota.com/api' + path, method: 'GET', params, timeout: 9000 });
    if (response.status < 200 || response.status >= 300) throw Object.assign(new Error('OpenDota 请求失败'), { status: response.status });
    return response.data;
  }
  async function report(values, refresh = false, progress = () => {}) {
    const ids = normalizeIds(values), bundles = {}, profileFailures = [];
    let cacheHits = 0;
    for (const [index, id] of ids.entries()) {
      progress('正在读取第 ' + (index + 1) + ' / ' + ids.length + ' 个账号…');
      const cached = accounts.get(id);
      if (!refresh && cached && now() - cached.time < TTL) {
        bundles[id] = cached.bundle; cacheHits++;
        if (cached.profileFailed) profileFailures.push(id);
        continue;
      }
      let profile = {}, profileFailed = false;
      try { profile = await get('/players/' + id); }
      catch (error) {
        if (['PERMISSION_DENIED', 'PERMISSION_NOT_IN_SNAPSHOT', 'METHOD_FORBIDDEN'].includes(error?.code)) throw error;
        profileFailed = true; profileFailures.push(id);
      }
      const matches = await get('/players/' + id + '/matches', { significant: 0, limit: HISTORY_LIMIT });
      if (!Array.isArray(matches)) throw new Error('比赛历史格式异常，请稍后重试。');
      const bundle = { profile, matches };
      accounts.set(id, { time: now(), bundle, profileFailed }); bundles[id] = bundle;
      if (accounts.size > 20) accounts.delete(accounts.keys().next().value);
    }
    const result = aggregation.buildReportData({ ids, bundles, heroesRaw, officialHeroNames, matchLimit: HISTORY_LIMIT, fetchedAt: new Date(now()).toISOString() }, ['red', 'gold', 'green', 'blue', 'rose']);
    Object.assign(result.meta, { match_limit: HISTORY_LIMIT, cache_hits: cacheHits, profile_failures: profileFailures });
    return result;
  }
  async function match(id) {
    const key = String(id);
    if (!/^[1-9]\d{0,19}$/.test(key)) throw new Error('比赛 ID 无效。');
    const cached = details.get(key);
    if (cached && now() - cached.time < TTL) return cached.detail;
    const detail = await get('/matches/' + key);
    if (!detail || String(detail.match_id) !== key || !Array.isArray(detail.players)) throw new Error('比赛详情格式异常。');
    details.set(key, { time: now(), detail });
    if (details.size > 100) details.delete(details.keys().next().value);
    return detail;
  }
  return { report, match };
}

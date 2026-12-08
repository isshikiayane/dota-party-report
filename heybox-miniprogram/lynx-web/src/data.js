import { createApi } from '../../src/api.js';
import { readFriends } from '../../src/friends.js';

export function createDataService(origin) {
  'background only';
  const request = async config => {
    const input = new URL(config.url, origin);
    const route = input.origin === 'https://api.opendota.com' && input.pathname.startsWith('/api/')
      ? '/api/opendota/' + input.pathname.slice(5) : input.pathname;
    if (!/^\/api\/(opendota\/(players|matches)\/|steam\/friends$)/.test(route)) throw new Error('请求地址不受支持。');
    const url = new URL(route === '/api/steam/friends' ? '/api/auth/steam/friends' : route, origin);
    for (const [key, value] of Object.entries(config.params || {})) if (route !== '/api/steam/friends') url.searchParams.set(key, String(value));
    const response = await fetch(url.href, { signal: AbortSignal.timeout(config.timeout || 15000), redirect: 'error' });
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('查询服务暂不可用，请稍后重试。');
    return { status: response.status, data: await response.json() };
  };
  return { ...createApi(request), friends: owner => readFriends(request, '/api/steam/friends', owner) };
}

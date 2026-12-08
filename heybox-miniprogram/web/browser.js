import { toPng } from 'html-to-image';

export function requestUrl(config) {
  const source = new URL(config.url, location.origin);
  let target;
  if (source.origin === 'https://api.opendota.com' && source.pathname.startsWith('/api/')) target = new URL('/api/opendota/' + source.pathname.slice(5), location.origin);
  else if (source.origin === location.origin && source.pathname === '/api/steam/friends') target = new URL(source.pathname, location.origin);
  else throw new Error('请求地址不受支持。');
  for (const [key, value] of Object.entries(config.params || {})) target.searchParams.set(key, String(value));
  return target;
}

export default {
  network: { async request(config) {
    if (config.method && config.method !== 'GET') throw new Error('只支持读取公开数据。');
    try {
      const response = await fetch(requestUrl(config), { signal: AbortSignal.timeout(config.timeout || 9000), redirect: 'error' });
      if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('查询服务暂不可用，请刷新页面后重试。');
      return { status: response.status, data: await response.json() };
    } catch (error) {
      if (error instanceof SyntaxError) throw new Error('查询服务返回的数据格式异常，请稍后重试。');
      if (error.name === 'TimeoutError' || error.name === 'AbortError') throw new Error('请求超时，请稍后重试。');
      throw error;
    }
  } },
  user: { async getInfo() { throw new Error('请填写自己的 Steam 账号，再读取公开好友列表。'); } },
  on() {},
  viewport: { async getWindowInfo() { return { safeArea: { top: 0, bottom: innerHeight }, windowHeight: innerHeight }; } },
  share: {
    async screenshot() {
      const node = document.querySelector('#card-content');
      await document.fonts.ready;
      // Export the full card independently of the dialog's scroll position and size limit.
      const width = node.offsetWidth, height = node.scrollHeight + node.offsetHeight - node.clientHeight;
      const data = await toPng(node, { pixelRatio: 2, backgroundColor: getComputedStyle(node).backgroundColor, width, height, style: { width: width + 'px', height: height + 'px', maxHeight: 'none', maxWidth: 'none', margin: '0', overflow: 'visible', transform: 'none' } });
      const link = document.createElement('a');
      link.href = data; link.download = '遗迹数计-分享卡.png';
      document.body.append(link); link.click(); link.remove();
    },
    async copyLink() { await navigator.clipboard.writeText(new URL('/', location.origin).href); },
  },
};

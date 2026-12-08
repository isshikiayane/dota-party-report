'use strict';

function createReportHandler(main) {
  let windowStart = Date.now(), calls = 0, active = 0;
  return function handle(req, res) {
    const send = (status, payload) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      res.end(JSON.stringify(payload));
    };
    const fail = (status, message) => send(status, { code: -1, message, data: null });
    if (req.method !== 'POST') return fail(405, '只支持 POST 请求');
    if (!(req.headers['content-type'] || '').startsWith('application/json')) return fail(415, '请使用 JSON 请求');
    if (Date.now() - windowStart >= 60000) { windowStart = Date.now(); calls = 0; }
    if (++calls > 60 || active >= 4) return fail(429, '请求较多，请稍后重试');
    let size = 0, chunks = [], oversized = false;
    req.on('data', chunk => {
      size += chunk.length;
      if (oversized) return;
      if (size > 8192) { oversized = true; chunks = []; fail(413, '请求内容过大'); return; }
      chunks.push(chunk);
    });
    req.on('error', () => { if (!res.headersSent) fail(400, '请求读取失败'); });
    req.on('end', async () => {
      if (oversized || res.headersSent) return;
      let event;
      try {
        event = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!event || typeof event !== 'object' || Array.isArray(event)) throw new Error();
        if (event.mode != null && !['report', 'match', 'analysis', 'blame'].includes(event.mode)) throw new Error();
        if (event.mode !== 'match' && (!Array.isArray(event.accountIds) || event.accountIds.length < 2 || event.accountIds.length > 5)) throw new Error();
        if (event.accountIds != null && (!Array.isArray(event.accountIds) || event.accountIds.length > 5 || event.accountIds.some(id => typeof id !== 'string' && typeof id !== 'number'))) throw new Error();
        if (event.matchIds != null && (!Array.isArray(event.matchIds) || event.matchIds.length > 5 || event.matchIds.some(id => typeof id !== 'string' && typeof id !== 'number'))) throw new Error();
      } catch { return fail(400, '请求参数不正确'); }
      if (active >= 4) return fail(429, '请求较多，请稍后重试');
      active++;
      try {
        const payload = await main(event);
        if (!res.destroyed) send(payload.code === 0 ? 200 : 400, payload);
      } catch { if (!res.destroyed) fail(502, '报告服务暂时不可用'); }
      finally { active--; }
    });
  };
}

module.exports = { createReportHandler };

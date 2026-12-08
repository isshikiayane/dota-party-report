import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../src/api.js';
import { openDotaUrl, avatarUrl } from '../src/network.js';

test('production report and match requests use the business domain and preserve query limits', async () => {
  const calls = [];
  const api = createApi(async request => {
    calls.push({ ...request, url: openDotaUrl(request.url) });
    return { status: 200, data: request.url.includes('/matches/') ? { match_id: '123', players: [] } : request.url.endsWith('/matches') ? [] : { profile: {} } };
  });
  await api.report(['1', '2']);
  await api.match('123');
  assert.equal(calls.length, 5);
  assert.ok(calls.every(request => new URL(request.url).origin === 'https://api.oceanzhen.com'));
  assert.deepEqual(calls[1].params, { significant: 0, limit: 5000 });
  assert.equal(calls[4].url, 'https://api.oceanzhen.com/api/opendota/matches/123');
  for (const url of ['https://evil.example/api/players/1', 'https://api.opendota.com/api/../secret', 'https://api.opendota.com/api/players/1?api_key=secret']) assert.throws(() => openDotaUrl(url));
});

test('avatar proxy accepts only fixed Steam image paths', () => {
  assert.equal(avatarUrl('https://avatars.steamstatic.com/abc_full.jpg'), 'https://api.oceanzhen.com/api/avatars/abc_full.jpg');
  for (const url of ['', 'http://avatars.steamstatic.com/a.jpg', 'https://evil.example/a.jpg', 'https://avatars.steamstatic.com/../../secret', 'https://avatars.steamstatic.com/a.jpg?url=http://private']) assert.equal(avatarUrl(url), '');
});

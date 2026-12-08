import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFriendsHandler } from '../server/steam-friends.mjs';
import { readFriends, readUserFriends, toSteamId } from '../src/friends.js';

const owner = '76561197960265729', friend = '76561197960265730';
test('绑定接口 HTTP 500 与好友接口失败分开，补填本人账号可跳过绑定接口', async () => {
  const failure = Object.assign(new Error('内部 endpoint 请求失败: HTTP 500'), { code: 'REQUEST_FAILED' });
  const getInfo = async () => { throw failure; };
  let calls = 0;
  const request = async () => { calls++; return { status: 200, data: { ownerSteamId: owner, friends: [] } }; };
  await assert.rejects(readUserFriends(getInfo, request, 'https://example.test/friends'), error => error.code === 'HEYBOX_ACCOUNT_READ_FAILED' && error.cause === failure);
  assert.equal(calls, 0);
  assert.equal((await readUserFriends(getInfo, request, 'https://example.test/friends', '1')).owner, owner);
  assert.equal(calls, 1);
  const denied = Object.assign(new Error('需要登录'), { code: 'AUTHORIZATION_REQUIRED' });
  await assert.rejects(readUserFriends(async () => { throw denied; }, request, 'https://example.test/friends'), error => error === denied);
});
test('每次读取当前登录用户的绑定账号，不沿用上一位用户的好友', async () => {
  let current = owner;
  const queried = [];
  const getInfo = async () => ({ isHeyboxAppLoggedIn: true, userInfo: { steam_id: current } });
  const request = async config => {
    queried.push(config.params.steamId);
    return { status: 200, data: { ownerSteamId: config.params.steamId, friends: [] } };
  };
  assert.equal((await readUserFriends(getInfo, request, 'https://example.test/friends')).owner, owner);
  current = friend;
  assert.equal((await readUserFriends(getInfo, request, 'https://example.test/friends')).owner, friend);
  assert.deepEqual(queried, [owner, friend]);
  await assert.rejects(readUserFriends(async () => ({ isHeyboxAppLoggedIn: false }), request, 'https://example.test/friends'), { code: 'HEYBOX_APP_LOGIN_REQUIRED' });
  await assert.rejects(readUserFriends(async () => ({ isHeyboxAppLoggedIn: true, userInfo: {} }), request, 'https://example.test/friends'), /Steam 绑定/);
  assert.equal(queried.length, 2);
  assert.equal((await readUserFriends(() => { throw new Error('不应读取绑定'); }, request, 'https://example.test/friends', '1')).owner, owner);
});

test('多人好友服务的缓存按 Steam 账号隔离', async () => {
  const queried = [];
  const handler = createFriendsHandler({ key: 'test-only', fetchImpl: async url => {
    queried.push(url.searchParams.get('steamid'));
    return { ok: true, status: 200, json: async () => ({ friendslist: { friends: [] } }) };
  } });
  assert.equal((await invoke(handler, owner)).data.ownerSteamId, owner);
  assert.equal((await invoke(handler, friend)).data.ownerSteamId, friend);
  await invoke(handler, owner);
  assert.deepEqual(queried, [owner, friend]);
});
async function invoke(handler, steam = owner) {
  let status, data;
  await handler({ method: 'GET', url: '/api/steam/friends?steamId=' + steam }, {
    writeHead(value) { status = value; }, end(body) { data = JSON.parse(body); },
  });
  return { status, data };
}

test('健康检查不请求 Steam、不披露密钥，缺少密钥时不报就绪', async () => {
  for (const key of [undefined, 'test-only']) {
    let status, body;
    const handler = createFriendsHandler({ key, fetchImpl: () => { throw new Error('健康检查不能访问 Steam'); } });
    assert.equal(await handler({ method: 'GET', url: '/health' }, {
      writeHead(code) { status = code; }, end(value) { body = value; },
    }), true);
    assert.equal(status, key ? 200 : 503);
    assert.deepEqual(JSON.parse(body), { ready: Boolean(key) });
    assert.ok(!body.includes('test-only'));
  }
});

test('Steam 账号保持字符串精度，拒绝越界及异常好友响应', async () => {
  assert.equal(toSteamId('1'), owner);
  assert.equal(toSteamId(owner), owner);
  assert.throws(() => toSteamId('76561202255233024'));
  await assert.rejects(readFriends(null, '', owner), /尚未启用/);
  await assert.rejects(readFriends(async () => ({ status: 200, data: { ownerSteamId: owner, friends: [{ steamId: 123, name: 'a' }] } }), 'https://example.test/friends', owner), /格式异常/);
  const result = await readFriends(async () => ({ status: 200, data: { ownerSteamId: owner, friends: [{ steamId: friend, name: '<好友>', avatar: {} }, { steamId: friend, name: '重复' }] } }), 'https://example.test/friends', owner);
  assert.equal(result.friends.length, 1);
  assert.equal(result.friends[0].name, '<好友>');
  assert.equal(result.friends[0].avatar, '');
});

test('未配置密钥不请求 Steam，私密列表不能伪造为空列表', async () => {
  let calls = 0;
  const missing = await invoke(createFriendsHandler({ fetchImpl: async () => { calls++; } }));
  assert.equal(missing.status, 503); assert.equal(calls, 0);
  const denied = await invoke(createFriendsHandler({ key: 'test-only', fetchImpl: async () => ({ status: 401, ok: false }) }));
  assert.equal(denied.status, 403); assert.match(denied.data.message, /未公开/);
  const malformed = await invoke(createFriendsHandler({ key: 'test-only' }), '../bad');
  assert.equal(malformed.status, 400);
});

test('官方好友读取去重、按100人查询资料、过滤头像并缓存', async () => {
  let calls = 0;
  const ids = Array.from({ length: 101 }, (_, i) => String(BigInt(owner) + BigInt(i + 1)));
  const handler = createFriendsHandler({ key: 'test-only', fetchImpl: async url => {
    calls++;
    assert.equal(url.origin, 'https://community.steam-api.com');
    return { ok: true, status: 200, json: async () => url.pathname.includes('GetFriendList') ? { friendslist: { friends: [...ids, ids[0], owner].map(steamid => ({ steamid })) } } : { response: { players: url.searchParams.get('steamids').split(',').map(steamid => ({ steamid, personaname: '好友' + steamid, avatar: 'https://untrusted.example/avatar.png' })) } } };
  } });
  const first = await invoke(handler);
  assert.equal(first.status, 200); assert.equal(first.data.friends.length, 101); assert.equal(calls, 3);
  assert.ok(first.data.friends.every(person => person.avatar === ''));
  assert.equal(JSON.stringify(first.data).includes('test-only'), false);
  await invoke(handler); assert.equal(calls, 3);
});

test('空好友列表、限流和连接失败都有明确结果且不泄漏密钥', async () => {
  const empty = createFriendsHandler({ key: 'test-only', fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ friendslist: { friends: [] } }) }) });
  assert.deepEqual((await invoke(empty)).data.friends, []);
  for (let i = 0; i < 29; i++) await invoke(empty);
  assert.equal((await invoke(empty)).status, 429);
  const broken = createFriendsHandler({ key: 'SECRET', fetchImpl: async () => { throw new Error('request key=SECRET'); } });
  const result = await invoke(broken);
  assert.equal(result.status, 502); assert.ok(!JSON.stringify(result).includes('SECRET'));
});

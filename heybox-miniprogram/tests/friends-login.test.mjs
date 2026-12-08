import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import account from '../src/generated/account.js';
const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
function pageContext() {
  const nodes = new Map();
  const $ = id => {
    if (!nodes.has(id)) nodes.set(id, { value: '', hidden: true, textContent: '', attributes: {}, setAttribute(name, value) { this.attributes[name] = value; }, removeAttribute() {}, focus() {} });
    return nodes.get(id);
  };
  const steam = { owner: '', friends: [], selected: new Set() };
  const state = { busy: false };
  const calls = [];
  const context = vm.createContext({ $, steam, state, account, friendsEpoch: 0, friendsEndpoint: '/friends',
    busy(value) { state.busy = value; }, errorText: error => error.message,
    hbSDK: { user: { getInfo() { throw new Error('Must not read host account'); } }, network: {} },
    async readUserFriends(getInfo, request, endpoint, owner) { calls.push(owner); if (context.failure) throw context.failure; return { owner, friends: [] }; },
    showFriends(result) { steam.owner = result.owner; $('#friend-results').hidden = false; },
  });
  vm.runInContext(source.slice(source.indexOf('function updateQueryHint()'), source.indexOf("$('#query-roster').onclick")), context);
  vm.runInContext(source.slice(source.indexOf('async function loadFriends()'), source.indexOf('function resetReport(')), context);
  return { $, steam, state, calls, context };
}
test('输入数字 ID 后才请求好友；非法 ID 不请求；失败可重试', async () => {
  const { $, calls, context, state } = pageContext();
  assert.equal(calls.length, 0);
  for (const input of ['', 'abc', '0', '99999999999999999999']) {
    $('#owner-account').value = input; await context.loadFriends();
    assert.ok($('#owner-error').textContent);
  }
  assert.equal(calls.length, 0);
  $('#owner-account').value = '12345';
  context.failure = new Error('内部 endpoint 请求失败: HTTP 500');
  await context.loadFriends();
  assert.equal($('#friend-status').textContent, '好友服务暂时不可用，请稍后重试。');
  assert.equal(state.busy, false);
  context.failure = null; await context.loadFriends();
  assert.equal($('#friend-results').hidden, false);
  assert.deepEqual(calls, ['12345', '12345']);
});
test('选择与取消好友切换主按钮；更换 ID 清空旧好友与授权', () => {
  const { $, steam, context } = pageContext();
  context.updateQueryHint(); assert.equal($('#generate span').textContent, '查询好友列表');
  assert.equal($('#step-account').attributes['aria-current'], 'step');
  steam.owner = '12345'; steam.selected.add('54321');
  context.updateQueryHint(); assert.equal($('#generate span').textContent, '查看开黑档案');
  assert.equal($('#step-ready').attributes['aria-current'], 'step');
  assert.equal($('.consent').hidden, false);
  steam.selected.clear(); context.updateQueryHint();
  assert.equal($('#generate span').textContent, '查询好友列表');
  assert.equal($('#step-friends').attributes['aria-current'], 'step');
  steam.selected.add('54321'); $('#consent').checked = true;
  $('#owner-account').oninput();
  assert.equal(steam.owner, ''); assert.equal(steam.selected.size, 0);
  assert.equal($('#friend-results').hidden, true); assert.equal($('#consent').checked, false);
  assert.equal($('#query-shell').attributes['data-step'], 'account');
});
test('正在请求时更换 ID，丢弃旧请求结果', async () => {
  const { $, context, steam } = pageContext();
  let resolve;
  context.readUserFriends = () => new Promise(done => { resolve = done; });
  $('#owner-account').value = '12345';
  const pending = context.loadFriends();
  $('#owner-account').oninput();
  resolve({ owner: '12345', friends: [] }); await pending;
  assert.equal(steam.owner, ''); assert.equal($('#friend-results').hidden, true);
});
test('顶部安全区包含宿主导航，读取失败保留 CSS 降级', async () => {
  const values = new Map();
  const context = vm.createContext({ innerHeight: 844, window: {},
    document: { documentElement: { classList: { toggle() {} }, style: { setProperty(k, v) { values.set(k, v); } } } },
    hbSDK: { viewport: { async getWindowInfo() { return { safeArea: { top: 24, bottom: 824 }, statusBarHeight: 88, screenTop: 88, windowHeight: 844 }; } } },
  });
  vm.runInContext(source.slice(source.indexOf('async function applySafeArea()'), source.indexOf('\napplySafeArea();')), context);
  await context.applySafeArea();
  assert.equal(values.get('--app-safe-top'), '88px'); assert.equal(values.get('--app-safe-bottom'), '20px');
  context.hbSDK.viewport.getWindowInfo = async () => { throw new Error('not ready'); };
  await context.applySafeArea(); assert.equal(values.get('--app-safe-top'), '88px');
});

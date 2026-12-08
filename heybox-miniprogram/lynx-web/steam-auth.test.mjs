import test from 'node:test';
import assert from 'node:assert/strict';
import { createSteamAuth } from './steam-auth.js';
const origin = 'http://localhost:5195', prefix = '/api/auth/steam', id = '76561197960265729';
function fixture({ authenticated = true } = {}) {
  let clock = 1000, verifies = 0, received;
  const handler = createSteamAuth({ now: () => clock, friends: (_req, res, owner) => { received = owner; res.end('{}'); return true; }, createParty: (callback, realm) => ({
    authenticate(provider, immediate, cb) { assert.equal(provider, 'https://steamcommunity.com/openid'); assert.equal(realm, origin + '/'); assert.equal(immediate, false); cb(null, 'https://steamcommunity.com/openid/login?openid.return_to=' + encodeURIComponent(callback)); },
    verifyAssertion(url, cb) { verifies++; cb(null, { authenticated, claimedIdentifier: new URL(url).searchParams.get('openid.claimed_id') }); }
  }) });
  async function request(path, { cookie = '', method = 'GET', from } = {}) {
    const res = { headers: {}, status: 200, setHeader(k,v) { this.headers[k]=v; }, writeHead(code,headers) { this.status=code;Object.assign(this.headers,headers); }, end(body='') { this.body=body; } };
    await handler({ url:path, method, headers:{ host:'localhost:5195', cookie, ...(from ? {origin:from} : {}) } },res,new URL(path,origin)); return res;
  }
  const getCookie = (res,name) => res.headers['set-cookie'].find(value=>value.startsWith(name+'=')).split(';')[0];
  async function begin() {
    const start=await request(prefix); assert.equal(start.status,302);
    const callback=new URL(new URL(start.headers.location).searchParams.get('openid.return_to'));
    callback.searchParams.set('openid.ns','http://specs.openid.net/auth/2.0');
    callback.searchParams.set('openid.mode','id_res');
    callback.searchParams.set('openid.op_endpoint','https://steamcommunity.com/openid/login');
    callback.searchParams.set('openid.return_to',callback.href.split('&openid.')[0]);
    callback.searchParams.set('openid.claimed_id','https://steamcommunity.com/openid/id/'+id);
    callback.searchParams.set('openid.identity','https://steamcommunity.com/openid/id/'+id);
    callback.searchParams.set('openid.response_nonce','2026-11-11T00:00:00Znonce');
    callback.searchParams.set('openid.assoc_handle','handle');
    callback.searchParams.set('openid.signed','op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle');
    callback.searchParams.set('openid.sig','test-signature');
    return {callback,cookie:getCookie(start,'steam_login')};
  }
  return {request,begin,getCookie,advance:ms=>{clock+=ms;},verifies:()=>verifies,received:()=>received};
}

test('登录会话仅在已验证回调后建立，好友 owner 取自会话，退出后失效', async()=>{
 const f=fixture();assert.equal(JSON.parse((await f.request(prefix+'/session')).body).steamId,null);
 assert.equal((await f.request(prefix+'/friends')).status,401);
 const flow=await f.begin();const result=await f.request(flow.callback.pathname+flow.callback.search,{cookie:flow.cookie});
 assert.equal(result.headers.location,'/');assert.equal(f.verifies(),1);
 const cookie=f.getCookie(result,'steam_session');assert.match(result.headers['set-cookie'][1],/HttpOnly; SameSite=Lax/);
 assert.equal(JSON.parse((await f.request(prefix+'/session',{cookie})).body).steamId,id);
 assert.equal((await f.request(prefix+'/friends?steamId=76561197960265730',{cookie})).status,400);
 await f.request(prefix+'/friends',{cookie});assert.equal(f.received(),id);
 assert.equal((await f.request(prefix+'/logout',{cookie,method:'POST',from:'https://evil.example'})).status,403);
 assert.equal((await f.request(prefix+'/logout',{cookie,method:'POST',from:origin})).status,200);
 assert.equal((await f.request(prefix+'/friends',{cookie})).status,401);
});

test('缺少浏览器 state cookie、重复回调、错误签名与超时流程不能建立会话', async()=>{
 const f=fixture();const flow=await f.begin();const path=flow.callback.pathname+flow.callback.search;
 assert.match((await f.request(path)).headers.location,/failed/);assert.equal(f.verifies(),0);
 const success=await f.request(path,{cookie:flow.cookie});assert.equal(success.headers.location,'/');
 assert.match((await f.request(path,{cookie:flow.cookie})).headers.location,/failed/);assert.equal(f.verifies(),1);
 const bad=fixture({authenticated:false}), badFlow=await bad.begin();
 assert.match((await bad.request(badFlow.callback.pathname+badFlow.callback.search,{cookie:badFlow.cookie})).headers.location,/failed/);
 const expired=await f.begin();f.advance(600001);
 assert.match((await f.request(expired.callback.pathname+expired.callback.search,{cookie:expired.cookie})).headers.location,/failed/);
});

test('只接受固定 Steam 身份、签名字段、回调地址且拒绝重复参数', async()=>{
 for (const change of [u=>u.searchParams.set('openid.claimed_id','https://evil.example/id/'+id),u=>u.searchParams.set('openid.op_endpoint','http://127.0.0.1/'),u=>u.searchParams.set('openid.return_to','https://evil.example/'),u=>u.searchParams.set('openid.signed','identity'),u=>u.searchParams.append('openid.identity','extra')]) {
  const f=fixture(),flow=await f.begin();change(flow.callback);
  assert.match((await f.request(flow.callback.pathname+flow.callback.search,{cookie:flow.cookie})).headers.location,/failed/);assert.equal(f.verifies(),0);
 }
});

test('取消登录不建立会话，已登录会话八小时后到期', async()=>{
 const f=fixture(),flow=await f.begin();flow.callback.searchParams.set('openid.mode','cancel');
 assert.match((await f.request(flow.callback.pathname+flow.callback.search,{cookie:flow.cookie})).headers.location,/cancelled/);assert.equal(f.verifies(),0);
 const next=await f.begin(),result=await f.request(next.callback.pathname+next.callback.search,{cookie:next.cookie});
 const cookie=f.getCookie(result,'steam_session');f.advance(8*60*60*1000+1);
 assert.equal(JSON.parse((await f.request(prefix+'/session',{cookie})).body).steamId,null);
});

test('未配置公网 origin 时拒绝未知 Host，生产 cookie 强制 Secure', async()=>{
 for(const host of ['evil.example','localhost.evil.example','127.0.0.1.evil.example']) {
  const res={writeHead(status){this.status=status;},end(){}};
  await createSteamAuth()({url:prefix,method:'GET',headers:{host}},res,new URL(prefix,'http://'+host));assert.equal(res.status,503);
 }
 const handler=createSteamAuth({origin:'https://archive.example',createParty:()=>({authenticate(_p,_i,cb){cb(null,'https://steamcommunity.com/openid/login');}})});
 const res={writeHead(status,headers){this.status=status;this.headers=headers;},end(){}};
 await handler({url:prefix,method:'GET',headers:{host:'internal:5190'}},res,new URL(prefix,origin));
 assert.equal(res.status,302);assert.match(res.headers['set-cookie'][0],/; Secure$/);
});

test('登录请求限流在下一分钟恢复', async()=>{
 const f=fixture();for(let i=0;i<30;i++)assert.equal((await f.request(prefix)).status,302);
 assert.equal((await f.request(prefix)).status,429);f.advance(60001);assert.equal((await f.request(prefix)).status,302);
});

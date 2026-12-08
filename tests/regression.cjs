'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),http=require('http');
const root=path.resolve(__dirname,'..');
const webBuilt=fs.existsSync(path.join(root,'heybox-miniprogram/dist-web/index.html'));
process.env.CACHE_DIR=path.join(__dirname,'.test-cache-'+process.pid);
const results=[];
async function test(name,fn){try{await fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',error:e.message});}}
const accounts=require('../server/accounts');
const ids=require('../wechat-miniprogram/miniprogram/utils/ids');
const stats=require('../wechat-miniprogram/miniprogram/utils/report');
const builders=[require('../work/build_dota_report'),require('../wechat-miniprogram/cloudfunctions/dotaReport/build-data')];
const pair=['123456','234567'];
const row=(id,slot,win=true)=>({match_id:id,player_slot:slot,hero_id:1,start_time:1700000000+id*10000,duration:1800,radiant_win:win,party_size:2});
const bundles={123456:{profile:{profile:{personaname:'Alpha'}},matches:[row(1,0),row(2,0,false),row(3,0),{match_id:4}]},234567:{profile:{profile:{personaname:'Beta'}},matches:[row(1,1),row(2,1,false),row(3,128),{match_id:4}]}};
function request(port,url){return new Promise((resolve,reject)=>http.get({host:'127.0.0.1',port,path:url},r=>{let body='';r.setEncoding('utf8');r.on('data',d=>body+=d);r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,body}));}).on('error',reject));}
(async()=>{
await test('JavaScript syntax and JSON parse',()=>{let count=0;function walk(dir){for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.isDirectory()){if(!['assets','node_modules','miniprogram_npm'].includes(f.name))walk(p);}else if(/\.js$/.test(p)){new vm.Script(fs.readFileSync(p,'utf8'),{filename:p});count++;}else if(/\.json$/.test(p)){JSON.parse(fs.readFileSync(p,'utf8'));count++;}}}for(const d of ['server','wechat-miniprogram'])walk(path.join(root,d));new vm.Script(fs.readFileSync(path.join(root,'work/build_dota_report.js'),'utf8'));results.push({name:'Parsed files',count});});
await test('Account ID / Steam64 / URL normalization',()=>{assert.equal(accounts.toAccountId('123456'),'123456');assert.equal(accounts.toAccountId('76561197960389184'),'123456');assert.equal(accounts.toAccountId('https://www.opendota.com/players/123456'),'123456');assert.throws(()=>accounts.normalizeAccountIds(['123456','76561197960389184']));assert.throws(()=>accounts.normalizeAccountIds(['123456']));assert.throws(()=>accounts.toAccountId('4294967296'));});
await test('Reject negative account ID',()=>assert.throws(()=>accounts.toAccountId('-123456')));
await test('Reject overlong numeric ID',()=>assert.throws(()=>accounts.toAccountId('100000000000000000000123456')));
await test('Miniapp rejects malformed text',()=>assert.equal(ids.validateInputs(['abc123456xyz','234567']).ok,false));
await test('Miniapp detects equivalent duplicate IDs',()=>assert.equal(ids.validateInputs(['123456','76561197960389184']).ok,false));
await test('All three account parsers agree on formats and numeric boundaries',()=>{
 const cloudFile=path.join(root,'wechat-miniprogram/cloudfunctions/dotaReport/index.js');
 const localRequire=require('module').createRequire(cloudFile);
 const context={require:name=>name==='wx-server-sdk'?{init(){},DYNAMIC_CURRENT_ENV:'test'}:localRequire(name),exports:{},process:{env:{}},__dirname:path.dirname(cloudFile),console};
 vm.runInNewContext(fs.readFileSync(cloudFile,'utf8')+'\nexports.parseAccount = toAccountId;',context);
 const valid=[['1','1'],['000123456','123456'],['4294967295','4294967295'],['76561197960265729','1'],['76561202255233023','4294967295'],[' https://steamcommunity.com/profiles/76561197960389184/?x=1#test ','123456'],['www.opendota.com/players/123456/','123456']];
 const invalid=['','0','-123456','+123456','1.23456','abc123456xyz','abc123456','100000000000000000000123456','4294967296','76561197960265728','76561202255233024','https://example.com/123456','https://opendota.com/players/-123456','https://steamcommunity.com.evil/profiles/123456'];
 for(const parse of [accounts.toAccountId,ids.toAccountId,context.exports.parseAccount]){
  for(const [input,expected] of valid)assert.equal(parse(input),expected,input);
  for(const input of invalid)assert.throws(()=>parse(input),undefined,input);
  for(let i=1;i<80;i++){const n=BigInt(i)*54367891n%4294967295n+1n;assert.equal(parse(String(76561197960265728n+n)),String(n));}
 }
 assert.deepEqual(ids.validateInputs(['76561197960389184','234567']).values,pair);
 assert.equal(ids.validateInputs(['https://opendota.com/players/123456','123456']).ok,false);
});
for(const [i,b] of builders.entries()){
 await test((i?'Cloud':'Desktop')+' data cleaning and team statistics',()=>{const data=b.buildData({ids:pair,bundles,heroesRaw:{},officialHeroNames:{}});const s=stats.buildStats(data,pair);assert.equal(s.games,2);assert.equal(s.wins,1);assert.equal(s.losses,1);assert.equal(s.conflicts,1);assert.equal(s.seconds,3600);assert.equal(s.partyKnown,2);assert.equal(data.meta.invalid_rows_excluded,2);assert.equal(s.years.reduce((a,v)=>a+v.games,0),2);});
 await test((i?'Cloud':'Desktop')+' empty history',()=>{const data=b.buildData({ids:pair,bundles:Object.fromEntries(pair.map(id=>[id,{profile:{},matches:[]}]))});const s=stats.buildStats(data,pair);assert.equal(s.games,0);assert.equal(s.winrateText,'—');});
}
await test('Local fixture all member combinations',()=>{const data=require('./fixtures/sample-data');let count=0;for(let mask=0;mask<1<<data.ids.length;mask++){const selected=data.ids.filter((_,i)=>mask>>i&1);if(selected.length<2)continue;const s=stats.buildStats(data,selected);assert.equal(s.wins+s.losses,s.games);assert.equal(s.present,s.games+s.conflicts);assert.equal(s.years.reduce((a,v)=>a+v.games,0),s.games);count++;}assert.ok(count);});
await test('Miniapp page routes and companion files',()=>{const dir=path.join(root,'wechat-miniprogram/miniprogram');for(const p of JSON.parse(fs.readFileSync(path.join(dir,'app.json'))).pages)for(const ext of ['js','json','wxml','wxss'])assert.ok(fs.existsSync(path.join(dir,p+'.'+ext)),p+'.'+ext);});
await test('Miniapp homepage add/remove and online success/error (mock wx)',async()=>{
let page,navigation='',mode='success';const app={globalData:{cloudReady:true}};
global.Page=p=>page=p;global.getApp=()=>app;global.wx={navigateTo:p=>navigation=p.url,showLoading(){},hideLoading(){},cloud:{callFunction:async()=>mode==='success'?{result:{code:0,data:{ids:pair}}}:{result:{code:-1,message:'HTTP 429'}}}};
require('../wechat-miniprogram/miniprogram/pages/index/index');page.data=structuredClone(page.data);page.setData=p=>Object.assign(page.data,p);page.onLoad();assert.equal(page.data.cloudReady,true);
for(let i=0;i<8;i++)page.addPlayer();assert.equal(page.data.players.length,5);for(let i=0;i<8;i++)page.removePlayer({currentTarget:{dataset:{index:0}}});assert.equal(page.data.players.length,2);
assert.equal(typeof page.loadSample,'undefined');
page.data.players=pair.map(value=>({value}));page.submit();await new Promise(r=>setImmediate(r));assert.match(navigation,/source=online/);assert.equal(page.data.loading,false);
mode='failure';page.submit();await new Promise(r=>setImmediate(r));assert.equal(page.data.loading,false);assert.equal(page.data.statusType,'error');assert.match(page.data.status,/查得太频繁/);
delete global.Page;delete global.getApp;delete global.wx;
});
let calls=0;global.fetch=async url=>{calls++;const u=new URL(url),id=u.pathname.match(/players\/(\d+)/)[1];return {ok:true,status:200,json:async()=>u.pathname.endsWith('/matches')?bundles[id].matches:bundles[id].profile};};
const server=require('../server/index').createServer();await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const port=server.address().port;
try{
await test('HTTP home health 404 and current input boundary',async()=>{assert.equal((await request(port,'/')).status,200);assert.equal(JSON.parse((await request(port,'/api/health')).body).ok,true);assert.equal((await request(port,'/missing')).status,404);assert.equal((await request(port,'/report?ids=123456')).status,webBuilt?200:400);assert.equal((await request(port,'/api/dota-report')).status,405);});
await test('Report links serve the shared Heybox app or the unbuilt legacy fallback',async()=>{const r=await request(port,'/report?ids='+pair.join(','));assert.equal(r.status,200);if(webBuilt){assert.match(r.body,/<title>遗迹数计<\/title>/);assert.ok(r.body.includes('id="result"'));assert.equal(calls,0);}else{assert.ok(r.body.includes('Alpha'));assert.ok(r.body.includes('Beta'));assert.equal(calls,4);const scripts=[...r.body.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];for(const script of scripts)if(!script[0].includes('application/json'))new vm.Script(script[1]);}});
await test('Old export links enter the current app; unbuilt fallback preserves HTML downloads',async()=>{const before=calls,r=await request(port,'/export?ids='+pair.join(','));assert.equal(r.status,200);if(webBuilt){assert.match(r.body,/<title>遗迹数计<\/title>/);assert.equal(r.headers['content-disposition'],undefined);}else assert.match(r.headers['content-disposition'],/attachment/);assert.equal(calls,before);});
await test('Opening an old refresh link does not bypass browser consent',async()=>{const before=calls;assert.equal((await request(port,'/report?ids='+pair.join(',')+'&refresh=1')).status,200);assert.equal(calls-before,webBuilt?0:4);});
}finally{await new Promise(r=>server.close(r));fs.rmSync(process.env.CACHE_DIR,{recursive:true,force:true});}
const summary={environment:process.version+' '+process.platform,upstream:'mocked; no live API or cloud deployment calls',results,passed:results.filter(r=>r.status==='PASS').length,failed:results.filter(r=>r.status==='FAIL').length};fs.writeFileSync(path.join(__dirname,'results.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));process.exitCode=summary.failed?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});

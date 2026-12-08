import automator from 'miniprogram-automator';
const deadline = Date.now() + 40000;
let attempt = 0;
while (Date.now() < deadline) {
  attempt++;
  try {
    const mp = await Promise.race([
      automator.connect({ wsEndpoint: 'ws://127.0.0.1:9410' }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3000)),
    ]);
    const page = await mp.currentPage();
    const info = await mp.systemInfo();
    console.log('第', attempt, '次连接成功；页面', page && page.path, '；SDK', info.SDKVersion, '；theme', info.theme);
    await mp.disconnect();
    process.exit(0);
  } catch (e) {
    if (attempt % 3 === 0) console.log('第', attempt, '次失败：', String(e.message).slice(0, 60));
  }
  await new Promise((r) => setTimeout(r, 2000));
}
console.log('40 秒内未连上');
process.exit(1);

import automator from 'miniprogram-automator';
for (let port = 9420; port <= 9435; port++) {
  try {
    const mp = await Promise.race([
      automator.connect({ wsEndpoint: `ws://127.0.0.1:${port}` }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2500)),
    ]);
    const page = await mp.currentPage();
    const info = await mp.systemInfo();
    console.log('端口', port, '已连接；页面', page && page.path, '；SDK', info.SDKVersion);
    await mp.disconnect();
    process.exit(0);
  } catch { /* 下一个端口 */ }
}
console.log('未找到可连接的自动化端口');
process.exit(1);

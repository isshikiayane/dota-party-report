import automator from 'miniprogram-automator';
try {
  const mp = await automator.connect({ wsEndpoint: 'ws://127.0.0.1:9410' });
  const page = await mp.currentPage();
  const info = await mp.systemInfo();
  console.log('已连接；页面', page && page.path, '；SDK', info.SDKVersion, '；theme', info.theme);
  await mp.disconnect();
} catch (e) {
  console.log('连接失败：', String(e.message).slice(0, 120));
  process.exit(1);
}

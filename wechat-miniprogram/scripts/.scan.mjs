import net from 'node:net';
const open = [];
await Promise.all(Array.from({ length: 101 }, (_, i) => 9400 + i).map((port) => new Promise((res) => {
  const s = net.connect({ host: '127.0.0.1', port });
  const done = (ok) => { s.destroy(); if (ok) open.push(port); res(); };
  s.setTimeout(400);
  s.on('connect', () => done(true));
  s.on('timeout', () => done(false));
  s.on('error', () => done(false));
})));
console.log('开放端口:', open.length ? open.join(', ') : '无');

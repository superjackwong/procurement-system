/* 登录后页面截图（无头 Chrome + CDP 简化版：通过 URL 注入令牌）
   用法：node server/tools/shot.js <输出.png> [页面] */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.argv[2] || path.join(__dirname, '..', '..', '.tmp_shot', 'page.png');
const PAGE = process.argv[3] || 'dashboard';
/* 可选：第 4 个参数指定登录账号，默认 admin；第 5 个参数指定进入的页面（用于录入页截图） */
const USER = process.argv[4] || 'admin';
const EDITOR = process.argv[5] || '';
const BASE = 'http://192.168.101.103:8888';
const PORT = 9333;

function post(pathname, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port: PORT, path: pathname, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } }, (res) => {
      let s = ''; res.on('data', (c) => s += c); res.on('end', () => { try { resolve(JSON.parse(s)); } catch (e) { resolve(s); } });
    });
    req.on('error', reject); req.write(data); req.end();
  });
}
function get(pathname) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: PORT, path: pathname }, (res) => {
      let s = ''; res.on('data', (c) => s += c); res.on('end', () => { try { resolve(JSON.parse(s)); } catch (e) { resolve(s); } });
    }).on('error', reject);
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const login = await fetch(BASE + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: USER, password: USER === 'admin' ? 'admin' : '123456' })
  }).then((r) => r.json());
  if (login.code !== 0) throw new Error('登录失败：' + login.message);
  const token = login.data.token;

  const profile = path.join(require('os').tmpdir(), 'chrome-shot-' + Date.now());
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--window-size=1440,900',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: 'ignore' });

  let targets = null;
  for (let i = 0; i < 40; i++) {
    await sleep(400);
    try { targets = await get('/json/list'); if (Array.isArray(targets) && targets.length) break; } catch (e) {}
  }
  if (!targets) { chrome.kill(); throw new Error('Chrome 未就绪'); }
  const page = targets.find((t) => t.type === 'page') || targets[0];

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pending = {};
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending[m.id]) { pending[m.id](m.result || m); delete pending[m.id]; }
  };
  await new Promise((r) => { ws.onopen = r; });
  const send = (method, params) => new Promise((r) => { const i = ++id; pending[i] = r; ws.send(JSON.stringify({ id: i, method, params: params || {} })); });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: BASE + '/' });
  await sleep(2500);
  await send('Runtime.evaluate', { expression: `localStorage.setItem('procure_token','${token}');location.href='${BASE}/';` });
  await sleep(3500);
  await send('Runtime.evaluate', { expression: `if(window.chooseCompany) chooseCompany('cmp1');` });
  await sleep(2000);
  await send('Runtime.evaluate', { expression: `if(window.navigate) navigate('${PAGE}');` });
  await sleep(1800);
  if (EDITOR) {
    await send('Runtime.evaluate', { expression: `if(window.openEditor) openEditor(null);` });
    await sleep(2200);
  }
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
  console.log('截图已保存：' + OUT);
  ws.close(); chrome.kill();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

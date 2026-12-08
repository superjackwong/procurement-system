/* 截图「新增采购单」在线表格录入页
   用法：node server/tools/shot-editor.js */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://192.168.101.103:8888';
const PORT = 9335;
const OUT = path.join(__dirname, '..', '..', '.tmp_shot', 'editor.png');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = (p) => new Promise((res, rej) => {
  http.get({ host: '127.0.0.1', port: PORT, path: p }, (r) => {
    let s = ''; r.on('data', (c) => s += c);
    r.on('end', () => { try { res(JSON.parse(s)); } catch (e) { res(s); } });
  }).on('error', rej);
});

(async () => {
  const login = await fetch(BASE + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin' })
  }).then((r) => r.json());
  if (login.code !== 0) throw new Error(login.message);
  const token = login.data.token;

  const profile = path.join(require('os').tmpdir(), 'chrome-editor-' + Date.now());
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--window-size=1600,1000',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });

  let targets = null;
  for (let i = 0; i < 40; i++) {
    await sleep(400);
    try { targets = await get('/json/list'); if (Array.isArray(targets) && targets.length) break; } catch (e) {}
  }
  if (!targets) { chrome.kill(); throw new Error('Chrome 未就绪'); }
  const page = targets.find((t) => t.type === 'page') || targets[0];

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = {};
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend[m.id]) { pend[m.id](m.result || m); delete pend[m.id]; } };
  await new Promise((r) => { ws.onopen = r; });
  const send = (method, params) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const evalJs = (expression) => send('Runtime.evaluate', { expression });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: BASE + '/' });
  await sleep(2500);
  await evalJs("localStorage.setItem('procure_token','" + token + "');location.href='" + BASE + "/';");
  await sleep(3500);
  await evalJs("if(window.chooseCompany) chooseCompany('cmp1');");
  await sleep(2000);
  await evalJs("if(window.openEditor) openEditor(null);");
  await sleep(2500);

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
  console.log('截图已保存：' + OUT);
  ws.close(); chrome.kill();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

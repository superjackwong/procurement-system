// 创建 GitHub Release 并上传安装包
// 用法：node build/publish-release.js
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const meta = require('./version.json');
const VERSION = meta.version;
const TAG = 'v' + VERSION;
const REPO = 'superjackwong/procurement-system';
const API = 'https://api.github.com';
const TOKEN = process.env.GH_TOKEN || '';

if (!TOKEN) { console.error('缺少 GH_TOKEN'); process.exit(1); }

const ZIP = `ProcureSystem-${TAG}-win-x64.zip`;
const EXE = `ProcureSystem-${TAG}-win-x64.exe`;
const NOTES = path.join(ROOT, 'docs', `RELEASE-${TAG}.md`);

async function api(url, opts) {
  const res = await fetch(url, Object.assign({
    headers: {
      Authorization: 'Bearer ' + TOKEN,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'procurement-release-script'
    }
  }, opts || {}));
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) { json = { raw: text }; }
  if (!res.ok) throw new Error(url + ' → ' + res.status + ' ' + JSON.stringify(json).slice(0, 400));
  return json;
}

async function upload(uploadUrl, file, attempt) {
  attempt = attempt || 1;
  const name = path.basename(file);
  const stat = fs.statSync(file);
  const url = uploadUrl.replace('{?name,label}', `?name=${encodeURIComponent(name)}`);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + TOKEN,
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(stat.size),
        'User-Agent': 'procurement-release-script'
      },
      body: fs.readFileSync(file)
    });
    const text = await res.text();
    if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + text.slice(0, 300));
    const json = JSON.parse(text);
    console.log('  已上传 ' + name + '（' + (stat.size / 1024 / 1024).toFixed(1) + ' MB）');
    return json;
  } catch (e) {
    if (attempt >= 5) throw new Error('上传 ' + name + ' 失败（已重试 5 次）：' + e.message);
    const wait = attempt * 3000;
    console.log('  第 ' + attempt + ' 次上传失败（' + e.message.slice(0, 80) + '），' + (wait / 1000) + ' 秒后重试…');
    await new Promise((r) => setTimeout(r, wait));
    return upload(uploadUrl, file, attempt + 1);
  }
}

(async () => {
  console.log('\n  发布 ' + TAG + ' 到 ' + REPO + '\n');
  const body = fs.readFileSync(NOTES, 'utf8');

  // 若已存在同名 Release 则复用，否则新建
  let release = null;
  try {
    release = await api(`${API}/repos/${REPO}/releases/tags/${TAG}`);
    console.log('  已存在 Release ' + TAG + '，更新说明');
    release = await api(`${API}/repos/${REPO}/releases/${release.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name: TAG + ' · 首个正式版', body, draft: false, prerelease: false })
    });
  } catch (e) {
    if (!/404/.test(e.message)) throw e;
    release = await api(`${API}/repos/${REPO}/releases`, {
      method: 'POST',
      body: JSON.stringify({
        tag_name: TAG, target_commitish: 'main', name: TAG + ' · 首个正式版',
        body, draft: false, prerelease: false
      })
    });
    console.log('  已创建 Release ' + TAG);
  }

  // 上传资产（同名先删）
  const existing = release.assets || [];
  for (const asset of existing) {
    await api(`${API}/repos/${REPO}/releases/assets/${asset.id}`, { method: 'DELETE' });
    console.log('  已移除旧资产 ' + asset.name);
  }
  for (const f of [path.join(ROOT, 'dist', ZIP), path.join(ROOT, 'dist', EXE)]) {
    if (!fs.existsSync(f)) { console.warn('  跳过（不存在）：' + f); continue; }
    await upload(release.upload_url, f);
  }

  console.log('\n  完成：' + release.html_url + '\n');
})().catch((e) => { console.error('\n  失败：' + e.message + '\n'); process.exit(1); });

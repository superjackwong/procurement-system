/* 构建 Windows 单文件可执行程序（Node.js SEA）
   用法：node build/build-exe.js
   产物：dist/ProcureSystem-v<version>-win-x64.exe

   原理：以 node.exe 副本为载体，把「前端资源 + 服务端模块 + 种子数据」
   以 base64 资源表写进 SEA 入口脚本，再用 postject 注入 blob。 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const TMP = path.join(ROOT, '.tmp_sea');
const meta = require('./version.json');
const VERSION = meta.version;
const FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';

const log = (m) => console.log('  ' + m);
const sh = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit', cwd: ROOT });

/* ---------- 1. 资源清单 ---------- */
function collectAssets() {
  const assets = [];
  const publicDir = path.join(ROOT, 'public');
  fs.readdirSync(publicDir).forEach((name) => {
    const f = path.join(publicDir, name);
    if (fs.statSync(f).isFile()) assets.push({ key: 'public/' + name, file: f });
  });
  ['db.js', 'rules.js', 'index.js'].forEach((name) => {
    assets.push({ key: 'server/' + name, file: path.join(ROOT, 'server', name) });
  });
  assets.push({ key: 'seed.json', file: path.join(ROOT, 'server', 'data', 'seed.json') });
  return assets;
}

/* ---------- 2. 生成 SEA 入口 ---------- */
function buildBoot(assets) {
  const table = {};
  let totalBytes = 0;
  assets.forEach((a) => {
    const buf = fs.readFileSync(a.file);
    totalBytes += buf.length;
    table[a.key] = buf.toString('base64');
  });

  const manifest = {
    version: VERSION,
    buildDate: meta.buildDate,
    public: assets.filter((a) => a.key.startsWith('public/')).map((a) => a.key.slice(7)),
    server: assets.filter((a) => a.key.startsWith('server/')).map((a) => a.key.slice(7))
  };

  const entry = fs.readFileSync(path.join(__dirname, 'sea-entry.js'), 'utf8');
  const boot = entry
    .replace('const EMBEDDED = {};', 'const EMBEDDED = ' + JSON.stringify(table) + ';')
    .replace('const MANIFEST = {};', 'const MANIFEST = ' + JSON.stringify(manifest) + ';');

  if (boot === entry) throw new Error('SEA 入口占位符替换失败');
  return { boot, manifest, totalBytes, count: assets.length };
}

/* ---------- 3. 主流程 ---------- */
function main() {
  console.log('\n  构建 采购录入管理系统 v' + VERSION + '（Windows 单文件）\n');

  fs.rmSync(TMP, { recursive: true, force: true });
  fs.mkdirSync(TMP, { recursive: true });
  fs.mkdirSync(DIST, { recursive: true });

  const assets = collectAssets();
  const built = buildBoot(assets);
  log('内联资源：' + built.count + ' 项，原始 ' + (built.totalBytes / 1024).toFixed(0) + ' KB');
  log('前端 ' + built.manifest.public.length + ' 个 / 服务端 ' + built.manifest.server.length + ' 个模块');

  const bootPath = path.join(TMP, 'boot.js');
  const blobPath = path.join(TMP, 'boot.blob');
  fs.writeFileSync(bootPath, built.boot);
  log('已生成入口脚本');

  const seaConfig = {
    main: bootPath,
    output: blobPath,
    disableExperimentalSEAWarning: true,
    useSnapshot: false,
    useCodeCache: false
  };
  const configPath = path.join(TMP, 'sea-config.json');
  fs.writeFileSync(configPath, JSON.stringify(seaConfig, null, 2));
  sh(process.execPath, ['--experimental-sea-config', configPath]);
  log('已生成 SEA blob（' + (fs.statSync(blobPath).size / 1024 / 1024).toFixed(1) + ' MB）');

  const exeName = 'ProcureSystem-v' + VERSION + '-win-x64.exe';
  const exePath = path.join(DIST, exeName);
  fs.copyFileSync(process.execPath, exePath);
  log('已复制 Node 运行时 ' + process.version);

  const postject = path.join(ROOT, '.tmp_exe', 'node_modules', 'postject', 'dist', 'cli.js');
  sh(process.execPath, [postject, exePath, 'NODE_SEA_BLOB', blobPath, '--sentinel-fuse', FUSE]);
  log('已注入资源并固化');

  const size = (fs.statSync(exePath).size / 1024 / 1024).toFixed(1);
  console.log('\n  构建完成：dist\\' + exeName + '（' + size + ' MB）\n');
}

main();

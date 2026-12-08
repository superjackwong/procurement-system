/* 采购录入管理系统 · 单文件可执行（SEA）入口
   - 前端资源、服务端模块与种子数据以 base64 资源表内嵌进 exe
   - 运行时释放到用户数据目录（SQLite WAL 需要可写目录，不能放在只读快照里）
   - 端口被占用时自动顺延，用户重复双击也不会报错 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const EMBEDDED = {}; /* 构建时由 build-exe.js 替换为真实资源表 */
const MANIFEST = {}; /* 构建时由 build-exe.js 替换为资源清单 */

/* ---------- 1. 数据目录 ---------- */
function resolveDataDir() {
  const candidates = [];
  if (process.env.PROCURE_HOME) candidates.push(process.env.PROCURE_HOME);
  if (process.env.LOCALAPPDATA) candidates.push(path.join(process.env.LOCALAPPDATA, 'ProcureSystem'));
  candidates.push(path.join(path.dirname(process.execPath), 'data'));
  candidates.push(path.join(os.tmpdir(), 'ProcureSystem'));
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch (e) { /* 尝试下一个 */ }
  }
  throw new Error('找不到可写的数据目录，请用 PROCURE_HOME 环境变量指定');
}

const dataDir = resolveDataDir();
const runDir = path.join(dataDir, 'runtime');
const publicDir = path.join(dataDir, 'public');
const dbFile = process.env.PROCURE_DB || path.join(dataDir, 'procure.db');

/* ---------- 2. 释放嵌入资源 ---------- */
function sameContent(file, buf) {
  try { return fs.readFileSync(file).equals(buf); } catch (e) { return false; }
}
function put(file, buf) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!sameContent(file, buf)) fs.writeFileSync(file, buf);
}

function asset(key) {
  const raw = EMBEDDED[key];
  if (!raw) throw new Error('缺少内嵌资源：' + key);
  return Buffer.from(raw, 'base64');
}

fs.mkdirSync(runDir, { recursive: true });
(MANIFEST.public || []).forEach((name) => put(path.join(publicDir, name), asset('public/' + name)));
(MANIFEST.server || []).forEach((name) => put(path.join(runDir, name), asset('server/' + name)));

/* 种子数据只在首次写入；之后一律以数据库为准 */
const seedDir = path.join(dataDir, 'seed');
const seedFile = path.join(seedDir, 'seed.json');
if (!fs.existsSync(seedFile)) {
  fs.mkdirSync(seedDir, { recursive: true });
  fs.writeFileSync(seedFile, asset('seed.json'));
}

/* ---------- 3. 环境变量 ---------- */
process.env.PROCURE_PUBLIC = publicDir;
process.env.PROCURE_DB = dbFile;
process.env.PROCURE_SEED = seedFile;
process.env.PROCURE_VERSION = MANIFEST.version || '';

/* ---------- 4. 模块加载器 ----------
   SEA 环境下 require() 只解析内建模块，无法直接加载磁盘上的业务模块。
   这里实现一个最小的 CommonJS 加载器：内建模块走原生 require，
   其余命中内嵌资源表的走 vm 编译，保证 server/*.js 之间可以互相 require。 */
const vm = require('vm');
const Module = require('module');

const sourceCache = {};
function sourceOf(name) {
  if (sourceCache[name]) return sourceCache[name];
  const raw = EMBEDDED['server/' + name];
  if (raw) {
    const code = Buffer.from(raw, 'base64').toString('utf8').replace(/^\uFEFF/, '');
    return (sourceCache[name] = code);
  }
  const onDisk = path.join(runDir, name);
  return (sourceCache[name] = fs.readFileSync(onDisk, 'utf8'));
}

function loadModule(name) {
  const file = name.endsWith('.js') ? name : name + '.js';
  const mod = new Module(file, null);
  mod.filename = path.join(runDir, file);
  mod.paths = [runDir].concat(Module._nodeModulePaths(runDir));

  const wrapper = vm.runInThisContext(
    '(function (exports, require, module, __filename, __dirname) {' + sourceOf(file) + '\n})',
    { filename: mod.filename }
  );

  const localRequire = (spec) => {
    if (Module.isBuiltin ? Module.isBuiltin(spec) : spec.startsWith('node:')) return require(spec);
    if (spec.startsWith('./') || spec.startsWith('../')) {
      return loadModule(spec.replace(/^\.\//, '').replace(/\.js$/, '') + '.js');
    }
    return require(spec);
  };

  wrapper.call(mod.exports, mod.exports, localRequire, mod, mod.filename, path.dirname(mod.filename));
  mod.loaded = true;
  return mod.exports;
}

/* ---------- 5. 启动 ---------- */
const VERSION = MANIFEST.version || '';
console.log('');
console.log('  ======================================================');
console.log('   采购录入管理系统  v' + VERSION + '  ·  单文件版');
console.log('   数据目录：' + dataDir);
console.log('  ======================================================');
console.log('');

try {
  loadModule('index.js');
} catch (e) {
  console.error('');
  console.error('  [启动失败] ' + (e && e.message));
  console.error(e && e.stack);
  console.error('');
  console.error('  可按任意键退出窗口。');
  process.stdin.resume();
  process.stdin.once('data', () => process.exit(1));
}

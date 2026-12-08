/* 从原型 HTML 中提取 seedDB() 演示数据，导出为 server/data/seed.json
   用法：node server/tools/extract-seed.js */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, '采购录入管理系统_高保真原型.html');
const OUT = path.join(ROOT, 'server', 'data', 'seed.json');

const html = fs.readFileSync(SRC, 'utf8');

/* 取出 <script> 中「constants → seedDB/ensureNewFields」这一段纯数据逻辑 */
const start = html.indexOf('/* ---------- constants ---------- */');
const end = html.indexOf('function loadDB(){');
if (start < 0 || end < 0) throw new Error('未找到原型数据段');
let code = html.slice(start, end);

/* 补齐 seedDB 依赖的辅助函数（定义在文件后半段） */
const grab = (name) => {
  const i = html.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('缺少函数 ' + name);
  let depth = 0, j = html.indexOf('{', i), k = j;
  for (; k < html.length; k++) {
    const ch = html[k];
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) { k++; break; } }
  }
  return html.slice(i, k);
};
['logoSvg', 'pad2', 'userByName', 'userById', 'contractByNo'].forEach((n) => { code += '\n' + grab(n); });

const sandbox = { console, JSON, Date, Math, String, Object, Array, parseInt, parseFloat, isNaN };
const vm = require('vm');
vm.createContext(sandbox);
vm.runInContext(code + '\nthis.__seed = seedDB();', sandbox);

const db = sandbox.__seed;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(db, null, 2), 'utf8');

const count = (k) => (Array.isArray(db[k]) ? db[k].length : 0);
console.log('seed.json 已生成：' + OUT);
console.log('公司 ' + count('companies') + ' / 人员 ' + count('users') + ' / 角色 ' + count('roles') +
  ' / 合同 ' + count('contracts') + ' / 采购单 ' + count('orders') + ' / 签名 ' + count('signatures'));

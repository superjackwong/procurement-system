/* 采购录入管理系统 · 数据库层（SQLite / node:sqlite）
   表结构对应 docs/02-数据库设计.md，字段名保持与设计文档一致。 */
'use strict';
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

/* 数据目录可通过 PROCURE_DB 指向任意位置（单文件 exe 版会指向 %LOCALAPPDATA%） */
const DATA_DIR = process.env.PROCURE_DB
  ? path.dirname(process.env.PROCURE_DB)
  : path.join(__dirname, 'data');
const DB_FILE = process.env.PROCURE_DB || path.join(DATA_DIR, 'procure.db');
/* 种子数据位置：可用 PROCURE_SEED 覆盖（exe 版从内嵌资源释放） */
const SEED_FILE = process.env.PROCURE_SEED || path.join(DATA_DIR, 'seed.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode=WAL');
db.exec('PRAGMA foreign_keys=ON');

/* ---------- 密码哈希（scrypt） ---------- */
function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return 'scrypt$' + salt + '$' + hash;
}
function verifyPassword(plain, stored) {
  if (!stored || !stored.startsWith('scrypt$')) return false;
  const [, salt, hash] = stored.split('$');
  const calc = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(calc, 'hex'), Buffer.from(hash, 'hex'));
}

/* ---------- 表结构 ---------- */
function createTables() {
  db.exec(`
  CREATE TABLE IF NOT EXISTS sys_company (
    id TEXT PRIMARY KEY, cn_name TEXT NOT NULL, en_name TEXT, logo TEXT,
    status TEXT NOT NULL DEFAULT '启用', remark TEXT,
    created_at TEXT, updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sys_user (
    id TEXT PRIMARY KEY, emp_no TEXT, username TEXT UNIQUE, password_hash TEXT NOT NULL,
    name TEXT NOT NULL, dept TEXT, title TEXT, phone TEXT, email TEXT,
    dept_manager_id TEXT, status TEXT NOT NULL DEFAULT '启用',
    created_at TEXT, updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sys_role (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT, description TEXT,
    perms_json TEXT NOT NULL DEFAULT '[]', is_system INTEGER NOT NULL DEFAULT 0,
    created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sys_user_role (
    user_id TEXT NOT NULL, role_id TEXT NOT NULL, PRIMARY KEY (user_id, role_id)
  );
  CREATE TABLE IF NOT EXISTS sys_user_company (
    user_id TEXT NOT NULL, company_id TEXT NOT NULL, PRIMARY KEY (user_id, company_id)
  );
  CREATE TABLE IF NOT EXISTS sys_setting (
    setting_key TEXT PRIMARY KEY, setting_val TEXT, updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sys_signature (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, signer_name TEXT NOT NULL,
    data_url TEXT NOT NULL, is_default INTEGER NOT NULL DEFAULT 0, created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sys_session (
    token TEXT PRIMARY KEY, user_id TEXT NOT NULL, company_id TEXT,
    scope TEXT NOT NULL DEFAULT 'company', created_at TEXT, expires_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sys_audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, module TEXT, action TEXT,
    biz_id TEXT, detail TEXT, ip TEXT, created_at TEXT
  );

  CREATE TABLE IF NOT EXISTS biz_contract (
    id TEXT PRIMARY KEY, contract_no TEXT NOT NULL UNIQUE, name TEXT,
    dept TEXT, manager_id TEXT, created_at TEXT, updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS biz_purchase_order (
    id TEXT PRIMARY KEY, doc_no TEXT NOT NULL UNIQUE, version INTEGER NOT NULL DEFAULT 1,
    company_id TEXT, dept TEXT, contract_no TEXT, project TEXT, purpose TEXT,
    urgency TEXT, order_date TEXT, applicant TEXT, applicant_id TEXT,
    status TEXT NOT NULL DEFAULT '草稿', step INTEGER NOT NULL DEFAULT 0,
    dept_signed INTEGER NOT NULL DEFAULT 0, auto_mail INTEGER NOT NULL DEFAULT 0,
    paid_at TEXT, voided INTEGER NOT NULL DEFAULT 0, is_upgrade_record INTEGER NOT NULL DEFAULT 0,
    signatures_json TEXT NOT NULL DEFAULT '{}', approval_assign_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT, updated_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_order_contract ON biz_purchase_order(contract_no, voided, is_upgrade_record);
  CREATE INDEX IF NOT EXISTS idx_order_company ON biz_purchase_order(company_id, status);
  CREATE TABLE IF NOT EXISTS biz_purchase_order_item (
    order_id TEXT NOT NULL, seq_no INTEGER NOT NULL, model TEXT, spec TEXT, vendor TEXT,
    qty TEXT, unit TEXT, delivery TEXT, stock TEXT, total TEXT, price TEXT, remark TEXT,
    status TEXT NOT NULL DEFAULT '未发货', PRIMARY KEY (order_id, seq_no)
  );
  CREATE TABLE IF NOT EXISTS biz_order_sheet (
    order_id TEXT PRIMARY KEY, layout_json TEXT, data_json TEXT, updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS biz_approval_record (
    id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, seq_no INTEGER NOT NULL,
    step TEXT, approver_name TEXT, sign_type TEXT, data_url TEXT,
    remark TEXT, reject_reason TEXT, signed_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_appr_order ON biz_approval_record(order_id, seq_no);
  CREATE TABLE IF NOT EXISTS biz_approval_archive (
    id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, version INTEGER,
    doc_no TEXT, records_json TEXT, archived_at TEXT
  );
  CREATE TABLE IF NOT EXISTS biz_procure_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, seq_no INTEGER NOT NULL,
    action TEXT, status TEXT, from_status TEXT, by_name TEXT, remark TEXT, created_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_procure_order ON biz_procure_log(order_id, seq_no);
  CREATE TABLE IF NOT EXISTS biz_order_version_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, seq_no INTEGER NOT NULL,
    reason TEXT, from_doc TEXT, created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS biz_logistics (
    key TEXT PRIMARY KEY, order_id TEXT NOT NULL, item_idx INTEGER NOT NULL,
    carrier TEXT, tracking_no TEXT, stage INTEGER, latest TEXT, eta TEXT,
    events_json TEXT, updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS biz_history_item (
    id INTEGER PRIMARY KEY AUTOINCREMENT, model TEXT, spec TEXT, vendor TEXT,
    unit TEXT, price TEXT, qty TEXT, updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sys_mail_channel (
    id INTEGER PRIMARY KEY CHECK (id = 1), enabled INTEGER NOT NULL DEFAULT 0,
    provider TEXT, smtp TEXT, port TEXT, secure TEXT, account TEXT, auth_code TEXT,
    sender_name TEXT, remind_subject TEXT, remind_body TEXT, updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sys_mail_template (
    id TEXT PRIMARY KEY, name TEXT, subject TEXT, body TEXT,
    to_json TEXT, cc_json TEXT, created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sys_mail_log (
    id TEXT PRIMARY KEY, mail_type TEXT, order_id TEXT, doc_no TEXT, no TEXT,
    version INTEGER, to_names TEXT, cc_names TEXT, subject TEXT, body TEXT,
    status TEXT, created_at TEXT
  );
  CREATE TABLE IF NOT EXISTS sys_message (
    id TEXT PRIMARY KEY, order_id TEXT, doc_no TEXT, no TEXT, from_name TEXT,
    text TEXT, to_ids_json TEXT, to_names TEXT, msg_type TEXT, is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT
  );
  `);
}

/* ---------- 工具 ---------- */
const now = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' +
    p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
};
const all = (sql, ...args) => db.prepare(sql).all(...args);
const get = (sql, ...args) => db.prepare(sql).get(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);
function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} throw e; }
}
const J = (v, d) => { try { return v ? JSON.parse(v) : d; } catch (_) { return d; } };

/* ---------- 种子导入 ---------- */
function seedIfEmpty() {
  const n = get('SELECT COUNT(*) AS c FROM sys_user').c;
  if (n > 0) return false;
  const seedFile = SEED_FILE;
  if (!fs.existsSync(seedFile)) throw new Error('缺少种子文件：' + seedFile);
  const s = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
  const ts = now();

  tx(() => {
    (s.companies || []).forEach((c) => run(
      `INSERT INTO sys_company(id,cn_name,en_name,logo,status,remark,created_at,updated_at)
       VALUES(?,?,?,?,?,?,?,?)`,
      c.id, c.cnName, c.enName || '', c.logo || '', c.status || '启用', c.remark || '', ts, ts));

    (s.roles || []).forEach((r) => run(
      `INSERT INTO sys_role(id,name,code,description,perms_json,is_system,created_at) VALUES(?,?,?,?,?,?,?)`,
      r.id, r.name, r.code || '', r.desc || '', JSON.stringify(r.perms || []), r.system ? 1 : 0, ts));

    /* 登录账号：工号小写作为用户名；默认密码 123456，管理员 admin/admin */
    (s.users || []).forEach((u) => {
      const isAdmin = (u.roles || []).some((rid) => {
        const r = (s.roles || []).find((x) => x.id === rid);
        return r && r.code === 'ADMIN';
      });
      const username = isAdmin ? 'admin' : String(u.no || u.id).toLowerCase();
      const pwd = isAdmin ? 'admin' : '123456';
      run(`INSERT INTO sys_user(id,emp_no,username,password_hash,name,dept,title,phone,email,
             dept_manager_id,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        u.id, u.no || '', username, hashPassword(pwd), u.name, u.dept || '', u.title || '',
        u.phone || '', u.email || '', u.deptManagerId || '', u.status || '启用', ts, ts);
      (u.roles || []).forEach((rid) => run(
        'INSERT OR IGNORE INTO sys_user_role(user_id,role_id) VALUES(?,?)', u.id, rid));
      (u.companyIds || []).forEach((cid) => run(
        'INSERT OR IGNORE INTO sys_user_company(user_id,company_id) VALUES(?,?)', u.id, cid));
    });

    (s.contracts || []).forEach((c) => run(
      `INSERT INTO biz_contract(id,contract_no,name,dept,manager_id,created_at,updated_at)
       VALUES(?,?,?,?,?,?,?)`, c.id, c.no, c.name || '', c.dept || '', c.managerId || '', ts, ts));

    (s.signatures || []).forEach((g) => run(
      `INSERT INTO sys_signature(id,user_id,signer_name,data_url,is_default,created_at)
       VALUES(?,?,?,?,?,?)`, g.id, g.userId, g.name, g.dataUrl, g.isDefault ? 1 : 0, g.createdAt || ts));

    (s.historyItems || []).forEach((h) => run(
      `INSERT INTO biz_history_item(model,spec,vendor,unit,price,qty,updated_at) VALUES(?,?,?,?,?,?,?)`,
      h.model || '', h.spec || '', h.vendor || '', h.unit || '', h.price || '', h.qty || '', ts));

    const mc = s.mailConfig || {};
    run(`INSERT INTO sys_mail_channel(id,enabled,provider,smtp,port,secure,account,auth_code,
           sender_name,remind_subject,remind_body,updated_at) VALUES(1,?,?,?,?,?,?,?,?,?,?,?)`,
      mc.enabled ? 1 : 0, mc.provider || '163企业邮箱', mc.smtp || 'smtp.163.com', mc.port || '465',
      mc.secure || 'SSL/TLS', mc.account || '', mc.authCode || '', mc.senderName || '采购管理系统',
      mc.remindSubject || '', mc.remindBody || '', ts);

    (s.mailTemplates || []).forEach((t) => run(
      `INSERT INTO sys_mail_template(id,name,subject,body,to_json,cc_json,created_at) VALUES(?,?,?,?,?,?,?)`,
      t.id, t.name || '', t.subject || '', t.body || '', JSON.stringify(t.to || []), JSON.stringify(t.cc || []), ts));

    const st = s.settings || {};
    Object.keys(st).forEach((k) => run(
      'INSERT OR REPLACE INTO sys_setting(setting_key,setting_val,updated_at) VALUES(?,?,?)', k, String(st[k]), ts));

    (s.orders || []).forEach((o) => saveOrder(o));
  });
  return true;
}

/* ---------- 采购单读写 ---------- */
function saveOrder(o) {
  const ts = now();
  run(`INSERT INTO biz_purchase_order(id,doc_no,version,company_id,dept,contract_no,project,purpose,
         urgency,order_date,applicant,applicant_id,status,step,dept_signed,auto_mail,paid_at,
         voided,is_upgrade_record,signatures_json,approval_assign_json,created_at,updated_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET doc_no=excluded.doc_no,version=excluded.version,
         company_id=excluded.company_id,dept=excluded.dept,contract_no=excluded.contract_no,
         project=excluded.project,purpose=excluded.purpose,urgency=excluded.urgency,
         order_date=excluded.order_date,applicant=excluded.applicant,applicant_id=excluded.applicant_id,
         status=excluded.status,step=excluded.step,dept_signed=excluded.dept_signed,
         auto_mail=excluded.auto_mail,paid_at=excluded.paid_at,voided=excluded.voided,
         is_upgrade_record=excluded.is_upgrade_record,signatures_json=excluded.signatures_json,
         approval_assign_json=excluded.approval_assign_json,updated_at=excluded.updated_at`,
    o.id, o.docNo || o.no || '', o.version || 1, o.companyId || '', o.dept || '', o.contractNo || '',
    o.project || '', o.purpose || '', o.urgency || '普通', o.date || '', o.applicant || '',
    o.applicantId || '', o.status || '草稿', o.step || 0, o.deptSigned ? 1 : 0, o.autoMail ? 1 : 0,
    o.paidAt || '', o.voided ? 1 : 0, o.isUpgradeRecord ? 1 : 0,
    JSON.stringify(o.signatures || {}), JSON.stringify(o.approvalAssign || {}),
    o.createdAt || ts, o.updatedAt || ts);

  run('DELETE FROM biz_purchase_order_item WHERE order_id=?', o.id);
  (o.items || []).forEach((it, i) => run(
    `INSERT INTO biz_purchase_order_item(order_id,seq_no,model,spec,vendor,qty,unit,delivery,stock,
       total,price,remark,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    o.id, i + 1, it.model || '', it.spec || '', it.vendor || '', it.qty || '', it.unit || '',
    it.delivery || '', it.stock || '', it.total || '', it.price || '', it.remark || '', it.status || '未发货'));

  run(`INSERT INTO biz_order_sheet(order_id,layout_json,data_json,updated_at) VALUES(?,?,?,?)
       ON CONFLICT(order_id) DO UPDATE SET layout_json=excluded.layout_json,
         data_json=excluded.data_json,updated_at=excluded.updated_at`,
    o.id, o.layout ? JSON.stringify(o.layout) : null, JSON.stringify(o.sheetData || {}), ts);

  run('DELETE FROM biz_approval_record WHERE order_id=?', o.id);
  (o.approvals || []).forEach((a, i) => run(
    `INSERT INTO biz_approval_record(order_id,seq_no,step,approver_name,sign_type,data_url,remark,
       reject_reason,signed_at) VALUES(?,?,?,?,?,?,?,?,?)`,
    o.id, i + 1, a.step || '', a.name || '', a.type || '', a.dataUrl || null,
    a.remark || '', a.reason || '', a.time || ts));

  run('DELETE FROM biz_procure_log WHERE order_id=?', o.id);
  (o.procureLogs || []).forEach((l, i) => run(
    `INSERT INTO biz_procure_log(order_id,seq_no,action,status,from_status,by_name,remark,created_at)
     VALUES(?,?,?,?,?,?,?,?)`,
    o.id, i + 1, l.action || '', l.status || '', l.from || '', l.by || '', l.remark || '', l.time || ts));

  run('DELETE FROM biz_order_version_log WHERE order_id=?', o.id);
  (o.upgradeLogs || []).forEach((l, i) => run(
    `INSERT INTO biz_order_version_log(order_id,seq_no,reason,from_doc,created_at) VALUES(?,?,?,?,?)`,
    o.id, i + 1, l.reason || '', l.from || '', l.time || ts));

  run('DELETE FROM biz_approval_archive WHERE order_id=?', o.id);
  (o.approvalArchive || []).forEach((a) => run(
    `INSERT INTO biz_approval_archive(order_id,version,doc_no,records_json,archived_at) VALUES(?,?,?,?,?)`,
    o.id, a.version || 1, a.docNo || '', JSON.stringify(a.records || []), a.archivedAt || ts));
}

function loadOrders() {
  const orders = all('SELECT * FROM biz_purchase_order ORDER BY updated_at DESC, doc_no DESC');
  return orders.map((r) => ({
    id: r.id, no: r.doc_no, docNo: r.doc_no, version: r.version, companyId: r.company_id,
    dept: r.dept, contractNo: r.contract_no, project: r.project, purpose: r.purpose,
    urgency: r.urgency, date: r.order_date, applicant: r.applicant, applicantId: r.applicant_id,
    status: r.status, step: r.step, deptSigned: !!r.dept_signed, autoMail: !!r.auto_mail,
    paidAt: r.paid_at, voided: !!r.voided, isUpgradeRecord: !!r.is_upgrade_record,
    signatures: J(r.signatures_json, {}), approvalAssign: J(r.approval_assign_json, {}),
    createdAt: r.created_at, updatedAt: r.updated_at,
    items: all('SELECT * FROM biz_purchase_order_item WHERE order_id=? ORDER BY seq_no', r.id).map((i) => ({
      seq: i.seq_no, model: i.model, spec: i.spec, vendor: i.vendor, qty: i.qty, unit: i.unit,
      delivery: i.delivery, stock: i.stock, total: i.total, price: i.price, remark: i.remark, status: i.status
    })),
    approvals: all('SELECT * FROM biz_approval_record WHERE order_id=? ORDER BY seq_no', r.id).map((a) => ({
      step: a.step, name: a.approver_name, type: a.sign_type, dataUrl: a.data_url,
      remark: a.remark, reason: a.reject_reason, time: a.signed_at
    })),
    procureLogs: all('SELECT * FROM biz_procure_log WHERE order_id=? ORDER BY seq_no', r.id).map((l) => ({
      action: l.action, status: l.status, from: l.from_status, by: l.by_name, remark: l.remark, time: l.created_at
    })),
    upgradeLogs: all('SELECT * FROM biz_order_version_log WHERE order_id=? ORDER BY seq_no', r.id).map((l) => ({
      reason: l.reason, from: l.from_doc, time: l.created_at
    })),
    approvalArchive: all('SELECT * FROM biz_approval_archive WHERE order_id=? ORDER BY id', r.id).map((a) => ({
      version: a.version, docNo: a.doc_no, records: J(a.records_json, []), archivedAt: a.archived_at
    }))
  })).map((o) => {
    const sh = get('SELECT * FROM biz_order_sheet WHERE order_id=?', o.id);
    o.sheetData = sh ? J(sh.data_json, {}) : {};
    o.layout = sh && sh.layout_json ? J(sh.layout_json, null) : null;
    return o;
  });
}

module.exports = {
  db, all, get, run, tx, now, J, hashPassword, verifyPassword,
  createTables, seedIfEmpty, saveOrder, loadOrders, DB_FILE
};

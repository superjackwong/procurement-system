/* 采购录入管理系统 · HTTP 服务（零第三方依赖）
   启动：node server/index.js   默认监听 0.0.0.0:8888 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const D = require('./db');
const R = require('./rules');

const PORT = Number(process.env.PORT || 8888);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = process.env.PROCURE_PUBLIC || path.join(__dirname, '..', 'public');
const APP_VERSION = process.env.PROCURE_VERSION || '20261208';
const SESSION_HOURS = 12;

D.createTables();
const seeded = D.seedIfEmpty();

/* ---------- 响应工具 ---------- */
function send(res, status, body, headers) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  }, headers || {}));
  res.end(data);
}
const ok = (res, data) => send(res, 200, { code: 0, message: 'OK', data, timestamp: D.now() });
const fail = (res, status, code, message, data) =>
  send(res, status, { code, message, data: data || null, timestamp: D.now() });

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > (limit || 8 * 1024 * 1024)) { reject(new Error('请求体过大')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(new Error('请求体不是合法 JSON')); }
    });
    req.on('error', reject);
  });
}

/* ---------- 会话 ---------- */
function createSession(userId, companyId) {
  const token = crypto.randomBytes(32).toString('hex');
  const exp = new Date(Date.now() + SESSION_HOURS * 3600 * 1000);
  D.run('INSERT INTO sys_session(token,user_id,company_id,scope,created_at,expires_at) VALUES(?,?,?,?,?,?)',
    token, userId, companyId || null, 'company', D.now(), exp.toISOString());
  return token;
}
function sessionOf(req) {
  const h = req.headers['authorization'] || '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : (req.headers['x-token'] || '');
  if (!token) return null;
  const s = D.get('SELECT * FROM sys_session WHERE token=?', token);
  if (!s) return null;
  if (new Date(s.expires_at).getTime() < Date.now()) {
    D.run('DELETE FROM sys_session WHERE token=?', token);
    return null;
  }
  const user = R.userById(s.user_id);
  if (!user || user.status !== '启用') return null;
  return { token, user, companyId: s.company_id, scope: s.scope };
}
function audit(session, module, action, bizId, detail) {
  try {
    D.run('INSERT INTO sys_audit_log(user_id,module,action,biz_id,detail,ip,created_at) VALUES(?,?,?,?,?,?,?)',
      session && session.user ? session.user.id : null, module, action, bizId || null,
      detail ? String(detail).slice(0, 500) : null, null, D.now());
  } catch (_) {}
}

/* ---------- 静态资源 ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR)) return send(res, 403, 'Forbidden');
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, { code: 40401, message: '资源不存在' });
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(buf);
  });
}

/* ---------- 业务数据快照（前端 db 结构） ---------- */
function buildState(session) {
  const me = session.user;
  const companies = R.companiesOf(me.id);
  const companyId = session.companyId && companies.some((c) => c.id === session.companyId)
    ? session.companyId : (companies[0] ? companies[0].id : null);
  const scope = session.scope === 'all' && R.isAdmin(me.id) ? 'all' : 'company';
  const orders = R.scopedOrders(me, { companyId, scope });

  const mail = D.get('SELECT * FROM sys_mail_channel WHERE id=1') || {};
  return {
    users: R.allUsers(),
    roles: R.allRoles(),
    companies: R.allCompanies(),
    contracts: R.allContracts(),
    orders,
    signatures: D.all('SELECT * FROM sys_signature ORDER BY created_at').map((s) => ({
      id: s.id, userId: s.user_id, name: s.signer_name, dataUrl: s.data_url,
      isDefault: !!s.is_default, createdAt: s.created_at
    })),
    logistics: D.all('SELECT * FROM biz_logistics').map((l) => ({
      key: l.key, orderId: l.order_id, itemIdx: l.item_idx, carrier: l.carrier,
      trackingNo: l.tracking_no, stage: l.stage, latest: l.latest, eta: l.eta,
      events: D.J(l.events_json, []), updatedAt: l.updated_at
    })),
    historyItems: D.all('SELECT * FROM biz_history_item ORDER BY id').map((h) => ({
      model: h.model, spec: h.spec, vendor: h.vendor, unit: h.unit, price: h.price, qty: h.qty
    })),
    mailConfig: {
      enabled: !!mail.enabled, provider: mail.provider || '163企业邮箱', smtp: mail.smtp || 'smtp.163.com',
      port: mail.port || '465', secure: mail.secure || 'SSL/TLS', account: mail.account || '',
      authCode: mail.auth_code || '', senderName: mail.sender_name || '采购管理系统',
      remindSubject: mail.remind_subject || R.DEFAULT_REMIND.subject,
      remindBody: mail.remind_body || R.DEFAULT_REMIND.body
    },
    mailTemplates: D.all('SELECT * FROM sys_mail_template ORDER BY created_at').map((t) => ({
      id: t.id, name: t.name, subject: t.subject, body: t.body,
      to: D.J(t.to_json, []), cc: D.J(t.cc_json, [])
    })),
    emailLogs: D.all('SELECT * FROM sys_mail_log ORDER BY created_at').map((l) => ({
      id: l.id, type: l.mail_type, orderId: l.order_id, docNo: l.doc_no, no: l.no, version: l.version,
      toNames: l.to_names, ccNames: l.cc_names, subject: l.subject, body: l.body,
      status: l.status, time: l.created_at
    })),
    messages: D.all('SELECT * FROM sys_message ORDER BY created_at').map((m) => ({
      id: m.id, orderId: m.order_id, docNo: m.doc_no, no: m.no, from: m.from_name, text: m.text,
      toIds: D.J(m.to_ids_json, []), toNames: m.to_names, type: m.msg_type,
      read: !!m.is_read, time: m.created_at
    })),
    settings: R.settings(),
    session: { userId: me.id, companyId, scope }
  };
}

/* ---------- 路由 ---------- */
const routes = [];
const route = (method, pattern, handler, opts) => routes.push({ method, pattern, handler, opts: opts || {} });

function match(pattern, pathname) {
  const p = pattern.split('/').filter(Boolean);
  const u = pathname.split('/').filter(Boolean);
  if (p.length !== u.length) return null;
  const params = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(u[i]);
    else if (p[i] !== u[i]) return null;
  }
  return params;
}

/* 健康检查 */
route('GET', '/api/health', (req, res) => ok(res, {
  status: 'up', version: APP_VERSION, db: path.basename(D.DB_FILE), time: D.now()
}), { public: true });

/* 登录 */
route('POST', '/api/auth/login', async (req, res) => {
  const body = await readBody(req);
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  if (!username || !password) return fail(res, 400, 40001, '请输入账号与密码');
  const u = D.get('SELECT * FROM sys_user WHERE username=?', username);
  if (!u || !D.verifyPassword(password, u.password_hash)) return fail(res, 401, 40101, '账号或密码错误');
  if (u.status !== '启用') return fail(res, 403, 40301, '该账号已停用，请联系管理员');
  const companies = R.companiesOf(u.id);
  const companyId = body.companyId && companies.some((c) => c.id === body.companyId)
    ? body.companyId : (companies[0] ? companies[0].id : null);
  const token = createSession(u.id, companyId);
  D.run('UPDATE sys_user SET updated_at=? WHERE id=?', D.now(), u.id);
  audit({ user: { id: u.id } }, '认证', '登录', u.id, '登录成功');
  ok(res, {
    token, expiresIn: SESSION_HOURS * 3600,
    user: { id: u.id, name: u.name, username: u.username, dept: u.dept, title: u.title },
    roles: R.rolesOf(u.id).map((r) => ({ code: r.code, name: r.name })),
    isAdmin: R.isAdmin(u.id),
    companies, currentCompanyId: companyId
  });
}, { public: true });

route('POST', '/api/auth/logout', (req, res, ctx) => {
  D.run('DELETE FROM sys_session WHERE token=?', ctx.session.token);
  audit(ctx.session, '认证', '登出', ctx.session.user.id, '');
  ok(res, { loggedOut: true });
});

route('GET', '/api/auth/me', (req, res, ctx) => {
  const me = ctx.session.user;
  ok(res, {
    user: me, roles: R.rolesOf(me.id), isAdmin: R.isAdmin(me.id),
    companies: R.companiesOf(me.id), currentCompanyId: ctx.session.companyId, scope: ctx.session.scope
  });
});

/* 切换公司 / 数据范围 */
route('POST', '/api/auth/switch-company', async (req, res, ctx) => {
  const body = await readBody(req);
  const companies = R.companiesOf(ctx.session.user.id);
  if (!companies.some((c) => c.id === body.companyId)) return fail(res, 403, 40302, '无权访问该公司');
  D.run('UPDATE sys_session SET company_id=? WHERE token=?', body.companyId, ctx.session.token);
  audit(ctx.session, '认证', '切换公司', body.companyId, '');
  ok(res, { currentCompanyId: body.companyId });
});
route('POST', '/api/auth/scope', async (req, res, ctx) => {
  const body = await readBody(req);
  const scope = body.scope === 'all' ? 'all' : 'company';
  if (scope === 'all' && !R.isAdmin(ctx.session.user.id)) return fail(res, 403, 40301, '仅管理员可跨公司查看');
  D.run('UPDATE sys_session SET scope=? WHERE token=?', scope, ctx.session.token);
  ok(res, { scope });
});

/* 全量状态（前端渲染所需） */
route('GET', '/api/state', (req, res, ctx) => ok(res, buildState(ctx.session)));

/* ---------- 表格与主数据同步 ---------- */
/* 服务端生成编号后回写表格「文档编号」单元格 */
function syncDocNoCell(o) {
  if (!o.sheetData || !o.layout || !o.layout.rows) return;
  o.layout.rows.forEach((row, idx) => {
    const defs = row.defs || [];
    defs.forEach((d) => {
      if (d.cls !== 'val') return;
      const label = defs.find((x) => x.c === d.c - 1);
      if (!label) return;
      const text = String(o.sheetData[(idx + 1) + '_' + label.key] || '').replace(/[\s\u3000：:]/g, '');
      if (text.indexOf('文档编号') >= 0) o.sheetData[(idx + 1) + '_' + d.key] = o.docNo;
    });
  });
}
/* 明细写入历史商品库（录入联想） */
function syncHistory(o) {
  (o.items || []).forEach((it) => {
    if (!it.model) return;
    const ex = D.get('SELECT id FROM biz_history_item WHERE model=? AND spec=?', it.model, it.spec || '');
    if (!ex) {
      D.run(`INSERT INTO biz_history_item(model,spec,vendor,unit,price,qty,updated_at) VALUES(?,?,?,?,?,?,?)`,
        it.model, it.spec || '', it.vendor || '', it.unit || '', it.price || '', it.qty || '', D.now());
    }
  });
}
/* 审批提醒邮件日志（渠道未启用时标记未发送） */
function logRemindMail(o, prevStep, prevName, remark) {
  if (!o.autoMail || o.step >= 5) return;
  const next = R.resolveApprovers(o).find((x) => x.step === R.APPROVAL_STEPS[o.step]);
  if (!next || !next.ok) return;
  const cfg = D.get('SELECT * FROM sys_mail_channel WHERE id=1') || {};
  const fill = (t) => String(t || '')
    .replace(/\{docNo\}/g, o.docNo || '').replace(/\{project\}/g, o.project || '')
    .replace(/\{applicant\}/g, o.applicant || '').replace(/\{status\}/g, o.status || '')
    .replace(/\{no\}/g, o.docNo || '')
    .replace(/\{version\}/g, 'R' + String(o.version || 1).padStart(2, '0'))
    .replace(/\{step\}/g, next.step).replace(/\{prevStep\}/g, prevStep || '')
    .replace(/\{prevName\}/g, prevName || '').replace(/\{remark\}/g, remark || '—');
  const status = cfg.enabled && cfg.account ? '已发送' : '未发送（发件渠道未启用）';
  D.run(`INSERT INTO sys_mail_log(id,mail_type,order_id,doc_no,no,version,to_names,cc_names,subject,body,status,created_at)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    'ml' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), '审批提醒', o.id, o.docNo, o.docNo,
    o.version || 1, next.name, '', fill(cfg.remind_subject || R.DEFAULT_REMIND.subject),
    fill(cfg.remind_body || R.DEFAULT_REMIND.body), status, D.now());
}

/* 采购单：保存（新建 / 编辑，服务端生成并校验编号） */
route('POST', '/api/orders', async (req, res, ctx) => {
  const body = await readBody(req);
  const order = body.order || body;
  if (!order || !order.sheetData) return fail(res, 400, 40001, '缺少单据数据');
  if (!order.id) order.id = 'o' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  const exists = D.get('SELECT * FROM biz_purchase_order WHERE id=?', order.id);
  if (exists) return fail(res, 409, 40901, '单据已存在，请使用更新接口');

  if (!order.dept) return fail(res, 422, 42201, '请先选择所属部门');
  const contractNo = order.contractNo || '';
  /* 服务端权威生成编号 */
  order.docNo = R.nextDocNo(contractNo || 'XJP0000', order.version || 1, order.id);
  order.no = order.docNo;
  order.status = order.status || '草稿';
  order.step = order.step || 0;
  order.applicantId = order.applicantId || (R.userByName(order.applicant) || {}).id || null;
  order.companyId = order.companyId || ctx.session.companyId;
  order.createdAt = order.createdAt || D.now();
  order.updatedAt = D.now();
  syncDocNoCell(order);
  D.tx(() => { D.saveOrder(order); syncHistory(order); });
  audit(ctx.session, '采购单', '新建', order.id, order.docNo);
  ok(res, { order });
});

route('PUT', '/api/orders/:id', async (req, res, ctx) => {
  const body = await readBody(req);
  const order = body.order || body;
  const id = ctx.params.id;
  const current = D.loadOrders().find((o) => o.id === id);
  if (!current) return fail(res, 404, 40401, '单据不存在');
  if (R.isOrderLocked(current)) {
    return fail(res, 409, 40901, '当前版本已审批通过，不可编辑；如需变更请升级版本');
  }
  order.id = id;
  order.docNo = current.docNo; /* 编号不可在编辑时改动 */
  order.no = current.docNo;
  order.version = current.version;
  order.createdAt = current.createdAt;
  order.updatedAt = D.now();
  if (order.step === undefined) order.step = current.step;
  if (order.status === undefined) order.status = current.status;
  syncDocNoCell(order);
  D.tx(() => { D.saveOrder(order); syncHistory(order); });
  audit(ctx.session, '采购单', '编辑', id, order.docNo);
  ok(res, { order });
});

/* 人工指定审批人 */
route('PUT', '/api/orders/:id/approvers', async (req, res, ctx) => {
  const body = await readBody(req);
  const o = D.loadOrders().find((x) => x.id === ctx.params.id);
  if (!o) return fail(res, 404, 40401, '单据不存在');
  if (R.isOrderLocked(o)) return fail(res, 409, 40901, '当前版本已审批通过，不可修改审批人');
  const assign = body.assign || {};
  Object.keys(assign).forEach((step) => {
    if (!R.APPROVAL_STEPS.includes(step)) return;
    if (!assign[step]) { delete o.approvalAssign[step]; return; }
    if (!R.userById(assign[step])) return fail(res, 400, 40001, '审批人不存在：' + step);
    o.approvalAssign[step] = assign[step];
  });
  o.updatedAt = D.now();
  D.tx(() => D.saveOrder(o));
  audit(ctx.session, '采购单', '指定审批人', o.id, o.docNo);
  ok(res, { order: o, missingSteps: R.resolveApprovers(o).filter((x) => !x.ok).map((x) => x.step) });
});

route('DELETE', '/api/orders/:id', (req, res, ctx) => {
  const id = ctx.params.id;
  const current = D.loadOrders().find((o) => o.id === id);
  if (!current) return fail(res, 404, 40401, '单据不存在');
  if (R.isOrderLocked(current)) return fail(res, 409, 40901, '已审批通过的单据不可删除');
  D.tx(() => {
    D.run('DELETE FROM biz_purchase_order WHERE id=?', id);
    D.run('DELETE FROM biz_purchase_order_item WHERE order_id=?', id);
    D.run('DELETE FROM biz_order_sheet WHERE order_id=?', id);
    D.run('DELETE FROM biz_approval_record WHERE order_id=?', id);
    D.run('DELETE FROM biz_procure_log WHERE order_id=?', id);
    D.run('DELETE FROM biz_order_version_log WHERE order_id=?', id);
    D.run('DELETE FROM biz_approval_archive WHERE order_id=?', id);
    D.run('DELETE FROM biz_logistics WHERE order_id=?', id);
  });
  audit(ctx.session, '采购单', '删除', id, current.docNo);
  ok(res, { deleted: id });
});

/* 提交审批 */
route('POST', '/api/orders/:id/submit', (req, res, ctx) => {
  const id = ctx.params.id;
  const o = D.loadOrders().find((x) => x.id === id);
  if (!o) return fail(res, 404, 40401, '单据不存在');
  if (R.isOrderLocked(o)) return fail(res, 409, 40901, '当前版本已审批通过，不可重复提交');
  if (!o.dept) return fail(res, 422, 42201, '请先选择所属部门');
  const resolved = R.resolveApprovers(o);
  const missing = resolved.filter((x) => !x.ok).map((x) => ({ step: x.step, rule: x.rule }));
  if (missing.length) return fail(res, 422, 42201, '存在无法自动关联的审批环节', { missingSteps: missing });
  o.status = '待审批';
  o.step = Math.min(o.step, 1);
  o.updatedAt = D.now();
  D.tx(() => D.saveOrder(o));
  audit(ctx.session, '采购单', '提交审批', id, o.docNo);
  ok(res, { order: o });
});

/* 审批签署 */
route('POST', '/api/orders/:id/approve', async (req, res, ctx) => {
  const body = await readBody(req);
  const id = ctx.params.id;
  const o = D.loadOrders().find((x) => x.id === id);
  if (!o) return fail(res, 404, 40401, '单据不存在');
  if (o.step >= 5) return fail(res, 409, 40901, '该单据审批流程已完成');
  if (o.status === '已驳回' || o.status === '草稿') return fail(res, 409, 40901, '当前状态不可签署');

  const stepName = R.APPROVAL_STEPS[o.step];
  const cur = R.resolveApprovers(o).find((x) => x.step === stepName);
  const me = ctx.session.user;
  const isAdmin = R.isAdmin(me.id);
  if (cur && cur.ok && cur.userId !== me.id && !isAdmin) {
    return fail(res, 403, 40301, '当前环节审批人为「' + cur.name + '」，您无权签署');
  }
  const signType = body.signType || '输入签名';
  let signerName = String(body.signerName || '').trim();
  let dataUrl = body.signatureDataUrl || null;
  if (signType === '电子签名图片') {
    if (!body.signatureId) return fail(res, 400, 40001, '请选择本人电子签名');
    const sig = D.get('SELECT * FROM sys_signature WHERE id=?', body.signatureId);
    if (!sig) return fail(res, 404, 40401, '签名不存在');
    if (sig.user_id !== me.id && !isAdmin) return fail(res, 403, 40301, '只能使用本人已上传的电子签名');
    signerName = sig.signer_name; dataUrl = sig.data_url;
  }
  if (!signerName) return fail(res, 400, 40001, '请填写签署人姓名');
  const remark = String(body.remark || '').trim();
  if (remark.length > 80) return fail(res, 400, 40001, '审批附言不超过 80 字');
  const notifyIds = Array.isArray(body.notifyUserIds) ? body.notifyUserIds : [];
  if (remark && !notifyIds.length) return fail(res, 422, 42201, '请选择附言发送对象');

  const fromStep = o.step;
  o.signatures = o.signatures || {};
  o.signatures[stepName] = signerName;
  if (stepName === '部门经理') o.deptSigned = true;
  o.approvals = o.approvals || [];
  o.approvals.push({ step: stepName, name: signerName, time: D.now(), type: signType, dataUrl, remark });
  o.step = fromStep + 1;
  if (o.step >= 5) {
    o.status = '待下单';
    o.procureLogs = o.procureLogs || [];
    o.procureLogs.push({ action: '审批通过，转入采购处理', status: '待下单', by: signerName, time: D.now(),
      remark: '审批流程全部签署完成，采购状态默认为「待下单」' });
  } else {
    o.status = '合同审批中';
  }
  /* 表格签署栏回填 */
  if (o.sheetData && o.layout) {
    const idx = (o.layout.rows || []).findIndex((r) => r.kind === 'sign');
    if (idx >= 0) {
      const defs = o.layout.rows[idx].defs || [];
      const key = defs[fromStep] ? (idx + 1) + '_' + defs[fromStep].key : null;
      if (key) o.sheetData[key] = stepName + '：' + signerName;
    }
  }
  o.updatedAt = D.now();

  D.tx(() => {
    D.saveOrder(o);
    if (remark) {
      const names = notifyIds.map((uid) => (R.userById(uid) || {}).name || uid).join('、');
      D.run(`INSERT INTO sys_message(id,order_id,doc_no,no,from_name,text,to_ids_json,to_names,msg_type,is_read,created_at)
             VALUES(?,?,?,?,?,?,?,?,?,0,?)`,
        'm' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), o.id, o.docNo, o.docNo,
        signerName, remark, JSON.stringify(notifyIds), names, '审批附言', D.now());
    }
    logRemindMail(o, stepName, signerName, remark);
  });
  audit(ctx.session, '审批', '签署通过', id, o.docNo + ' · ' + stepName);
  ok(res, {
    order: o, approvalStep: o.step, orderStatus: o.status,
    nextStep: o.step < 5 ? R.APPROVAL_STEPS[o.step] : null
  });
});

/* 驳回 */
route('POST', '/api/orders/:id/reject', async (req, res, ctx) => {
  const body = await readBody(req);
  const id = ctx.params.id;
  const o = D.loadOrders().find((x) => x.id === id);
  if (!o) return fail(res, 404, 40401, '单据不存在');
  if (o.step >= 5) return fail(res, 409, 40901, '该单据审批流程已完成');
  const reason = String(body.rejectReason || '').trim();
  if (!reason) return fail(res, 422, 42201, '驳回必须填写驳回理由');
  const notifyIds = Array.isArray(body.notifyUserIds) ? body.notifyUserIds : [];
  if (!notifyIds.length) return fail(res, 422, 42201, '请至少选择一位通知对象');

  const stepName = R.APPROVAL_STEPS[o.step];
  const me = ctx.session.user;
  const cur = R.resolveApprovers(o).find((x) => x.step === stepName);
  if (cur && cur.ok && cur.userId !== me.id && !R.isAdmin(me.id)) {
    return fail(res, 403, 40301, '当前环节审批人为「' + cur.name + '」，您无权驳回');
  }
  const name = String(body.rejecterName || '').trim() || me.name;
  o.status = '已驳回';
  o.approvals = o.approvals || [];
  o.approvals.push({ step: stepName, name, time: D.now(), type: '驳回', dataUrl: null, reason });
  o.updatedAt = D.now();
  const names = notifyIds.map((uid) => (R.userById(uid) || {}).name || uid).join('、');
  D.tx(() => {
    D.saveOrder(o);
    D.run(`INSERT INTO sys_message(id,order_id,doc_no,no,from_name,text,to_ids_json,to_names,msg_type,is_read,created_at)
           VALUES(?,?,?,?,?,?,?,?,?,0,?)`,
      'm' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), o.id, o.docNo, o.docNo,
      name, '驳回理由：' + reason, JSON.stringify(notifyIds), names, '驳回通知', D.now());
  });
  audit(ctx.session, '审批', '驳回', id, o.docNo + ' · ' + stepName);
  ok(res, { order: o });
});

/* 升级版本：仅递增 Rxx，归档旧审批并重置流程 */
route('POST', '/api/orders/:id/upgrade-version', async (req, res, ctx) => {
  const body = await readBody(req);
  const id = ctx.params.id;
  const o = D.loadOrders().find((x) => x.id === id);
  if (!o) return fail(res, 404, 40401, '单据不存在');
  const reason = body.reason === '退库' ? '退库' : '新增商品';
  const fromVer = o.version || 1;
  const fromDoc = o.docNo;
  const toVer = fromVer + 1;
  const newDoc = String(o.docNo || '').replace(/R\d+$/, 'R' + String(toVer).padStart(2, '0'));

  const prevStatus = o.status;
  o.approvalArchive = o.approvalArchive || [];
  if ((o.approvals || []).length) {
    o.approvalArchive.push({ version: fromVer, docNo: fromDoc, records: o.approvals, archivedAt: D.now() });
  }
  o.approvals = []; o.signatures = {}; o.step = 0; o.status = '草稿'; o.deptSigned = false;
  o.version = toVer; o.docNo = newDoc; o.no = newDoc;
  if (o.sheetData && o.layout) {
    const idx = (o.layout.rows || []).findIndex((r) => r.kind === 'sign');
    if (idx >= 0) (o.layout.rows[idx].defs || []).forEach((d) => { delete o.sheetData[(idx + 1) + '_' + d.key]; });
    const mIdx = (o.layout.rows || []).findIndex((r) => r.kind === 'title' && (r.defs || []).some((d) => d.cls === 'val'));
    if (mIdx >= 0) {
      const def = (o.layout.rows[mIdx].defs || []).find((d) => d.cls === 'val');
      const label = (o.layout.rows[mIdx].defs || []).find((d) => d.c === def.c - 1);
      if (def && label && String(o.sheetData[(mIdx + 1) + '_' + label.key] || '').indexOf('文档编号') >= 0) {
        o.sheetData[(mIdx + 1) + '_' + def.key] = newDoc;
      }
    }
  }
  o.upgradeLogs = o.upgradeLogs || [];
  o.upgradeLogs.push({ reason, from: fromDoc, time: D.now() });
  o.procureLogs = o.procureLogs || [];
  o.procureLogs.push({ action: '版本升级', status: '草稿', from: prevStatus, by: ctx.session.user.name,
    time: D.now(), remark: '版本升级为 R' + String(toVer).padStart(2, '0') + '（' + reason +
      '），审批流程已重置，需重新提交审批' + (o.paidAt ? '；原付款时间保留：' + o.paidAt : '') });
  o.updatedAt = D.now();

  D.tx(() => D.saveOrder(o));
  audit(ctx.session, '采购单', '升级版本', id, fromDoc + ' → ' + newDoc);
  ok(res, { order: o, docNo: newDoc, version: toVer, needReapproval: true, locked: false });
});

/* 采购处理：采购状态 + 商品状态 */
route('PUT', '/api/orders/:id/procure', async (req, res, ctx) => {
  const body = await readBody(req);
  const id = ctx.params.id;
  const o = D.loadOrders().find((x) => x.id === id);
  if (!o) return fail(res, 404, 40401, '单据不存在');
  if (o.step < 5) return fail(res, 409, 40901, '单据尚未完成审批，不可进行采购处理');
  if (!R.isBuyer(ctx.session.user.id)) return fail(res, 403, 40301, '仅采购员 / 商务部 / 管理员可维护采购状态');

  const by = ctx.session.user.name;
  const remark = String(body.remark || '').trim();
  o.procureLogs = o.procureLogs || [];
  const changed = [];
  if (Array.isArray(body.itemStatuses)) {
    body.itemStatuses.forEach((st, idx) => {
      if (!o.items[idx] || !R.ITEM_STATUS.includes(st)) return;
      if (o.items[idx].status !== st) {
        changed.push((o.items[idx].model || '') + '：' + o.items[idx].status + ' → ' + st);
        o.items[idx].status = st;
      }
    });
  }
  if (changed.length) o.procureLogs.push({ action: '商品状态', status: '批量更新', by, time: D.now(), remark: changed.join('；') });
  const newStatus = body.orderStatus;
  if (newStatus && newStatus !== o.status) {
    if (!R.PROCURE_STATUS.includes(newStatus)) return fail(res, 409, 40901, '采购处理阶段不可设置为「' + newStatus + '」');
    const from = o.status;
    o.status = newStatus;
    if (newStatus === '已付款' && !o.paidAt) o.paidAt = D.now();
    o.procureLogs.push({ action: '采购状态', status: newStatus, from, by, time: D.now(), remark: remark || '采购处理维护' });
  } else if (remark) {
    o.procureLogs.push({ action: '处理备注', status: o.status, by, time: D.now(), remark });
  }
  o.updatedAt = D.now();
  D.tx(() => D.saveOrder(o));
  audit(ctx.session, '采购处理', '维护', id, o.docNo + ' · ' + o.status);
  ok(res, { order: o, changedItems: changed.length });
});

/* 商品状态（状态跟踪页） */
route('PUT', '/api/orders/:id/items/:idx/status', async (req, res, ctx) => {
  const body = await readBody(req);
  const o = D.loadOrders().find((x) => x.id === ctx.params.id);
  if (!o) return fail(res, 404, 40401, '单据不存在');
  if (!R.isBuyer(ctx.session.user.id)) return fail(res, 403, 40301, '仅采购员 / 商务部 / 管理员可维护商品状态');
  const idx = Number(ctx.params.idx);
  const st = body.status;
  if (!o.items[idx]) return fail(res, 404, 40401, '商品不存在');
  if (!R.ITEM_STATUS.includes(st)) return fail(res, 400, 40001, '非法的商品状态');
  o.items[idx].status = st;
  o.procureLogs = o.procureLogs || [];
  o.procureLogs.push({ action: '商品状态', status: st, by: ctx.session.user.name, time: D.now(),
    remark: (o.items[idx].model || '') + ' → ' + st });
  o.updatedAt = D.now();
  D.tx(() => D.saveOrder(o));
  audit(ctx.session, '状态跟踪', '商品状态', o.id, o.docNo + ' · ' + st);
  ok(res, { order: o });
});

/* 项目统计与下一编号（新增单据时调用） */
route('GET', '/api/projects/:contractNo/stat', (req, res, ctx) => {
  const contractNo = ctx.params.contractNo;
  const st = R.projectOrderStat(contractNo, null);
  ok(res, {
    contractNo, orderCount: st.count, lastDocNo: st.lastDocNo,
    lastVersion: st.last ? st.last.version : 0,
    nextDocNo: R.nextDocNo(contractNo, 1, null)
  });
});

/* 基础管理：仅管理员 */
const adminOnly = (req, res, ctx) => {
  if (!R.isAdmin(ctx.session.user.id)) { fail(res, 403, 40301, '仅系统管理员可访问基础管理'); return false; }
  return true;
};

route('POST', '/api/companies', async (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  const b = await readBody(req);
  if (!b.cnName) return fail(res, 400, 40001, '请填写公司中文名称');
  const id = b.id || 'cmp' + Date.now().toString(36);
  D.tx(() => {
    D.run(`INSERT INTO sys_company(id,cn_name,en_name,logo,status,remark,created_at,updated_at)
           VALUES(?,?,?,?,?,?,?,?)
           ON CONFLICT(id) DO UPDATE SET cn_name=excluded.cn_name,en_name=excluded.en_name,logo=excluded.logo,
             status=excluded.status,remark=excluded.remark,updated_at=excluded.updated_at`,
      id, b.cnName, b.enName || '', b.logo || '', b.status || '启用', b.remark || '', D.now(), D.now());
    D.run('DELETE FROM sys_user_company WHERE company_id=?', id);
    (b.userIds || []).forEach((uid) => D.run(
      'INSERT OR IGNORE INTO sys_user_company(user_id,company_id) VALUES(?,?)', uid, id));
  });
  audit(ctx.session, '公司管理', b.id ? '编辑' : '新增', id, b.cnName);
  ok(res, { id });
});
route('DELETE', '/api/companies/:id', (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  const id = ctx.params.id;
  const total = D.get('SELECT COUNT(*) AS c FROM sys_company').c;
  if (total <= 1) return fail(res, 409, 40901, '至少保留一家公司');
  const fallback = D.get('SELECT id FROM sys_company WHERE id<>? ORDER BY id LIMIT 1', id).id;
  D.tx(() => {
    D.run('DELETE FROM sys_company WHERE id=?', id);
    D.run('DELETE FROM sys_user_company WHERE company_id=?', id);
    D.run('UPDATE biz_purchase_order SET company_id=? WHERE company_id=?', fallback, id);
    D.all('SELECT id FROM sys_user').forEach((u) => {
      const n = D.get('SELECT COUNT(*) AS c FROM sys_user_company WHERE user_id=?', u.id).c;
      if (!n) D.run('INSERT INTO sys_user_company(user_id,company_id) VALUES(?,?)', u.id, fallback);
    });
  });
  audit(ctx.session, '公司管理', '删除', id, '');
  ok(res, { deleted: id, fallback });
});

route('POST', '/api/users', async (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  const b = await readBody(req);
  if (!b.name) return fail(res, 400, 40001, '请填写姓名');
  const id = b.id || 'u' + Date.now().toString(36);
  const exist = D.get('SELECT * FROM sys_user WHERE id=?', id);
  const username = b.username || (exist ? exist.username : String(b.no || id).toLowerCase());
  if (!exist && D.get('SELECT 1 AS x FROM sys_user WHERE username=?', username)) {
    return fail(res, 409, 40902, '登录账号已存在：' + username);
  }
  D.tx(() => {
    if (exist) {
      D.run(`UPDATE sys_user SET emp_no=?,name=?,dept=?,title=?,phone=?,email=?,dept_manager_id=?,
             status=?,updated_at=? WHERE id=?`,
        b.no || '', b.name, b.dept || '', b.title || '', b.phone || '', b.email || '',
        b.deptManagerId || '', b.status || '启用', D.now(), id);
      if (b.password) D.run('UPDATE sys_user SET password_hash=? WHERE id=?', D.hashPassword(b.password), id);
    } else {
      D.run(`INSERT INTO sys_user(id,emp_no,username,password_hash,name,dept,title,phone,email,
             dept_manager_id,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, b.no || '', username, D.hashPassword(b.password || '123456'), b.name, b.dept || '',
        b.title || '', b.phone || '', b.email || '', b.deptManagerId || '', b.status || '启用', D.now(), D.now());
    }
    D.run('DELETE FROM sys_user_role WHERE user_id=?', id);
    (b.roles || []).forEach((rid) => D.run('INSERT OR IGNORE INTO sys_user_role(user_id,role_id) VALUES(?,?)', id, rid));
    D.run('DELETE FROM sys_user_company WHERE user_id=?', id);
    (b.companyIds || []).forEach((cid) => D.run('INSERT OR IGNORE INTO sys_user_company(user_id,company_id) VALUES(?,?)', id, cid));
  });
  audit(ctx.session, '人员管理', exist ? '编辑' : '新增', id, b.name);
  ok(res, { id, username });
});
route('DELETE', '/api/users/:id', (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  const id = ctx.params.id;
  if (id === ctx.session.user.id) return fail(res, 409, 40901, '不能删除当前登录账号');
  D.tx(() => {
    D.run('DELETE FROM sys_user WHERE id=?', id);
    D.run('DELETE FROM sys_user_role WHERE user_id=?', id);
    D.run('DELETE FROM sys_user_company WHERE user_id=?', id);
    D.run('DELETE FROM sys_session WHERE user_id=?', id);
  });
  audit(ctx.session, '人员管理', '删除', id, '');
  ok(res, { deleted: id });
});
route('POST', '/api/users/:id/password', async (req, res, ctx) => {
  const b = await readBody(req);
  const id = ctx.params.id;
  if (id !== ctx.session.user.id && !R.isAdmin(ctx.session.user.id)) return fail(res, 403, 40301, '无权修改他人密码');
  if (!b.password || String(b.password).length < 4) return fail(res, 400, 40001, '密码长度至少 4 位');
  D.run('UPDATE sys_user SET password_hash=?,updated_at=? WHERE id=?', D.hashPassword(b.password), D.now(), id);
  audit(ctx.session, '人员管理', '重置密码', id, '');
  ok(res, { updated: id });
});

route('POST', '/api/roles', async (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  const b = await readBody(req);
  if (!b.name) return fail(res, 400, 40001, '请填写角色名称');
  const id = b.id || 'r' + Date.now().toString(36);
  D.run(`INSERT INTO sys_role(id,name,code,description,perms_json,is_system,created_at) VALUES(?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET name=excluded.name,code=excluded.code,
           description=excluded.description,perms_json=excluded.perms_json`,
    id, b.name, String(b.code || '').toUpperCase(), b.desc || '', JSON.stringify(b.perms || []), b.system ? 1 : 0, D.now());
  audit(ctx.session, '角色管理', b.id ? '编辑' : '新增', id, b.name);
  ok(res, { id });
});
route('DELETE', '/api/roles/:id', (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  const id = ctx.params.id;
  const r = D.get('SELECT * FROM sys_role WHERE id=?', id);
  if (!r) return fail(res, 404, 40401, '角色不存在');
  if (r.is_system) return fail(res, 409, 40901, '内置角色不可删除');
  D.tx(() => {
    D.run('DELETE FROM sys_role WHERE id=?', id);
    D.run('DELETE FROM sys_user_role WHERE role_id=?', id);
  });
  audit(ctx.session, '角色管理', '删除', id, r.name);
  ok(res, { deleted: id });
});

route('PUT', '/api/settings/approval-roles', async (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  const b = await readBody(req);
  ['businessManagerId', 'generalManagerId'].forEach((k) => {
    if (b[k]) D.run('INSERT OR REPLACE INTO sys_setting(setting_key,setting_val,updated_at) VALUES(?,?,?)', k, String(b[k]), D.now());
  });
  audit(ctx.session, '角色管理', '唯一审批角色', null, JSON.stringify(b));
  ok(res, R.settings());
});

route('POST', '/api/contracts', async (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  const b = await readBody(req);
  if (!b.no) return fail(res, 400, 40001, '请填写合同号（项目号）');
  if (!b.dept) return fail(res, 422, 42201, '请选择所属部门');
  if (!b.managerId) return fail(res, 422, 42201, '请指定项目经理');
  const dup = D.get('SELECT * FROM biz_contract WHERE contract_no=? AND id<>?', b.no, b.id || '');
  if (dup) return fail(res, 409, 40902, '合同号已存在：' + b.no);
  const id = b.id || 'c' + Date.now().toString(36);
  D.tx(() => {
    D.run(`INSERT INTO biz_contract(id,contract_no,name,dept,manager_id,created_at,updated_at)
           VALUES(?,?,?,?,?,?,?)
           ON CONFLICT(id) DO UPDATE SET contract_no=excluded.contract_no,name=excluded.name,
             dept=excluded.dept,manager_id=excluded.manager_id,updated_at=excluded.updated_at`,
      id, b.no, b.name || '', b.dept, b.managerId, D.now(), D.now());
    D.run('UPDATE biz_purchase_order SET dept=? WHERE contract_no=?', b.dept, b.no);
  });
  audit(ctx.session, '项目信息管理', b.id ? '编辑' : '新增', id, b.no);
  ok(res, { id });
});
route('DELETE', '/api/contracts/:id', (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  D.run('DELETE FROM biz_contract WHERE id=?', ctx.params.id);
  audit(ctx.session, '项目信息管理', '删除', ctx.params.id, '');
  ok(res, { deleted: ctx.params.id });
});

/* 电子签名：本人或管理员 */
route('POST', '/api/signatures', async (req, res, ctx) => {
  const b = await readBody(req);
  const me = ctx.session.user;
  const isAdmin = R.isAdmin(me.id);
  const userId = b.userId || me.id;
  if (userId !== me.id && !isAdmin) return fail(res, 403, 40301, '只能管理本人已上传的电子签名');
  if (!b.name) return fail(res, 400, 40001, '请填写签署人姓名');
  if (!b.dataUrl) return fail(res, 400, 40001, '请上传签名图片');
  const id = b.id || 'sg' + Date.now().toString(36);
  D.tx(() => {
    if (b.isDefault) D.run('UPDATE sys_signature SET is_default=0 WHERE user_id=?', userId);
    D.run(`INSERT INTO sys_signature(id,user_id,signer_name,data_url,is_default,created_at)
           VALUES(?,?,?,?,?,?)
           ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id,signer_name=excluded.signer_name,
             data_url=excluded.data_url,is_default=excluded.is_default`,
      id, userId, b.name, b.dataUrl, b.isDefault ? 1 : 0, b.createdAt || D.now());
  });
  audit(ctx.session, '电子签名', b.id ? '编辑' : '上传', id, b.name);
  ok(res, { id });
});
route('PUT', '/api/signatures/:id/default', (req, res, ctx) => {
  const s = D.get('SELECT * FROM sys_signature WHERE id=?', ctx.params.id);
  if (!s) return fail(res, 404, 40401, '签名不存在');
  if (s.user_id !== ctx.session.user.id && !R.isAdmin(ctx.session.user.id)) {
    return fail(res, 403, 40301, '只能管理本人已上传的电子签名');
  }
  D.tx(() => {
    D.run('UPDATE sys_signature SET is_default=0 WHERE user_id=?', s.user_id);
    D.run('UPDATE sys_signature SET is_default=1 WHERE id=?', s.id);
  });
  ok(res, { id: s.id });
});
route('DELETE', '/api/signatures/:id', (req, res, ctx) => {
  const s = D.get('SELECT * FROM sys_signature WHERE id=?', ctx.params.id);
  if (!s) return fail(res, 404, 40401, '签名不存在');
  if (s.user_id !== ctx.session.user.id && !R.isAdmin(ctx.session.user.id)) {
    return fail(res, 403, 40301, '只能管理本人已上传的电子签名');
  }
  D.run('DELETE FROM sys_signature WHERE id=?', s.id);
  audit(ctx.session, '电子签名', '删除', s.id, s.signer_name);
  ok(res, { deleted: s.id });
});

/* 邮件配置（管理员） */
route('PUT', '/api/mail/channel', async (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  const b = await readBody(req);
  const cur = D.get('SELECT * FROM sys_mail_channel WHERE id=1') || {};
  D.run(`UPDATE sys_mail_channel SET enabled=?,provider=?,smtp=?,port=?,secure=?,account=?,auth_code=?,
         sender_name=?,remind_subject=?,remind_body=?,updated_at=? WHERE id=1`,
    b.enabled ? 1 : 0, b.provider || '163企业邮箱', b.smtp || cur.smtp || 'smtp.163.com',
    b.port || cur.port || '465', b.secure || cur.secure || 'SSL/TLS', b.account || '',
    b.authCode !== undefined && b.authCode !== '' ? b.authCode : (cur.auth_code || ''),
    b.senderName || '采购管理系统',
    b.remindSubject !== undefined ? b.remindSubject : cur.remind_subject,
    b.remindBody !== undefined ? b.remindBody : cur.remind_body, D.now());
  audit(ctx.session, '邮件配置', '保存渠道', null, b.account || '');
  ok(res, { saved: true });
});
route('POST', '/api/mail/templates', async (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  const b = await readBody(req);
  if (!b.name || !b.subject) return fail(res, 400, 40001, '请填写模板名称与主题');
  const id = b.id || 'mt' + Date.now().toString(36);
  D.run(`INSERT INTO sys_mail_template(id,name,subject,body,to_json,cc_json,created_at) VALUES(?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET name=excluded.name,subject=excluded.subject,body=excluded.body,
           to_json=excluded.to_json,cc_json=excluded.cc_json`,
    id, b.name, b.subject, b.body || '', JSON.stringify(b.to || []), JSON.stringify(b.cc || []), D.now());
  ok(res, { id });
});
route('DELETE', '/api/mail/templates/:id', (req, res, ctx) => {
  if (!adminOnly(req, res, ctx)) return;
  D.run('DELETE FROM sys_mail_template WHERE id=?', ctx.params.id);
  ok(res, { deleted: ctx.params.id });
});
/* 发送电子版（记录发送日志；未配置 SMTP 时标记为未发送） */
route('POST', '/api/orders/:id/send-mail', async (req, res, ctx) => {
  const b = await readBody(req);
  const o = D.loadOrders().find((x) => x.id === ctx.params.id);
  if (!o) return fail(res, 404, 40401, '单据不存在');
  if (!o.deptSigned) return fail(res, 422, 42201, '部门经理尚未完成签署，暂不能发送电子版');
  const cfg = D.get('SELECT * FROM sys_mail_channel WHERE id=1') || {};
  const toIds = Array.isArray(b.toUserIds) ? b.toUserIds : [];
  if (!toIds.length) return fail(res, 422, 42201, '请至少选择一位收件人');
  const names = (ids) => ids.map((uid) => (R.userById(uid) || {}).name || uid).join('、');
  const status = cfg.enabled && cfg.account ? '已发送' : '未发送（发件渠道未启用）';
  const id = 'ml' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  D.run(`INSERT INTO sys_mail_log(id,mail_type,order_id,doc_no,no,version,to_names,cc_names,subject,body,status,created_at)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, '电子版发送', o.id, o.docNo, o.docNo, o.version || 1, names(toIds),
    names(b.ccUserIds || []), b.subject || '', b.body || '', status, D.now());
  audit(ctx.session, '邮件', '发送电子版', o.id, o.docNo + ' · ' + status);
  ok(res, { id, status });
});

/* 物流 */
route('POST', '/api/logistics', async (req, res, ctx) => {
  const b = await readBody(req);
  const o = D.loadOrders().find((x) => x.id === b.orderId);
  if (!o) return fail(res, 404, 40401, '单据不存在');
  const idx = Number(b.itemIdx);
  if (!o.items[idx]) return fail(res, 404, 40401, '商品不存在');
  const trackingNo = String(b.trackingNo || '').trim();
  if (!trackingNo) return fail(res, 400, 40001, '请填写物流单号');
  const carrier = b.carrier || detectCarrier(trackingNo);
  const sim = simulateLogistics(carrier, trackingNo);
  const key = o.id + '_' + idx;
  D.tx(() => {
    D.run(`INSERT INTO biz_logistics(key,order_id,item_idx,carrier,tracking_no,stage,latest,eta,events_json,updated_at)
           VALUES(?,?,?,?,?,?,?,?,?,?)
           ON CONFLICT(key) DO UPDATE SET carrier=excluded.carrier,tracking_no=excluded.tracking_no,
             stage=excluded.stage,latest=excluded.latest,eta=excluded.eta,events_json=excluded.events_json,
             updated_at=excluded.updated_at`,
      key, o.id, idx, sim.carrier, sim.trackingNo, sim.stage, sim.latest, sim.eta,
      JSON.stringify(sim.events), D.now());
    if (o.items[idx].status === '未发货' || o.items[idx].status === '未入库') {
      o.items[idx].status = '运输中';
      o.updatedAt = D.now();
      D.saveOrder(o);
    }
  });
  audit(ctx.session, '物流', '录入单号', o.id, trackingNo);
  ok(res, { key, logistics: Object.assign({ key, orderId: o.id, itemIdx: idx }, sim) });
});
route('POST', '/api/logistics/:key/refresh', (req, res, ctx) => {
  const l = D.get('SELECT * FROM biz_logistics WHERE key=?', ctx.params.key);
  if (!l) return fail(res, 404, 40401, '物流记录不存在');
  const sim = simulateLogistics(l.carrier, l.tracking_no);
  D.run('UPDATE biz_logistics SET stage=?,latest=?,eta=?,events_json=?,updated_at=? WHERE key=?',
    sim.stage, sim.latest, sim.eta, JSON.stringify(sim.events), D.now(), l.key);
  ok(res, { key: l.key, logistics: Object.assign({ key: l.key, orderId: l.order_id, itemIdx: l.item_idx }, sim) });
});
function detectCarrier(no) {
  const s = String(no || '').toUpperCase();
  const map = [['SF', '顺丰速运'], ['JD', '京东物流'], ['ZTO', '中通快递'], ['YT', '圆通速递'],
    ['YD', '韵达快递'], ['STO', '申通快递'], ['EMS', 'EMS'], ['DP', '德邦快递']];
  for (const [p, n] of map) if (s.startsWith(p)) return n;
  return '顺丰速运';
}
function simulateLogistics(carrier, no) {
  let sum = 0; String(no || '').split('').forEach((ch) => { sum += ch.charCodeAt(0); });
  const stage = sum % 4;
  const states = ['快件已揽收', '快件运输中', '快件派送中', '快件已签收'];
  const places = ['始发地网点', '转运中心', '目的地网点', '收件人'];
  const p = (n) => String(n).padStart(2, '0');
  const d = (days) => { const x = new Date(Date.now() + days * 86400000); return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate()); };
  const events = [];
  for (let i = 0; i <= stage; i++) events.push({ time: d(i - 2) + ' ' + p(8 + i * 4) + ':20', text: states[i], place: places[i] });
  events.reverse();
  return { carrier, trackingNo: no, stage, latest: states[stage], eta: stage === 3 ? '已签收' : d(3 - stage), events };
}

/* 消息 */
route('PUT', '/api/messages/read-all', (req, res, ctx) => {
  D.run('UPDATE sys_message SET is_read=1');
  ok(res, { updated: true });
});
route('PUT', '/api/messages/:id/read', (req, res, ctx) => {
  D.run('UPDATE sys_message SET is_read=1 WHERE id=?', ctx.params.id);
  ok(res, { id: ctx.params.id });
});

/* ---------- 服务器 ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  if (!pathname.startsWith('/api/')) return serveStatic(req, res, pathname);

  for (const r of routes) {
    if (r.method !== req.method) continue;
    const params = match(r.pattern, pathname);
    if (!params) continue;
    try {
      let session = null;
      if (!r.opts.public) {
        session = sessionOf(req);
        if (!session) return fail(res, 401, 40101, '登录已失效，请重新登录');
      }
      await r.handler(req, res, { params, session, url });
    } catch (e) {
      console.error('[API ERROR]', req.method, pathname, e);
      if (!res.headersSent) fail(res, 500, 50001, '服务内部错误：' + e.message);
    }
    return;
  }
  fail(res, 404, 40401, '接口不存在：' + req.method + ' ' + pathname);
});

function lanIps() {
  const nets = require('os').networkInterfaces();
  const ips = [];
  Object.keys(nets).forEach((k) => (nets[k] || []).forEach((n) => {
    if (n.family === 'IPv4' && !n.internal) ips.push(n.address);
  }));
  // 优先展示真实局域网地址（192.168 / 10. / 172.16-31），虚拟网卡地址后置
  return ips.sort((a, b) => {
    const rank = (ip) => (/^192\.168\./.test(ip) ? 0 : /^10\./.test(ip) ? 1
      : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3);
    return rank(a) - rank(b);
  });
}

function banner(port) {
  const ips = lanIps();
  console.log('======================================================');
  console.log(' 采购录入管理系统  v' + APP_VERSION);
  console.log(' 本机访问：   http://localhost:' + port);
  ips.forEach((ip) => console.log(' 局域网访问： http://' + ip + ':' + port));
  console.log(' 数据库文件： ' + D.DB_FILE + (seeded ? '（已导入初始数据）' : ''));
  console.log(' 默认管理员： admin / admin');
  console.log('======================================================');
  console.log(' 服务运行中，关闭此窗口即停止服务。');
}

/* 端口被占用时自动顺延，避免用户重复双击启动时直接失败 */
function listen(port, attemptsLeft) {
  let settled = false;
  const onError = (err) => {
    if (settled) return;
    settled = true;
    server.removeListener('listening', onOk);
    if (err && err.code === 'EADDRINUSE' && attemptsLeft > 0) {
      console.log(' 端口 ' + port + ' 已被占用，改用 ' + (port + 1) + ' …');
      setTimeout(() => listen(port + 1, attemptsLeft - 1), 30);
      return;
    }
    console.error(' 启动失败：' + (err && err.message));
    process.exitCode = 1;
  };
  const onOk = () => {
    if (settled) return;
    settled = true;
    server.removeListener('error', onError);
    banner(port);
    if (process.env.PROCURE_OPEN === '1') openBrowser('http://localhost:' + port);
  };
  server.once('error', onError);
  server.once('listening', onOk);
  server.listen(port, HOST);
}

function openBrowser(url) {
  try {
    const { spawn } = require('child_process');
    if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    else if (process.platform === 'darwin') spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    else spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
  } catch (e) { /* 打不开浏览器不影响服务 */ }
}

listen(PORT, 12);

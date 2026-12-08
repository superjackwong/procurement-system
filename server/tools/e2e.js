/* 端到端验证：无头 Chrome + jsdom 驱动真实页面与后端接口
   用法：node server/tools/e2e.js */
'use strict';
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const BASE = process.env.BASE || 'http://localhost:8888';
const results = [];
const ok = (name) => { results.push([true, name]); console.log('  ✔ ' + name); };
const bad = (name, detail) => { results.push([false, name + (detail ? ' → ' + detail : '')]); console.log('  ✘ ' + name + (detail ? ' → ' + detail : '')); };

async function main() {
  /* 清理历史测试残留，保证计数断言稳定 */
  try {
    const D = require('../db');
    D.run("DELETE FROM biz_purchase_order WHERE id LIKE 'o_e2e%'");
    D.run("DELETE FROM biz_purchase_order_item WHERE order_id LIKE 'o_e2e%'");
    D.run("DELETE FROM biz_order_sheet WHERE order_id LIKE 'o_e2e%'");
    D.run("DELETE FROM biz_approval_record WHERE order_id LIKE 'o_e2e%'");
    D.run("DELETE FROM biz_procure_log WHERE order_id LIKE 'o_e2e%'");
    D.run("DELETE FROM biz_order_version_log WHERE order_id LIKE 'o_e2e%'");
    D.run("DELETE FROM biz_approval_archive WHERE order_id LIKE 'o_e2e%'");
    D.run("DELETE FROM sys_message WHERE order_id LIKE 'o_e2e%'");
    D.run("DELETE FROM sys_mail_log WHERE order_id LIKE 'o_e2e%'");
  } catch (e) { console.log('清理残留失败：' + e.message); }

  const vc = new VirtualConsole();
  const warnings = [];
  vc.on('jsdomError', (e) => warnings.push('jsdomError: ' + e.message));
  vc.on('error', (...a) => warnings.push('error: ' + a.join(' ')));
  vc.on('warn', (...a) => warnings.push('warn: ' + a.join(' ')));

  const dom = await JSDOM.fromURL(BASE + '/', {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(window) {
      /* jsdom 无 fetch / scrollTo / print，注入或屏蔽 */
      window.fetch = (input, init) => {
        const url = typeof input === 'string' && input.startsWith('/') ? BASE + input : input;
        return fetch(url, init);
      };
      window.scrollTo = function () {};
      window.print = function () {};
    }
  });
  const w = dom.window;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, ms, label) => {
    const t0 = Date.now();
    while (Date.now() - t0 < (ms || 8000)) {
      try { if (fn()) return true; } catch (e) { /* ignore */ }
      await sleep(120);
    }
    bad('等待：' + label, '超时');
    return false;
  };

  /* 1. 登录页出现 */
  const hasLogin = await waitFor(() => w.document.getElementById('loginMask'), 8000, '登录页');
  if (hasLogin) ok('未登录时展示登录页');

  /* 2. 错误密码被拒绝 */
  w.document.getElementById('lgUser').value = 'admin';
  w.document.getElementById('lgPass').value = 'wrong';
  w.document.getElementById('lgBtn').click();
  await sleep(900);
  const msg1 = w.document.getElementById('lgMsg').textContent;
  if (msg1 && msg1.indexOf('错误') >= 0) ok('错误密码被拒绝：' + msg1);
  else bad('错误密码被拒绝', '提示=' + msg1);

  /* 3. admin/admin 登录成功 */
  w.document.getElementById('lgUser').value = 'admin';
  w.document.getElementById('lgPass').value = 'admin';
  w.document.getElementById('lgBtn').click();
  const logged = await waitFor(() => w.document.getElementById('loginMask').style.display === 'none' && w.db && w.db.orders, 10000, '登录后加载数据');
  if (logged) {
    ok('admin/admin 登录成功并加载服务端数据');
    const d = w.db;
    console.log('    数据：订单 ' + d.orders.length + ' / 合同 ' + d.contracts.length + ' / 人员 ' + d.users.length + ' / 公司 ' + d.companies.length);
    if (d.contracts.length === 10 && d.users.length === 8 && d.companies.length === 3) ok('服务端种子数据完整（10 合同 / 8 人 / 3 公司）');
    else bad('服务端种子数据完整', JSON.stringify({ c: d.contracts.length, u: d.users.length, cp: d.companies.length }));
    if (d.orders.length === 4) ok('数据范围按当前公司过滤（cmp1 下 4 张单据）');
    else bad('数据范围按当前公司过滤', '订单数=' + d.orders.length);
    if (w.document.getElementById('userName').textContent === '系统管理员') ok('顶栏显示当前登录用户');
    else bad('顶栏显示当前登录用户', w.document.getElementById('userName').textContent);

    /* 管理员切换为跨公司范围 */
    await w.apiCall('POST', '/api/auth/scope', { scope: 'all' });
    await w.refreshState();
    if (w.db.orders.length === 8) ok('管理员跨公司范围可见全部 8 张单据');
    else bad('管理员跨公司范围可见全部 8 张单据', '订单数=' + w.db.orders.length);
    await w.apiCall('POST', '/api/auth/scope', { scope: 'company' });
    await w.refreshState();
  }

  /* 4. 采购单管理按项目分组 */
  w.navigate('orders');
  await sleep(300);
  const groups = w.document.querySelectorAll('.proj-group').length;
  if (groups > 0) ok('采购单管理按项目分组展示（' + groups + ' 个项目）');
  else bad('采购单管理按项目分组展示', '分组数=0');

  /* 5. 新建单据：服务端生成编号 */
  const before = w.db.orders.length;
  const createRes = await w.apiCall('POST', '/api/orders', {
    order: {
      id: 'o_e2e_' + Date.now(), docNo: '', version: 1, status: '草稿', step: 0,
      companyId: 'cmp1', dept: '信息部', contractNo: 'XJP2026050', project: 'E2E 自动化测试项目',
      purpose: '测试', urgency: '普通', date: '2026/12/8', applicant: '系统管理员',
      signatures: {}, approvals: [], approvalAssign: {}, upgradeLogs: [], procureLogs: [],
      items: [{ seq: 1, model: 'E2E-MODEL', spec: '测试规格', qty: '2', unit: 'PCS', price: '100', status: '未发货' }],
      sheetData: { '1_J': '2026/12/8', '2_D': 'E2E 自动化测试项目', '2_J': '', '3_J': 'XJP2026050' }
    }
  });
  const newDoc = createRes.data.order.docNo;
  if (/^XJP2026050M\d{5}R01$/.test(newDoc)) ok('新建单据由服务端生成编号：' + newDoc);
  else bad('新建单据由服务端生成编号', newDoc);

  /* 6. 提交审批 → 签署 */
  const oid = createRes.data.order.id;
  await w.apiCall('POST', '/api/orders/' + oid + '/submit', {});
  let r = await w.apiCall('POST', '/api/orders/' + oid + '/approve', { signType: '输入签名', signerName: '系统管理员' });
  if (r.data.approvalStep === 1 && r.data.orderStatus === '合同审批中') ok('第 1 环节签署通过，状态转为合同审批中');
  else bad('第 1 环节签署通过', JSON.stringify(r.data.approvalStep));

  /* 非本环节审批人（普通账号）签署应被拒绝 */
  const login3 = await fetch(BASE + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'e003', password: '123456' })
  }).then((x) => x.json());
  if (login3.code === 0) {
    const foreign = await fetch(BASE + '/api/orders/' + oid + '/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + login3.data.token },
      body: JSON.stringify({ signType: '输入签名', signerName: '王强' })
    }).then((x) => x.json());
    if (foreign.code === 40301) ok('非本环节审批人被拒绝签署（40301）');
    else bad('非本环节审批人被拒绝签署', foreign.message);
  } else bad('普通账号登录', login3.message);

  /* 驳回必填理由 */
  const noReason = await w.apiCall('POST', '/api/orders/' + oid + '/reject', { notifyUserIds: ['u8'] })
    .then(() => null).catch((e) => e);
  if (noReason && noReason.code === 42201) ok('驳回未填理由被拒绝（42201）');
  else bad('驳回未填理由被拒绝', noReason ? noReason.message : '未被拒绝');

  /* 7. 走完剩余环节 → 待下单 + 锁定 */
  let guard = 0;
  while (guard++ < 8) {
    const cur = (await w.apiCall('GET', '/api/state')).data.orders.find((x) => x.id === oid);
    if (!cur || cur.step >= 5) break;
    await w.apiCall('POST', '/api/orders/' + oid + '/approve', { signType: '输入签名', signerName: '系统管理员' });
  }
  await w.refreshState();
  const done = w.db.orders.find((x) => x.id === oid);
  if (done && done.step === 5 && done.status === '待下单') ok('5 环节签署完成后进入「待下单」');
  else bad('5 环节签署完成后进入「待下单」', JSON.stringify(done && { step: done.step, status: done.status }));

  const lockEdit = await w.apiCall('PUT', '/api/orders/' + oid, { order: Object.assign({}, done, { project: '被篡改' }) })
    .then(() => null).catch((e) => e);
  if (lockEdit && lockEdit.code === 40901) ok('审批通过后编辑被拒绝（40901）');
  else bad('审批通过后编辑被拒绝', lockEdit ? lockEdit.message : '未被拒绝');

  /* 8. 升级版本 */
  const up = await w.apiCall('POST', '/api/orders/' + oid + '/upgrade-version', { reason: '新增商品' });
  if (up.data.version === 2 && /R02$/.test(up.data.docNo) && up.data.order.step === 0 && up.data.order.status === '草稿') {
    ok('升级版本：' + up.data.docNo + '，审批流程已重置');
  } else bad('升级版本', JSON.stringify({ v: up.data.version, doc: up.data.docNo }));

  /* 9. 采购处理状态（升版后需重新审批，此处验证未审批单据被拒绝） */
  const procDenied = await w.apiCall('PUT', '/api/orders/' + oid + '/procure', { orderStatus: '待付款' })
    .then(() => null).catch((e) => e);
  if (procDenied && procDenied.code === 40901) ok('未完成审批的单据不可进行采购处理（40901）');
  else bad('未完成审批的单据不可进行采购处理', procDenied ? procDenied.message : '未被拒绝');

  /* 10. 项目统计与下一编号（升版记录不计入） */
  const stat = await w.apiCall('GET', '/api/projects/XJP2026050/stat');
  if (stat.data.orderCount === 1 && /^XJP2026050M\d{5}R01$/.test(stat.data.nextDocNo)) {
    ok('项目统计：有效单 ' + stat.data.orderCount + ' 份，下一编号 ' + stat.data.nextDocNo);
  } else bad('项目统计', JSON.stringify(stat.data));

  /* 11. 非管理员访问基础管理被拒绝 */
  const login2 = await fetch(BASE + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'e003', password: '123456' })
  }).then((x) => x.json());
  if (login2.code === 0) {
    const t2 = login2.data.token;
    const denied = await fetch(BASE + '/api/users', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t2 },
      body: JSON.stringify({ name: '越权' })
    }).then((x) => x.json());
    if (denied.code === 40301) ok('非管理员写入基础管理被拒绝（40301）');
    else bad('非管理员写入基础管理被拒绝', denied.message);
  } else bad('普通账号登录', login2.message);

  /* 12. 清理测试单据 */
  await w.apiCall('DELETE', '/api/orders/' + oid).catch(() => {});
  const del = await w.apiCall('DELETE', '/api/orders/' + oid).then(() => null).catch((e) => e);
  if (!del || del.code === 40401) ok('测试单据已清理');

  /* 13. 未接管写入点检查 */
  const missed = warnings.filter((x) => x.indexOf('未接管') >= 0);
  if (!missed.length) ok('无未接管的写入点（save() 未被直接调用）');
  else bad('无未接管的写入点', missed.slice(0, 3).join(' | '));

  const errs = warnings.filter((x) => x.indexOf('jsdomError') >= 0);
  if (!errs.length) ok('页面无脚本错误');
  else bad('页面无脚本错误', errs.slice(0, 3).join(' | '));

  dom.window.close();

  const fail = results.filter((x) => !x[0]);
  console.log('\n结果：' + (results.length - fail.length) + '/' + results.length + ' 通过');
  if (fail.length) { console.log('失败项：'); fail.forEach((f) => console.log(' - ' + f[1])); process.exit(1); }
}

main().catch((e) => { console.error('E2E 异常：', e); process.exit(1); });

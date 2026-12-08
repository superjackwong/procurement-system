/* 采购录入管理系统 · 服务端业务规则（权威实现）
   编号生成、审批人解析、版本锁定、数据范围与权限判定均在此实现，前端不再作为唯一依据。 */
'use strict';
const D = require('./db');

const APPROVAL_STEPS = ['申请人', '采购人', '项目经理', '部门经理', '公司经理'];
const APPROVAL_STATUS = ['草稿', '待审批', '合同审批中', '已驳回'];
const PROCURE_STATUS = ['待下单', '合同签署中', '待付款', '已付款', '待签收', '已交付'];
const ITEM_STATUS = ['未发货', '未入库', '已入库', '运输中', '已签收', '已交付'];
const ADMIN_PAGES = ['companies', 'people', 'roles', 'contracts', 'mail'];
const DEFAULT_REMIND = {
  subject: '【待审批】{docNo} {project} 请您审批（{step}）',
  body: '各位好：\n\n采购申请单 {docNo}（{project}）已由「{prevStep}」{prevName} 签署通过，现流转至「{step}」环节，请您及时登录系统完成电子签署。\n\n申请人：{applicant}\n当前状态：{status}\n审批附言：{remark}\n\n采购录入管理系统'
};

/* ---------- 用户 / 角色 / 公司 ---------- */
function rolesOf(userId) {
  return D.all(`SELECT r.* FROM sys_role r JOIN sys_user_role ur ON ur.role_id=r.id WHERE ur.user_id=?`, userId)
    .map((r) => ({ id: r.id, name: r.name, code: r.code, desc: r.description, perms: D.J(r.perms_json, []), system: !!r.is_system }));
}
function companiesOf(userId) {
  return D.all(`SELECT c.* FROM sys_company c JOIN sys_user_company uc ON uc.company_id=c.id
                WHERE uc.user_id=? ORDER BY c.id`, userId)
    .map((c) => ({ id: c.id, cnName: c.cn_name, enName: c.en_name, logo: c.logo, status: c.status, remark: c.remark }));
}
function userById(id) {
  const u = D.get('SELECT * FROM sys_user WHERE id=?', id);
  return u ? shapeUser(u) : null;
}
function userByName(name) {
  const u = D.get('SELECT * FROM sys_user WHERE name=?', name);
  return u ? shapeUser(u) : null;
}
function shapeUser(u) {
  return {
    id: u.id, no: u.emp_no, username: u.username, name: u.name, dept: u.dept, title: u.title,
    phone: u.phone, email: u.email, deptManagerId: u.dept_manager_id, status: u.status,
    roles: D.all('SELECT role_id FROM sys_user_role WHERE user_id=?', u.id).map((r) => r.role_id),
    companyIds: D.all('SELECT company_id FROM sys_user_company WHERE user_id=?', u.id).map((r) => r.company_id)
  };
}
function allUsers() { return D.all('SELECT * FROM sys_user ORDER BY emp_no, id').map(shapeUser); }
function allRoles() {
  return D.all('SELECT * FROM sys_role ORDER BY id').map((r) => ({
    id: r.id, name: r.name, code: r.code, desc: r.description, perms: D.J(r.perms_json, []), system: !!r.is_system
  }));
}
function allCompanies() {
  return D.all('SELECT * FROM sys_company ORDER BY id').map((c) => ({
    id: c.id, cnName: c.cn_name, enName: c.en_name, logo: c.logo, status: c.status, remark: c.remark
  }));
}
function allContracts() {
  return D.all('SELECT * FROM biz_contract ORDER BY contract_no').map((c) => ({
    id: c.id, no: c.contract_no, name: c.name, dept: c.dept, managerId: c.manager_id
  }));
}
function settings() {
  const out = {};
  D.all('SELECT * FROM sys_setting').forEach((s) => { out[s.setting_key] = s.setting_val; });
  return out;
}
function isAdmin(userId) {
  return rolesOf(userId).some((r) => r.code === 'ADMIN');
}
function isBuyer(userId) {
  const st = settings();
  if (st.businessManagerId === userId) return true;
  return rolesOf(userId).some((r) => ['BUYER', 'BUSINESS_MGR', 'ADMIN'].includes(r.code));
}

/* ---------- 采购单 ---------- */
function isOrderLocked(o) {
  if (!o) return false;
  return o.step >= 5 || PROCURE_STATUS.includes(o.status);
}
/* 有效采购申请单：作废 / 删除 / 被替换 / 升版记录不计入统计与编号 */
function isValidOrder(o) {
  if (!o) return false;
  if (o.voided || o.deleted || o.superseded || o.isUpgradeRecord) return false;
  if (o.status === '已作废') return false;
  return true;
}
function orderContractNoOf(o) {
  if (!o) return '';
  if (o.contractNo) return o.contractNo;
  const base = String(o.docNo || '').split('M')[0];
  const c = D.get('SELECT contract_no FROM biz_contract WHERE contract_no=?', base);
  return c ? c.contract_no : '';
}
function docSeqOf(docNo, base) {
  let s = String(docNo || '');
  if (base && s.indexOf(base) === 0) s = s.slice(base.length);
  const m = s.match(/^M(\d{1,6})R\d{2}$/i) || s.match(/^M(\d{1,6})$/i) || s.match(/M(\d{1,6})R\d{2}$/i);
  return m ? parseInt(m[1], 10) : 0;
}
function orderTime(o) {
  const t = String(o.updatedAt || o.createdAt || '').replace(/\//g, '-');
  let ms = Date.parse(t.replace(' ', 'T'));
  if (isNaN(ms)) ms = Date.parse(t);
  return isNaN(ms) ? 0 : ms;
}
function validProjectOrders(contractNo, excludeId) {
  if (!contractNo) return [];
  return D.loadOrders().filter((o) => {
    if (!isValidOrder(o)) return false;
    if (excludeId && o.id === excludeId) return false;
    return orderContractNoOf(o) === contractNo;
  });
}
/* 项目统计：有效单数量、最大 M 序号、最后一份有效单据 */
function projectOrderStat(contractNo, excludeId) {
  const list = validProjectOrders(contractNo, excludeId);
  let maxSeq = 0, last = null;
  list.forEach((o) => {
    const s = docSeqOf(o.docNo, contractNo);
    if (s > maxSeq) { maxSeq = s; last = o; }
    else if (s === maxSeq && last && orderTime(o) > orderTime(last)) last = o;
  });
  if (!last && list.length) {
    last = list.slice().sort((a, b) => orderTime(b) - orderTime(a))[0];
  }
  return { count: list.length, maxSeq, last, lastDocNo: last ? last.docNo : '' };
}
/* 文档编号 = 合同号 + M<最后有效单序号+1> + R<版本>；升版记录不作为编号依据 */
function nextDocNo(contractNo, version, excludeId) {
  const base = String(contractNo || 'XJP0000').trim() || 'XJP0000';
  const st = projectOrderStat(base, excludeId);
  let seq = st.maxSeq > 0 ? st.maxSeq + 1 : st.count + 1;
  const ver = String(version || 1).padStart(2, '0');
  let doc = base + 'M' + String(seq).padStart(5, '0') + 'R' + ver;
  let guard = 0;
  while (D.get('SELECT 1 AS x FROM biz_purchase_order WHERE doc_no=?', doc) && guard < 500) {
    seq++; doc = base + 'M' + String(seq).padStart(5, '0') + 'R' + ver; guard++;
  }
  return doc;
}
/* 审批人解析：人工指定优先，其次按规则自动关联 */
function resolveApprovers(o) {
  const st = settings();
  const contracts = allContracts();
  return APPROVAL_STEPS.map((step) => {
    const manual = o.approvalAssign && o.approvalAssign[step];
    const assigned = manual ? userById(manual) : null;
    if (assigned) return { step, name: assigned.name, userId: assigned.id, ok: true, source: '申请人手工指定', rule: '该环节由申请人在提交审批时指定' };
    let u = null, rule = '', source = '';
    if (step === '申请人') {
      u = userByName(o.applicant);
      rule = '系统所有用户均可发起采购申请'; source = '人员管理 · 全部启用用户';
    } else if (step === '采购人') {
      u = userById(st.businessManagerId);
      rule = '由商务部经理担任，全系统仅 1 人'; source = '角色管理 · 唯一角色设置';
    } else if (step === '项目经理') {
      const base = String(o.docNo || '').split('M')[0];
      const c = contracts.find((x) => x.no === o.contractNo) || contracts.find((x) => x.no === base);
      u = c ? userById(c.managerId) : null;
      rule = '按采购单合同号 / 项目号自动匹配唯一项目负责人'; source = '合同号（项目号）管理';
    } else if (step === '部门经理') {
      const ap = userByName(o.applicant);
      u = ap ? userById(ap.deptManagerId) : null;
      rule = '自动关联申请人所属部门的部门经理'; source = '人员管理 · 所属部门经理';
    } else if (step === '公司经理') {
      u = userById(st.generalManagerId);
      rule = '全系统仅 1 人'; source = '角色管理 · 唯一角色设置';
    }
    return { step, name: u ? u.name : '', userId: u ? u.id : '', ok: !!u, rule, source };
  });
}
/* 单据与用户关系：mine=我的，related=与我相关 */
function orderRelation(o, me) {
  if (!me) return { mine: false, related: false, tags: [] };
  const tags = []; let mine = false, related = false;
  if (o.applicant === me.name) { mine = true; tags.push('我发起'); }
  const resolved = resolveApprovers(o);
  if (o.step < 5 && o.status !== '已驳回' && o.status !== '草稿') {
    const cur = resolved.find((x) => x.step === APPROVAL_STEPS[o.step]);
    if (cur && cur.name === me.name) { mine = true; tags.push('待我审批'); }
  }
  if ((o.approvals || []).some((a) => a.name === me.name)) { mine = true; tags.push('我已签署'); }
  if (o.step >= 5 && isBuyer(me.id) && o.status !== '已交付') { mine = true; tags.push('待我采购处理'); }
  if (resolved.some((x) => x.name === me.name)) { related = true; if (!mine) tags.push('我是审批人'); }
  const ap = userByName(o.applicant);
  if (ap && ap.dept && ap.dept === me.dept) { related = true; if (!mine) tags.push('本部门'); }
  if (ap && ap.deptManagerId === me.id) { related = true; if (!mine) tags.push('下属申请'); }
  const c = allContracts().find((x) => x.no === o.contractNo);
  if (c && c.managerId === me.id) { related = true; if (!mine) tags.push('我负责项目'); }
  return { mine, related: related || mine, tags };
}

/* ---------- 数据范围 ---------- */
/* 采购单管理：仅当前用户所属部门下的项目；跨部门单据仅在其为参与人时可见 */
function deptProjects(me) {
  const dept = (me && me.dept) || '';
  return allContracts().filter((c) => (c.dept || '') === dept);
}
function scopedOrders(me, opts) {
  opts = opts || {};
  const orders = D.loadOrders();
  const companyId = opts.companyId;
  const scope = opts.scope || 'company';
  let list = orders;
  if (scope !== 'all' && companyId) list = list.filter((o) => (o.companyId || '') === companyId);
  if (opts.deptOnly) {
    const nos = {}; deptProjects(me).forEach((c) => { nos[c.no] = 1; });
    list = list.filter((o) => nos[orderContractNoOf(o)]);
  }
  return list;
}

module.exports = {
  APPROVAL_STEPS, APPROVAL_STATUS, PROCURE_STATUS, ITEM_STATUS, ADMIN_PAGES, DEFAULT_REMIND,
  rolesOf, companiesOf, userById, userByName, shapeUser, allUsers, allRoles, allCompanies, allContracts,
  settings, isAdmin, isBuyer, isOrderLocked, isValidOrder, orderContractNoOf, docSeqOf, orderTime,
  validProjectOrders, projectOrderStat, nextDocNo, resolveApprovers, orderRelation,
  deptProjects, scopedOrders
};

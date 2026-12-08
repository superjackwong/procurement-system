/* 将原型 HTML 转换为正式版前端（对接服务端 REST 接口）
   用法：node server/tools/patch-frontend.js
   输入：采购录入管理系统_高保真原型.html   输出：public/index.html */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, '采购录入管理系统_高保真原型.html');
const OUT = path.join(ROOT, 'public', 'index.html');

let html = fs.readFileSync(SRC, 'utf8');
const failed = [];
let applied = 0;

/* 版本号统一来自 build/version.json，发版只改一处 */
const VERSION = require(path.join(ROOT, 'build', 'version.json')).version;

function rep(name, oldStr, newStr) {
  const n = html.split(oldStr).length - 1;
  if (n !== 1) { failed.push(name + '（命中 ' + n + ' 次）'); return; }
  html = html.replace(oldStr, () => newStr);
  applied++;
}

/* ---------- 1. 持久化层 ---------- */
rep('持久化层', `function loadDB(){
  try{ var raw=localStorage.getItem(DB_KEY); if(raw){ var d=JSON.parse(raw); if(d&&d.orders&&d.users&&d.roles) return ensureNewFields(d); } }catch(e){}
  return seedDB();
}
function save(){ try{ localStorage.setItem(DB_KEY,JSON.stringify(db)); }catch(e){ toast('本地存储写入失败：'+e.message,'err'); } }
db = loadDB();`,
`/* 正式版：业务数据由服务端 SQLite 持久化，浏览器不再保存业务数据 */
function loadDB(){ return seedDB(); }
function save(){ if(window.__onSave) window.__onSave(); }
db = loadDB();`);

/* ---------- 2. 启动引导 ---------- */
rep('启动引导', `/* ---------- boot ---------- */
refreshTopbar();
renderDashboard();
document.getElementById('navApprCount').textContent=visibleOrders().filter(function(o){return o.step<5&&o.status!=='已驳回'&&o.status!=='草稿'}).length;
requireCompanyChoice();`,
`/* ---------- boot ---------- */
function startApp(){
  refreshTopbar();
  renderDashboard();
  var n=document.getElementById('navApprCount');
  if(n)n.textContent=visibleOrders().filter(function(o){return o.step<5&&o.status!=='已驳回'&&o.status!=='草稿'}).length;
  requireCompanyChoice();
}`);

/* ---------- 3. 人员 ---------- */
rep('保存人员', `    if(id) db.users[db.users.findIndex(function(x){return x.id===id})]=obj; else db.users.push(obj);
    save(); closeModal(); renderPeople(); refreshTopbar(); toast(id?'人员信息已更新':'人员已新增','ok');`,
`    apiSave('POST','/api/users',obj,function(){ closeModal(); renderPeople(); refreshTopbar(); toast(id?'人员信息已更新':'人员已新增（默认密码 123456）','ok'); });`);

rep('删除人员', `    db.users=db.users.filter(function(x){return x.id!==id}); save(); renderPeople(); toast('人员已删除','ok');`,
`    apiSave('DELETE','/api/users/'+id,null,function(){ renderPeople(); toast('人员已删除','ok'); });`);

/* ---------- 4. 角色 ---------- */
rep('保存角色', `    if(id) db.roles[db.roles.findIndex(function(x){return x.id===id})]=obj; else db.roles.push(obj);
    save(); closeModal(); renderRoles(); toast('角色已保存','ok');`,
`    apiSave('POST','/api/roles',obj,function(){ closeModal(); renderRoles(); toast('角色已保存','ok'); });`);

rep('删除角色', `    db.roles=db.roles.filter(function(x){return x.id!==id});
    db.users.forEach(function(u){u.roles=u.roles.filter(function(r){return r!==id})});
    save(); renderRoles(); toast('角色已删除','ok');`,
`    apiSave('DELETE','/api/roles/'+id,null,function(){ renderRoles(); toast('角色已删除','ok'); });`);

rep('唯一审批角色', `  db.settings[key]=value;
  if(key==='businessManagerId'){
    db.users.forEach(function(u){u.roles=u.roles.filter(function(r){return r!=='r7'})});
    var u=userById(value); if(u&&u.roles.indexOf('r7')<0)u.roles.push('r7');
  }else{
    db.users.forEach(function(u){u.roles=u.roles.filter(function(r){return r!=='r5'})});
    var g=userById(value); if(g&&g.roles.indexOf('r5')<0)g.roles.push('r5');
  }
  save(); renderRoles(); toast('唯一审批角色已更新','ok');`,
`  var body={}; body[key]=value;
  apiSave('PUT','/api/settings/approval-roles',body,function(){ renderRoles(); toast('唯一审批角色已更新','ok'); });`);

/* ---------- 5. 采购单 ---------- */
rep('删除采购单', `    db.orders=db.orders.filter(function(x){return x.id!==id}); save(); renderOrders(); renderDashboard(); toast('采购单已删除','ok');`,
`    apiSave('DELETE','/api/orders/'+id,null,function(){ renderOrders(); renderDashboard(); toast('采购单已删除','ok'); });`);

rep('保存单据', `function saveEditor(submit){
  if(activePage!=='editor')return;
  if(sheetLocked()){lockTip();return;}
  var L=curLayout();
  var data=collectSheetData();
  var o=currentEditId?db.orders.find(function(x){return x.id===currentEditId}):null;
  var isNewOrder=false;
  if(!o){
    /* v4：采购单号即文档编号，保存时由文档编号回填 */
    o={id:uid(),no:'',docNo:'',status:'草稿',step:0,signatures:{},approvals:[],
      version:1,approvalAssign:{},upgradeLogs:[],deptSigned:false,companyId:curCompany().id,createdAt:nowStr(),updatedAt:nowStr()};
    db.orders.push(o);
    isNewOrder=true;
  }
  o.sheetData=data;
  o.layout=JSON.parse(JSON.stringify(L));
  o.autoMail=!!(document.getElementById('autoMail')&&document.getElementById('autoMail').checked);
  var meta=sheetMeta(L,data);
  var g=function(name,fb){ var c=metaCell(meta,name,fb); return String(data[c.r+'_'+c.key]||'').trim(); };
  o.project=g('project',{r:2,key:'D'})||'未命名项目';
  o.date=g('date',{r:1,key:'J'})||todayStr();
  o.purpose=g('purpose',{r:3,key:'B'});
  o.contractNo=g('contract',{r:3,key:'J'});
  o.urgency=g('urgency',{r:4,key:'B'})||'普通';
  o.version=o.version||1;
  /* 所属部门：优先取编辑页部门选择，其次按合同号匹配 */
  var deptSel=document.getElementById('docDept');
  o.dept=(deptSel&&deptSel.value)||o.dept||(contractByNo(o.contractNo)||{}).dept||curUser().dept||'';
  var dCell=metaCell(meta,'docNo',{r:2,key:'J'});
  /* v7：新增单据保存时按项目最后一份有效采购申请单重新确定编号，避免与其他单据冲突 */
  if(isNewOrder){
    o.docNo=(data[dCell.r+'_'+dCell.key]||'').trim();
    if(!o.docNo||db.orders.some(function(x){return x.id!==o.id&&(x.docNo||'')===o.docNo})){
      o.docNo=nextDocNo(o.contractNo||'XJP0000',o.version||1,o.id);
    }
  }else if(!o.docNo){
    o.docNo=(data[dCell.r+'_'+dCell.key]||nextDocNo(o.contractNo||'XJP0000',o.version||1,o.id)).trim();
  }
  data[dCell.r+'_'+dCell.key]=o.docNo;
  o.no=o.docNo; /* 单号统一使用文档编号 */
  var old=o.items||[];
  o.items=itemsFromSheet(data,L);
  o.items.forEach(function(it,idx){if(old[idx]&&old[idx].status)it.status=old[idx].status;});
  updateHistoryFromItems(o.items);
  var sigKeys=signCells(L)||[];
  APPROVAL_STEPS.forEach(function(st,idx){
    var text=data[sigKeys[idx]]||''; var at=text.indexOf('：');
    if(at>=0&&text.slice(at+1).trim()) o.signatures[st]=text.slice(at+1).trim();
  });
  if(submit){
    var deptSel2=document.getElementById('docDept');
    if(deptSel2&&!deptSel2.value){toast('请先选择所属部门','warn');deptSel2.focus();return;}
    var missing=resolveApprovers(o).filter(function(x){return !x.ok});
    if(missing.length){
      save(); currentEditId=o.id;
      showAssignModal(o.id,missing);
      return;
    }
    o.status='待审批'; o.step=Math.min(o.step,1);
  }
  o.updatedAt=nowStr();
  save(); currentEditId=o.id;
  toast(submit?'采购单已提交审批':'采购单已保存','ok');
  navigate('orders');
}`,
`function saveEditor(submit){
  if(activePage!=='editor')return;
  if(sheetLocked()){lockTip();return;}
  var L=curLayout();
  var data=collectSheetData();
  var o=currentEditId?db.orders.find(function(x){return x.id===currentEditId}):null;
  var isNewOrder=!o;
  if(!o){
    o={id:uid(),no:'',docNo:'',status:'草稿',step:0,signatures:{},approvals:[],
      version:pendingVersion||1,approvalAssign:{},upgradeLogs:[],procureLogs:[],approvalArchive:[],
      deptSigned:false,companyId:curCompany().id,createdAt:nowStr(),updatedAt:nowStr()};
  }
  var deptSel=document.getElementById('docDept');
  if(submit&&deptSel&&!deptSel.value){toast('请先选择所属部门','warn');deptSel.focus();return;}
  o.sheetData=data;
  o.layout=JSON.parse(JSON.stringify(L));
  o.autoMail=!!(document.getElementById('autoMail')&&document.getElementById('autoMail').checked);
  var meta=sheetMeta(L,data);
  var g=function(name,fb){ var c=metaCell(meta,name,fb); return String(data[c.r+'_'+c.key]||'').trim(); };
  o.project=g('project',{r:2,key:'D'})||'未命名项目';
  o.date=g('date',{r:1,key:'J'})||todayStr();
  o.purpose=g('purpose',{r:3,key:'B'});
  o.contractNo=g('contract',{r:3,key:'J'});
  o.urgency=g('urgency',{r:4,key:'B'})||'普通';
  o.dept=(deptSel&&deptSel.value)||o.dept||(contractByNo(o.contractNo)||{}).dept||curUser().dept||'';
  var old=o.items||[];
  o.items=itemsFromSheet(data,L);
  o.items.forEach(function(it,idx){if(old[idx]&&old[idx].status)it.status=old[idx].status;});
  var sigKeys=signCells(L)||[];
  APPROVAL_STEPS.forEach(function(st,idx){
    var text=data[sigKeys[idx]]||''; var at=text.indexOf('：');
    if(at>=0&&text.slice(at+1).trim()) o.signatures[st]=text.slice(at+1).trim();
  });
  o.updatedAt=nowStr();
  /* 编号、锁定、审批人关联等规则由服务端权威校验与生成 */
  apiSave(isNewOrder?'POST':'PUT',isNewOrder?'/api/orders':'/api/orders/'+o.id,{order:o},function(res){
    var saved=res.data.order;
    currentEditId=saved.id;
    if(!submit){ toast('采购单已保存，单号 '+saved.docNo,'ok'); navigate('orders'); return; }
    apiSave('POST','/api/orders/'+saved.id+'/submit',{},function(){
      toast('采购单已提交审批','ok'); navigate('orders');
    },function(err,resp){
      var miss=(resp&&resp.data&&resp.data.missingSteps)||[];
      if(miss.length){ showAssignModal(saved.id,miss.map(function(m){return {step:m.step,rule:m.rule}})); return; }
      toast(err.message||'提交审批失败','err'); navigate('orders');
    });
  });
}`);

/* ---------- 6. 审批 ---------- */
rep('签署通过', `  var step=APPROVAL_STEPS[o.step];
  o.signatures[step]=name;
  if(step==='部门经理') o.deptSigned=true;
  o.approvals.push({step:step,name:name,time:nowStr(),type:type,dataUrl:dataUrl,remark:remark||''});
  o.step++;
  /* v5：审批阶段仅使用审批状态；全部签署完成后进入采购处理阶段，采购状态默认为「待下单」 */
  if(o.step>=5){
    o.status='待下单';
    o.procureLogs=o.procureLogs||[];
    o.procureLogs.push({action:'审批通过，转入采购处理',status:'待下单',by:name,time:nowStr(),remark:'审批流程全部签署完成，采购状态默认为「待下单」'});
  }else if(o.step>=1) o.status='合同审批中';
  var sigKeys=signCells(o.layout||defaultLayout())||[];
  if(o.sheetData && sigKeys[o.step-1]) o.sheetData[sigKeys[o.step-1]]=step+'：'+name;
  o.updatedAt=nowStr();
  if(remark) pushMessage(o,name,remark,remarkTo,'审批附言');
  var mailNote='';
  if(o.autoMail && o.step<5){
    mailNote=pushAutoMail(o,{type:'审批提醒',step:APPROVAL_STEPS[o.step],prevStep:step,prevName:name,remark:remark});
  }
  save(); closeModal(); renderApproval(); renderDashboard(); renderMsgBadge();
  var base=step==='部门经理'?'部门经理已签署，申请人现在可一键发送最新电子版':(o.step>=5?'全部签署完成，流程进入采购处理阶段，采购状态默认为“待下单”，由采购员/商务部继续维护':('「'+step+'」签署完成，流转至「'+APPROVAL_STEPS[o.step]+'」'));
  toast(base+(remark?'；附言已发送':'')+(mailNote?('；'+mailNote):''),'ok');
}`,
`  var step=APPROVAL_STEPS[o.step];
  var payload={signType:type,signerName:name,signatureDataUrl:dataUrl,remark:remark,notifyUserIds:remarkTo};
  if(type==='电子签名图片'&&window._pickedSig)payload.signatureId=window._pickedSig.id;
  apiSave('POST','/api/orders/'+o.id+'/approve',payload,function(res){
    closeModal(); renderApproval(); renderDashboard(); renderMsgBadge();
    var base=step==='部门经理'?'部门经理已签署，申请人现在可一键发送最新电子版'
      :(res.data.approvalStep>=5?'全部签署完成，流程进入采购处理阶段，采购状态默认为“待下单”，由采购员/商务部继续维护'
        :('「'+step+'」签署完成，流转至「'+(res.data.nextStep||'')+'」'));
    toast(base+(remark?'；附言已发送':''),'ok');
  });
}`);

rep('驳回', `  o.status='已驳回';
  o.approvals.push({step:step,name:name,time:nowStr(),type:'驳回',dataUrl:null,reason:reason});
  pushMessage(o,name,'驳回理由：'+reason,to,'驳回通知');
  var mailNote='';
  if(o.autoMail)mailNote=pushAutoMail(o,{type:'驳回通知',toIds:to,step:step,prevName:name,remark:'驳回理由：'+reason});
  o.updatedAt=nowStr();
  save(); closeModal(); renderApproval(); renderDashboard(); renderMsgBadge();
  toast('单据已驳回，理由已通知 '+to.map(function(id){return (userById(id)||{}).name||id}).join('、')+(mailNote?('；'+mailNote):''),'warn');
}`,
`  apiSave('POST','/api/orders/'+o.id+'/reject',{rejectReason:reason,notifyUserIds:to,rejecterName:name},function(){
    closeModal(); renderApproval(); renderDashboard(); renderMsgBadge();
    toast('单据已驳回，理由已通知 '+to.map(function(id){return (userById(id)||{}).name||id}).join('、'),'warn');
  });
}`);

rep('指定审批人', `  document.getElementById('assignConfirm').onclick=function(){
    var o=db.orders.find(function(x){return x.id===window._assignOrderId}); if(!o)return;
    document.querySelectorAll('#modalRoot select[data-step]').forEach(function(sel){
      if(sel.value)o.approvalAssign[sel.dataset.step]=sel.value;
    });
    var still=resolveApprovers(o).filter(function(x){return !x.ok});
    if(still.length){toast('仍有 '+still.length+' 个环节未指定审批人','warn');return;}
    o.status='待审批'; o.step=Math.min(o.step,1); o.updatedAt=nowStr();
    save(); closeModal(); navigate('orders'); toast('审批人已指定，采购单已提交审批','ok');
  };`,
`  document.getElementById('assignConfirm').onclick=function(){
    var o=db.orders.find(function(x){return x.id===window._assignOrderId}); if(!o)return;
    var assign={};
    document.querySelectorAll('#modalRoot select[data-step]').forEach(function(sel){
      if(sel.value)assign[sel.dataset.step]=sel.value;
    });
    apiSave('PUT','/api/orders/'+o.id+'/approvers',{assign:assign},function(res){
      var miss=res.data.missingSteps||[];
      if(miss.length){toast('仍有 '+miss.length+' 个环节未指定审批人','warn');return;}
      apiSave('POST','/api/orders/'+o.id+'/submit',{},function(){
        closeModal(); navigate('orders'); toast('审批人已指定，采购单已提交审批','ok');
      });
    });
  };`);

/* ---------- 7. 采购处理 / 状态跟踪 ---------- */
rep('商品状态', `  o.items[idx].status=sel.value; o.updatedAt=nowStr();
  o.procureLogs=o.procureLogs||[];
  o.procureLogs.push({action:'商品状态',status:sel.value,by:curUser().name,time:nowStr(),remark:(o.items[idx].model||'')+' → '+sel.value});
  save(); renderItemTrack(); toast('商品状态已更新为「'+sel.value+'」','ok');`,
`  apiSave('PUT','/api/orders/'+o.id+'/items/'+idx+'/status',{status:sel.value},function(){
    renderItemTrack(); toast('商品状态已更新为「'+sel.value+'」','ok');
  });`);

rep('采购状态', `function applyProcureStatus(o,status,source,remark){
  if(PROCURE_STATUS.indexOf(status)<0){toast('审批阶段状态不可由采购处理修改','warn');return;}
  var from=o.status;
  o.status=status;
  if(status==='已付款'&&!o.paidAt)o.paidAt=nowStr();
  o.updatedAt=nowStr();
  o.procureLogs=o.procureLogs||[];
  o.procureLogs.push({action:'采购状态',status:status,from:from,by:curUser().name,time:nowStr(),remark:remark||source||''});
  save();
  if(activePage==='tracking')renderTracking();
  if(activePage==='procure')renderProcure();
  if(activePage==='orders')renderOrders();
  renderDashboard();
  toast(orderNo(o)+' 采购状态已更新为「'+status+'」','ok');
}`,
`function applyProcureStatus(o,status,source,remark){
  if(PROCURE_STATUS.indexOf(status)<0){toast('审批阶段状态不可由采购处理修改','warn');return;}
  apiSave('PUT','/api/orders/'+o.id+'/procure',{orderStatus:status,remark:remark||source||''},function(){
    if(activePage==='tracking')renderTracking();
    if(activePage==='procure')renderProcure();
    if(activePage==='orders')renderOrders();
    renderDashboard();
    toast(orderNo(o)+' 采购状态已更新为「'+status+'」','ok');
  });
}`);

rep('采购处理保存', `  var newStatus=document.getElementById('procStatus').value;
  var remark=(document.getElementById('procRemark').value||'').trim();
  var changed=[];
  document.querySelectorAll('[data-proc-item]').forEach(function(sel){
    var idx=parseInt(sel.dataset.procItem,10);
    if(o.items[idx]&&o.items[idx].status!==sel.value){ changed.push(o.items[idx].model+'：'+o.items[idx].status+' → '+sel.value); o.items[idx].status=sel.value; }
  });
  o.procureLogs=o.procureLogs||[];
  if(changed.length)o.procureLogs.push({action:'商品状态',status:'批量更新',by:curUser().name,time:nowStr(),remark:changed.join('；')});
  if(o.status!==newStatus){
    var from=o.status;
    o.status=newStatus;
    if(newStatus==='已付款'&&!o.paidAt)o.paidAt=nowStr();
    o.procureLogs.push({action:'采购状态',status:newStatus,from:from,by:curUser().name,time:nowStr(),remark:remark||'采购处理维护'});
  }else if(remark){
    o.procureLogs.push({action:'处理备注',status:o.status,by:curUser().name,time:nowStr(),remark:remark});
  }
  o.updatedAt=nowStr();
  save(); closeModal();
  if(activePage==='procure')renderProcure();
  if(activePage==='orders')renderOrders();
  if(activePage==='tracking')renderTracking();
  renderDashboard();
  toast('采购处理已保存：采购状态「'+o.status+'」'+(changed.length?('，'+changed.length+' 项商品状态已更新'):''),'ok');
}`,
`  var newStatus=document.getElementById('procStatus').value;
  var remark=(document.getElementById('procRemark').value||'').trim();
  var itemStatuses=[];
  document.querySelectorAll('[data-proc-item]').forEach(function(sel){ itemStatuses.push(sel.value); });
  apiSave('PUT','/api/orders/'+o.id+'/procure',{orderStatus:newStatus,itemStatuses:itemStatuses,remark:remark},function(res){
    closeModal();
    if(activePage==='procure')renderProcure();
    if(activePage==='orders')renderOrders();
    if(activePage==='tracking')renderTracking();
    renderDashboard();
    var cur=db.orders.find(function(x){return x.id===id});
    toast('采购处理已保存：采购状态「'+(cur?cur.status:newStatus)+'」'+(res.data.changedItems?('，'+res.data.changedItems+' 项商品状态已更新'):''),'ok');
  });
}`);

/* ---------- 8. 版本升级 ---------- */
rep('升级版本', `function upgradeVersion(reason){
  var o=currentEditId?db.orders.find(function(x){return x.id===currentEditId}):null;
  var data=window._currentSheet||{};
  var oldVer=(o&&o.version)||pendingVersion||1;
  var v=oldVer+1;
  var doc;
  var meta0=sheetMeta(curLayout(),data);
  var cCell0=metaCell(meta0,'contract',{r:3,key:'J'});
  var contractNo=data[cCell0.r+'_'+cCell0.key]||(o&&o.contractNo)||'XJP0000';
  var wasLocked=isOrderLocked(o);
  if(o){
    var fromDoc=o.docNo;
    o.version=v;
    o.upgradeLogs.push({reason:reason,from:fromDoc,time:nowStr()});
    doc=(o.docNo||nextDocNo(contractNo,v)).replace(/R\\d+$/,'R'+pad2(v));
    o.docNo=doc; o.no=doc; o.sheetData=o.sheetData||{};
    var d0=metaCell(meta0,'docNo',{r:2,key:'J'});
    o.sheetData[d0.r+'_'+d0.key]=doc;
    /* v6：升级版本后审批流程重置，需重新走完整审批 */
    resetApprovalForNewVersion(o,reason,fromDoc,oldVer);
    save();
  }else{
    pendingVersion=v;
    doc=nextDocNo(contractNo,v);
  }
  var dCell=metaCell(meta0,'docNo',{r:2,key:'J'});
  setCellText(dCell.r,dCell.key,doc);
  if(o){o.no=doc;}
  if(wasLocked){
    window._sheetLocked=false;
    renderSheet();
    applyEditorLock();
  }
  renderDocBar();`,
`function upgradeVersion(reason){
  var o=currentEditId?db.orders.find(function(x){return x.id===currentEditId}):null;
  var data=window._currentSheet||{};
  var oldVer=(o&&o.version)||pendingVersion||1;
  var v=oldVer+1;
  var meta0=sheetMeta(curLayout(),data);
  var cCell0=metaCell(meta0,'contract',{r:3,key:'J'});
  var contractNo=data[cCell0.r+'_'+cCell0.key]||(o&&o.contractNo)||'XJP0000';
  var dCell=metaCell(meta0,'docNo',{r:2,key:'J'});
  if(!o){
    pendingVersion=v;
    var docNew=nextDocNo(contractNo,v);
    setCellText(dCell.r,dCell.key,docNew);
    renderDocBar();
    toast(reason+'：版本号由 R'+pad2(oldVer)+' 升级为 R'+pad2(v)+'，单号 '+docNew,'ok');
    return;
  }
  var wasLocked=isOrderLocked(o);
  /* 升版规则（只递增 Rxx、归档旧审批、重置流程）由服务端执行 */
  apiSave('POST','/api/orders/'+o.id+'/upgrade-version',{reason:reason},function(res){
    var doc=res.data.docNo;
    (signCells(window._layout)||[]).forEach(function(k){ if(window._currentSheet)delete window._currentSheet[k]; });
    setCellText(dCell.r,dCell.key,doc);
    window._sheetLocked=false;
    renderSheet(); applyEditorLock(); renderDocBar();
    toast(reason+'：版本号由 R'+pad2(oldVer)+' 升级为 R'+pad2(v)+'，单号 '+doc+(wasLocked?'；审批流程已重置，请修改后重新提交审批':''),'ok');
  });
  return;
  renderDocBar();`);

/* ---------- 9. 导入 ---------- */
rep('导入生成', `    db.orders.push(o); save(); closeModal(); renderDashboard();
    toast('已导入 '+pendingImportRows.length+' 条明细，生成采购单 '+orderNo(o),'ok');
    navigate('orders');`,
`    apiSave('POST','/api/orders',{order:o},function(res){
      closeModal(); renderDashboard();
      toast('已导入 '+pendingImportRows.length+' 条明细，生成采购单 '+res.data.order.docNo,'ok');
      navigate('orders');
    });`);

/* ---------- 10. 演示数据重置 → 刷新服务器数据 ---------- */
rep('重置演示', `function resetDemo(){
  confirmModal('重置演示数据','将恢复为初始的 8 张采购单、8 名人员、3 家公司、合同号库、邮件模板与历史商品库，当前修改会丢失。是否继续？',function(){
    var session=db.session;
    db=seedDB();
    db.session=session||db.session;
    if(!db.session.userId||!userById(db.session.userId))db.session.userId='u8';
    if(!companyById(db.session.companyId))db.session.companyId=db.companies[0].id;
    save(); refreshTopbar(); renderDashboard(); toast('演示数据已恢复初始状态','ok'); navigate('dashboard');
  });
}`,
`function resetDemo(){
  refreshState().then(function(){
    refreshTopbar(); renderDashboard();
    toast('已从服务器重新加载最新数据','ok'); navigate('dashboard');
  }).catch(function(e){ toast('刷新失败：'+e.message,'err'); });
}`);

/* ---------- 11. 合同（项目） ---------- */
rep('保存合同', `    var obj={id:c.id||uid(),no:no,name:document.getElementById('c_name').value.trim(),managerId:mgr,dept:dept};
    if(id)db.contracts[db.contracts.findIndex(function(x){return x.id===id})]=obj; else db.contracts.push(obj);
    /* 同步已使用该合同号的采购单所属部门 */
    db.orders.forEach(function(o){ if(o.contractNo===no)o.dept=dept; });
    save(); closeModal(); renderContracts(); toast('合同号已保存','ok');`,
`    var obj={id:c.id||uid(),no:no,name:document.getElementById('c_name').value.trim(),managerId:mgr,dept:dept};
    apiSave('POST','/api/contracts',obj,function(){ closeModal(); renderContracts(); toast('合同号已保存','ok'); });`);

rep('删除合同', `    db.contracts=db.contracts.filter(function(x){return x.id!==id}); save(); renderContracts(); toast('合同号已删除','warn');`,
`    apiSave('DELETE','/api/contracts/'+id,null,function(){ renderContracts(); toast('合同号已删除','warn'); });`);

/* ---------- 12. 邮件 ---------- */
rep('邮件渠道', `  document.getElementById('saveMailConfig').onclick=function(){
    db.mailConfig={enabled:document.getElementById('mcEnabled').checked,provider:'163企业邮箱',
      senderName:document.getElementById('mcSender').value.trim(),smtp:document.getElementById('mcSmtp').value.trim(),
      port:document.getElementById('mcPort').value.trim(),secure:document.getElementById('mcSecure').value,
      account:document.getElementById('mcAccount').value.trim(),authCode:document.getElementById('mcAuth').value.trim()};
    save(); renderMailChannel(); toast('163 邮箱渠道配置已保存','ok');
  };`,
`  document.getElementById('saveMailConfig').onclick=function(){
    var cfg={enabled:document.getElementById('mcEnabled').checked,provider:'163企业邮箱',
      senderName:document.getElementById('mcSender').value.trim(),smtp:document.getElementById('mcSmtp').value.trim(),
      port:document.getElementById('mcPort').value.trim(),secure:document.getElementById('mcSecure').value,
      account:document.getElementById('mcAccount').value.trim(),authCode:document.getElementById('mcAuth').value.trim(),
      remindSubject:db.mailConfig.remindSubject,remindBody:db.mailConfig.remindBody};
    apiSave('PUT','/api/mail/channel',cfg,function(){ renderMailChannel(); toast('163 邮箱渠道配置已保存','ok'); });
  };`);

rep('提醒模板', `  document.getElementById('saveRemind').onclick=function(){
    db.mailConfig.remindSubject=document.getElementById('rmSubject').value;
    db.mailConfig.remindBody=document.getElementById('rmBody').value;
    save(); toast('审批提醒模板已保存','ok');
  };`,
`  document.getElementById('saveRemind').onclick=function(){
    var cfg=Object.assign({},db.mailConfig,{
      remindSubject:document.getElementById('rmSubject').value,
      remindBody:document.getElementById('rmBody').value});
    apiSave('PUT','/api/mail/channel',cfg,function(){ toast('审批提醒模板已保存','ok'); });
  };`);

rep('保存邮件模板', `    var obj={id:t.id||uid(),name:name,subject:subject,to:picked('to'),cc:picked('cc'),body:document.getElementById('mtBody').value};
    if(id)db.mailTemplates[db.mailTemplates.findIndex(function(x){return x.id===id})]=obj; else db.mailTemplates.push(obj);
    save(); closeModal(); renderMailTemplates(); toast('邮件模板已保存','ok');`,
`    var obj={id:t.id||uid(),name:name,subject:subject,to:picked('to'),cc:picked('cc'),body:document.getElementById('mtBody').value};
    apiSave('POST','/api/mail/templates',obj,function(){ closeModal(); renderMailTemplates(); toast('邮件模板已保存','ok'); });`);

rep('删除邮件模板', `    db.mailTemplates=db.mailTemplates.filter(function(x){return x.id!==id}); save(); renderMailTemplates(); toast('模板已删除','ok');`,
`    apiSave('DELETE','/api/mail/templates/'+id,null,function(){ renderMailTemplates(); toast('模板已删除','ok'); });`);

rep('发送电子版', `  db.emailLogs.push({id:uid(),type:'电子版发送',orderId:o.id,no:orderNo(o),docNo:o.docNo,version:o.version||1,toNames:names(to),ccNames:names(cc),
    subject:document.getElementById('sendSubject').value.trim(),body:document.getElementById('sendBody').value,time:nowStr(),status:'已发送'});
  save(); closeModal();
  if(activePage==='mail')renderMail();
  toast('已发送采购申请单电子版至 '+names(to),'ok');`,
`  apiSave('POST','/api/orders/'+o.id+'/send-mail',{toUserIds:to,ccUserIds:cc,
    subject:document.getElementById('sendSubject').value.trim(),body:document.getElementById('sendBody').value},function(res){
    closeModal();
    if(activePage==='mail')renderMail();
    var sent=res.data.status==='已发送';
    toast(sent?('已发送采购申请单电子版至 '+names(to)):('已记录发送请求：'+res.data.status),sent?'ok':'warn');
  });`);

/* ---------- 13. 物流 ---------- */
rep('录入物流', `    var no=document.getElementById('lgNo').value.trim(); if(!no){toast('请填写物流单号','warn');return;}
    var carrier=document.getElementById('lgCarrier').value||detectCarrier(no);
    var sim=simulateLogistics(carrier,no); sim.key=key; sim.orderId=orderId; sim.itemIdx=itemIdx;
    var idx=db.logistics.findIndex(function(x){return x.key===key});
    if(idx>=0)db.logistics[idx]=sim; else db.logistics.push(sim);
    if(item.status==='未发货'||item.status==='未入库')item.status='运输中';
    o.updatedAt=nowStr(); save(); closeModal(); renderLogistics(); renderItemTrack();
    toast('物流查询完成：'+sim.latest+'，预计 '+sim.eta,'ok');`,
`    var no=document.getElementById('lgNo').value.trim(); if(!no){toast('请填写物流单号','warn');return;}
    var carrier=document.getElementById('lgCarrier').value||'';
    apiSave('POST','/api/logistics',{orderId:orderId,itemIdx:itemIdx,carrier:carrier,trackingNo:no},function(res){
      closeModal(); renderLogistics(); renderItemTrack();
      toast('物流查询完成：'+res.data.logistics.latest+'，预计 '+res.data.logistics.eta,'ok');
    });`);

rep('刷新物流', `  var lg=db.logistics.find(function(x){return x.key===key}); if(!lg)return;
  var sim=simulateLogistics(lg.carrier,lg.trackingNo);
  Object.assign(lg,sim); save(); renderLogistics();
  toast('物流已刷新：'+lg.latest+'，预计 '+lg.eta,'ok');`,
`  var lg=db.logistics.find(function(x){return x.key===key}); if(!lg)return;
  apiSave('POST','/api/logistics/'+encodeURIComponent(key)+'/refresh',{},function(res){
    renderLogistics();
    toast('物流已刷新：'+res.data.logistics.latest+'，预计 '+res.data.logistics.eta,'ok');
  });`);

/* ---------- 14. 公司 ---------- */
rep('保存公司', `    var obj={id:c.id||uid(),cnName:cn,enName:document.getElementById('cp_en').value.trim(),logo:logoData,
      status:document.getElementById('cp_status').value,remark:document.getElementById('cp_remark').value.trim()};
    if(id)db.companies[db.companies.findIndex(function(x){return x.id===id})]=obj; else db.companies.push(obj);
    /* 同步用户与公司的多对多关系 */
    db.users.forEach(function(u){
      u.companyIds=(u.companyIds||[]).filter(function(cid){return cid!==obj.id});
      if(picked.indexOf(u.id)>=0)u.companyIds.push(obj.id);
      if(!u.companyIds.length)u.companyIds=[db.companies[0].id];
    });
    if(!db.session.companyId)db.session.companyId=obj.id;
    save(); closeModal(); renderCompanies(); refreshTopbar();
    toast(id?'公司信息已更新':'公司已新增','ok');`,
`    var obj={id:c.id||uid(),cnName:cn,enName:document.getElementById('cp_en').value.trim(),logo:logoData,
      status:document.getElementById('cp_status').value,remark:document.getElementById('cp_remark').value.trim(),
      userIds:picked};
    apiSave('POST','/api/companies',obj,function(){
      closeModal(); renderCompanies(); refreshTopbar();
      toast(id?'公司信息已更新':'公司已新增','ok');
    });`);

rep('删除公司', `    db.companies=db.companies.filter(function(x){return x.id!==id});
    var fallback=db.companies[0].id;
    db.users.forEach(function(u){
      u.companyIds=(u.companyIds||[]).filter(function(cid){return cid!==id});
      if(!u.companyIds.length)u.companyIds=[fallback];
    });
    db.orders.forEach(function(o){ if(o.companyId===id)o.companyId=fallback; });
    if(db.session.companyId===id)db.session.companyId=fallback;
    save(); renderCompanies(); refreshTopbar(); renderDashboard();
    toast('公司已删除','warn');`,
`    apiSave('DELETE','/api/companies/'+id,null,function(){
      renderCompanies(); refreshTopbar(); renderDashboard();
      toast('公司已删除','warn');
    });`);

/* ---------- 15. 会话 ---------- */
rep('切换公司', `function switchCompany(id){
  db.session.companyId=id; save(); closeModal(); refreshTopbar();
  navigate(activePage);
  toast('已切换到 '+companyName(id),'ok');
}`,
`function switchCompany(id){
  apiSave('POST','/api/auth/switch-company',{companyId:id},function(){
    closeModal(); refreshTopbar(); navigate(activePage);
    toast('已切换到 '+companyName(id),'ok');
  });
}`);

rep('数据范围', `function setScope(all){
  db.session.scope=all?'all':'company'; save(); refreshTopbar();
  if(activePage!=='editor')navigate(activePage);
  toast(all?'已切换为跨公司查看全部数据':'已切换为仅当前公司数据','ok');
}`,
`function setScope(all){
  apiSave('POST','/api/auth/scope',{scope:all?'all':'company'},function(){
    refreshTopbar();
    if(activePage!=='editor')navigate(activePage);
    toast(all?'已切换为跨公司查看全部数据':'已切换为仅当前公司数据','ok');
  });
}`);

rep('用户切换', `function openUserSwitch(){
  var body='<div class="mini-note" style="margin:0 0 12px">演示用登录用户切换。选择用户后，若该用户可访问多家公司，将弹窗要求选择公司。</div>'+
    db.users.filter(function(u){return u.status==='启用'}).map(function(u){
      var n=userCompanies(u).length;
      return '<div class="user-item" onclick="switchUser(\\''+u.id+'\\')"><b>'+esc(u.name)+'</b><span style="color:#64748b;font-size:12px">'+esc(u.dept)+' · '+esc(u.title||'')+'</span><small>'+n+' 家公司</small></div>';
    }).join('');
  showModal('切换登录用户（演示）',body,'<button class="btn" onclick="closeModal()">关闭</button>');
}
function switchUser(id){
  db.session.userId=id;
  var u=userById(id); var list=userCompanies(u);
  db.session.companyId=list.length===1?list[0].id:null;
  save(); closeModal(); refreshTopbar();
  if(list.length>1)requireCompanyChoice();
  else { navigate(activePage); toast('已登录为 '+u.name,'ok'); }
}`,
`function openUserSwitch(){
  var u=curUser()||{};
  var body='<div class="mini-note" style="margin:0 0 12px">当前登录：<b>'+esc(u.name||'')+'</b>（账号 '+esc(u.username||'')+'）<br>'+esc(u.dept||'')+' · '+esc(u.title||'')+'</div>'+
    '<div class="mini-note" style="margin:0">登录账号由系统管理员在「人员管理」中维护；如需使用其他账号，请先退出登录。</div>';
  showModal('当前登录用户',body,'<button class="btn" onclick="closeModal()">关闭</button><button class="btn danger" id="btnLogout">退出登录</button>');
  document.getElementById('btnLogout').onclick=function(){ closeModal(); doLogout(); };
}
function switchUser(id){ toast('请退出登录后使用其他账号登录','warn'); }
function doLogout(){
  apiCall('POST','/api/auth/logout',{}).catch(function(){}).then(function(){
    clearToken(); showLogin();
  });
}`);

rep('选择公司', `function requireCompanyChoice(){
  var u=curUser(); var list=userCompanies(u);
  if(list.length<=1){ db.session.companyId=list[0]?list[0].id:db.companies[0].id; save(); refreshTopbar(); return false; }`,
`function requireCompanyChoice(){
  var u=curUser(); var list=userCompanies(u);
  if(list.length<=1){ return false; }`);

rep('确认公司', `function chooseCompany(id){
  db.session.companyId=id; save(); closeModal(); refreshTopbar();
  navigate(activePage==='editor'?'dashboard':activePage);
  toast('已进入 '+companyName(id),'ok');
}`,
`function chooseCompany(id){
  apiSave('POST','/api/auth/switch-company',{companyId:id},function(){
    closeModal(); refreshTopbar();
    navigate(activePage==='editor'?'dashboard':activePage);
    toast('已进入 '+companyName(id),'ok');
  });
}`);

/* ---------- 16. 消息 ---------- */
rep('消息已读', `  db.messages.forEach(function(m){m.read=true});
  save(); renderMsgBadge();`,
`  apiSave('PUT','/api/messages/read-all',{},function(){ renderMsgBadge(); });`);

/* ---------- 17. 电子签名 ---------- */
rep('保存签名', `    var isDef=document.getElementById('sg_default').value==='1';
    if(isDef)db.signatures.forEach(function(x){ if(x.userId===u.id)x.isDefault=false; });
    var obj={id:s?s.id:uid(),userId:u.id,name:nm,dataUrl:dataUrl,createdAt:s?s.createdAt:nowStr(),isDefault:isDef};
    if(id)db.signatures[db.signatures.findIndex(function(x){return x.id===id})]=obj; else db.signatures.push(obj);
    save(); closeModal(); renderSignatures(); toast(id?'电子签名已更新':'电子签名已上传','ok');`,
`    var isDef=document.getElementById('sg_default').value==='1';
    var obj={id:s?s.id:uid(),userId:u.id,name:nm,dataUrl:dataUrl,createdAt:s?s.createdAt:nowStr(),isDefault:isDef};
    apiSave('POST','/api/signatures',obj,function(){
      closeModal(); renderSignatures(); toast(id?'电子签名已更新':'电子签名已上传','ok');
    });`);

rep('默认签名', `  db.signatures.forEach(function(x){ if(x.userId===s.userId)x.isDefault=(x.id===id); });
  save(); renderSignatures(); toast('已设为 '+s.name+' 的默认签名','ok');`,
`  apiSave('PUT','/api/signatures/'+id+'/default',{},function(){ renderSignatures(); toast('已设为 '+s.name+' 的默认签名','ok'); });`);

rep('删除签名', `    db.signatures=db.signatures.filter(function(x){return x.id!==id});
    save(); renderSignatures(); toast('电子签名已删除','warn');`,
`    apiSave('DELETE','/api/signatures/'+id,null,function(){ renderSignatures(); toast('电子签名已删除','warn'); });`);

/* ---------- 18. 文案与脚本引入 ---------- */
rep('存储说明', `<div class="mini-note">所有演示数据保存在浏览器 localStorage，刷新页面不会丢失。</div>`,
`<div class="mini-note">正式版：业务数据保存在服务端数据库（SQLite），多人可同时访问，刷新或换电脑登录数据一致。</div>`);

rep('侧栏版本', `<div class="sidebar-foot">原型版本 <b>v5.0 Demo</b><br>数据保存在浏览器本地</div>`,
`<div class="sidebar-foot">正式版 <b>v${VERSION}</b><br>数据保存在服务端数据库</div>`);

rep('重置按钮1', `<div class="head-actions"><button class="btn" onclick="resetDemo()">重置演示数据</button></div>`,
`<div class="head-actions"><button class="btn" onclick="resetDemo()">刷新服务器数据</button></div>`);

rep('重置按钮2', `<button class="btn" style="width:100%" onclick="resetDemo()">↺ 恢复初始演示数据</button>`,
`<button class="btn" style="width:100%" onclick="resetDemo()">↺ 从服务器重新加载数据</button>`);

rep('引入API层', `</script>
</body>`,
`</script>
<script src="app-api.js"></script>
</body>`);

if (failed.length) {
  console.error('以下替换未命中：\n - ' + failed.join('\n - '));
  process.exit(1);
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html, 'utf8');
console.log('前端已生成：' + OUT + '（替换 ' + applied + ' 处）');

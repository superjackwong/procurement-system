/* 采购录入管理系统 · 前端 API 层
   负责：登录鉴权、令牌管理、统一接口调用、服务端状态同步。
   页面渲染逻辑沿用原型，所有写操作均经服务端接口落库。 */
(function () {
  'use strict';

  var TOKEN_KEY = 'procure_token';

  function getToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function setToken(t) { localStorage.setItem(TOKEN_KEY, t); }
  function clearToken() { localStorage.removeItem(TOKEN_KEY); }

  /* ---------- 统一请求 ---------- */
  function apiCall(method, path, body) {
    var opts = {
      method: method,
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + getToken() }
    };
    if (body !== undefined && body !== null) opts.body = JSON.stringify(body);
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return { code: 50001, message: '服务响应异常（HTTP ' + r.status + '）' }; });
    }).then(function (j) {
      if (j && j.code === 0) return j;
      var err = new Error((j && j.message) || '请求失败');
      err.code = j && j.code;
      err.data = j && j.data;
      err.resp = j;
      if (j && j.code === 40101) { clearToken(); showLogin(); }
      throw err;
    });
  }

  /* 拉取服务端全量状态，替换内存镜像 */
  function refreshState() {
    return apiCall('GET', '/api/state').then(function (j) {
      window.db = j.data; db = j.data;
      return j.data;
    });
  }

  function rerender() {
    try {
      refreshTopbar();
      if (typeof activePage === 'string' && activePage !== 'editor') navigate(activePage);
    } catch (e) { /* 忽略渲染异常 */ }
  }

  /* 写操作统一入口：调用接口 → 同步服务端状态 → 成功回调 */
  function apiSave(method, path, body, onOk, onErr) {
    return apiCall(method, path, body).then(function (j) {
      return refreshState().then(function () { if (onOk) onOk(j); return j; });
    }).catch(function (err) {
      if (err && err.code === 40101) return;
      if (onErr) { onErr(err, err.resp); return; }
      toast((err && err.message) || '操作失败', 'err');
      refreshState().then(rerender).catch(function () {});
    });
  }

  /* ---------- 登录界面 ---------- */
  var loginEl = null;
  function showLogin() {
    if (loginEl) { loginEl.style.display = 'flex'; return; }
    loginEl = document.createElement('div');
    loginEl.id = 'loginMask';
    loginEl.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;' +
      'background:linear-gradient(135deg,#1e3a8a,#2563eb 55%,#0ea5e9);font-family:"Microsoft YaHei",system-ui,sans-serif';
    loginEl.innerHTML =
      '<div style="width:380px;background:#fff;border-radius:14px;padding:32px 30px;box-shadow:0 20px 50px rgba(15,23,42,.35)">' +
      '<div style="font-size:20px;font-weight:700;color:#0f172a;margin-bottom:4px">采购录入管理系统</div>' +
      '<div style="font-size:13px;color:#64748b;margin-bottom:22px">请使用企业账号登录</div>' +
      '<div style="margin-bottom:14px"><label style="display:block;font-size:12.5px;color:#475569;margin-bottom:6px">账号</label>' +
      '<input id="lgUser" autocomplete="username" placeholder="如 admin" style="width:100%;height:38px;padding:0 12px;border:1px solid #d8dee9;border-radius:8px;font-size:14px;box-sizing:border-box"></div>' +
      '<div style="margin-bottom:18px"><label style="display:block;font-size:12.5px;color:#475569;margin-bottom:6px">密码</label>' +
      '<input id="lgPass" type="password" autocomplete="current-password" placeholder="请输入密码" style="width:100%;height:38px;padding:0 12px;border:1px solid #d8dee9;border-radius:8px;font-size:14px;box-sizing:border-box"></div>' +
      '<button id="lgBtn" style="width:100%;height:40px;border:none;border-radius:8px;background:#2563eb;color:#fff;font-size:14.5px;font-weight:600;cursor:pointer">登 录</button>' +
      '<div id="lgMsg" style="margin-top:12px;font-size:12.5px;color:#dc2626;min-height:18px"></div>' +
      '<div style="margin-top:10px;font-size:12px;color:#94a3b8">默认管理员：admin / admin</div>' +
      '</div>';
    document.body.appendChild(loginEl);

    var user = loginEl.querySelector('#lgUser');
    var pass = loginEl.querySelector('#lgPass');
    var msg = loginEl.querySelector('#lgMsg');
    var btn = loginEl.querySelector('#lgBtn');

    function submit() {
      var u = (user.value || '').trim(), p = pass.value || '';
      if (!u || !p) { msg.textContent = '请输入账号与密码'; return; }
      btn.disabled = true; btn.textContent = '登录中…'; msg.textContent = '';
      fetch('/api/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u, password: p })
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (j.code !== 0) throw new Error(j.message || '登录失败');
        setToken(j.data.token);
        return refreshState();
      }).then(function () {
        loginEl.style.display = 'none';
        startApp();
        toast('欢迎回来，' + (curUser() || {}).name, 'ok');
      }).catch(function (e) {
        msg.textContent = e.message || '登录失败';
      }).then(function () {
        btn.disabled = false; btn.textContent = '登 录';
      });
    }
    btn.onclick = submit;
    pass.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    user.addEventListener('keydown', function (e) { if (e.key === 'Enter') pass.focus(); });
    setTimeout(function () { user.focus(); }, 50);
  }
  function hideLogin() { if (loginEl) loginEl.style.display = 'none'; }

  /* ---------- 启动 ---------- */
  window.__onSave = function () {
    console.warn('[采购系统] 检测到未接管的写入调用 save()，请检查对应功能是否已对接服务端接口');
  };

  function boot() {
    var app = document.querySelector('.app');
    if (app) app.style.visibility = 'hidden';
    if (!getToken()) { showLogin(); if (app) app.style.visibility = 'visible'; return; }
    refreshState().then(function () {
      hideLogin();
      if (app) app.style.visibility = 'visible';
      startApp();
    }).catch(function () {
      clearToken();
      if (app) app.style.visibility = 'visible';
      showLogin();
    });
  }

  window.apiCall = apiCall;
  window.apiSave = apiSave;
  window.refreshState = refreshState;
  window.showLogin = showLogin;
  window.hideLogin = hideLogin;
  window.clearToken = clearToken;
  window.getToken = getToken;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

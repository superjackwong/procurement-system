<div align="center">

<img src="docs/assets/banner.svg" alt="采购录入管理系统" width="100%">

<br>

**在线采购录入 · 五环节审批 · 电子签署 · 采购处理 · 项目统计**

一套面向中小制造/工程企业的采购申请单管理系统，把纸质的《采购申请单》搬到浏览器里，
从录入、审批、签署到下单到货、物流跟踪、邮件通知全流程在线完成。

<p>
  <img alt="version" src="https://img.shields.io/badge/version-20261208-blue?style=flat-square">
  <img alt="node" src="https://img.shields.io/badge/Node.js-%E2%89%A522.5-339933?style=flat-square&logo=node.js&logoColor=white">
  <img alt="deps" src="https://img.shields.io/badge/dependencies-0-brightgreen?style=flat-square">
  <img alt="database" src="https://img.shields.io/badge/database-SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white">
  <img alt="platform" src="https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey?style=flat-square">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-green?style=flat-square">
</p>

<p>
  <a href="README.md"><b>简体中文</b></a> ·
  <a href="docs/i18n/README.en.md">English</a> ·
  <a href="docs/i18n/README.zh-TW.md">繁體中文</a> ·
  <a href="docs/i18n/README.ja.md">日本語</a> ·
  <a href="docs/i18n/README.ko.md">한국어</a>
</p>

<p>
  <a href="#-快速开始">快速开始</a> ·
  <a href="#-下载安装">下载安装</a> ·
  <a href="#-功能特性">功能特性</a> ·
  <a href="#-界面预览">界面预览</a> ·
  <a href="#-架构设计">架构设计</a> ·
  <a href="#-接口文档">接口文档</a>
</p>

</div>

---

## 📖 目录

- [为什么需要它](#-为什么需要它)
- [功能特性](#-功能特性)
- [界面预览](#-界面预览)
- [下载安装](#-下载安装)
- [快速开始](#-快速开始)
- [默认账号](#-默认账号)
- [架构设计](#-架构设计)
- [业务规则](#️-业务规则)
- [接口文档](#-接口文档)
- [开发与调试](#-开发与调试)
- [常见问题](#-常见问题)
- [路线图](#-路线图)
- [贡献指南](#-贡献指南)
- [许可证](#-许可证)

---

## 💡 为什么需要它

采购申请单是企业里最"重"的纸质流程之一：一张表要经过申请人、采购、项目经理、部门经理、公司经理签字，
中间任何一环卡住都要跑一趟；月底对项目花了多少钱、还有几张单没下单，往往只能翻 Excel 手工汇总。

本项目把这些环节全部搬到线上：

| 痛点 | 解决方式 |
|---|---|
| 纸质单据流转慢、易丢失 | 浏览器在线录入，服务端持久化，多人实时共享 |
| 签字跑腿 | 电子签名 + 环节审批，附言与驳回理由线上留痕 |
| 编号重复、版本混乱 | 服务端统一生成文档编号，审批通过后锁定，变更走升版重审 |
| 月底统计靠手工 | 项目维度自动归集有效单据、数量与金额 |
| 权限边界模糊 | 角色 + 公司 + 部门三层数据范围，服务端强制校验 |

---

## ✨ 功能特性

<table>
<tr>
<td width="50%" valign="top">

### 📝 单据录入
- 在线表格录入，按原采购申请单版式 1:1 还原
- 行增删、单元格编辑、自动换行、金额自动汇总
- **文档编号服务端生成**：`{合同号}M{5位序号}R{2位版本}`
- 明细「名称」输入时按历史采购记录自动联想规格、品牌、单价

### 🔄 审批流转
- 固定五环节：申请人 → 采购人 → 项目经理 → 部门经理 → 公司经理
- 人工指定优先，未指定按角色自动关联
- 每环节可填写附言 + 附电子签名
- **驳回必须填写理由**（服务端校验）
- 只能签自己所属环节，管理员可代签

</td>
<td width="50%" valign="top">

### 🔒 版本与锁定
- 审批通过或进入采购处理 → **只读锁定**
- 变更需「升级版本」：`R01 → R02`，清空签署、归档旧审批、重新走流程
- 历史版本与审批归档完整留存

### 📦 采购与物流
- 采购处理状态：待下单 / 已下单 / 部分到货 / 全部到货 / 已入库 / 已关闭
- 明细行独立状态跟踪
- 物流信息录入与轨迹刷新
- 仅采购员、商务经理、管理员可操作

### 🏢 组织与权限
- 多公司数据隔离，用户可归属多家公司
- 管理员可切换「本公司 / 全部公司」视图
- 侧栏菜单按角色动态渲染
- 基础管理（公司、人员、角色、合同、邮件、签名）仅管理员

</td>
</tr>
</table>

### 📤 导出与通知

- 项目维度一键导出 ZIP（单据 Excel + 附件清单）
- 审批提醒邮件（模板可配置，渠道可切换）
- 站内消息中心

---

## 🖼 界面预览

<div align="center">

| 单据列表（按项目分组） | 在线表格录入 |
|:---:|:---:|
| <img src="docs/assets/screenshot-list.png" width="440" alt="单据列表"> | <img src="docs/assets/screenshot-editor.png" width="440" alt="在线表格录入"> |

*截图为演示数据渲染结果，可用 `node server/tools/shot.js` 重新生成。*

</div>

---

## 📦 下载安装

### Windows 一键安装（推荐）

从 [Releases](https://github.com/superjackwong/procurement-system/releases) 下载最新的
`ProcureSystem-v20261208-win-x64.zip`：

```
1. 解压到任意目录（不要在压缩包里直接运行）
2. 双击「安装.cmd」
3. 选择 [1] 立即安装 → 回车
```

安装程序会自动完成：创建目录 → 复制程序 → 桌面与开始菜单快捷方式 → 放行防火墙 8888 端口 → 可选立即启动。

| 内容 | 路径 |
|---|---|
| 程序 | `%LOCALAPPDATA%\ProcureSystem\ProcureSystem.exe` |
| 数据库 | `%LOCALAPPDATA%\ProcureSystem\procure.db` |
| 卸载 | 再次运行「安装.cmd」→ 选择 `[4] 卸载` |

> **单文件 exe 说明**：由 Node.js 官方 SEA 机制打包，内嵌运行时与全部前端资源，无需安装 Node.js。
> 因未购买代码签名证书，部分杀软可能提示未签名程序，可加入信任列表或改用源码运行。

### 源码运行（全平台）

```bash
git clone https://github.com/superjackwong/procurement-system.git
cd procurement-system
node server/index.js
```

要求 **Node.js ≥ 22.5**（依赖内置 `node:sqlite`），**无需 `npm install`** —— 后端零第三方依赖。

Windows 下也可直接双击根目录的 `启动服务.bat`。

### 环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `PORT` | `8888` | 监听端口（被占用时自动顺延） |
| `HOST` | `0.0.0.0` | 监听地址，`0.0.0.0` 允许局域网访问 |
| `PROCURE_DB` | `server/data/procure.db` | 数据库文件路径 |
| `PROCURE_SEED` | `server/data/seed.json` | 种子数据路径 |
| `PROCURE_PUBLIC` | `public/` | 前端静态资源目录 |

---

## 🚀 快速开始

启动后控制台会打印访问地址：

```
======================================================
 采购录入管理系统  v20261208
 本机访问：   http://localhost:8888
 局域网访问： http://192.168.1.100:8888
 数据库文件： .../server/data/procure.db（已导入初始数据）
 默认管理员： admin / admin
======================================================
```

打开浏览器访问即可。首次启动会自动建库并导入演示数据
（3 家公司 / 8 人员 / 8 角色 / 10 合同 / 8 张采购单 / 7 个签名）。

### 推荐体验路径

```
admin 登录 → 选择公司 → 采购单管理（看分组与统计）
           → 新建采购单（体验在线表格与编号生成）
           → 提交审批 → 依次切换审批人签署
           → 审批完成（体验只读锁定）→ 升级版本
           → 采购处理 → 物流跟踪 → 项目导出
```

---

## 👤 默认账号

| 账号 | 姓名 | 部门 | 角色 | 密码 |
|---|---|---|---|---|
| `admin` | 系统管理员 | 信息部 | 系统管理员 | `admin` |
| `e001` | 张伟 | 工程部 | 申请人 / 部门经理 | `123456` |
| `e002` | 李娜 | 采购部 | 采购员 / 采购人 | `123456` |
| `e003` | 王强 | 工程部 | 申请人 / 项目经理 | `123456` |
| `e004` | 陈静 | 采购部 | 采购员 / 商务经理 | `123456` |
| `e005` | 赵敏 | 财务部 | 申请人 | `123456` |
| `e006` | 刘洋 | 总经办 | 公司经理 | `123456` |
| `e007` | 周婷 | 人力资源部 | 申请人 | `123456` |

> 除 `admin` 外，用户名均为工号小写，默认密码 `123456`。
> **生产部署请立即修改默认密码。**

---

## 🏗 架构设计

<div align="center">
<img src="docs/assets/architecture.svg" width="100%" alt="架构图">
</div>

### 技术栈

| 层 | 选型 | 说明 |
|---|---|---|
| 运行时 | Node.js ≥ 22.5 | 仅用官方标准库 |
| HTTP | `node:http` | 手写路由，无框架 |
| 数据库 | `node:sqlite` | WAL 模式，20 张表 |
| 鉴权 | `node:crypto` | scrypt 哈希 + Bearer 令牌 |
| 前端 | 原生 HTML/CSS/JS | 单页，零构建 |
| 打包 | `node:sea` + `postject` | 单文件 exe |

> **为什么不用 Spring Boot / Vue？**
> 原设计文档推荐 Spring Boot 3.3 + MySQL 8 + Vue3。实际落地时选择 Node.js + SQLite，
> 是为了做到**零依赖、一条命令启动、双击即用**。表结构与接口契约完全对齐设计文档，
> 迁移到 MySQL 只需替换 `server/db.js` 的数据访问层。

### 目录结构

```
procurement-system/
├── server/
│   ├── index.js              HTTP 服务、鉴权、全部 REST 接口
│   ├── db.js                 建表、密码哈希、种子导入、读写映射
│   ├── rules.js              业务规则：编号生成、锁定、审批人解析、数据范围
│   ├── data/seed.json        演示种子数据
│   └── tools/                种子抽取、前端补丁、e2e 测试、截图
├── public/
│   ├── index.html            前端单页（由 patch-frontend.js 生成）
│   └── app-api.js            登录、令牌、接口调用层
├── build/
│   ├── build-exe.js          构建单文件 exe
│   ├── build-release.js      打包安装 ZIP
│   ├── sea-entry.js          SEA 运行时入口
│   └── version.json          版本号唯一来源
├── installer/                Windows 安装程序（PowerShell）
├── docs/                     需求 / 数据库 / 接口 / 架构 / 多语言 README
└── dist/                     构建产物（exe、zip）
```

### 数据模型

<div align="center">
<img src="docs/assets/er.svg" width="100%" alt="ER 图">
</div>

20 张表，分四组：

- **系统**：`sys_company` `sys_user` `sys_role` `sys_user_role` `sys_user_company` `sys_setting` `sys_signature` `sys_session` `sys_audit_log`
- **业务**：`biz_contract` `biz_purchase_order` `biz_purchase_order_item` `biz_order_sheet` `biz_approval_record` `biz_approval_archive` `biz_procure_log` `biz_order_version_log` `biz_logistics` `biz_history_item`
- **通知**：`sys_mail_channel` `sys_mail_template` `sys_mail_log` `sys_message`

详见 [数据库设计](docs/02-数据库设计.md)。

---

## ⚙️ 业务规则

所有规则由**服务端强制**，前端无法绕过：

<details>
<summary><b>文档编号生成规则</b></summary>

格式：`{合同号}M{5位序号}R{2位版本}`

- 序号取该项目**最后一份有效单据**的 M 序号 + 1
- 升版记录（`is_upgrade_record`）不计入统计
- 作废、删除、被替代的单据不参与计算
- 唯一性冲突时自动递增兜底

示例：`XJP2026050M00001R01` → 第二张 `XJP2026050M00002R01`

</details>

<details>
<summary><b>版本锁定规则</b></summary>

满足任一条件即锁定，禁止编辑（返回 `40901`）：

- 审批流程已完成（`step >= 5`）
- 状态属于采购处理阶段（待下单 / 已下单 / 部分到货 / 全部到货 / 已入库 / 已关闭）

需要变更时走「升级版本」：版本号 +1、清空签署栏、归档当前审批记录、状态回退草稿、重新走 5 环节。

</details>

<details>
<summary><b>审批权限规则</b></summary>

- 只能签署自己所属环节（`cur.userId === me.id`），管理员可代签
- 驳回必须填写 `rejectReason`（返回 `42201`）
- 审批人解析：人工指定（`approvalAssign`）优先，未指定时按角色自动关联
- 唯一审批角色校验：同一环节有多个责任人时必须人工指定

</details>

<details>
<summary><b>数据范围规则</b></summary>

- 普通用户：仅本公司数据（`scope=company`）
- 管理员：可切换 `scope=all` 查看全部公司
- 采购处理：仅采购员 / 商务经理 / 管理员
- 基础管理接口：仅管理员（返回 `40301`）

</details>

---

## 🔌 接口文档

统一响应格式：

```json
{ "code": 0, "message": "OK", "data": {}, "timestamp": "2026-12-08 10:00:00" }
```

鉴权：`Authorization: Bearer <token>`（登录后签发，有效期 12 小时）

<details>
<summary><b>认证</b></summary>

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 健康检查（免鉴权） |
| POST | `/api/auth/login` | 登录 `{username, password}` |
| POST | `/api/auth/logout` | 退出 |
| GET | `/api/auth/me` | 当前用户与权限 |
| POST | `/api/auth/switch-company` | 切换公司 |
| POST | `/api/auth/scope` | 切换数据范围 |

</details>

<details>
<summary><b>采购单</b></summary>

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/state` | 全量业务状态（前端内存镜像） |
| POST | `/api/orders` | 新建（服务端生成编号） |
| PUT | `/api/orders/:id` | 保存（锁定后 40901） |
| DELETE | `/api/orders/:id` | 删除 |
| PUT | `/api/orders/:id/approvers` | 指定审批人 |
| POST | `/api/orders/:id/submit` | 提交审批 |
| POST | `/api/orders/:id/approve` | 签署通过 |
| POST | `/api/orders/:id/reject` | 驳回（理由必填） |
| POST | `/api/orders/:id/upgrade-version` | 升级版本 |
| PUT | `/api/orders/:id/procure` | 采购处理状态 |
| PUT | `/api/orders/:id/items/:idx/status` | 明细行状态 |
| POST | `/api/orders/:id/send-mail` | 发送电子版邮件 |
| GET | `/api/projects/:contractNo/stat` | 项目统计与下一编号 |

</details>

<details>
<summary><b>错误码</b></summary>

| code | 含义 |
|---|---|
| `40101` | 未登录或令牌失效 |
| `40301` | 无权限 |
| `40901` | 状态冲突（已锁定 / 流程已完成） |
| `42201` | 参数校验失败 |

完整契约见 [接口设计](docs/03-接口设计.md)。

</details>

---

## 🛠 开发与调试

```bash
# 端到端测试（21 项断言，真实后端 + jsdom）
cd server/tools && npm install && node e2e.js

# 重新生成前端（原型 → 正式版，43 处改造，幂等）
node server/tools/patch-frontend.js

# 构建单文件 exe
node build/build-exe.js

# 打包安装 ZIP
node build/build-release.js

# 界面截图（需本机 Chrome）
node server/tools/shot.js
```

### 前端改造方式

前端由高保真原型转换为正式版，改造采用**补丁脚本 + 命中断言**：

- 每处替换必须恰好命中 1 次，否则构建失败
- 43 个写点全部改为 `apiSave()` 调用
- `window.__onSave` 作为兜底告警钩子，e2e 中专门断言「无未接管的写入点」

### 版本号

统一在 `build/version.json` 维护，前端侧栏、exe 资源、安装包名、API 响应全部读取该文件。

---

## ❓ 常见问题

<details>
<summary><b>局域网其他电脑打不开？</b></summary>

1. 确认服务监听在 `0.0.0.0`：`netstat -ano | findstr :8888`
2. 放行防火墙（管理员 PowerShell）：
   ```powershell
   New-NetFirewallRule -DisplayName "ProcureSystem-8888" -Direction Inbound -Protocol TCP -LocalPort 8888 -Action Allow -Profile Any
   ```
3. 若装了代理软件（Clash 等），其虚拟网卡地址（`172.x`）不是真实局域网 IP，请用 `192.168.x` 或 `10.x`
4. 把局域网 IP 加入代理绕过列表，或临时关闭代理

</details>

<details>
<summary><b>端口 8888 被占用？</b></summary>

服务会自动顺延到 8889、8890…，控制台横幅会打印实际端口。

</details>

<details>
<summary><b>数据库怎么备份？</b></summary>

关闭服务后复制 `procure.db`（及同目录 `-wal`、`-shm` 文件），或直接复制整个 `data` 目录。

</details>

<details>
<summary><b>能迁移到 MySQL 吗？</b></summary>

可以。表结构与 `docs/02-数据库设计.md` 完全一致，只需替换 `server/db.js` 中的数据访问层，
`server/rules.js` 的业务规则无需改动。

</details>

<details>
<summary><b>单文件 exe 被杀软拦截？</b></summary>

exe 由 Node.js 官方运行时 + 内嵌资源构成，未购买代码签名证书。可加入信任列表，或改用源码运行。

</details>

---

## 🗺 路线图

- [x] 在线表格录入与版式还原
- [x] 五环节审批与电子签名
- [x] 版本锁定与升版重审
- [x] 采购处理与物流跟踪
- [x] 项目统计与 ZIP 导出
- [x] 多公司数据隔离与权限体系
- [x] Windows 单文件 exe 与一键安装
- [ ] 服务端部门数据范围接入 `/api/orders`
- [ ] 服务端生成 Excel / ZIP（支持大单据）
- [ ] 真实 SMTP 邮件（163 企业邮箱）
- [ ] 快递服务商轨迹查询 API
- [ ] 迁移 MySQL / PostgreSQL
- [ ] 审批流程可视化配置（自定义环节）

---

## 🤝 贡献指南

欢迎提交 Issue 与 Pull Request。

1. Fork 本仓库
2. 创建分支：`git checkout -b feat/your-feature`
3. 提交：`git commit -m "feat: 新增 xxx 功能"`
4. 推送：`git push origin feat/your-feature`
5. 发起 Pull Request

提交前请确保 `node server/tools/e2e.js` 全部通过。

---

## 📄 许可证

本项目基于 [MIT License](LICENSE) 开源。

---

<div align="center">
<sub>Made with ☕ and Node.js · v20261208</sub>
</div>

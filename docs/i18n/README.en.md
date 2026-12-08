<div align="center">

<img src="../assets/banner.svg" alt="Procurement Request Management System" width="100%">

<br>

**Online request entry · 5-step approval · E-signature · Procurement handling · Project statistics**

A purchase-request management system for small and mid-sized manufacturing / engineering companies.
It moves the paper-based *Purchase Request Form* into the browser — entry, approval, signature,
ordering, delivery tracking and e-mail notification all happen online.

<p>
  <img alt="version" src="https://img.shields.io/badge/version-20261208-blue?style=flat-square">
  <img alt="node" src="https://img.shields.io/badge/Node.js-%E2%89%A522.5-339933?style=flat-square&logo=node.js&logoColor=white">
  <img alt="deps" src="https://img.shields.io/badge/dependencies-0-brightgreen?style=flat-square">
  <img alt="database" src="https://img.shields.io/badge/database-SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-green?style=flat-square">
</p>

<p>
  <a href="../../README.md">简体中文</a> ·
  <a href="README.en.md"><b>English</b></a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a>
</p>

</div>

---

## Table of Contents

- [Why this project](#-why-this-project)
- [Features](#-features)
- [Screenshots](#-screenshots)
- [Installation](#-installation)
- [Quick start](#-quick-start)
- [Default accounts](#-default-accounts)
- [Architecture](#-architecture)
- [Business rules](#️-business-rules)
- [API](#-api)
- [Development](#-development)
- [FAQ](#-faq)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [License](#-license)

---

## 💡 Why this project

A purchase request is one of the heaviest paper workflows in any company: one form must be signed by
the applicant, the buyer, the project manager, the department manager and the company manager.
If any step is stuck, someone has to walk across the building. At month-end, figuring out how much
each project spent — and how many requests are still unordered — usually means manual spreadsheet work.

This project moves every step online:

| Pain point | How it is solved |
|---|---|
| Slow, lossy paper workflow | Browser-based entry, server-side persistence, shared in real time |
| Walking around for signatures | E-signature per approval step, remarks and rejection reasons recorded |
| Duplicate numbers, version chaos | Server generates document numbers; locked after approval; changes go through re-approval |
| Manual month-end statistics | Valid requests auto-aggregated per project with counts and amounts |
| Blurry permission boundaries | Three-level scoping (role / company / department), enforced server-side |

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 📝 Request entry
- Online spreadsheet mirroring the original paper form 1:1
- Row insert/delete, cell editing, auto-wrap, automatic totals
- **Document number generated server-side**: `{contractNo}M{5-digit seq}R{2-digit version}`
- Autocomplete for spec, brand and price from purchase history

### 🔄 Approval workflow
- Fixed five steps: Applicant → Buyer → Project Manager → Dept. Manager → Company Manager
- Manually assigned approvers take priority; otherwise resolved by role
- Remarks and e-signature per step
- **Rejection reason is mandatory** (validated server-side)
- Only the assigned approver can sign; admins may sign on behalf

</td>
<td width="50%" valign="top">

### 🔒 Versioning & locking
- Approved or in-procurement requests become **read-only**
- Changes require "Upgrade version": `R01 → R02`, signatures cleared, old approvals archived, re-approval
- Full history of versions and approval archives

### 📦 Procurement & logistics
- Status: pending / ordered / partially received / fully received / stocked / closed
- Per-line item status tracking
- Logistics entry and tracking refresh
- Restricted to buyers, business managers and admins

### 🏢 Organization & permissions
- Multi-company data isolation; a user may belong to several companies
- Admins can switch between "own company" and "all companies"
- Sidebar menu rendered dynamically by role
- Base data (companies, users, roles, contracts, mail, signatures) is admin-only

</td>
</tr>
</table>

### 📤 Export & notification

- One-click ZIP export per project (request Excel + attachment list)
- Approval reminder e-mails (configurable templates and channel)
- In-app message center

---

## 🖼 Screenshots

<div align="center">

| Request list (grouped by project) | Online spreadsheet entry |
|:---:|:---:|
| <img src="../assets/screenshot-list.png" width="440" alt="Request list"> | <img src="../assets/screenshot-editor.png" width="440" alt="Spreadsheet entry"> |

*Rendered with demo data. Regenerate with `node server/tools/shot.js`.*

</div>

---

## 📦 Installation

### Windows one-click installer (recommended)

Download the latest `ProcureSystem-v20261208-win-x64.zip` from
[Releases](https://github.com/superjackwong/procurement-system/releases):

```
1. Extract it anywhere (do not run it inside the archive)
2. Double-click "安装.cmd" (Install)
3. Choose [1] Install now → Enter
```

The installer creates the directory, copies the program, adds desktop and Start-menu shortcuts,
opens firewall port 8888, and optionally launches the app.

| Item | Path |
|---|---|
| Program | `%LOCALAPPDATA%\ProcureSystem\ProcureSystem.exe` |
| Database | `%LOCALAPPDATA%\ProcureSystem\procure.db` |
| Uninstall | Run "安装.cmd" again → choose `[4]` |

> **About the single-file exe**: built with the official Node.js SEA mechanism; the runtime and all
> front-end assets are embedded, so Node.js is not required. It is not code-signed, so some antivirus
> products may warn — add it to the allow-list or run from source instead.

### Run from source (any platform)

```bash
git clone https://github.com/superjackwong/procurement-system.git
cd procurement-system
node server/index.js
```

Requires **Node.js ≥ 22.5** (for the built-in `node:sqlite`). **No `npm install` needed** —
the backend has zero third-party dependencies.

### Environment variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `8888` | Listen port (auto-increments if busy) |
| `HOST` | `0.0.0.0` | Bind address; `0.0.0.0` allows LAN access |
| `PROCURE_DB` | `server/data/procure.db` | Database file path |
| `PROCURE_SEED` | `server/data/seed.json` | Seed data path |
| `PROCURE_PUBLIC` | `public/` | Static asset directory |

---

## 🚀 Quick start

The console prints the access URLs on startup:

```
======================================================
 采购录入管理系统  v20261208
 本机访问：   http://localhost:8888
 局域网访问： http://192.168.1.100:8888
 数据库文件： .../server/data/procure.db（已导入初始数据）
 默认管理员： admin / admin
======================================================
```

On first launch the database is created and demo data imported
(3 companies / 8 users / 8 roles / 10 contracts / 8 requests / 7 signatures).

### Suggested walkthrough

```
Sign in as admin → pick a company → Request list (check grouping and stats)
                → Create request (try the spreadsheet and number generation)
                → Submit for approval → sign in as each approver in turn
                → Approved (observe read-only lock) → Upgrade version
                → Procurement handling → Logistics → Project export
```

---

## 👤 Default accounts

| Username | Name | Department | Roles | Password |
|---|---|---|---|---|
| `admin` | System Administrator | IT | System Administrator | `admin` |
| `e001` | Zhang Wei | Engineering | Applicant / Dept. Manager | `123456` |
| `e002` | Li Na | Procurement | Buyer / Purchaser | `123456` |
| `e003` | Wang Qiang | Engineering | Applicant / Project Manager | `123456` |
| `e004` | Chen Jing | Procurement | Buyer / Business Manager | `123456` |
| `e005` | Zhao Min | Finance | Applicant | `123456` |
| `e006` | Liu Yang | General Office | Company Manager | `123456` |
| `e007` | Zhou Ting | HR | Applicant | `123456` |

> Usernames (except `admin`) are lowercase employee IDs; default password is `123456`.
> **Change the default passwords immediately in production.**

---

## 🏗 Architecture

<div align="center">
<img src="../assets/architecture.svg" width="100%" alt="Architecture">
</div>

### Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Runtime | Node.js ≥ 22.5 | Standard library only |
| HTTP | `node:http` | Hand-rolled router, no framework |
| Database | `node:sqlite` | WAL mode, 20 tables |
| Auth | `node:crypto` | scrypt hashing + Bearer tokens |
| Front-end | Vanilla HTML/CSS/JS | Single page, no build step |
| Packaging | `node:sea` + `postject` | Single-file exe |

> **Why not Spring Boot / Vue?**
> The original design doc recommended Spring Boot 3.3 + MySQL 8 + Vue 3. Node.js + SQLite was chosen
> so the system is **dependency-free, starts with one command and runs by double-click**.
> Table structures and API contracts follow the design document exactly; migrating to MySQL only
> requires replacing the data-access layer in `server/db.js`.

### Project layout

```
procurement-system/
├── server/
│   ├── index.js             HTTP server, auth, all REST endpoints
│   ├── db.js                Schema, password hashing, seeding, mapping
│   ├── rules.js             Business rules: numbering, locking, approvers, scoping
│   ├── data/seed.json       Demo seed data
│   └── tools/               Seed extraction, front-end patch, e2e tests, screenshots
├── public/
│   ├── index.html           Front-end SPA (generated by patch-frontend.js)
│   └── app-api.js           Login, token, API layer
├── build/
│   ├── build-exe.js         Build single-file exe
│   ├── build-release.js     Package installer ZIP
│   ├── sea-entry.js         SEA runtime entry
│   └── version.json         Single source of truth for the version
├── installer/               Windows installer (PowerShell)
├── docs/                    Requirements / DB / API / architecture / i18n READMEs
└── dist/                    Build artifacts (exe, zip)
```

### Data model

<div align="center">
<img src="../assets/er.svg" width="100%" alt="ER diagram">
</div>

20 tables in three groups:

- **System**: `sys_company` `sys_user` `sys_role` `sys_user_role` `sys_user_company` `sys_setting` `sys_signature` `sys_session` `sys_audit_log`
- **Business**: `biz_contract` `biz_purchase_order` `biz_purchase_order_item` `biz_order_sheet` `biz_approval_record` `biz_approval_archive` `biz_procure_log` `biz_order_version_log` `biz_logistics` `biz_history_item`
- **Notification**: `sys_mail_channel` `sys_mail_template` `sys_mail_log` `sys_message`

See [database design](../02-数据库设计.md) (Chinese).

---

## ⚙️ Business rules

All rules are **enforced server-side** and cannot be bypassed by the client:

<details>
<summary><b>Document numbering</b></summary>

Format: `{contractNo}M{5-digit seq}R{2-digit version}`

- The sequence is the highest M-number of valid requests in the project plus one
- Upgrade records (`is_upgrade_record`) are excluded
- Voided, deleted and superseded requests do not participate
- Auto-increments again on uniqueness conflict

Example: `XJP2026050M00001R01` → next request `XJP2026050M00002R01`

</details>

<details>
<summary><b>Version locking</b></summary>

Locked (editing returns `40901`) when either condition holds:

- Approval finished (`step >= 5`)
- Status is in the procurement phase (pending / ordered / partially received / fully received / stocked / closed)

To change a locked request, use "Upgrade version": version +1, signatures cleared, current approval
records archived, status reset to draft, and the five steps run again.

</details>

<details>
<summary><b>Approval permissions</b></summary>

- An approver may only sign their own step (`cur.userId === me.id`); admins may sign on behalf
- Rejection requires `rejectReason` (returns `42201`)
- Approver resolution: manual assignment (`approvalAssign`) first, then role-based
- Unique approval role: if a step has several candidates, manual assignment is required

</details>

<details>
<summary><b>Data scoping</b></summary>

- Regular users: own company only (`scope=company`)
- Admins: may switch to `scope=all` to see every company
- Procurement handling: buyers, business managers, admins only
- Base-data endpoints: admins only (returns `40301`)

</details>

---

## 🔌 API

Uniform response envelope:

```json
{ "code": 0, "message": "OK", "data": {}, "timestamp": "2026-12-08 10:00:00" }
```

Auth: `Authorization: Bearer <token>` (issued on login, valid for 12 hours)

<details>
<summary><b>Authentication</b></summary>

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Health check (public) |
| POST | `/api/auth/login` | Login `{username, password}` |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/auth/me` | Current user and permissions |
| POST | `/api/auth/switch-company` | Switch company |
| POST | `/api/auth/scope` | Switch data scope |

</details>

<details>
<summary><b>Requests</b></summary>

| Method | Path | Description |
|---|---|---|
| GET | `/api/state` | Full business state (client mirror) |
| POST | `/api/orders` | Create (number generated server-side) |
| PUT | `/api/orders/:id` | Save (40901 when locked) |
| DELETE | `/api/orders/:id` | Delete |
| PUT | `/api/orders/:id/approvers` | Assign approvers |
| POST | `/api/orders/:id/submit` | Submit for approval |
| POST | `/api/orders/:id/approve` | Approve / sign |
| POST | `/api/orders/:id/reject` | Reject (reason mandatory) |
| POST | `/api/orders/:id/upgrade-version` | Upgrade version |
| PUT | `/api/orders/:id/procure` | Procurement status |
| PUT | `/api/orders/:id/items/:idx/status` | Line item status |
| POST | `/api/orders/:id/send-mail` | Send request by e-mail |
| GET | `/api/projects/:contractNo/stat` | Project statistics and next number |

</details>

<details>
<summary><b>Error codes</b></summary>

| code | Meaning |
|---|---|
| `40101` | Not signed in / token expired |
| `40301` | Permission denied |
| `40901` | State conflict (locked / already completed) |
| `42201` | Validation failed |

Full contract in [API design](../03-接口设计.md) (Chinese).

</details>

---

## 🛠 Development

```bash
# End-to-end tests (21 assertions, real backend + jsdom)
cd server/tools && npm install && node e2e.js

# Regenerate the front-end (prototype → production, 43 patches, idempotent)
node server/tools/patch-frontend.js

# Build the single-file exe
node build/build-exe.js

# Package the installer ZIP
node build/build-release.js

# Screenshots (requires local Chrome)
node server/tools/shot.js
```

### How the front-end is produced

The production front-end is derived from the high-fidelity prototype by a **patch script with hit assertions**:

- Every replacement must match exactly once, otherwise the build fails
- All 43 write points are routed through `apiSave()`
- `window.__onSave` acts as a safety hook; e2e asserts "no unhandled write points"

### Versioning

The version lives in `build/version.json` and is consumed by the sidebar, the exe assets,
the installer package name and the API response.

---

## ❓ FAQ

<details>
<summary><b>Other computers on the LAN cannot open it</b></summary>

1. Verify the server listens on `0.0.0.0`: `netstat -ano | findstr :8888`
2. Open the firewall (admin PowerShell):
   ```powershell
   New-NetFirewallRule -DisplayName "ProcureSystem-8888" -Direction Inbound -Protocol TCP -LocalPort 8888 -Action Allow -Profile Any
   ```
3. Proxy tools (Clash etc.) expose a virtual adapter (`172.x`) that is **not** a real LAN IP — use `192.168.x` or `10.x`
4. Add the LAN IP to the proxy bypass list, or disable the proxy temporarily

</details>

<details>
<summary><b>Port 8888 is taken</b></summary>

The server automatically tries 8889, 8890… and prints the actual port in the banner.

</details>

<details>
<summary><b>How do I back up?</b></summary>

Stop the service and copy `procure.db` (plus the `-wal` and `-shm` files in the same folder),
or simply copy the whole `data` directory.

</details>

<details>
<summary><b>Can I migrate to MySQL?</b></summary>

Yes. The schema matches `docs/02-数据库设计.md`; only the data-access layer in `server/db.js`
needs replacing. Business rules in `server/rules.js` stay untouched.

</details>

---

## 🗺 Roadmap

- [x] Online spreadsheet entry with faithful form layout
- [x] Five-step approval with e-signatures
- [x] Version locking and re-approval
- [x] Procurement handling and logistics
- [x] Project statistics and ZIP export
- [x] Multi-company isolation and permissions
- [x] Windows single-file exe and one-click installer
- [ ] Department scoping server-side for `/api/orders`
- [ ] Server-generated Excel / ZIP for large requests
- [ ] Real SMTP e-mail (163 enterprise mailbox)
- [ ] Courier tracking provider API
- [ ] MySQL / PostgreSQL migration
- [ ] Visual workflow configuration

---

## 🤝 Contributing

Issues and pull requests are welcome.

1. Fork the repository
2. Create a branch: `git checkout -b feat/your-feature`
3. Commit: `git commit -m "feat: add xxx"`
4. Push: `git push origin feat/your-feature`
5. Open a pull request

Make sure `node server/tools/e2e.js` passes before submitting.

---

## 📄 License

Released under the [MIT License](../../LICENSE).

---

<div align="center">
<sub>Made with ☕ and Node.js · v20261208</sub>
</div>

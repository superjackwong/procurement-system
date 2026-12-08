<div align="center">

<img src="../assets/banner.svg" alt="採購錄入管理系統" width="100%">

<br>

**線上採購錄入 · 五環節審批 · 電子簽章 · 採購處理 · 專案統計**

一套面向中小製造／工程企業的採購申請單管理系統，把紙本的《採購申請單》搬到瀏覽器裡，
從錄入、審批、簽章到下單到貨、物流追蹤、郵件通知全流程線上完成。

<p>
  <img alt="version" src="https://img.shields.io/badge/version-20261208-blue?style=flat-square">
  <img alt="node" src="https://img.shields.io/badge/Node.js-%E2%89%A522.5-339933?style=flat-square&logo=node.js&logoColor=white">
  <img alt="deps" src="https://img.shields.io/badge/dependencies-0-brightgreen?style=flat-square">
  <img alt="database" src="https://img.shields.io/badge/database-SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-green?style=flat-square">
</p>

<p>
  <a href="../../README.md">简体中文</a> ·
  <a href="README.en.md">English</a> ·
  <a href="README.zh-TW.md"><b>繁體中文</b></a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a>
</p>

</div>

---

## 目錄

- [為什麼需要它](#-為什麼需要它)
- [功能特性](#-功能特性)
- [介面預覽](#-介面預覽)
- [下載安裝](#-下載安裝)
- [快速開始](#-快速開始)
- [預設帳號](#-預設帳號)
- [架構設計](#-架構設計)
- [業務規則](#️-業務規則)
- [API 文件](#-api-文件)
- [開發與除錯](#-開發與除錯)
- [常見問題](#-常見問題)
- [發展藍圖](#-發展藍圖)
- [貢獻指南](#-貢獻指南)
- [授權條款](#-授權條款)

---

## 💡 為什麼需要它

採購申請單是企業裡最「重」的紙本流程之一：一張表要經過申請人、採購、專案經理、部門經理、公司經理簽字，
中間任何一環卡住都要跑一趟；月底對專案花了多少錢、還有幾張單沒下單，往往只能翻 Excel 手工彙總。

本專案把這些環節全部搬到線上：

| 痛點 | 解決方式 |
|---|---|
| 紙本單據流轉慢、易遺失 | 瀏覽器線上錄入，伺服器端持久化，多人即時共享 |
| 簽字跑腿 | 電子簽章 + 環節審批，附註與駁回理由線上留痕 |
| 編號重複、版本混亂 | 伺服器端統一產生文件編號，審批通過後鎖定，變更走升版重審 |
| 月底統計靠手工 | 以專案為維度自動歸集有效單據、數量與金額 |
| 權限邊界模糊 | 角色 + 公司 + 部門三層資料範圍，伺服器端強制校驗 |

---

## ✨ 功能特性

<table>
<tr>
<td width="50%" valign="top">

### 📝 單據錄入
- 線上表格錄入，依原採購申請單版式 1:1 還原
- 列增刪、儲存格編輯、自動換行、金額自動彙總
- **文件編號由伺服器端產生**：`{合約號}M{5位序號}R{2位版本}`
- 明細「名稱」輸入時依歷史採購記錄自動聯想規格、品牌、單價

### 🔄 審批流轉
- 固定五環節：申請人 → 採購人 → 專案經理 → 部門經理 → 公司經理
- 人工指定優先，未指定則依角色自動關聯
- 每環節可填寫附註 + 附電子簽章
- **駁回必須填寫理由**（伺服器端校驗）
- 只能簽自己所屬環節，管理員可代簽

</td>
<td width="50%" valign="top">

### 🔒 版本與鎖定
- 審批通過或進入採購處理 → **唯讀鎖定**
- 變更需「升級版本」：`R01 → R02`，清空簽章、歸檔舊審批、重新走流程
- 歷史版本與審批歸檔完整留存

### 📦 採購與物流
- 採購處理狀態：待下單／已下單／部分到貨／全部到貨／已入庫／已關閉
- 明細列獨立狀態追蹤
- 物流資訊錄入與軌跡更新
- 僅採購員、商務經理、管理員可操作

### 🏢 組織與權限
- 多公司資料隔離，使用者可歸屬多家公司
- 管理員可切換「本公司／全部公司」檢視
- 側欄選單依角色動態呈現
- 基礎管理（公司、人員、角色、合約、郵件、簽章）僅管理員

</td>
</tr>
</table>

### 📤 匯出與通知

- 專案維度一鍵匯出 ZIP（單據 Excel + 附件清單）
- 審批提醒郵件（範本可設定，通道可切換）
- 站內訊息中心

---

## 🖼 介面預覽

<div align="center">

| 單據清單（依專案分組） | 線上表格錄入 |
|:---:|:---:|
| <img src="../assets/screenshot-list.png" width="440" alt="單據清單"> | <img src="../assets/screenshot-editor.png" width="440" alt="線上表格錄入"> |

*以展示資料呈現，可用 `node server/tools/shot.js` 重新產生。*

</div>

---

## 📦 下載安裝

### Windows 一鍵安裝（建議）

從 [Releases](https://github.com/superjackwong/procurement-system/releases) 下載最新的
`ProcureSystem-v20261208-win-x64.zip`：

```
1. 解壓縮到任意目錄（不要在壓縮檔內直接執行）
2. 雙擊「安装.cmd」（安裝）
3. 選擇 [1] 立即安裝 → Enter
```

安裝程式會自動完成：建立目錄 → 複製程式 → 桌面與開始功能表捷徑 → 放行防火牆 8888 埠 → 可選擇立即啟動。

| 內容 | 路徑 |
|---|---|
| 程式 | `%LOCALAPPDATA%\ProcureSystem\ProcureSystem.exe` |
| 資料庫 | `%LOCALAPPDATA%\ProcureSystem\procure.db` |
| 解除安裝 | 再次執行「安装.cmd」→ 選擇 `[4]` |

> **單一檔案 exe 說明**：以 Node.js 官方 SEA 機制打包，內嵌執行環境與全部前端資源，不需安裝 Node.js。
> 因未購買程式碼簽章憑證，部分防毒軟體可能提示未簽章程式，可加入信任清單或改用原始碼執行。

### 以原始碼執行（全平台）

```bash
git clone https://github.com/superjackwong/procurement-system.git
cd procurement-system
node server/index.js
```

需要 **Node.js ≥ 22.5**（使用內建 `node:sqlite`），**不需 `npm install`** —— 後端零第三方相依。

### 環境變數

| 變數 | 預設值 | 說明 |
|---|---|---|
| `PORT` | `8888` | 監聽埠（被占用時自動遞增） |
| `HOST` | `0.0.0.0` | 綁定位址，`0.0.0.0` 允許區域網路存取 |
| `PROCURE_DB` | `server/data/procure.db` | 資料庫檔案路徑 |
| `PROCURE_SEED` | `server/data/seed.json` | 種子資料路徑 |
| `PROCURE_PUBLIC` | `public/` | 前端靜態資源目錄 |

---

## 🚀 快速開始

啟動後主控台會列印存取位址：

```
======================================================
 采购录入管理系统  v20261208
 本机访问：   http://localhost:8888
 局域网访问： http://192.168.1.100:8888
 数据库文件： .../server/data/procure.db（已导入初始数据）
 默认管理员： admin / admin
======================================================
```

首次啟動會自動建立資料庫並匯入展示資料
（3 家公司／8 位人員／8 個角色／10 份合約／8 張採購單／7 個簽章）。

### 建議體驗路徑

```
admin 登入 → 選擇公司 → 採購單管理（看分組與統計）
           → 新增採購單（體驗線上表格與編號產生）
           → 提交審批 → 依序切換審批人簽署
           → 審批完成（體驗唯讀鎖定）→ 升級版本
           → 採購處理 → 物流追蹤 → 專案匯出
```

---

## 👤 預設帳號

| 帳號 | 姓名 | 部門 | 角色 | 密碼 |
|---|---|---|---|---|
| `admin` | 系統管理員 | 資訊部 | 系統管理員 | `admin` |
| `e001` | 張偉 | 工程部 | 申請人／部門經理 | `123456` |
| `e002` | 李娜 | 採購部 | 採購員／採購人 | `123456` |
| `e003` | 王強 | 工程部 | 申請人／專案經理 | `123456` |
| `e004` | 陳靜 | 採購部 | 採購員／商務經理 | `123456` |
| `e005` | 趙敏 | 財務部 | 申請人 | `123456` |
| `e006` | 劉洋 | 總經理室 | 公司經理 | `123456` |
| `e007` | 周婷 | 人力資源部 | 申請人 | `123456` |

> 除 `admin` 外，帳號為工號小寫，預設密碼 `123456`。
> **正式部署請立即變更預設密碼。**

---

## 🏗 架構設計

<div align="center">
<img src="../assets/architecture.svg" width="100%" alt="架構圖">
</div>

### 技術棧

| 層 | 選型 | 說明 |
|---|---|---|
| 執行環境 | Node.js ≥ 22.5 | 僅使用官方標準函式庫 |
| HTTP | `node:http` | 手寫路由，無框架 |
| 資料庫 | `node:sqlite` | WAL 模式，20 張表 |
| 驗證 | `node:crypto` | scrypt 雜湊 + Bearer 權杖 |
| 前端 | 原生 HTML/CSS/JS | 單頁，零建置 |
| 打包 | `node:sea` + `postject` | 單一檔案 exe |

> **為何不用 Spring Boot / Vue？**
> 原設計文件建議 Spring Boot 3.3 + MySQL 8 + Vue 3。本專案選擇 Node.js + SQLite，
> 是為了做到**零相依、一行指令啟動、雙擊即用**。表結構與 API 契約完全對齊設計文件，
> 遷移至 MySQL 只需替換 `server/db.js` 的資料存取層。

### 目錄結構

```
procurement-system/
├── server/
│   ├── index.js             HTTP 服務、驗證、全部 REST 介面
│   ├── db.js                建表、密碼雜湊、種子匯入、讀寫對應
│   ├── rules.js             業務規則：編號產生、鎖定、審批人解析、資料範圍
│   ├── data/seed.json       展示種子資料
│   └── tools/               種子擷取、前端補丁、e2e 測試、截圖
├── public/
│   ├── index.html           前端單頁（由 patch-frontend.js 產生）
│   └── app-api.js           登入、權杖、介面呼叫層
├── build/
│   ├── build-exe.js         建置單一檔案 exe
│   ├── build-release.js     打包安裝 ZIP
│   ├── sea-entry.js         SEA 執行入口
│   └── version.json         版本號唯一來源
├── installer/               Windows 安裝程式（PowerShell）
├── docs/                    需求／資料庫／介面／架構／多語言 README
└── dist/                    建置產物（exe、zip）
```

### 資料模型

<div align="center">
<img src="../assets/er.svg" width="100%" alt="ER 圖">
</div>

20 張表，分三組：

- **系統**：`sys_company` `sys_user` `sys_role` `sys_user_role` `sys_user_company` `sys_setting` `sys_signature` `sys_session` `sys_audit_log`
- **業務**：`biz_contract` `biz_purchase_order` `biz_purchase_order_item` `biz_order_sheet` `biz_approval_record` `biz_approval_archive` `biz_procure_log` `biz_order_version_log` `biz_logistics` `biz_history_item`
- **通知**：`sys_mail_channel` `sys_mail_template` `sys_mail_log` `sys_message`

詳見 [資料庫設計](../02-数据库设计.md)（簡體中文）。

---

## ⚙️ 業務規則

所有規則由**伺服器端強制**，前端無法繞過：

<details>
<summary><b>文件編號產生規則</b></summary>

格式：`{合約號}M{5位序號}R{2位版本}`

- 序號取該專案**最後一份有效單據**的 M 序號 + 1
- 升版記錄（`is_upgrade_record`）不計入
- 作廢、刪除、被取代的單據不參與計算
- 唯一性衝突時自動遞增

範例：`XJP2026050M00001R01` → 下一張 `XJP2026050M00002R01`

</details>

<details>
<summary><b>版本鎖定規則</b></summary>

符合任一條件即鎖定，禁止編輯（回傳 `40901`）：

- 審批流程已完成（`step >= 5`）
- 狀態屬於採購處理階段（待下單／已下單／部分到貨／全部到貨／已入庫／已關閉）

需要變更時走「升級版本」：版本號 +1、清空簽章欄、歸檔目前審批記錄、狀態回到草稿、重新走五環節。

</details>

<details>
<summary><b>審批權限規則</b></summary>

- 只能簽署自己所屬環節（`cur.userId === me.id`），管理員可代簽
- 駁回必須填寫 `rejectReason`（回傳 `42201`）
- 審批人解析：人工指定（`approvalAssign`）優先，未指定則依角色自動關聯
- 唯一審批角色校驗：同一環節有多位責任人時必須人工指定

</details>

<details>
<summary><b>資料範圍規則</b></summary>

- 一般使用者：僅本公司資料（`scope=company`）
- 管理員：可切換 `scope=all` 檢視全部公司
- 採購處理：僅採購員／商務經理／管理員
- 基礎管理介面：僅管理員（回傳 `40301`）

</details>

---

## 🔌 API 文件

統一回應格式：

```json
{ "code": 0, "message": "OK", "data": {}, "timestamp": "2026-12-08 10:00:00" }
```

驗證：`Authorization: Bearer <token>`（登入後簽發，有效期 12 小時）

<details>
<summary><b>驗證</b></summary>

| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | `/api/health` | 健康檢查（免驗證） |
| POST | `/api/auth/login` | 登入 `{username, password}` |
| POST | `/api/auth/logout` | 登出 |
| GET | `/api/auth/me` | 目前使用者與權限 |
| POST | `/api/auth/switch-company` | 切換公司 |
| POST | `/api/auth/scope` | 切換資料範圍 |

</details>

<details>
<summary><b>採購單</b></summary>

| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | `/api/state` | 全部業務狀態（前端記憶體鏡像） |
| POST | `/api/orders` | 新增（伺服器端產生編號） |
| PUT | `/api/orders/:id` | 儲存（鎖定後 40901） |
| DELETE | `/api/orders/:id` | 刪除 |
| PUT | `/api/orders/:id/approvers` | 指定審批人 |
| POST | `/api/orders/:id/submit` | 提交審批 |
| POST | `/api/orders/:id/approve` | 簽署通過 |
| POST | `/api/orders/:id/reject` | 駁回（理由必填） |
| POST | `/api/orders/:id/upgrade-version` | 升級版本 |
| PUT | `/api/orders/:id/procure` | 採購處理狀態 |
| PUT | `/api/orders/:id/items/:idx/status` | 明細列狀態 |
| POST | `/api/orders/:id/send-mail` | 寄送電子版郵件 |
| GET | `/api/projects/:contractNo/stat` | 專案統計與下一編號 |

</details>

<details>
<summary><b>錯誤碼</b></summary>

| code | 含義 |
|---|---|
| `40101` | 未登入或權杖失效 |
| `40301` | 無權限 |
| `40901` | 狀態衝突（已鎖定／流程已完成） |
| `42201` | 參數校驗失敗 |

完整契約見 [介面設計](../03-接口设计.md)（簡體中文）。

</details>

---

## 🛠 開發與除錯

```bash
# 端對端測試（21 項斷言，真實後端 + jsdom）
cd server/tools && npm install && node e2e.js

# 重新產生前端（原型 → 正式版，43 處改造，可重複執行）
node server/tools/patch-frontend.js

# 建置單一檔案 exe
node build/build-exe.js

# 打包安裝 ZIP
node build/build-release.js

# 介面截圖（需本機 Chrome）
node server/tools/shot.js
```

### 前端改造方式

前端由高擬真原型轉換為正式版，改造採用**補丁腳本 + 命中斷言**：

- 每處替換必須恰好命中 1 次，否則建置失敗
- 43 個寫入點全部改為 `apiSave()` 呼叫
- `window.__onSave` 作為防護鉤子，e2e 中專門斷言「無未接管的寫入點」

### 版本號

統一在 `build/version.json` 維護，前端側欄、exe 資源、安裝包名稱、API 回應全部讀取該檔案。

---

## ❓ 常見問題

<details>
<summary><b>區域網路其他電腦打不開？</b></summary>

1. 確認服務監聽在 `0.0.0.0`：`netstat -ano | findstr :8888`
2. 放行防火牆（管理員 PowerShell）：
   ```powershell
   New-NetFirewallRule -DisplayName "ProcureSystem-8888" -Direction Inbound -Protocol TCP -LocalPort 8888 -Action Allow -Profile Any
   ```
3. 若安裝了代理軟體（Clash 等），其虛擬網卡位址（`172.x`）不是真實區域網路 IP，請用 `192.168.x` 或 `10.x`
4. 將區域網路 IP 加入代理繞過清單，或暫時關閉代理

</details>

<details>
<summary><b>埠 8888 被占用？</b></summary>

服務會自動遞增到 8889、8890…，主控台橫幅會列印實際埠號。

</details>

<details>
<summary><b>資料庫如何備份？</b></summary>

關閉服務後複製 `procure.db`（及同目錄 `-wal`、`-shm` 檔案），或直接複製整個 `data` 目錄。

</details>

<details>
<summary><b>可以遷移到 MySQL 嗎？</b></summary>

可以。表結構與 `docs/02-数据库设计.md` 完全一致，只需替換 `server/db.js` 的資料存取層，
`server/rules.js` 的業務規則無需修改。

</details>

---

## 🗺 發展藍圖

- [x] 線上表格錄入與版式還原
- [x] 五環節審批與電子簽章
- [x] 版本鎖定與升版重審
- [x] 採購處理與物流追蹤
- [x] 專案統計與 ZIP 匯出
- [x] 多公司資料隔離與權限體系
- [x] Windows 單一檔案 exe 與一鍵安裝
- [ ] 伺服器端部門資料範圍接入 `/api/orders`
- [ ] 伺服器端產生 Excel／ZIP（支援大單據）
- [ ] 真實 SMTP 郵件（163 企業信箱）
- [ ] 快遞服務商軌跡查詢 API
- [ ] 遷移 MySQL／PostgreSQL
- [ ] 審批流程視覺化設定

---

## 🤝 貢獻指南

歡迎提交 Issue 與 Pull Request。

1. Fork 本儲存庫
2. 建立分支：`git checkout -b feat/your-feature`
3. 提交：`git commit -m "feat: 新增 xxx 功能"`
4. 推送：`git push origin feat/your-feature`
5. 發起 Pull Request

提交前請確認 `node server/tools/e2e.js` 全部通過。

---

## 📄 授權條款

本專案以 [MIT License](../../LICENSE) 開源。

---

<div align="center">
<sub>Made with ☕ and Node.js · v20261208</sub>
</div>

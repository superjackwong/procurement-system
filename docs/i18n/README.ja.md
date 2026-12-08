<div align="center">

<img src="../assets/banner.svg" alt="購買申請管理システム" width="100%">

<br>

**オンライン申請入力 · 5段階承認 · 電子署名 · 購買処理 · プロジェクト集計**

中堅・中小の製造業／エンジニアリング企業向けの購買申請書管理システムです。
紙の『購買申請書』をブラウザへ移し、入力・承認・署名・発注・納品・物流追跡・メール通知まで
すべてオンラインで完結させます。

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
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.ja.md"><b>日本語</b></a> ·
  <a href="README.ko.md">한국어</a>
</p>

</div>

---

## 目次

- [なぜ必要か](#-なぜ必要か)
- [機能](#-機能)
- [スクリーンショット](#-スクリーンショット)
- [インストール](#-インストール)
- [クイックスタート](#-クイックスタート)
- [既定のアカウント](#-既定のアカウント)
- [アーキテクチャ](#-アーキテクチャ)
- [業務ルール](#️-業務ルール)
- [API](#-api)
- [開発](#-開発)
- [FAQ](#-faq)
- [ロードマップ](#-ロードマップ)
- [コントリビューション](#-コントリビューション)
- [ライセンス](#-ライセンス)

---

## 💡 なぜ必要か

購買申請書は企業でもっとも「重い」紙のワークフローの一つです。1枚の申請書に申請者・購買担当・
プロジェクトマネージャー・部門長・会社社長の署名が必要で、どこかで止まればその都度足を運ぶことに
なります。月末に「このプロジェクトにいくら使ったか」「まだ発注していない申請は何件か」を調べるのも、
たいてい Excel での手作業になります。

本プロジェクトはその全工程をオンライン化します。

| 課題 | 解決方法 |
|---|---|
| 紙の書類は遅く、紛失しやすい | ブラウザで入力、サーバー側で永続化、複数人でリアルタイム共有 |
| 署名のために移動が必要 | 各段階で電子署名、付記と却下理由を記録 |
| 番号の重複・版の混乱 | サーバー側で文書番号を採番、承認後はロック、変更は版上げ再承認 |
| 月末集計が手作業 | プロジェクト単位で有効申請を自動集計（件数・金額） |
| 権限の境界が曖昧 | ロール／会社／部門の3層スコープをサーバー側で強制 |

---

## ✨ 機能

<table>
<tr>
<td width="50%" valign="top">

### 📝 申請入力
- 元の申請書レイアウトを 1:1 で再現したオンライン表計算
- 行の挿入・削除、セル編集、自動折り返し、金額の自動集計
- **文書番号はサーバー側で採番**：`{契約番号}M{5桁連番}R{2桁版}`
- 明細「名称」入力時に購買履歴から仕様・ブランド・単価を自動補完

### 🔄 承認フロー
- 固定5段階：申請者 → 購買担当 → PM → 部門長 → 会社社長
- 手動指定を優先、未指定ならロールで自動解決
- 各段階で付記＋電子署名
- **却下理由は必須**（サーバー側で検証）
- 自分の段階のみ署名可能、管理者は代理署名可

</td>
<td width="50%" valign="top">

### 🔒 版管理とロック
- 承認完了または購買処理に入ると**読み取り専用**
- 変更は「版上げ」：`R01 → R02`、署名をクリア、旧承認をアーカイブし再承認
- 版履歴と承認アーカイブを完全保持

### 📦 購買・物流
- 状態：未発注／発注済／一部入荷／全数入荷／入庫済／完了
- 明細行ごとの状態追跡
- 物流情報の登録と追跡更新
- 購買担当・業務マネージャー・管理者のみ操作可

### 🏢 組織と権限
- 複数会社のデータ分離、ユーザーは複数会社に所属可
- 管理者は「自社／全社」表示を切り替え
- サイドバーはロールに応じて動的表示
- マスタ管理（会社・ユーザー・ロール・契約・メール・署名）は管理者のみ

</td>
</tr>
</table>

### 📤 エクスポートと通知

- プロジェクト単位の ZIP エクスポート（申請書 Excel ＋ 添付一覧）
- 承認リマインドメール（テンプレート設定可、チャネル切替可）
- アプリ内メッセージセンター

---

## 🖼 スクリーンショット

<div align="center">

| 申請一覧（プロジェクト別） | オンライン表計算入力 |
|:---:|:---:|
| <img src="../assets/screenshot-list.png" width="440" alt="申請一覧"> | <img src="../assets/screenshot-editor.png" width="440" alt="表計算入力"> |

*デモデータで描画。`node server/tools/shot.js` で再生成できます。*

</div>

---

## 📦 インストール

### Windows ワンクリックインストーラー（推奨）

[Releases](https://github.com/superjackwong/procurement-system/releases) から最新の
`ProcureSystem-v20261208-win-x64.zip` をダウンロードします。

```
1. 任意のフォルダへ解凍（アーカイブ内から直接実行しないでください）
2. 「安装.cmd」（インストール）をダブルクリック
3. [1] 今すぐインストール → Enter
```

インストーラーはフォルダ作成、プログラム配置、デスクトップ／スタートメニューのショートカット作成、
ファイアウォール 8888 番の開放、起動までを自動で行います。

| 項目 | パス |
|---|---|
| プログラム | `%LOCALAPPDATA%\ProcureSystem\ProcureSystem.exe` |
| データベース | `%LOCALAPPDATA%\ProcureSystem\procure.db` |
| アンインストール | 「安装.cmd」を再実行 → `[4]` を選択 |

> **単一ファイル exe について**：Node.js 公式の SEA 機構でビルドしており、ランタイムと
> フロントエンド資産を内包するため Node.js のインストールは不要です。コード署名を行っていないため、
> 一部のセキュリティソフトが警告する場合があります。除外設定に追加するか、ソースから実行してください。

### ソースから実行（全プラットフォーム）

```bash
git clone https://github.com/superjackwong/procurement-system.git
cd procurement-system
node server/index.js
```

**Node.js 22.5 以上**が必要です（組み込みの `node:sqlite` を使用）。**`npm install` は不要** ——
バックエンドはサードパーティ依存ゼロです。

### 環境変数

| 変数 | 既定値 | 説明 |
|---|---|---|
| `PORT` | `8888` | 待受ポート（使用中なら自動で繰り上げ） |
| `HOST` | `0.0.0.0` | バインドアドレス。`0.0.0.0` で LAN アクセス可 |
| `PROCURE_DB` | `server/data/procure.db` | データベースファイルのパス |
| `PROCURE_SEED` | `server/data/seed.json` | シードデータのパス |
| `PROCURE_PUBLIC` | `public/` | 静的アセットのディレクトリ |

---

## 🚀 クイックスタート

起動時にコンソールへアクセス先が表示されます。

```
======================================================
 采购录入管理系统  v20261208
 本机访问：   http://localhost:8888
 局域网访问： http://192.168.1.100:8888
 数据库文件： .../server/data/procure.db（已导入初始数据）
 默认管理员： admin / admin
======================================================
```

初回起動時にデータベースを作成し、デモデータを投入します
（会社3件／ユーザー8名／ロール8件／契約10件／申請8件／署名7件）。

### おすすめの操作手順

```
admin でログイン → 会社を選択 → 申請一覧（グループ表示と集計を確認）
                 → 申請を作成（表計算と採番を体験）
                 → 承認申請 → 承認者を切り替えて署名
                 → 承認完了（読み取り専用ロックを確認）→ 版上げ
                 → 購買処理 → 物流追跡 → プロジェクト出力
```

---

## 👤 既定のアカウント

| ユーザー名 | 氏名 | 部門 | ロール | パスワード |
|---|---|---|---|---|
| `admin` | システム管理者 | 情報システム部 | システム管理者 | `admin` |
| `e001` | 張偉 | 技術部 | 申請者／部門長 | `123456` |
| `e002` | 李娜 | 購買部 | 購買担当／購買責任者 | `123456` |
| `e003` | 王強 | 技術部 | 申請者／PM | `123456` |
| `e004` | 陳静 | 購買部 | 購買担当／業務マネージャー | `123456` |
| `e005` | 趙敏 | 経理部 | 申請者 | `123456` |
| `e006` | 劉洋 | 総務部 | 会社社長 | `123456` |
| `e007` | 周婷 | 人事部 | 申請者 | `123456` |

> `admin` 以外のユーザー名は社員番号の小文字、既定パスワードは `123456` です。
> **本番環境では既定パスワードを直ちに変更してください。**

---

## 🏗 アーキテクチャ

<div align="center">
<img src="../assets/architecture.svg" width="100%" alt="アーキテクチャ図">
</div>

### 技術スタック

| 層 | 選定 | 備考 |
|---|---|---|
| ランタイム | Node.js 22.5 以上 | 標準ライブラリのみ |
| HTTP | `node:http` | 自作ルーター、フレームワークなし |
| データベース | `node:sqlite` | WAL モード、20 テーブル |
| 認証 | `node:crypto` | scrypt ハッシュ + Bearer トークン |
| フロントエンド | 素の HTML/CSS/JS | 単一ページ、ビルド不要 |
| パッケージング | `node:sea` + `postject` | 単一ファイル exe |

> **なぜ Spring Boot / Vue ではないのか**
> 当初の設計書は Spring Boot 3.3 + MySQL 8 + Vue 3 を推奨していましたが、
> **依存ゼロ・1コマンド起動・ダブルクリックで動作**を優先し Node.js + SQLite を採用しました。
> テーブル定義と API 契約は設計書に準拠しており、MySQL への移行は `server/db.js` の
> データアクセス層の差し替えのみで済みます。

### ディレクトリ構成

```
procurement-system/
├── server/
│   ├── index.js             HTTP サーバー、認証、全 REST エンドポイント
│   ├── db.js                スキーマ、パスワードハッシュ、シード投入、マッピング
│   ├── rules.js             業務ルール：採番、ロック、承認者解決、スコープ
│   ├── data/seed.json       デモシードデータ
│   └── tools/               シード抽出、フロントエンドパッチ、e2e テスト、スクショ
├── public/
│   ├── index.html           フロントエンド SPA（patch-frontend.js が生成）
│   └── app-api.js           ログイン、トークン、API 層
├── build/
│   ├── build-exe.js         単一ファイル exe ビルド
│   ├── build-release.js     インストーラー ZIP 作成
│   ├── sea-entry.js         SEA ランタイムエントリ
│   └── version.json         バージョンの唯一のソース
├── installer/               Windows インストーラー（PowerShell）
├── docs/                    要件／DB／API／アーキテクチャ／多言語 README
└── dist/                    ビルド成果物（exe、zip）
```

### データモデル

<div align="center">
<img src="../assets/er.svg" width="100%" alt="ER 図">
</div>

20 テーブル、3 グループ：

- **システム**：`sys_company` `sys_user` `sys_role` `sys_user_role` `sys_user_company` `sys_setting` `sys_signature` `sys_session` `sys_audit_log`
- **業務**：`biz_contract` `biz_purchase_order` `biz_purchase_order_item` `biz_order_sheet` `biz_approval_record` `biz_approval_archive` `biz_procure_log` `biz_order_version_log` `biz_logistics` `biz_history_item`
- **通知**：`sys_mail_channel` `sys_mail_template` `sys_mail_log` `sys_message`

詳細は [DB 設計](../02-数据库设计.md)（中国語）を参照。

---

## ⚙️ 業務ルール

すべてのルールは**サーバー側で強制**され、クライアントからは回避できません。

<details>
<summary><b>文書番号の採番</b></summary>

形式：`{契約番号}M{5桁連番}R{2桁版}`

- 連番はプロジェクト内の**最後の有効申請**の M 番号 + 1
- 版上げレコード（`is_upgrade_record`）は除外
- 無効・削除・後継済みの申請は対象外
- 一意制約違反時は自動的に繰り上げ

例：`XJP2026050M00001R01` → 次は `XJP2026050M00002R01`

</details>

<details>
<summary><b>版ロック</b></summary>

次のいずれかでロックされ、編集は `40901` を返します。

- 承認が完了（`step >= 5`）
- 状態が購買処理段階（未発注／発注済／一部入荷／全数入荷／入庫済／完了）

変更するには「版上げ」：版 +1、署名欄クリア、現在の承認記録をアーカイブ、状態を下書きに戻し、
5 段階を再実行します。

</details>

<details>
<summary><b>承認権限</b></summary>

- 自分の段階のみ署名可（`cur.userId === me.id`）、管理者は代理署名可
- 却下時は `rejectReason` が必須（`42201`）
- 承認者の解決：手動指定（`approvalAssign`）優先、なければロールで自動解決
- 承認ロールの一意性：同一段階に複数候補がいる場合は手動指定が必要

</details>

<details>
<summary><b>データスコープ</b></summary>

- 一般ユーザー：自社のみ（`scope=company`）
- 管理者：`scope=all` で全社を表示可能
- 購買処理：購買担当／業務マネージャー／管理者のみ
- マスタ管理 API：管理者のみ（`40301`）

</details>

---

## 🔌 API

統一レスポンス：

```json
{ "code": 0, "message": "OK", "data": {}, "timestamp": "2026-12-08 10:00:00" }
```

認証：`Authorization: Bearer <token>`（ログイン時に発行、有効期間 12 時間）

<details>
<summary><b>認証</b></summary>

| メソッド | パス | 説明 |
|---|---|---|
| GET | `/api/health` | ヘルスチェック（認証不要） |
| POST | `/api/auth/login` | ログイン `{username, password}` |
| POST | `/api/auth/logout` | ログアウト |
| GET | `/api/auth/me` | 現在のユーザーと権限 |
| POST | `/api/auth/switch-company` | 会社切替 |
| POST | `/api/auth/scope` | データスコープ切替 |

</details>

<details>
<summary><b>購買申請</b></summary>

| メソッド | パス | 説明 |
|---|---|---|
| GET | `/api/state` | 業務状態の全量（クライアントミラー） |
| POST | `/api/orders` | 作成（採番はサーバー側） |
| PUT | `/api/orders/:id` | 保存（ロック時 40901） |
| DELETE | `/api/orders/:id` | 削除 |
| PUT | `/api/orders/:id/approvers` | 承認者の指定 |
| POST | `/api/orders/:id/submit` | 承認申請 |
| POST | `/api/orders/:id/approve` | 承認・署名 |
| POST | `/api/orders/:id/reject` | 却下（理由必須） |
| POST | `/api/orders/:id/upgrade-version` | 版上げ |
| PUT | `/api/orders/:id/procure` | 購買処理状態 |
| PUT | `/api/orders/:id/items/:idx/status` | 明細行の状態 |
| POST | `/api/orders/:id/send-mail` | 申請書をメール送信 |
| GET | `/api/projects/:contractNo/stat` | プロジェクト集計と次の番号 |

</details>

<details>
<summary><b>エラーコード</b></summary>

| code | 意味 |
|---|---|
| `40101` | 未ログイン／トークン失効 |
| `40301` | 権限なし |
| `40901` | 状態競合（ロック済み／完了済み） |
| `42201` | 入力検証エラー |

詳細は [API 設計](../03-接口设计.md)（中国語）を参照。

</details>

---

## 🛠 開発

```bash
# E2E テスト（21 アサーション、実バックエンド + jsdom）
cd server/tools && npm install && node e2e.js

# フロントエンド再生成（プロトタイプ → 製品版、43 箇所、冪等）
node server/tools/patch-frontend.js

# 単一ファイル exe のビルド
node build/build-exe.js

# インストーラー ZIP の作成
node build/build-release.js

# スクリーンショット（ローカル Chrome が必要）
node server/tools/shot.js
```

### フロントエンドの生成方法

製品版フロントエンドは、ハイファイプロトタイプから**パッチスクリプトとヒット検証**で生成されます。

- 各置換は必ず 1 回だけ一致すること（一致しないとビルド失敗）
- 43 箇所の書き込みはすべて `apiSave()` 経由
- `window.__onSave` をセーフティフックとして使用し、e2e で「未処理の書き込みがないこと」を検証

### バージョン管理

バージョンは `build/version.json` で一元管理し、サイドバー、exe 資産、インストーラー名、
API レスポンスがすべてこれを参照します。

---

## ❓ FAQ

<details>
<summary><b>LAN 上の他の PC から開けない</b></summary>

1. サーバーが `0.0.0.0` で待ち受けているか確認：`netstat -ano | findstr :8888`
2. ファイアウォールを開放（管理者 PowerShell）：
   ```powershell
   New-NetFirewallRule -DisplayName "ProcureSystem-8888" -Direction Inbound -Protocol TCP -LocalPort 8888 -Action Allow -Profile Any
   ```
3. プロキシツール（Clash 等）の仮想アダプタ（`172.x`）は実際の LAN IP ではありません。`192.168.x` か `10.x` を使用してください
4. プロキシのバイパスリストに LAN IP を追加するか、一時的にプロキシを無効化してください

</details>

<details>
<summary><b>ポート 8888 が使用中</b></summary>

自動的に 8889、8890… と繰り上げ、実際のポートをバナーに表示します。

</details>

<details>
<summary><b>バックアップ方法</b></summary>

サービスを停止し、`procure.db`（同フォルダの `-wal`、`-shm` を含む）をコピーするか、
`data` フォルダごとコピーしてください。

</details>

<details>
<summary><b>MySQL へ移行できますか</b></summary>

可能です。スキーマは `docs/02-数据库设计.md` と一致しており、`server/db.js` の
データアクセス層のみ差し替えれば済みます。`server/rules.js` の業務ルールは変更不要です。

</details>

---

## 🗺 ロードマップ

- [x] オンライン表計算入力と帳票レイアウト再現
- [x] 5 段階承認と電子署名
- [x] 版ロックと版上げ再承認
- [x] 購買処理と物流追跡
- [x] プロジェクト集計と ZIP 出力
- [x] 複数会社の分離と権限体系
- [x] Windows 単一ファイル exe とワンクリックインストール
- [ ] 部門スコープを `/api/orders` でサーバー側処理
- [ ] サーバー側での Excel / ZIP 生成（大規模申請対応）
- [ ] 実際の SMTP 送信（163 企業メール）
- [ ] 配送業者の追跡 API 連携
- [ ] MySQL / PostgreSQL への移行
- [ ] 承認フローのビジュアル設定

---

## 🤝 コントリビューション

Issue と Pull Request を歓迎します。

1. リポジトリを Fork
2. ブランチ作成：`git checkout -b feat/your-feature`
3. コミット：`git commit -m "feat: add xxx"`
4. プッシュ：`git push origin feat/your-feature`
5. Pull Request を作成

提出前に `node server/tools/e2e.js` がすべて通ることを確認してください。

---

## 📄 ライセンス

[MIT License](../../LICENSE) で公開されています。

---

<div align="center">
<sub>Made with ☕ and Node.js · v20261208</sub>
</div>

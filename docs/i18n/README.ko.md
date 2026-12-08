<div align="center">

<img src="../assets/banner.svg" alt="구매 요청 관리 시스템" width="100%">

<br>

**온라인 요청 입력 · 5단계 승인 · 전자 서명 · 구매 처리 · 프로젝트 통계**

중소 제조·엔지니어링 기업을 위한 구매 요청서 관리 시스템입니다.
종이 『구매 요청서』를 브라우저로 옮겨 입력·승인·서명·발주·입고·물류 추적·메일 알림까지
모든 과정을 온라인으로 처리합니다.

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
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md"><b>한국어</b></a>
</p>

</div>

---

## 목차

- [왜 필요한가](#-왜-필요한가)
- [기능](#-기능)
- [스크린샷](#-스크린샷)
- [설치](#-설치)
- [빠른 시작](#-빠른-시작)
- [기본 계정](#-기본-계정)
- [아키텍처](#-아키텍처)
- [업무 규칙](#️-업무-규칙)
- [API](#-api)
- [개발](#-개발)
- [FAQ](#-faq)
- [로드맵](#-로드맵)
- [기여하기](#-기여하기)
- [라이선스](#-라이선스)

---

## 💡 왜 필요한가

구매 요청서는 기업에서 가장 무거운 종이 워크플로 중 하나입니다. 한 장의 요청서에 신청자, 구매 담당,
프로젝트 매니저, 부서장, 회사 대표의 서명이 필요하고, 어느 단계에서든 막히면 직접 찾아가야 합니다.
월말에 "이 프로젝트에 얼마를 썼는지", "아직 발주하지 않은 요청이 몇 건인지"를 확인하려면
대개 엑셀 수작업에 의존하게 됩니다.

이 프로젝트는 그 모든 단계를 온라인으로 옮깁니다.

| 문제 | 해결 방식 |
|---|---|
| 느리고 분실되기 쉬운 종이 결재 | 브라우저 입력, 서버 측 영속화, 다중 사용자 실시간 공유 |
| 서명을 받으러 이동 | 단계별 전자 서명, 비고와 반려 사유 기록 |
| 번호 중복·버전 혼란 | 서버에서 문서 번호 생성, 승인 후 잠금, 변경은 버전 업 후 재승인 |
| 수작업 월말 집계 | 프로젝트 단위로 유효 요청 건수·금액 자동 집계 |
| 모호한 권한 경계 | 역할·회사·부서 3계층 범위를 서버에서 강제 |

---

## ✨ 기능

<table>
<tr>
<td width="50%" valign="top">

### 📝 요청 입력
- 원본 요청서 레이아웃을 1:1로 재현한 온라인 스프레드시트
- 행 추가·삭제, 셀 편집, 자동 줄바꿈, 금액 자동 합계
- **문서 번호는 서버에서 생성**: `{계약번호}M{5자리 일련번호}R{2자리 버전}`
- 품명 입력 시 구매 이력에서 규격·브랜드·단가 자동 완성

### 🔄 승인 흐름
- 고정 5단계: 신청자 → 구매 담당 → PM → 부서장 → 회사 대표
- 수동 지정 우선, 미지정 시 역할로 자동 해석
- 단계별 비고 + 전자 서명
- **반려 시 사유 필수** (서버 검증)
- 본인 단계만 서명 가능, 관리자는 대리 서명 가능

</td>
<td width="50%" valign="top">

### 🔒 버전 관리와 잠금
- 승인 완료 또는 구매 처리 진입 시 **읽기 전용**
- 변경은 "버전 업": `R01 → R02`, 서명 초기화, 기존 승인 아카이브 후 재승인
- 버전 이력과 승인 아카이브 완전 보존

### 📦 구매·물류
- 상태: 발주 전 / 발주 완료 / 일부 입고 / 전체 입고 / 입고 완료 / 종료
- 품목별 상태 추적
- 물류 정보 입력과 추적 갱신
- 구매 담당·영업 관리자·관리자만 조작 가능

### 🏢 조직과 권한
- 다중 회사 데이터 격리, 사용자는 여러 회사 소속 가능
- 관리자는 "자사/전체 회사" 뷰 전환
- 사이드바 메뉴는 역할에 따라 동적 렌더링
- 기준 정보(회사·사용자·역할·계약·메일·서명)는 관리자 전용

</td>
</tr>
</table>

### 📤 내보내기와 알림

- 프로젝트 단위 ZIP 내보내기 (요청서 Excel + 첨부 목록)
- 승인 알림 메일 (템플릿 설정 가능, 채널 전환 가능)
- 인앱 메시지 센터

---

## 🖼 스크린샷

<div align="center">

| 요청 목록 (프로젝트별 그룹) | 온라인 스프레드시트 입력 |
|:---:|:---:|
| <img src="../assets/screenshot-list.png" width="440" alt="요청 목록"> | <img src="../assets/screenshot-editor.png" width="440" alt="스프레드시트 입력"> |

*데모 데이터로 렌더링되었습니다. `node server/tools/shot.js`로 재생성할 수 있습니다.*

</div>

---

## 📦 설치

### Windows 원클릭 설치 (권장)

[Releases](https://github.com/superjackwong/procurement-system/releases)에서 최신
`ProcureSystem-v20261208-win-x64.zip`을 내려받습니다.

```
1. 임의의 폴더에 압축 해제 (압축 파일 안에서 직접 실행하지 마세요)
2. "安装.cmd"(설치) 더블클릭
3. [1] 지금 설치 → Enter
```

설치 프로그램이 폴더 생성, 프로그램 복사, 바탕화면·시작 메뉴 바로가기 생성,
방화벽 8888 포트 허용, 실행까지 자동으로 처리합니다.

| 항목 | 경로 |
|---|---|
| 프로그램 | `%LOCALAPPDATA%\ProcureSystem\ProcureSystem.exe` |
| 데이터베이스 | `%LOCALAPPDATA%\ProcureSystem\procure.db` |
| 제거 | "安装.cmd" 다시 실행 → `[4]` 선택 |

> **단일 파일 exe 안내**: Node.js 공식 SEA 방식으로 빌드되어 런타임과 모든 프런트엔드 자산이
> 내장되어 있으므로 Node.js 설치가 필요 없습니다. 코드 서명이 없어 일부 백신이 경고할 수 있으니
> 예외 목록에 추가하거나 소스 실행 방식을 사용하세요.

### 소스 실행 (모든 플랫폼)

```bash
git clone https://github.com/superjackwong/procurement-system.git
cd procurement-system
node server/index.js
```

**Node.js 22.5 이상** 필요(내장 `node:sqlite` 사용). **`npm install` 불필요** —
백엔드는 서드파티 의존성이 없습니다.

### 환경 변수

| 변수 | 기본값 | 설명 |
|---|---|---|
| `PORT` | `8888` | 수신 포트 (사용 중이면 자동 증가) |
| `HOST` | `0.0.0.0` | 바인드 주소, `0.0.0.0`은 LAN 접근 허용 |
| `PROCURE_DB` | `server/data/procure.db` | 데이터베이스 파일 경로 |
| `PROCURE_SEED` | `server/data/seed.json` | 시드 데이터 경로 |
| `PROCURE_PUBLIC` | `public/` | 정적 자산 디렉터리 |

---

## 🚀 빠른 시작

시작하면 콘솔에 접속 주소가 출력됩니다.

```
======================================================
 采购录入管理系统  v20261208
 本机访问：   http://localhost:8888
 局域网访问： http://192.168.1.100:8888
 数据库文件： .../server/data/procure.db（已导入初始数据）
 默认管理员： admin / admin
======================================================
```

최초 실행 시 데이터베이스를 생성하고 데모 데이터를 넣습니다
(회사 3 / 사용자 8 / 역할 8 / 계약 10 / 요청서 8 / 서명 7).

### 권장 체험 순서

```
admin 로그인 → 회사 선택 → 요청 목록(그룹·통계 확인)
           → 요청서 작성(스프레드시트와 번호 생성 체험)
           → 승인 요청 → 승인자 전환하며 서명
           → 승인 완료(읽기 전용 잠금 확인) → 버전 업
           → 구매 처리 → 물류 추적 → 프로젝트 내보내기
```

---

## 👤 기본 계정

| 아이디 | 이름 | 부서 | 역할 | 비밀번호 |
|---|---|---|---|---|
| `admin` | 시스템 관리자 | 정보시스템 | 시스템 관리자 | `admin` |
| `e001` | 장웨이 | 엔지니어링 | 신청자 / 부서장 | `123456` |
| `e002` | 리나 | 구매 | 구매 담당 / 구매자 | `123456` |
| `e003` | 왕창 | 엔지니어링 | 신청자 / PM | `123456` |
| `e004` | 천징 | 구매 | 구매 담당 / 영업 관리자 | `123456` |
| `e005` | 자오민 | 재무 | 신청자 | `123456` |
| `e006` | 류양 | 총무 | 회사 대표 | `123456` |
| `e007` | 저우팅 | 인사 | 신청자 | `123456` |

> `admin`을 제외한 아이디는 사번 소문자이며 기본 비밀번호는 `123456`입니다.
> **운영 환경에서는 기본 비밀번호를 즉시 변경하세요.**

---

## 🏗 아키텍처

<div align="center">
<img src="../assets/architecture.svg" width="100%" alt="아키텍처 다이어그램">
</div>

### 기술 스택

| 계층 | 선택 | 비고 |
|---|---|---|
| 런타임 | Node.js 22.5 이상 | 표준 라이브러리만 사용 |
| HTTP | `node:http` | 자체 라우터, 프레임워크 없음 |
| 데이터베이스 | `node:sqlite` | WAL 모드, 20개 테이블 |
| 인증 | `node:crypto` | scrypt 해시 + Bearer 토큰 |
| 프런트엔드 | 순수 HTML/CSS/JS | 단일 페이지, 빌드 없음 |
| 패키징 | `node:sea` + `postject` | 단일 파일 exe |

> **왜 Spring Boot / Vue가 아닌가**
> 초기 설계 문서는 Spring Boot 3.3 + MySQL 8 + Vue 3을 권장했습니다. 본 프로젝트는
> **의존성 제로·한 줄 명령 실행·더블클릭 실행**을 위해 Node.js + SQLite를 선택했습니다.
> 테이블 구조와 API 계약은 설계 문서와 동일하며, MySQL 전환 시 `server/db.js`의
> 데이터 접근 계층만 교체하면 됩니다.

### 디렉터리 구조

```
procurement-system/
├── server/
│   ├── index.js             HTTP 서버, 인증, 모든 REST 엔드포인트
│   ├── db.js                스키마, 비밀번호 해시, 시드, 매핑
│   ├── rules.js             업무 규칙: 번호 생성, 잠금, 승인자 해석, 범위
│   ├── data/seed.json       데모 시드 데이터
│   └── tools/               시드 추출, 프런트 패치, e2e 테스트, 스크린샷
├── public/
│   ├── index.html           프런트엔드 SPA (patch-frontend.js 생성)
│   └── app-api.js           로그인, 토큰, API 계층
├── build/
│   ├── build-exe.js         단일 파일 exe 빌드
│   ├── build-release.js     설치 ZIP 패키징
│   ├── sea-entry.js         SEA 런타임 진입점
│   └── version.json         버전의 단일 소스
├── installer/               Windows 설치 프로그램 (PowerShell)
├── docs/                    요구사항 / DB / API / 아키텍처 / 다국어 README
└── dist/                    빌드 산출물 (exe, zip)
```

### 데이터 모델

<div align="center">
<img src="../assets/er.svg" width="100%" alt="ER 다이어그램">
</div>

20개 테이블, 3개 그룹:

- **시스템**: `sys_company` `sys_user` `sys_role` `sys_user_role` `sys_user_company` `sys_setting` `sys_signature` `sys_session` `sys_audit_log`
- **업무**: `biz_contract` `biz_purchase_order` `biz_purchase_order_item` `biz_order_sheet` `biz_approval_record` `biz_approval_archive` `biz_procure_log` `biz_order_version_log` `biz_logistics` `biz_history_item`
- **알림**: `sys_mail_channel` `sys_mail_template` `sys_mail_log` `sys_message`

자세한 내용은 [DB 설계](../02-数据库设计.md)(중국어)를 참고하세요.

---

## ⚙️ 업무 규칙

모든 규칙은 **서버에서 강제**되며 클라이언트가 우회할 수 없습니다.

<details>
<summary><b>문서 번호 생성</b></summary>

형식: `{계약번호}M{5자리 일련번호}R{2자리 버전}`

- 일련번호는 해당 프로젝트의 **마지막 유효 요청서** M 번호 + 1
- 버전 업 레코드(`is_upgrade_record`)는 제외
- 무효·삭제·대체된 요청서는 계산에서 제외
- 고유성 충돌 시 자동 증가

예: `XJP2026050M00001R01` → 다음은 `XJP2026050M00002R01`

</details>

<details>
<summary><b>버전 잠금</b></summary>

다음 중 하나라도 해당하면 잠기며 편집 시 `40901`을 반환합니다.

- 승인 완료(`step >= 5`)
- 상태가 구매 처리 단계(발주 전 / 발주 완료 / 일부 입고 / 전체 입고 / 입고 완료 / 종료)

변경이 필요하면 "버전 업": 버전 +1, 서명 초기화, 현재 승인 기록 아카이브, 상태를 초안으로 되돌리고
5단계를 다시 진행합니다.

</details>

<details>
<summary><b>승인 권한</b></summary>

- 본인 단계만 서명 가능(`cur.userId === me.id`), 관리자는 대리 서명 가능
- 반려 시 `rejectReason` 필수(`42201`)
- 승인자 해석: 수동 지정(`approvalAssign`) 우선, 없으면 역할로 자동 해석
- 승인 역할 유일성: 동일 단계에 후보가 여러 명이면 수동 지정 필요

</details>

<details>
<summary><b>데이터 범위</b></summary>

- 일반 사용자: 자사 데이터만(`scope=company`)
- 관리자: `scope=all`로 전체 회사 조회 가능
- 구매 처리: 구매 담당 / 영업 관리자 / 관리자만
- 기준 정보 API: 관리자만(`40301`)

</details>

---

## 🔌 API

통일 응답 형식:

```json
{ "code": 0, "message": "OK", "data": {}, "timestamp": "2026-12-08 10:00:00" }
```

인증: `Authorization: Bearer <token>` (로그인 시 발급, 유효 12시간)

<details>
<summary><b>인증</b></summary>

| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/health` | 상태 확인 (인증 불필요) |
| POST | `/api/auth/login` | 로그인 `{username, password}` |
| POST | `/api/auth/logout` | 로그아웃 |
| GET | `/api/auth/me` | 현재 사용자와 권한 |
| POST | `/api/auth/switch-company` | 회사 전환 |
| POST | `/api/auth/scope` | 데이터 범위 전환 |

</details>

<details>
<summary><b>구매 요청</b></summary>

| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/state` | 전체 업무 상태 (클라이언트 미러) |
| POST | `/api/orders` | 생성 (번호는 서버 생성) |
| PUT | `/api/orders/:id` | 저장 (잠금 시 40901) |
| DELETE | `/api/orders/:id` | 삭제 |
| PUT | `/api/orders/:id/approvers` | 승인자 지정 |
| POST | `/api/orders/:id/submit` | 승인 요청 |
| POST | `/api/orders/:id/approve` | 승인·서명 |
| POST | `/api/orders/:id/reject` | 반려 (사유 필수) |
| POST | `/api/orders/:id/upgrade-version` | 버전 업 |
| PUT | `/api/orders/:id/procure` | 구매 처리 상태 |
| PUT | `/api/orders/:id/items/:idx/status` | 품목 상태 |
| POST | `/api/orders/:id/send-mail` | 요청서 메일 발송 |
| GET | `/api/projects/:contractNo/stat` | 프로젝트 통계와 다음 번호 |

</details>

<details>
<summary><b>오류 코드</b></summary>

| code | 의미 |
|---|---|
| `40101` | 미로그인 / 토큰 만료 |
| `40301` | 권한 없음 |
| `40901` | 상태 충돌 (잠김 / 이미 완료) |
| `42201` | 입력 검증 실패 |

전체 계약은 [API 설계](../03-接口设计.md)(중국어)를 참고하세요.

</details>

---

## 🛠 개발

```bash
# E2E 테스트 (21개 검증, 실제 백엔드 + jsdom)
cd server/tools && npm install && node e2e.js

# 프런트엔드 재생성 (프로토타입 → 제품판, 43개 지점, 멱등)
node server/tools/patch-frontend.js

# 단일 파일 exe 빌드
node build/build-exe.js

# 설치 ZIP 패키징
node build/build-release.js

# 스크린샷 (로컬 Chrome 필요)
node server/tools/shot.js
```

### 프런트엔드 생성 방식

제품판 프런트엔드는 하이파이 프로토타입에서 **패치 스크립트와 일치 검증**으로 생성됩니다.

- 각 치환은 정확히 1회 일치해야 하며, 아니면 빌드 실패
- 43개 쓰기 지점을 모두 `apiSave()`로 라우팅
- `window.__onSave`를 안전 훅으로 사용하고, e2e에서 "미처리 쓰기 지점 없음"을 검증

### 버전 관리

버전은 `build/version.json`에서 관리하며, 사이드바·exe 자산·설치 파일명·API 응답이 모두 이를 참조합니다.

---

## ❓ FAQ

<details>
<summary><b>LAN의 다른 PC에서 열리지 않음</b></summary>

1. 서버가 `0.0.0.0`에서 수신하는지 확인: `netstat -ano | findstr :8888`
2. 방화벽 허용 (관리자 PowerShell):
   ```powershell
   New-NetFirewallRule -DisplayName "ProcureSystem-8888" -Direction Inbound -Protocol TCP -LocalPort 8888 -Action Allow -Profile Any
   ```
3. 프록시 도구(Clash 등)의 가상 어댑터(`172.x`)는 실제 LAN IP가 아닙니다. `192.168.x` 또는 `10.x`를 사용하세요
4. 프록시 바이패스 목록에 LAN IP를 추가하거나 프록시를 일시 해제하세요

</details>

<details>
<summary><b>포트 8888이 사용 중</b></summary>

자동으로 8889, 8890…으로 증가하며 배너에 실제 포트가 출력됩니다.

</details>

<details>
<summary><b>백업 방법</b></summary>

서비스를 중지하고 `procure.db`(같은 폴더의 `-wal`, `-shm` 포함)를 복사하거나
`data` 폴더 전체를 복사하세요.

</details>

<details>
<summary><b>MySQL로 이전할 수 있나요</b></summary>

가능합니다. 스키마가 `docs/02-数据库设计.md`와 동일하므로 `server/db.js`의
데이터 접근 계층만 교체하면 됩니다. `server/rules.js`의 업무 규칙은 그대로 둡니다.

</details>

---

## 🗺 로드맵

- [x] 온라인 스프레드시트 입력과 서식 재현
- [x] 5단계 승인과 전자 서명
- [x] 버전 잠금과 버전 업 재승인
- [x] 구매 처리와 물류 추적
- [x] 프로젝트 통계와 ZIP 내보내기
- [x] 다중 회사 격리와 권한 체계
- [x] Windows 단일 파일 exe와 원클릭 설치
- [ ] `/api/orders`의 부서 범위 서버 처리
- [ ] 서버 측 Excel / ZIP 생성 (대용량 요청서)
- [ ] 실제 SMTP 메일 (163 기업 메일)
- [ ] 택배사 추적 API 연동
- [ ] MySQL / PostgreSQL 이전
- [ ] 승인 흐름 비주얼 설정

---

## 🤝 기여하기

Issue와 Pull Request를 환영합니다.

1. 저장소 Fork
2. 브랜치 생성: `git checkout -b feat/your-feature`
3. 커밋: `git commit -m "feat: add xxx"`
4. 푸시: `git push origin feat/your-feature`
5. Pull Request 생성

제출 전에 `node server/tools/e2e.js`가 모두 통과하는지 확인하세요.

---

## 📄 라이선스

[MIT License](../../LICENSE)로 공개되어 있습니다.

---

<div align="center">
<sub>Made with ☕ and Node.js · v20261208</sub>
</div>

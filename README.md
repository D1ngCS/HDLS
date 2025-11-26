# Hospital Drug Library System (HDLS)

> TEAM 3’s capstone for CISC 575 “Software Assurance”. HDLS delivers a secure, traceable workflow for drug catalog, inventory, prescriptions, and patient access with Django 4.2 + DRF + MySQL and a lightweight HTML/CSS/JavaScript frontend. Reference documents live in `AAA_project_documents/`.  
> **Need Chinese docs?** See [`README_zh.md`](README_zh.md).

---

## Table of Contents
- [1. Project Overview](#1-project-overview)
- [2. Architecture & Stack](#2-architecture--stack)
- [3. Requirements & Tooling](#3-requirements--tooling)
- [4. Quick Start](#4-quick-start)
- [5. Database & Scripts](#5-database--scripts)
- [6. Module & API Summary](#6-module--api-summary)
- [7. Frontend Integration](#7-frontend-integration)
- [8. Testing & Quality](#8-testing--quality)
- [9. Deployment & Ops](#9-deployment--ops)
- [10. Documentation Index](#10-documentation-index)
- [11. FAQ](#11-faq)
- [12. Collaboration Tips](#12-collaboration-tips)

---

## 1. Project Overview
- **Vision & scope**: see `AAA_project_documents/English/02_Executive_Summary_EN.md` and `CN/TEAM3_项目愿景与范围.md`. Focus on drug catalog, batch inventory, prescription lifecycle, patient portal, and auditability. Out-of-scope for v1.0: insurance, advanced CDSS, cross-site logistics.
- **Roles**

| Role | Capabilities |
| --- | --- |
| Admin | CRUD users/roles, manage drug catalog & inventory, view audit/login logs, configure inventory alerts |
| Doctor | Search catalog, create/cancel prescriptions, inspect patient history |
| Pharmacist | View queues, partially/fully dispense, trigger outbound transactions, handle stock exceptions |
| Patient | View prescriptions & collectible drugs, maintain profile |

- **Value proposition**: enforce RBAC + audit logging so “the right drug reaches the right patient at the right time,” while maintaining stock consistency under high concurrency (details in `AAA_project_documents/English/03_SRS_EN.md` and `CN/TEAM3_数据库设计_初稿.md`).
- **Demo storyline**: Admin seeds catalog → Doctor creates Rx → Pharmacist dispenses → Patient confirms → Audit review. Script `scripts/smoke_test.sh` walks through this loop automatically.
- **Source repository**: [`https://github.com/D1ngCS/HDLS`](https://github.com/D1ngCS/HDLS)

---

## 2. Architecture & Stack
- **Backend**: Django 4.2.25, Django REST Framework, django-environ. Apps: `accounts`, `catalog`, `inventory`, `prescriptions`, `audit`, `alerts`, all under `/api/*`.
- **Database**: MySQL 8 (prod) or SQLite for local default. Schema and seed data live in `hospital_drug_library_database.sql` and `hospital_drug_library_seed.sql`. Inventory/dispense flows rely on `select_for_update` and atomic transactions (see `AAA_project_documents/CN/TEAM3_后端说明文档.md`).
- **Frontend**: `templates/index.html` + `static/js/app.js` single-page shell (no framework). Hash routing loads `static/pages/*.html`, with role-aware navigation, caching, toast notifications, and autocomplete (details in `AAA_project_documents/CN/TEAM3_前端说明文档.md`).
- **Load testing**: `tests/locust/high_concurrency_locustfile.py` simulates Admin/Doctor/Pharmacist/Patient traffic; reports stored under `docs/phase2/logs/`.
- **Directory snapshot**
```
.
├─ hdls/                       # Django project settings & entrypoints
├─ accounts|catalog|inventory|prescriptions|audit|alerts/
│   └─ models / serializers / views / urls / migrations
├─ static/                     # css, js, SPA fragments
├─ templates/index.html        # SPA root with navigation & CSP
├─ scripts/                    # db_reset_from_sql.sh, smoke_test.sh, Code.log
├─ tests/locust/               # load-testing scenarios
├─ AAA_project_documents/
│   ├─ English/ (13 AAA chapters)
│   └─ diagram/ (architecture_overview.png, etc.)
├─ document_for_submit/
│   ├─ TEAM3_Phase1_Report.md
│   ├─ TEAM3_Phase2_Report.md
│   └─ TEAM3_Meeting_Log_2025-11-14.md
├─ hospital_drug_library_database.sql
├─ hospital_drug_library_seed.sql
├─ manage.py / requirements.txt / README*.md
└─ (apps continue…)
```

---

## 3. Requirements & Tooling
| Component | Minimum | Notes |
| --- | --- | --- |
| Python | 3.9.x | Recommended 3.9.18. Use venv or Conda. |
| pip | 23+ | `pip install -r requirements.txt`. |
| MySQL | 8.0+ | Production/demo DB; local dev can start with SQLite. |
| Git Bash / WSL | optional | Needed on Windows for Bash scripts. |
| mysqlclient (pip) | 2.2+ | Required MySQL driver. On macOS run `brew install pkg-config mysql-client` (adjust path) before `pip install mysqlclient`. |
| Locust | 2.25+ | Only for high-concurrency tests. |

Works on macOS, Windows, Linux. Configure `.env` for DB credentials. Default locale `zh-hans`, timezone `Asia/Shanghai`.

---

## 4. Quick Start
1. **Clone**
   ```bash
   git clone https://github.com/D1ngCS/HDLS.git hdls && cd hdls
   ```
2. **Create virtual env**
   - venv
     ```bash
     python -m venv .venv
     source .venv/bin/activate   # Windows: .\.venv\Scripts\activate
     pip install --upgrade pip
     pip install -r requirements.txt
     ```
   - Conda
     ```bash
     conda create -n hdls python=3.9 -y
     conda activate hdls
     pip install -r requirements.txt
     ```
3. **Configure `.env`** (copy `.env.example` or follow `AAA_project_documents/English/13_Install_and_Startup_Guide_EN.md`)
   ```env
   DEBUG=True
   SECRET_KEY=local-dev-key
   DB_ENGINE=django.db.backends.mysql
   DB_NAME=hospital_drug_library
   DB_USER=hdls
   DB_PASSWORD=Hdls@2025!Secure
   DB_HOST=127.0.0.1
   DB_PORT=3306
   ALLOWED_HOSTS=127.0.0.1,localhost
   ```
   Keep `ALLOWED_HOSTS` exactly as shown to avoid `DisallowedHost: '127.0.0.1:8000'`.  
   For SQLite dev mode, drop the `DB_*` overrides.
4. **Provision DB**
   - MySQL:
     ```bash
     bash scripts/db_reset_from_sql.sh
     ```
     Reads `.env`, drops/creates the schema, imports structure + seed. Use Git Bash on Windows or run SQL files manually if needed.
   - SQLite: `python manage.py migrate` for Django system tables (business tables still come from SQL).
5. **Seed sample accounts**
   ```bash
   python manage.py migrate
   python manage.py seed_test_users  # admin / doctor_test / pharmacist_test / patient_test (password 123456)
   ```
6. **Collect static files & run server**
   ```bash
   python manage.py collectstatic --noinput
   python manage.py runserver 0.0.0.0:8000
   ```
   Visit `http://127.0.0.1:8000/`, log in as `admin / 123456`.
7. **Smoke check**
   - `GET /api/health/` → `{ "status": "ok", ... }`
   - `bash scripts/smoke_test.sh` to run the admin→doctor→pharmacist loop automatically (override `BASE_URL`, `ADMIN_USER` via env vars if needed).

---

## 5. Database & Scripts
- `hospital_drug_library_database.sql`: canonical MySQL schema with indexes and views (`inventory_overview`, `expiring_drugs`, `low_stock_alerts`), aligned with `AAA_project_documents/CN/TEAM3_数据库设计_初稿.md`.
- `hospital_drug_library_seed.sql`: reference data (users, catalog, inventory batches, prescriptions).
- `scripts/db_reset_from_sql.sh`: rebuilds DB from scratch using `.env` credentials; ideal for demos and CI.
- `scripts/smoke_test.sh`: session + CSRF aware E2E script (defaults to `admin/admin123`).
- Concurrency: inbound/outbound/dispense logic wraps in `transaction.atomic`, with FEFO (`expiry_date` ASC) enforced through `select_for_update`.

---

## 6. Module & API Summary
| App | Route prefix | Highlights |
| --- | --- | --- |
| `accounts` | `/api/accounts/` | login/logout, `/me/`, `/csrf/`, patient self-registration, admin-only user & group management |
| `catalog` | `/api/catalog/` | drug categories & drugs, fuzzy search, supplier binding |
| `inventory` | `/api/inventory/` | suppliers, batch inventory, `/inbound/`, `/outbound/`, `/alerts/` |
| `prescriptions` | `/api/prescriptions/` | patient/doctor profiles, prescription CRUD, partial dispense, cancel, patient portal views |
| `audit` | `/api/audit/` | audit log & login log queries |
| `alerts` | `/api/alerts/` | inventory alert lifecycle |

See `AAA_project_documents/English/05_Detailed_Design_Spec_EN.md` and `CN/TEAM3_API设计_初稿.md` plus DRF serializers in source for exact payloads. The Rx state machine is `pending → partially_filled → filled/cancelled` (`prescriptions/views.py`).

---

## 7. Frontend Integration
- Entry: `templates/index.html` with CSP (`default-src 'self'`) and nav placeholders.
- Routing: `static/js/app.js` listens to `location.hash`, enforces route guard via `routeConfig`, and renders fallback `static/pages/403.html` on access denial.
- Data access: `apiFetch` wrapper attaches `credentials: 'include'` and `X-CSRFToken`; `fetchAllRecords` flattens DRF pagination; `cache/searchCache` reduces redundant calls.
- Page initializers: `pageInitializers.catalog/inventory/prescriptions/...` bind table actions, pagination, autocomplete.
- Security: `escapeHtml`, `sanitizeValue`, CSRF bootstrap via `/api/accounts/csrf/`.
- Reference UI/flow docs: `AAA_project_documents/CN/TEAM3_UI原型_草案.md` and `English/06_UI_Prototype_EN.md`.

---

## 8. Testing & Quality
1. **Unit tests**
   ```bash
   python manage.py test
   ```
   Covers serializers, permissions, and core views. Extend `accounts/tests.py`, etc. as features grow.
2. **Smoke test**
   ```bash
   bash scripts/smoke_test.sh
   ```
   Ensures admin login, catalog setup, inventory inbound, prescription creation, and dispense succeed end-to-end.
3. **Load testing (Locust)**
   ```bash
   locust -f tests/locust/high_concurrency_locustfile.py \
     --headless -u 120 -r 15 --run-time 15m \
     --host http://127.0.0.1:8000 \
     --csv reports/locust/high_concurrency
   ```
   Configure env vars (`LOCUST_ADMIN_USER`, etc.) for each persona. Upload CSV/HTML outputs to `docs/phase2/logs/`.
4. **Test plans**
   Use `AAA_project_documents/English/07_Test_Spec_EN.md` and `CN/TEAM3_测试计划_初稿.md` for use case IDs (e.g., UC-001 login, UC-030 dispense) and acceptance criteria.

---

## 9. Deployment & Ops
- Environments: `dev`, `staging`, `prod`; control `DEBUG`, `ALLOWED_HOSTS`, DB credentials via `.env`.
- Static assets: `python manage.py collectstatic --noinput`, then serve via Nginx/Caddy (`STATIC_ROOT=staticfiles`).
- WSGI: `gunicorn hdls.wsgi:application --bind 0.0.0.0:8000`, supervised by `systemd` or Supervisor.
- Database: ensure MySQL uses `utf8mb4`, `STRICT_TRANS_TABLES`; schedule backups for `inventory_*`, `prescriptions_*`, and audit tables.
- Security: when `DEBUG=False`, settings enforce HTTPS redirect, secure cookies, HSTS, referrer policies. Configure reverse proxy `X-Forwarded-Proto`. Consider Fail2ban, slow query logs, periodic audit exports.
- Monitoring: `/api/health/` for probes; extend `audit` app or add middleware for metrics/APM.

---

## 10. Documentation Index
| 类型 | 内容 | 路径 |
| --- | --- | --- |
| Phase 1 Deliverable | Phase1 汇总报告（提交信、TOC、引用） | [`document_for_submit/TEAM3_Phase1_Report.md`](document_for_submit/TEAM3_Phase1_Report.md) |
| Phase 2 Deliverable | Phase2 汇总报告（Demo 指南、测试证据） | [`document_for_submit/TEAM3_Phase2_Report.md`](document_for_submit/TEAM3_Phase2_Report.md) |
| Meeting Log | 2025-11-14 会议纪要、待办、签字 | [`document_for_submit/TEAM3_Meeting_Log_2025-11-14.md`](document_for_submit/TEAM3_Meeting_Log_2025-11-14.md) |
| Title Page | 正式封面、团队及学号 | [`AAA_project_documents/English/01_Title_Page_EN.md`](AAA_project_documents/English/01_Title_Page_EN.md) |
| Executive Summary | 执行摘要（目标/范围/价值） | [`AAA_project_documents/English/02_Executive_Summary_EN.md`](AAA_project_documents/English/02_Executive_Summary_EN.md) |
| SRS | 终版需求规格 | [`AAA_project_documents/English/03_SRS_EN.md`](AAA_project_documents/English/03_SRS_EN.md) |
| Architecture Outline | 架构与模块描述 | [`AAA_project_documents/English/04_Architecture_Outline_EN.md`](AAA_project_documents/English/04_Architecture_Outline_EN.md) |
| Detailed Design Spec | API、数据库、状态机细节 | [`AAA_project_documents/English/05_Detailed_Design_Spec_EN.md`](AAA_project_documents/English/05_Detailed_Design_Spec_EN.md) |
| UI Prototype | 主要页面原型与文案 | [`AAA_project_documents/English/06_UI_Prototype_EN.md`](AAA_project_documents/English/06_UI_Prototype_EN.md) |
| Test Specification | 用例矩阵、性能/安全指标 | [`AAA_project_documents/English/07_Test_Spec_EN.md`](AAA_project_documents/English/07_Test_Spec_EN.md) |
| User Manual & Help | 角色操作指南与帮助 | [`AAA_project_documents/English/08_User_Manual_and_Help_EN.md`](AAA_project_documents/English/08_User_Manual_and_Help_EN.md) |
| Project Plan & Schedule | 里程碑、资源、会议计划 | [`AAA_project_documents/English/09_Project_Plan_and_Schedule_EN.md`](AAA_project_documents/English/09_Project_Plan_and_Schedule_EN.md) |
| SQA Plan | 质量流程与度量 | [`AAA_project_documents/English/10_SQA_Plan_EN.md`](AAA_project_documents/English/10_SQA_Plan_EN.md) |
| References | 参考资料列表 | [`AAA_project_documents/English/11_References_EN.md`](AAA_project_documents/English/11_References_EN.md) |
| Appendix | 代码/脚本/日志索引 | [`AAA_project_documents/English/12_Appendix_Codes_and_Materials_EN.md`](AAA_project_documents/English/12_Appendix_Codes_and_Materials_EN.md) |
| Install & Startup Guide | 部署、初始化、烟测指南 | [`AAA_project_documents/English/13_Install_and_Startup_Guide_EN.md`](AAA_project_documents/English/13_Install_and_Startup_Guide_EN.md) |

> `document_for_submit/` 是提交镜像目录，请在更新 AAA 文档后同步；任何数据字典、图示或计划若未在 README 体现，可在 AAA 文档集中找到权威版本。

---

## 11. FAQ
1. **“command not found: bash” on Windows**  
   Use Git Bash / WSL, or run the SQL files manually via MySQL client.
2. **MySQL 1045 authentication errors**  
   Create a dedicated user:
   ```sql
   CREATE USER 'hdls'@'localhost' IDENTIFIED BY 'Hdls@2025!Secure';
   GRANT ALL PRIVILEGES ON hospital_drug_library.* TO 'hdls'@'localhost';
   FLUSH PRIVILEGES;
   ```
3. **Frontend shows only login/static cache**  
   Run `collectstatic`, then hard refresh (`Ctrl+Shift+R`) or clear browser cache.
4. **CSRF failures**  
   Hit `/api/accounts/csrf/` first, ensure requests include `X-CSRFToken`. See `scripts/smoke_test.sh` for automation helpers.
5. **Inventory mismatch or race**  
   Always use official APIs; scripts must process one prescription per request to keep transactions atomic. Avoid manual DB edits.
6. **No data in Locust report**  
   Verify `LOCUST_*` env vars (credentials, sample IDs) and inspect CSV/HTML under `reports/locust/`.
7. **`Error loading MySQLdb module. Did you install mysqlclient?`**  
   Install the driver with `pip install mysqlclient`. On macOS, run `brew install pkg-config mysql-client` (and export `PATH=/opt/homebrew/opt/mysql-client/bin:$PATH`, `PKG_CONFIG_PATH=/opt/homebrew/opt/mysql-client/lib/pkgconfig`) before installing.
8. **`DisallowedHost: '127.0.0.1:8000'`**  
   Ensure `.env` contains `ALLOWED_HOSTS=127.0.0.1,localhost`, then restart `python manage.py runserver`.

Consult `AAA_project_documents/English/08_User_Manual_and_Help_EN.md` and `docs/phase2/logs/meeting-notes-phase2.md` for more troubleshooting stories.

---

## 12. Collaboration Tips
- Document new requirements in `docs/phase2/planning/` and `AAA_project_documents/CN/TEAM3_项目大纲.md`.
- Update matching AAA chapters (SRS, API, Architecture, Test Plan) whenever code changes. Snapshot to `document_for_submit/`.
- After demos or load tests, refresh:
  - `docs/phase2/logs/stress-test-report-YYYY-MM-DD.md`
  - `AAA_project_documents/English/07_Test_Spec_EN.md` result tables
- Record meeting minutes in `docs/phase2/logs/meeting-notes-phase2.md` and notify the WeChat group.
- Before submission, cross-check `docs/cross_phase/governance/TEAM3_Deliverable_Gap_Report.md`.

Need help? Ping the team WeChat group or course staff, and keep both README versions updated (`README.md` EN, `README_zh.md` CN).

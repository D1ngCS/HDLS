# 医院药品管理系统（HDLS）

> TEAM 3 在 CISC 575《Software Assurance》期末项目中交付的药品目录、库存、处方与患者门户一体化平台。后端采用 Django 4.2 + DRF + MySQL，前端为原生 HTML/CSS/JavaScript 单页应用，配套 `AAA_project_documents/` 中英文文档。  
> **Need English?** See [`README.md`](README.md)。

---

## 目录
- [1. 项目概览](#1-项目概览)
- [2. 架构与技术栈](#2-架构与技术栈)
- [3. 依赖与准备](#3-依赖与准备)
- [4. 快速开始](#4-快速开始)
- [5. 数据库与脚本](#5-数据库与脚本)
- [6. 模块与 API 摘要](#6-模块与-api-摘要)
- [7. 前端集成](#7-前端集成)
- [8. 测试与质量保障](#8-测试与质量保障)
- [9. 部署与运维建议](#9-部署与运维建议)
- [10. 文档索引与交付物](#10-文档索引与交付物)
- [11. 常见问题](#11-常见问题)
- [12. 协作提示](#12-协作提示)

---

## 1. 项目概览
- **愿景与范围**：详见 `AAA_project_documents/CN/TEAM3_项目愿景与范围.md`。v1.0 聚焦药品目录、批次库存、处方闭环、患者门户与审计日志，不含医保结算、跨院调拨等扩展能力。
- **角色与职责**

| 角色 | 核心能力 |
| --- | --- |
| Admin | 用户/角色管理、药品与库存 CRUD、审计与登录日志查询、库存预警 |
| Doctor | 检索药品、创建/撤销处方、查看患者历史 |
| Pharmacist | 查看处方队列、部分/全部发药、触发出库、处理库存异常 |
| Patient | 查看个人处方与可领取药品、维护资料 |

- **价值主张**：借助 RBAC + 审计日志确保“正确的药在正确时间送达正确的患者”，并通过事务 + 锁提升高并发场景下的库存一致性（参见 `AAA_project_documents/CN/TEAM3_SRS_初稿.md` 与 `TEAM3_数据库设计_初稿.md`）。
- **演示路径**：管理员建档 → 医生开方 → 药师发药 → 患者确认 → 审计回放，可用 `scripts/smoke_test.sh` 自动跑通。
- **代码仓库**：[`https://github.com/D1ngCS/HDLS`](https://github.com/D1ngCS/HDLS)

---

## 2. 架构与技术栈
- **后端**：Django 4.2.25、DRF、django-environ，应用拆分 `accounts/catalog/inventory/prescriptions/audit/alerts`，统一暴露 `/api/*`。
- **数据库**：推荐 MySQL 8（生产/演示），本地默认 SQLite。`hospital_drug_library_database.sql` + `hospital_drug_library_seed.sql` 提供结构与种子；库存/发药流程使用 `transaction.atomic + select_for_update` 保证 FEFO 扣减。
- **前端**：`templates/index.html` + `static/js/app.js` 无框架单页，哈希路由加载 `static/pages/*.html`，具备角色导航、缓存、Toast、自动补全等能力（详见 `AAA_project_documents/CN/TEAM3_前端说明文档.md`）。
- **压力测试**：`tests/locust/high_concurrency_locustfile.py` 构建多角色并发场景，结果写入 `docs/phase2/logs/` 并同步 AAA 文档。
- **目录速览**
```
.
├─ hdls/                      # 设置、根路由、安全策略
├─ accounts|catalog|inventory|prescriptions|audit|alerts
│   └─ models / serializers / views / urls
├─ static/                    # css/js/pages
├─ templates/index.html       # SPA 入口（含 CSP）
├─ scripts/                   # db_reset_from_sql.sh、smoke_test.sh 等
├─ tests/locust/              # 压测脚本
├─ docs/ / document_for_submit/
├─ AAA_project_documents/     # 中英文 AAA 文档集
├─ README.md (EN)
└─ README_zh.md
```

---

## 3. 依赖与准备
| 组件 | 版本 | 说明 |
| --- | --- | --- |
| Python | 3.9.x | 建议 3.9.18，可用 venv/Conda |
| pip | 23+ | `pip install -r requirements.txt` |
| MySQL | 8.0+ | 演示/生产使用；本地可先用 SQLite |
| Git Bash / WSL | 可选 | Windows 运行 Bash 脚本 |
| mysqlclient (pip) | 2.2+ | 先 `brew install pkg-config mysql-client`（路径视架构而定），再 `pip install mysqlclient` |
| Locust | 2.25+ | 仅压测需要 |

兼容 macOS / Windows / Linux。默认语言 `zh-hans`，时区 `Asia/Shanghai`。

---

## 4. 快速开始
1. 克隆与进入项目
   ```bash
   git clone https://github.com/D1ngCS/HDLS.git hdls && cd hdls
   ```
2. 创建虚拟环境  
   venv：
   ```bash
   python -m venv .venv
   source .venv/bin/activate   # Windows: .\.venv\Scripts\activate
   pip install --upgrade pip
   pip install -r requirements.txt
   ```
   Conda：
   ```bash
   conda create -n hdls python=3.9 -y
   conda activate hdls
   pip install -r requirements.txt
   ```
3. 配置 `.env`（可参考 `AAA_project_documents/English/13_Install_and_Startup_Guide_EN.md`）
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
   保持 `ALLOWED_HOSTS` 如上可避免 `DisallowedHost: '127.0.0.1:8000'`，若使用 SQLite 可移除 `DB_*` 覆写。
4. 初始化数据库  
   - MySQL：`bash scripts/db_reset_from_sql.sh`（Windows 建议 Git Bash；受限时可手工执行 SQL）  
   - SQLite：`python manage.py migrate` 创建 Django 基础表（业务表仍以 SQL 为准）
5. 创建示例账号
   ```bash
   python manage.py migrate
   python manage.py seed_test_users  # admin / doctor_test / pharmacist_test / patient_test，默认口令 123456
   ```
6. 收集静态资源并运行
   ```bash
   python manage.py collectstatic --noinput
   python manage.py runserver 0.0.0.0:8000
   ```
   浏览器访问 `http://127.0.0.1:8000/`，使用 `admin / 123456` 登录。
7. 首次验证  
   - `GET /api/health/` → `{ "status": "ok" }`  
   - `bash scripts/smoke_test.sh` 自动演练建档→开方→发药→审计闭环。

---

## 5. 数据库与脚本
- `hospital_drug_library_database.sql`：MySQL 架构，含视图和索引，对齐 `TEAM3_数据库设计_初稿.md`。
- `hospital_drug_library_seed.sql`：演示数据（用户/药品/库存/处方等）。
- `scripts/db_reset_from_sql.sh`：读取 `.env`，自动 DROP/CREATE + 导入结构/种子。
- `scripts/smoke_test.sh`：支持 Session + CSRF 的端到端脚本，可通过环境变量覆盖账号信息。
- 事务一致性：入库、出库、发药均使用 `transaction.atomic`，并在批次查询时 `select_for_update` 确保 FEFO 扣减与幂等。

---

## 6. 模块与 API 摘要
| 应用 | 路由前缀 | 功能亮点 |
| --- | --- | --- |
| `accounts` | `/api/accounts/` | 登录/登出、`/me/`、`/csrf/`、患者自助注册、管理员用户/分组管理 |
| `catalog` | `/api/catalog/` | 分类与药品 CRUD、模糊搜索、供应商关联 |
| `inventory` | `/api/inventory/` | 供应商、批次、入库 `/inbound/`、出库 `/outbound/`、库存告警 `/alerts/` |
| `prescriptions` | `/api/prescriptions/` | 患者/医生档案、处方 CRUD、部分发药、取消、患者门户 |
| `audit` | `/api/audit/` | 操作/登录日志查询 |
| `alerts` | `/api/alerts/` | 库存预警记录与状态更新 |

字段与示例 payload 详见 `AAA_project_documents/CN/TEAM3_API设计_初稿.md` 及源码 Serializer。处方状态机：`pending → partially_filled → filled/cancelled`。

---

## 7. 前端集成
- 入口：`templates/index.html`，内置 CSP（`default-src 'self'`）和导航容器。
- 路由：`static/js/app.js` 根据 `location.hash` 渲染页面，`routeConfig` 控制授权；未登录跳转 `#/login`，越权渲染 `static/pages/403.html`。
- 数据访问：`apiFetch` 统一封装 Session + CSRF，`fetchAllRecords` 扁平化 DRF 分页，`cache/searchCache` 减少重复请求。
- 页面初始化：`pageInitializers.catalog/inventory/prescriptions/...` 绑定事件、分页、自动补全等。
- 安全：`escapeHtml`、`sanitizeValue`、写操作自动附带 `X-CSRFToken`。更多细节见 `TEAM3_UI原型_草案.md` 与 `TEAM3_前端说明文档_EN.md`。

---

## 8. 测试与质量保障
1. **单元测试**
   ```bash
   python manage.py test
   ```
   覆盖 Serializer、权限与核心视图，可在 `accounts/tests.py` 等处扩展。
2. **端到端 Smoke**
   ```bash
   bash scripts/smoke_test.sh
   ```
   通过环境变量注入 `BASE_URL`、`ADMIN_USER` 等，默认使用 `admin/admin123`。
3. **高并发压测（Locust）**
   ```bash
   locust -f tests/locust/high_concurrency_locustfile.py \
     --headless -u 120 -r 15 --run-time 15m \
     --host http://127.0.0.1:8000 \
     --csv reports/locust/high_concurrency
   ```
   配置 `LOCUST_ADMIN_USER` 等环境变量，并将 CSV/HTML 上传至 `docs/phase2/logs/`。
4. **测试计划**：参照 `AAA_project_documents/CN/TEAM3_测试计划_初稿.md` 与 `English/07_Test_Spec_EN.md`，包含 UC-001 登录、UC-030 发药等用例与验收准则。

---

## 9. 部署与运维建议
- **环境分层**：`dev / staging / prod`，通过 `.env` 控制 `DEBUG/ALLOWED_HOSTS/DB_*`。
- **静态资源**：`python manage.py collectstatic --noinput`，由 Nginx/Caddy 提供（生产建议 `STATIC_ROOT=staticfiles`）。
- **WSGI**：`gunicorn hdls.wsgi:application --bind 0.0.0.0:8000` + systemd/Supervisor 常驻。
- **数据库**：MySQL 保持 `utf8mb4`、`STRICT_TRANS_TABLES`，定期备份 `inventory_*`、`prescriptions_*`、审计表。
- **安全**：`DEBUG=False` 自动开启 HTTPS 跳转、安全 Cookie、HSTS、Referrer Policy；配置反向代理 `X-Forwarded-Proto`，推荐 Fail2ban、慢查询日志、定期审计导出。
- **监控**：`/api/health/` 用作探针，可基于 `audit` 拓展 Prometheus exporter 或引入 APM。

---

## 10. 文档索引与交付物
- `docs/`：日常文档（阶段报告、图纸、计划、日志）
  - `phase1/`、`phase2/`
  - `cross_phase/`（治理与差距报告，含 `TEAM3_Deliverable_Gap_Report.md`）
- `document_for_submit/`：提交快照，与 `docs/` 同步。
- `AAA_project_documents/`：官方 AAA 套件
  - `English/*.md`：Title、Executive Summary、SRS、Architecture、Detailed Design、UI、Test Spec、User Manual、Plan、SQA、References、Appendix、Install Guide
  - `CN/*.md`：愿景/范围、架构、数据库、API、RBAC、前后端说明、测试计划、UI 原型等
- 数据字典、计划表、UI 草图等均以该目录为准。

---

## 11. 常见问题
1. **Windows 无法运行 Bash**：请使用 Git Bash / WSL，或在 MySQL 客户端手工执行 SQL。
2. **MySQL 1045 认证失败**：确保创建有权限的账号：
   ```sql
   CREATE USER 'hdls'@'localhost' IDENTIFIED BY 'Hdls@2025!Secure';
   GRANT ALL PRIVILEGES ON hospital_drug_library.* TO 'hdls'@'localhost';
   FLUSH PRIVILEGES;
   ```
3. **页面仅显示登录框/静态未更新**：执行 `collectstatic` 并在浏览器 `Ctrl+Shift+R` 强刷缓存。
4. **CSRF 校验失败**：先访问 `/api/accounts/csrf/` 获取 Cookie，写请求务必带 `X-CSRFToken`；可参考 `scripts/smoke_test.sh` 的实现。
5. **库存扣减异常或并发冲突**：必须通过官方 API 发药，每次请求只处理一张处方，避免手动 SQL 修改破坏事务。
6. **Locust 无数据**：检查 `LOCUST_*` 环境变量（账号/密码/样本 ID），并查看 `reports/locust/` 下的 CSV/HTML。
7. **“Error loading MySQLdb module. Did you install mysqlclient?”**：在虚拟环境中执行 `pip install mysqlclient`；若 macOS 缺少依赖，先运行 `brew install pkg-config mysql-client`，并导出 `PATH/PKG_CONFIG_PATH` 以便编译。
8. **“DisallowedHost: '127.0.0.1:8000'”**：确认 `.env` 中包含 `ALLOWED_HOSTS=127.0.0.1,localhost`，然后重启 `python manage.py runserver`。

更多问答可查阅 `AAA_project_documents/English/08_User_Manual_and_Help_EN.md` 及 `docs/phase2/logs/meeting-notes-phase2.md`。

---

## 12. 协作提示
- 新需求记录在 `docs/phase2/planning/` 与 `AAA_project_documents/CN/TEAM3_项目大纲.md`。
- 代码调整需同步更新 AAA 对应章节（SRS/架构/API/测试），并在 `document_for_submit/` 生成快照。
- 演示或压测后更新：
  - `docs/phase2/logs/stress-test-report-YYYY-MM-DD.md`
  - `AAA_project_documents/English/07_Test_Spec_EN.md` 结果表
- 会议纪要写入 `docs/phase2/logs/meeting-notes-phase2.md` 并在微信群同步。
- 提交前对照 `docs/cross_phase/governance/TEAM3_Deliverable_Gap_Report.md` 检查缺口。

如需帮助，请联系团队微信群或课程导师，并保持 `README.md`（英文）与 `README_zh.md`（中文）双份更新。


# Installation & Startup Guide (Local Dev)

## Prerequisites
- macOS / Windows / Linux with Git
- Python 3.9.x + pip (Anaconda optional)
- MySQL 8.x (for full schema); SQLite is available for lightweight testing
- Bash shell (Git Bash/WSL on Windows) to run helper scripts

## 1. Clone & Enter Project
```bash
git clone https://github.com/D1ngCS/HDLS.git hdls
cd hdls
```

## 2. Create Virtual Environment
### Option A: Python venv
```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .\.venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt
```

### Option B: Conda
```bash
conda create -n hdls python=3.9 -y
conda activate hdls
pip install -r requirements.txt
```

## 3. Configure Environment Variables
Create `.env` (copy from `.env.example` if present) with at least:
```
DEBUG=True
SECRET_KEY=local-dev-key
DB_ENGINE=django.db.backends.mysql   # use sqlite3 to skip MySQL
DB_NAME=hospital_drug_library
DB_USER=hdls
DB_PASSWORD=Hdls@2025!Secure
DB_HOST=127.0.0.1
DB_PORT=3306
ALLOWED_HOSTS=127.0.0.1,localhost
```

## 4. Initialize Database
### MySQL (recommended)
Ensure MySQL is running and the user has privileges, then:
```bash
bash scripts/db_reset_from_sql.sh
```
The script drops/recreates the schema and imports `hospital_drug_library_database.sql` + `hospital_drug_library_seed.sql`.

### SQLite (quick start)
Remove the `DB_*` overrides from `.env` so Django uses `db.sqlite3`, then run:
```bash
python manage.py migrate
```

## 5. Create Base Django Tables & Seed Accounts
```bash
python manage.py migrate
python manage.py seed_test_users   # admin/doctor/pharmacist/patient, password 123456
```

## 6. Collect Static Assets & Run Server
```bash
python manage.py collectstatic --noinput
python manage.py runserver 0.0.0.0:8000
```
Visit `http://127.0.0.1:8000/` and log in with the seeded accounts (e.g., `admin / 123456`).

## 7. Smoke Test (Optional but Recommended)
```bash
bash scripts/smoke_test.sh
```
This script logs in as admin, creates catalog entries, runs inbound inventory, issues a prescription, and dispenses it to verify the end-to-end flow. Override `BASE_URL`, `ADMIN_USER`, `ADMIN_PASS` via env vars if needed.

## 8. Demo Flow Checklist
1. Admin creates drug category/drug and imports inventory.
2. Doctor issues a prescription for a sample patient.
3. Pharmacist dispenses (verifying FEFO deduction).
4. Patient views prescription status / confirms pickup.
5. Auditor checks `/api/audit/logs/` for traceability.

## 9. Troubleshooting
| Issue | Resolution |
| --- | --- |
| `bash` not found on Windows | Use Git Bash or WSL to run scripts; otherwise run SQL files manually. |
| `MySQL 1045` authentication errors | Create the DB user: `CREATE USER 'hdls'@'localhost' IDENTIFIED BY 'Hdls@2025!Secure'; GRANT ALL PRIVILEGES ON hospital_drug_library.* TO 'hdls'@'localhost'; FLUSH PRIVILEGES;` |
| CSRF/Login failures | Hit `/api/accounts/csrf/` first or clear cookies; ensure requests include `X-CSRFToken`. |
| Static pages not updating | Re-run `collectstatic` and force-refresh browser (`Ctrl+Shift+R`). |
| Inventory mismatch | Always use official APIs (`/api/inventory/*`, `/api/prescriptions/*`); avoid manual DB edits. |
| Localization glitches | Reload localization bundles (`static/help/en.json` / `zh.json`) and clear browser cache. |

## 10. Default Accounts
| Role | Username | Password |
| --- | --- | --- |
| Admin | admin | 123456 |
| Doctor | doctor_test | 123456 |
| Pharmacist | pharmacist_test | 123456 |
| Patient | patient_test | 123456 |

Use these accounts for quick validation, and extend via Django admin or the provided seed command if needed.
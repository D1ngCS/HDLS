# TEAM 3 — Phase 2 Deliverable

## Submission Letter
TEAM 3 — HDLS

Repository: [`https://github.com/D1ngCS/HDLS`](https://github.com/D1ngCS/HDLS)

---

## Cover Sheet
- **Team**: TEAM 3
- **Members & Student IDs**:

| Name | Student ID |
| --- | --- |
| Wu Ming Bo | 2220603 |
| Jin Ze Yang | 2220601 |
| Xia Zhi Yuan | 2220590 |
| Weng Ding Xian | 2220598 |
| Fang Kai Wen | 2220606 |
| Fan Rui Xuan | 2220600 |

---

## Table of Contents
1. Title Page
2. Executive Summary
3. Software Requirements Specification (Final)
4. Architecture Outline
5. Detailed Design Specification
6. UI Prototype & Screenshots
7. Test Specification & Results
8. User Manual and Help Frames
9. Project Plan & Schedule (Final)
10. Software Quality Assurance Plan (Final)
11. References
12. Appendix (Code, Data, Logs)
13. Install & Startup Guide
14. Live Demo Instructions
15. Meeting Log & Sign-off

---

## 1. Title Page
- **Reference**: `AAA_project_documents/English/01_Title_Page_EN.md`
- Contains project name, team members, course info, and submission date; to be merged as page 1 when exporting.

## 2. Executive Summary
- **Reference**: `AAA_project_documents/English/02_Executive_Summary_EN.md`
- Summary of problem, approach, key differentiators, scope delivered, and next steps.

## 3. Software Requirements Specification
- **Reference**: `AAA_project_documents/English/03_SRS_EN.md`
- Includes fully elaborated functional & nonfunctional requirements, business rules, data dictionary, acceptance criteria.

## 4. Architecture Outline
- **Reference**: `AAA_project_documents/English/04_Architecture_Outline_EN.md`
- Details logical/physical architecture, module decomposition, data flow, security controls.

## 5. Detailed Design Specification
- **Reference**: `AAA_project_documents/English/05_Detailed_Design_Spec_EN.md`
- Class/model diagrams, API contracts, DB schema alignment, transaction scopes, error handling policies.

## 6. UI Prototype & Screenshots
- **References**:
  - `AAA_project_documents/English/06_UI_Prototype_EN.md`
  - Frontend artefacts under `static/pages/` (HTML), `static/css/style.css`, `static/js/app.js`
- Include annotated screenshots for login, catalog, inventory, prescriptions, patient portal.

## 7. Test Specification & Results
- **Reference**: `AAA_project_documents/English/07_Test_Spec_EN.md`
- Contents: use-case matrix (UC-001…UC-050), expected results, status.
- **Execution Evidence**:
  - `scripts/smoke_test.sh` output (attached in Appendix)
  - Locust report (`tests/locust/high_concurrency_locustfile.py` + CSV/HTML in `docs/phase2/logs/`; rerun 2025-11-17)
  - Django `python manage.py test` log

## 8. User Manual & Help Frames
- **Reference**: `AAA_project_documents/English/08_User_Manual_and_Help_EN.md`
- Includes multi-role walkthroughs, troubleshooting table, localization switch, glossary.

## 9. Project Plan & Schedule (Final)
- **Reference**: `AAA_project_documents/English/09_Project_Plan_and_Schedule_EN.md`
- Updated milestone status, resource consumption, risk mitigation actions.

## 10. Software Quality Assurance Plan
- **Reference**: `AAA_project_documents/English/10_SQA_Plan_EN.md`
- Final QA process, review cadence, metrics (defect density, test pass rate), sign-offs.

## 11. References
- **Reference**: `AAA_project_documents/English/11_References_EN.md`
- IEEE, FDA, OWASP, textbooks, articles; formatted per course requirements.

## 12. Appendix
- **Primary docs**:
  - `AAA_project_documents/English/12_Appendix_Codes_and_Materials_EN.md`
  - Database scripts: `hospital_drug_library_database.sql`, `hospital_drug_library_seed.sql`
  - Additional diagrams/logs: `docs/phase2/logs/`, Locust CSV/HTML, smoke test transcript
  - Meeting log: `document_for_submit/TEAM3_Meeting_Log_2025-11-14.md`
- **Code listing**: zipped repo snapshot or Git commit hash _[填写]_.

## 13. Install & Startup Guide
- **Reference**: `AAA_project_documents/English/13_Install_and_Startup_Guide_EN.md`
- Steps for cloning, environment setup, DB reset, seed accounts, running `collectstatic`, launching server, verifying endpoints.

## 14. Live Demo Instructions
- **Environment**: `https://demo.team3-hdls.example.com` (to be updated once deployed)
- **Accounts**:
  - Admin: `admin / 123456`
  - Doctor: `doctor_test / 123456`
  - Pharmacist: `pharmacist_test / 123456`
  - Patient: `patient_test / 123456`
- **Demo script**:
  1. Admin logs in, creates drug & batch.
  2. Doctor issues prescription.
  3. Pharmacist dispenses, verifying inventory decrement.
  4. Patient views prescription status.
  5. Auditor exports logs (API endpoint `/api/audit/logs/`).
- **Monitoring**: `/api/health/` for uptime, `logs/` for audit trails.

## 15. Meeting Log & Sign-off
- **Reference**: `document_for_submit/TEAM3_Meeting_Log_2025-11-14.md`
- Includes agenda, attendance, tasks, performance appraisal.
- Additional meetings will append to the same directory with date-stamped files.

---

### Export Guidance
When packaging for submission:
1. Merge this Markdown with referenced sections into a single DOC/PDF.
2. Include cover sheet, submission letter, Table of Contents with page numbers.
3. Append signatures (electronic) and performance appraisal sheet.
4. Compress supporting artefacts (`AAA_project_documents/`, `document_for_submit/`, `scripts/`, `tests/`) as Appendix bundle.

> This consolidated Phase 2 report satisfies the instructor’s requirement for a professional, consistent deliverable while keeping the repository sources authoritative.*** End Patch


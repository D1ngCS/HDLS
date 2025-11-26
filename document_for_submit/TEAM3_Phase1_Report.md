# TEAM 3 — Phase 1 Deliverable

## Submission Letter
TEAM 3 — Hospital Drug Library System (HDLS)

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
1. Project Overview & Concept Summary
2. Team Charter & Communication Plan
3. Initial Requirements (SRS Draft)
4. Architecture Outline
5. Project Plan & Milestones
6. Software Quality Assurance Plan (Draft)
7. Prototype Evidence (UI & Code)
8. References
9. Appendices

---

## 1. Project Overview & Concept Summary
- **Document Reference**: `AAA_project_documents/English/02_Executive_Summary_EN.md`
- Focused problem statement: unify drug inventory, prescriptions, dispensing, and patient visibility with traceability and RBAC.
- Business rationale: address data silos and inventory inaccuracies leading to patient safety risks.

## 2. Team Charter & Communication Plan
- **Team bios & responsibilities**: see `AAA_project_documents/English/09_Project_Plan_and_Schedule_EN.md` (Team Charter section).
- **Communication preference**: Zoom (weekly), WeChat (daily sync), shared docs in repo.
- **Leadership**: Chen Yang (PM) coordinates milestones; each member owns a workstream (backend/frontend/testing/devops).
- **All-hands cadence**: Mondays 20:00 CST; ad-hoc task reviews mid-week.

## 3. Initial Requirements (SRS Draft)
- **Document Reference**: `AAA_project_documents/English/03_SRS_EN.md`.
- Contents: user roles, functional/non-functional requirements, business rules, data needs, acceptance criteria.

## 4. Architecture Outline
- **Document Reference**: `AAA_project_documents/English/04_Architecture_Outline_EN.md`.
- Includes layered monolith strategy, module breakdown (Auth/User/Inventory/Prescription/Audit), transaction flows, security safeguards.

## 5. Project Plan & Milestones
- **Document Reference**: `AAA_project_documents/English/09_Project_Plan_and_Schedule_EN.md`.
- Provides milestone schedule (Phase1 vs Phase2), resource allocation, risk log, and estimated effort.

## 6. Software Quality Assurance Plan (Draft)
- **Document Reference**: `AAA_project_documents/English/10_SQA_Plan_EN.md`.
- Covers QA objectives, process checkpoints, review cadence, defect management, and metrics.

## 7. Prototype Evidence
- **UI Prototype**: `AAA_project_documents/English/06_UI_Prototype_EN.md`.
- **Initial Code Artefacts**: Django apps (`accounts/`, `catalog/`, `inventory/`, `prescriptions/`) plus SPA shell (`templates/index.html`, `static/js/app.js`).
- Snapshot: commit hash _[填写当前提交]_ demonstrating environment bootstrapping and baseline RBAC endpoints.

## 8. References
- **Document Reference**: `AAA_project_documents/English/11_References_EN.md`.
- Contains cited textbooks, standards, and online resources; all non-original text properly attributed.

## 9. Appendices
- A. Meeting Log (Phase 1): `document_for_submit/TEAM3_Meeting_Log_2025-11-14.md`
- B. Additional diagrams/data dictionaries (see `AAA_project_documents/English/05_Detailed_Design_Spec_EN.md` and `English/12_Appendix_Codes_and_Materials_EN.md`)
- C. Code snippets & scripts (see `scripts/`, `hospital_drug_library_database.sql`, `hospital_drug_library_seed.sql`)

> _Note_: This Markdown can be exported to PDF with cover, page numbers, and signature page to meet the course “single integrated document” requirement.*** End Patch


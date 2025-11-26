# Software Requirements Specification (SRS)

## 1. Introduction
- Purpose: Define functional and non-functional requirements for the HDLS demo to guide design, implementation, testing, and acceptance.
- Scope: Classroom demo system supporting Administrator, Doctor, Pharmacist, Patient roles; bilingual UI and documentation.
- Terms: HDLS, RBAC, FEFO, CRUD, SQA, SPA, API.
- References: Course syllabus and project guidelines.

## 2. Overall Description
- Product Perspective: Django/DRF backend + Vanilla JS SPA frontend; MySQL database seeded via provided SQL scripts.
- Product Functions: Role dashboards; catalog and inventory maintenance; prescription creation/dispensing/cancellation; audit logging; patient self-service; bilingual UI.
- User Classes: Administrator, Doctor, Pharmacist, Patient.
- Operating Environment: Python 3.9, Anaconda, Django 4.2, MySQL 8+, modern browsers.
- Design Constraints: Reuse existing SQL; no cloud services; bilingual limited to UI and documentation.
- Assumptions & Dependencies: Campus network with HTTPS; demo data is non-sensitive; CSRF cookies issued via login.

## 3. System Features
- F1 Administration Console: CRUD for users/roles, drug categories, reports; changes audited; bilingual prompts.
- F2 Catalog & Inventory: suppliers, drugs, batches; pharmacist adjustments require reason codes; low-stock alerts.
- F3 Prescription Lifecycle: doctor issue/cancel, pharmacist dispense (`pending → partially_filled → filled`), patient view/confirm.
- F4 Patient Self-Service: unauthenticated registration; authenticated contact updates; all updates audited.

## 4. External Interfaces
- UI: SPA with sidebar, top toast, modals; prompts bilingual; data grids retain original-language fields.
- API: `/api/accounts/*`, `/api/catalog/*`, `/api/inventory/*`, `/api/prescriptions/*`; unified JSON; responses include `message_en/zh`.
- Communications: HTTPS + CSRF; session security.

## 5. Data Requirements
- Entities: Users/Groups, DrugCategories/Drugs, Suppliers/Inventory (batches), Patients/Doctors, Prescriptions, PrescriptionItems, AuditLogs, InventoryAlerts.
- Retention: Demo persists data; reset scripts rebuild schema and seed data.
- Internationalization: UI/help bilingual; domain data remains original language.

## 6. Non-functional Requirements
- Availability: ≥ 99% during demos; restart < 2 minutes.
- Performance: 95% API responses ≤ 2s (100 concurrent); table render ≤ 1.5s (≤ 2000 rows).
- Security: RBAC, CSRF, input validation, PBKDF2, HTTPS; bilingual prompts clarify single-language data.
- Maintainability: Modular frontend and Django apps; coverage ≥ 80%; CI linting.
- Portability: Anaconda cross-platform; Markdown docs.

## 7. Business Rules
- Prescriptions immutable after fully dispensed; require cancel and reissue.
- Patients can only view/update own records; admin overrides audited.
- Inventory adjustments must include reason codes.
- Demo accounts default password `123456`.

## 8. Traceability & Verification
- Requirements-to-tests mapping maintained via traceability matrix; core features have test cases and acceptance evidence.
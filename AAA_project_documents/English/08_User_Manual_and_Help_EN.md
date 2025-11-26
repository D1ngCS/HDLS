# User Manual & Help

## Getting Started
- Access `http://127.0.0.1:8000/`; use pre-seeded accounts; obtain CSRF cookies via login; session timeout 30 minutes.

## Role Operations
- Admin: Users → create/assign roles; Catalog → manage categories/drugs; Audit Logs → filter/export.
- Doctor: Prescriptions → create → select patient/drugs → submit → monitor status.
- Pharmacist: Prescriptions → Dispense → FEFO batch suggestions → confirm deduction; Inventory → adjustments and alerts.
- Patient: My Prescriptions → details → Confirm Pickup; Profile → update contact info.

## Help & Troubleshooting
- Page Help icons link to contextual tips; login failures check CSRF; inventory errors verify batches; bilingual issues refresh localization bundle.
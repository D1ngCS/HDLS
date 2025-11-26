# Architecture Outline

## Component View
- Backend (Django/DRF): `accounts`, `catalog`, `inventory`, `prescriptions`, `audit`, `alerts`.
- Frontend (Vanilla JS SPA): routing with role guards, API client (CSRF + bilingual messages), toast component, `static/pages/*`.

![Figure 1: HDLS runtime architecture overview](../diagram/architecture_overview.png)

## Data Design
- Key tables: `inventory` (batch/expiry/qty/status), `prescription_items` (qty/price/status), `audit_logs` (actor/role/action/target/diff/ts).

## Sequences & Concurrency
- Creation: Doctor → SPA → `/api/prescriptions/` → inventory validation → commit → audit.
- Dispense: Pharmacist → `dispense` → lock batches → FEFO deduction → outbound record → status update.
- Concurrency: `transaction.atomic()` + `select_for_update`; retry ≤ 3.

## Security Design
- Session + CSRF protection; RBAC permissions; serializer validation; HTTPS + secure cookies.

## Deployment View
- Anaconda + Django + MySQL + campus reverse proxy; demo reset script rebuilds data before each rehearsal.

![Figure 2: Deployment and delivery pipeline](../diagram/deployment_pipeline.png)

## Observability
- API latency and error rate; DB lock waits and slow queries; performance report archived.
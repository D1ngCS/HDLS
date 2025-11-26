# Detailed Design Specification

## Endpoints (Examples)
- Accounts: `POST /api/accounts/login`, `POST /api/accounts/logout`, `GET /api/accounts/profile`.
- Catalog: `GET /api/catalog/drugs` (pagination/filter), `POST /api/catalog/categories`.
- Inventory: `POST /api/inventory/outbound` (bulk outbound with reason codes), `GET /api/inventory/alerts`.
- Prescriptions: `POST /api/prescriptions`, `POST /api/prescriptions/{id}/dispense`, `POST /api/prescriptions/{id}/cancel`.

## Request/Response
- Unified JSON; success includes `message_en/zh`; errors include `code`, `message_en/zh`, `details`.

![Figure 3: Doctor prescription creation flow (SPA → Django → MySQL → audit)](../diagram/doctor_prescription_flow.png)

## Transactions & Locks
- Wrap creation/dispense in `transaction.atomic()`; row locks on prescription items and related inventory batches; log conflicts and retry.

## FEFO Deduction
- Select batches by ascending expiry; deduct until satisfied; record outbound and low-stock checks; trigger alert and audit.

![Figure 4: Pharmacist dispense flow with FEFO batches and outbound transactions](../diagram/pharmacist_dispense_flow.png)

## Prescription State Machine
- `pending` → `partially_filled` → `filled`; cancel allowed before fully dispensed with audit.

![Figure 5: Inventory alert loop when prescription items lock batches](../diagram/inventory_alert_flow.png)

## Permission Matrix (Summary)
- Admin: full on users/catalog/reports; Doctor: own prescriptions create/cancel; Pharmacist: dispense & inventory adjustments; Patient: view prescriptions & update profile.

## Config (Examples)
- `SESSION_TIMEOUT=30m`, `LOW_STOCK_THRESHOLD`, `RETRY_MAX=3`.

## Performance & Optimizations
- Pagination + indexes; avoid N+1 in dispensing; throttle retry logs; table render ≤ 1.5s.

## Security Details
- Parameterized queries & input validation; PBKDF2 password hashing; secure cookies; CSRF checks.

## Data Init
- SQL scripts for schema and seeds; reset script cleans and rebuilds before demos.
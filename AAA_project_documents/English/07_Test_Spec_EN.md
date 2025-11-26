# Test Specification

## Strategy
- Unit: serializers, permissions, inventory utilities, audit writer.
- Integration: role-based API flows (doctor create, pharmacist dispense, patient updates).
- E2E: login, navigation, CRUD, bilingual toasts.
- Performance: Locust mixed traffic (HTML/CSV reports).
- Security: Bandit, `pip-audit`, OWASP ASVS L1 checklist.

## Functional Cases (Examples)
- Admin manages users (success toast and correct role).
- Doctor issues prescription (inventory validated, `pending`).
- Pharmacist partial dispense (deduction, item `partially_filled`).
- Patient confirms pickup (audit entry).
- Audit report export (bilingual headers).

## Performance Targets
- 95% API ≤ 2s (100 concurrent); error rate < 1%; 1-hour endurance within ±15% latency stability.

## Acceptance & Exit
- Metrics met, defects closed, coverage ≥ 80%; smoke test passes prior to demo.
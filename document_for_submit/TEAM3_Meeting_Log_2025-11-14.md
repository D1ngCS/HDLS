# TEAM 3 Meeting Log — 2025-11-14

GitHub repository: [`https://github.com/D1ngCS/HDLS`](https://github.com/D1ngCS/HDLS)

## Meeting Details
- **Date**: 2025-11-14 (Fri)
- **Time**: 20:00–21:15 CST
- **Format**: Zoom (Meeting ID: 575-TEAM3)
- **Topic**: Phase 1/2 documentation wrap-up & demo readiness
- **Recorder**: Wu Ming Bo

## Attendance
- **Present**: Wu Ming Bo (PM & Backend), Jin Ze Yang (Requirements/Docs), Xia Zhi Yuan (Frontend/UX), Weng Ding Xian (DevOps), Fang Kai Wen (Test Lead), Fan Rui Xuan (Security & Compliance)
- **Absent**: None
- **Excused**: None

## Agenda & Key Discussions
1. **Phase 1/2 document audit**
   - Verified every SRS, architecture, design, test plan, SQA plan, and install guide inside `AAA_project_documents/` aligns with course checklist.
   - Decision: create consolidated Phase reports (Phase 1 & Phase 2) and include meeting minutes in the submission bundle.
2. **Code & demo status**
   - Backend: dispense + inventory sync passed smoke test; need another Locust run for Phase 2 evidence.
   - Frontend: navigation and role gating complete; waiting for final bilingual copy review.
   - Decision: concentrate development between **Nov 6–Nov 15** and finish demo deployment plus access credentials no later than **Nov 17**.
3. **Quality & testing**
   - Fang Kai Wen reported 15 core test cases written; Locust output pending refresh.
   - Decision: attach Locust CSV/HTML and screenshots to Phase 2 report and Appendix.
4. **Risks & actions**
   - Data consistency: mandate dispense flow only through official API (no direct DB writes).
   - Documentation sync: Jin Ze Yang owns final merge and will deliver PDF by 11-17.

## Action Items
| Task | Owner | Due | Notes |
| --- | --- | --- | --- |
| Run Locust and update `docs/phase2/logs` + Phase 2 report | Fang Kai Wen | 2025-11-17 | Export CSV/HTML + screenshots |
| Deploy demo env (with seeded accounts) & publish access guide | Weng Ding Xian | 2025-11-17 | README snippet + `.env` template |
| Compile Phase 1/2 integrated reports (cover, TOC, signatures) | Jin Ze Yang | 2025-11-17 | Deliver PDF + Markdown |
| Final bilingual copy review for frontend | Xia Zhi Yuan | 2025-11-17 | Align `static/pages/*` |
| Re-check RBAC assignments & refresh `seed_test_users` | Wu Ming Bo | 2025-11-17 | Ensure least privilege |
| Security checklist & CSRF/HTTPS verification | Fan Rui Xuan | 2025-11-17 | Map to OWASP ASVS L1 |

## Performance Sign-off
| Member | Signature | Weekly Contribution % |
| --- | --- | --- |
| Wu Ming Bo | _(e-sign)_ | 19% |
| Jin Ze Yang | _(e-sign)_ | 17% |
| Xia Zhi Yuan | _(e-sign)_ | 17% |
| Weng Ding Xian | _(e-sign)_ | 16% |
| Fang Kai Wen | _(e-sign)_ | 16% |
| Fan Rui Xuan | _(e-sign)_ | 15% |

> Note: Electronic signatures are stored in the team drive and will be appended to the PDF submission.


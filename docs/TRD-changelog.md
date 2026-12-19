# Frontend TRD changelog

Add one entry for every change to [`TRD.md`](TRD.md), newest first. Give the version, the date, the
sections that changed, the reason, and any effect on code that already exists.

## 0.2.1 — 19 December 2026

Section 9.4 records how F1 integration runs on the registered port and checks the live web
origin (Q9 and Q10). The separate test command leaves the existing verification gate unchanged.

## 0.2.0 — 19 December 2026

F1 Q1–Q15 (option A) update boot, session ownership, refresh, sign-out, account errors,
routes, config and storage (§4.3, §7.1–2, §7.9, §8.1, §10.2, §10.7). Sections 11 and 12.2
track backend work and the security review. FE-ADR-002 remains proposed.
F0 has no authentication code, so these decisions leave existing behavior unchanged.

## 0.1.1 — 18 December 2026

- [Section 1.3](TRD.md#13-backend-status-that-this-plan-depends-on): backend milestone 13 (real-time
  delivery) is done locally since 16 December 2026 (backend `m13_prs.md`, PRs 0–10). The table date is now
  18 December 2026.
- Reason: the table still said "In progress (PR 0 done)". The development guide's F5 entry has the same fix.
- No effect on existing code. F5 still starts with WebSocket mocks, then integrates with the local backend.

## 0.1.0 — 16 December 2026

- First version of the frontend TRD for the Lalo web app (Phase 1).
- Based on backend PRD 0.3 and backend TRD 0.3.17, and on the API contracts copied into `contracts/`
  on 16 December 2026 (`openapi.json`, `realtime/asyncapi.yaml`, six event schemas).
- Decisions FE-ADR-001 to FE-ADR-015. FE-ADR-002 (public client, shared token storage) and FE-ADR-009
  (same-origin `/v1`) are proposed and wait for FQ-06 and FQ-01.
- Backend and platform changes BC-01 to BC-07 (section 11).
- Milestone F0 (project foundation) is delivered by the initial project structure.

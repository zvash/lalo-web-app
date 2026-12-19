# Frontend TRD changelog

Add one entry for every change to [`TRD.md`](TRD.md), newest first. Give the version, the date, the
sections that changed, the reason, and any effect on code that already exists.

## 0.3.1 — 19 December 2026

F2 decisions Q2–Q18 cover model imports (6.2), state, retries, keys and access loss (7.1, 7.3, 7.4, 7.9),
routes, panes, focus, errors and notices (8.1, 8.2, 8.8–8.10), cache inspection (9.5, 10.2), the remembered
organization (10.7) and BC-10 (11). Version 0.3.0 covers the language decisions in Q1, Q11 and Q16.
In F2, signed-in visitors to `/` move to their organization or the picker. F1 browser tests wait for
that destination. Error boundaries share `reportError` in `shared/lib`.

## 0.3.0 — 19 December 2026

**English-only UI; content keeps both directions; membership names** (backend PRD 0.4 Q12 and Q13, F2 plan Q1,
Q11 and Q16)

- The UI is English and left to right. [§1.2](TRD.md#12-out-of-scope-phase-1), [§4.3](TRD.md#43-boot-sequence),
  [§7.1](TRD.md#71-who-owns-which-state), [§7.2.4](TRD.md#724-flows), [§8.2–8.4](TRD.md#82-layout),
  [§8.10](TRD.md#810-internationalization-fe-adr-014) and FE-ADR-014 drop the Persian catalog, the language picker,
  `lalo.ui.locale`, `ui_locales` and the runtime `<html dir>` switch. i18next stays with one English catalog.
  [§7.11](TRD.md#711-dates-and-time-zones) formats dates with `en` and the profile time zone.
- User content keeps full right-to-left and left-to-right support: `dir="auto"`, per-line direction, `<bdi>`
  ([§8.4](TRD.md#84-direction-model)). Logical CSS and `check:rtl` stay (FE-ADR-007); `rtl:`/`ltr:` variants are
  not used.
- Tests: one Playwright project, `chromium`, with right-to-left content checks
  ([§9.4–9.6](TRD.md#94-verification-commands), FE-ADR-013, FR-07).
- New [§8.11](TRD.md#811-peoples-names-inside-an-organization-org-17org-19-from-f3) and the
  `['org', orgId, 'people']` key ([§7.4](TRD.md#74-query-keys-and-cache-rules)): from F3, after backend change
  order 1, the app names members by nickname, else `@username`, never by profile names.
  [§1.1](TRD.md#11-in-scope) and [§1.3](TRD.md#13-backend-status-that-this-plan-depends-on) follow.
- BC-08 is withdrawn, FQ-04 is answered, FQ-05 and FQ-10 are reworded ([§11](TRD.md#11-backend-and-platform-changes-needed-bc),
  [§12](TRD.md#12-risks-and-open-questions)).
- **Effect on existing code:** F0 and F1 built the Persian catalog, the language picker, the RTL e2e project and
  `ui_locales`. F2 PR 00 removes them and keeps the content direction code. No backend contract change is
  needed for F2.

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

# Go / no-go checklist (Prompt 6.4)

**Decision: NO-GO until every BLOCKER is ticked and a person has signed at the bottom.** Items here are ticked by a human, not by Claude. Run `npm run release:check` first for the mechanical blockers.

Release candidate: version [VERSION], build [BUILD], date [DATE].

## A. Quality (automated, already true when CI is green)
- [ ] CI green on the release commit (lint, typecheck, tests, coverage, audit).
- [ ] 600+ tests pass; `src/db` coverage at least 90%.
- [ ] Accessibility audit and static design rules pass in CI.

## B. Real-device checks (cannot be done in the cloud)
- [ ] **BLOCKER** TalkBack and VoiceOver pass on every screen (`docs/device-test-script.md`, audit item A1).
- [ ] **BLOCKER** 200% font size / largest display size pass (audit item A2).
- [ ] **BLOCKER** Encrypted database opens, closes and survives an app update on both platforms; a fresh install works.
- [ ] **BLOCKER** Biometric lock: unlock, cancel, no-screen-lock phone, background re-lock.
- [ ] **BLOCKER** Passport screens block screenshots (Android) and the app switcher shows the cover (both).
- [ ] **BLOCKER** Notifications: permission, exact times, Taken / Skip / Snooze, Quiet mode, after a restart.
- [ ] **BLOCKER** Calendar: permission, import, the Lumen copy calendar, refusal path.
- [ ] **BLOCKER** PDF: created, shared, opens as exactly one A4 page with realistic data.
- [ ] **BLOCKER** Export, import and erase work on a real phone.
- [ ] Airplane mode: everything works.
- [ ] Manifest check: the release build's merged Android manifest requests only the expected permissions.
  - `INTERNET` is blocked in the `production` EAS profile only (`app.config.js`); preview and development builds keep it for Metro. Confirm it is absent from the production bundle's merged manifest (e.g. `bundletool dump manifest`).

## C. People
- [ ] **BLOCKER** The 7-day pilot is done and there are no open P0 items (`docs/pilot-plan.md`).
- [ ] **BLOCKER** A clinician has read the crisis text, the "When to seek urgent help" text and the medication wording.
- [ ] A person who uses assistive technology has tried the app.

## D. Legal and policy
- [ ] **BLOCKER** Privacy policy read by someone qualified and published at a public URL.
- [ ] **BLOCKER** Medical-device status confirmed (no diagnostic or treatment claims anywhere, including store text and screenshots).
- [ ] **BLOCKER** Data-protection role decided: who is the controller, consent wording at first run (see `docs/data-protection-map.md`).
- [ ] Encryption export-compliance answer decided (Apple) and Play Data safety / Health apps forms completed.
- [x] AI companion: not included (owner decision). Nothing is sent off the device.

## E. Store readiness
- [ ] **BLOCKER** Real app ids set; accounts, signing and credentials in place.
- [ ] **BLOCKER** Final icon and splash approved by a person (current ones are a first design).
- [ ] **BLOCKER** Store listing placeholders filled; support email and policy URL live.
- [ ] Screenshots taken per `screenshots-checklist.md`, sample data only.
- [ ] Privacy labels entered per `store-privacy-labels.md`.
- [ ] Age rating questionnaires answered.
- [ ] `CHANGELOG.md` updated, version bumped, git tag created.

## F. Operations
- [ ] Staged rollout plan and monitoring owner named.
- [ ] Rollback plan read (`release-process.md`), especially the migration rule.
- [ ] Support email monitored; a safety issue is P0 and handled the same day.

## Sign-off
Decision: GO / NO-GO. Name: ________  Date: ________  Notes: ________

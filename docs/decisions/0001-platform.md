# 0001: Platform choice

Status: proposed (awaiting approval)
Date: 2026-12-06

## Context

Lumen is a personal-use health companion (pain, mood, energy, day planning, medical passport). It must work offline on a bad day, read and write the device calendar, send local reminders, accept voice input, keep health data on the device, and be buildable by one developer.

## Options

- **A**: React Native with Expo and TypeScript (development builds, expo-sqlite, expo-calendar, expo-notifications, expo-local-authentication).
- **B**: PWA (installable web app, IndexedDB, service worker).

## Comparison

| Criterion | A: Expo + TypeScript | B: PWA |
|---|---|---|
| Offline use | Strong: native SQLite, app is fully local | Good: service worker + IndexedDB, but browsers may evict storage |
| Local notifications | Strong: scheduled, exact-time, action buttons (taken / skip / snooze) | Weak: no reliable scheduled local notifications, limited on iOS, no actions |
| Calendar access | Strong: expo-calendar reads and writes, separate "Lumen" calendar | None: no device calendar API (only ICS import/export) |
| Voice input | Good: OS keyboard dictation, optional expo speech modules | Good on Chrome, patchy on iOS Safari |
| Health-data privacy | Strong: OS keychain, SQLCipher or file protection, biometric lock, app-switcher screenshot blocking | Weaker: browser storage, no keychain, no real biometric gate |
| Solo-developer speed | Good: one TypeScript codebase for iOS and Android; EAS builds | Best: no store, instant deploys |
| App Store / Play path | Direct | Only via wrappers (which then need native plugins anyway) |
| Overall fit | 6 of 7 strong | Fails on calendar and reminders, both core |

## Decision

Option A: **Expo + TypeScript + SQLite (offline-first)**.

1. Calendar re-planning and medication reminders are core jobs, and a PWA cannot do either reliably.
2. Health data needs keychain, biometric lock and encryption at rest, which native gives and the browser does not.
3. Expo keeps the solo-developer cost close to a PWA: one codebase, EAS builds, no native code to write.
4. SQLite fits the planned typed repository layer, migrations and JSON export/import.
5. Trade-off accepted: needs development builds (not Expo Go) for some modules, and store review before release.

## Consequences

- Phase 1 scaffolds Expo + expo-router + Jest/RNTL; Phase 2 uses expo-sqlite.
- Encryption at rest (SQLCipher vs OS-level file protection) is deferred to the Prompt 6.2 review, but the repository layer must keep storage swappable.
- No cloud backend is needed for the core; one is only added for the optional Claude companion (Phase 5).
- Revisit if the target widens beyond phones (e.g. desktop web) or store review becomes a blocker.

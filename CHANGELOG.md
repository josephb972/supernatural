# Changelog

All notable changes to Lumen. Format: [Keep a Changelog](https://keepachangelog.com), versioning: [Semantic Versioning](https://semver.org). Build numbers (iOS `buildNumber`, Android `versionCode`) are bumped automatically by EAS.

## [Unreleased] 1.0.0 (first release, not yet submitted)

### Added
- Body drawings (front and back) behind the pain log map, with tap targets placed on the body parts.
- Finer pain locations: upper arm, elbow, forearm, hand or wrist, left and right chest, pelvis, buttock, back of thigh, shin and calf. Older entries keep working.
- Zoom on the body map (1×, 2×, 3×) with Zoom in and Zoom out buttons, which also unlocks wrist and rib targets.
- Morning check-in (energy, body, mind) that picks a Rest, Gentle, Steady, Good or Full day.
- Pain log in under 30 seconds: body map or list, quick Mild / Moderate / Severe, "Same as last time", notes, calm crisis support if a note mentions self-harm.
- Energy-based plan engine and Plan screen: items are moved or shortened, never deleted; undo; "Lighten the rest of today".
- Optional calendar sync with a separate "Lumen" calendar; works fully without it.
- Patterns: pain vs energy chart without colour dependence, mood strip, "Lumen noticed" observations with the entries behind them.
- Medical passport with biometric lock, one-page PDF summary, clinician large-text view.
- Gentle reminders (medication with Taken / Skip / Snooze, morning nudge, evening prompt), at most 4 a day by default, Quiet mode.
- Flare mode: three huge buttons, rest timer, breathing exercise, urgent-help card, emergency contact.
- Settings and privacy: export everything, import, erase everything.
- Encrypted on-device database; no accounts, analytics or tracking.

### Not included
- The optional "Log with Lumen" AI companion (design only, awaiting approval).

### Known gaps (see `docs/release/go-no-go.md`)
- Real-device accessibility, biometric, notification, calendar and PDF checks are still to be done.

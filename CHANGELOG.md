# Changelog

All notable changes to Lumen. Format: [Keep a Changelog](https://keepachangelog.com), versioning: [Semantic Versioning](https://semver.org). Build numbers (iOS `buildNumber`, Android `versionCode`) are bumped automatically by EAS.

## [Unreleased] 1.0.0 (first release, not yet submitted)

### Added
- Evening (dark) theme with a Settings choice (Match phone, Light, Evening), gentle vibration on choosing and saving (can be turned off), predictive back, and short screen fades that stop with reduced motion.
- Passport "In 30 seconds" card with a Call button for the emergency contact; Settings grouped into sections with a Reminders row.
- Patterns lead with a plain "We noticed..." sentence, then the chart, with a gentler empty state.
- Pain log with a sticky Save bar and a collapsible "Add details" section.
- Plan as a day timeline with a Now marker, Done checkboxes, collapsible "Moved, not lost" and an Add sheet.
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

### Changed
- Visual design system ("Soft daylight"): tonal surfaces, larger corner radii, a Material 3 style type scale, a consistent icon set, and a calm Evening palette (not yet switchable in the app).

- Today is now a home (greeting, today's mode, next step, quick log). The check-in asks one question at a time and every question can be skipped.
- Navigation uses a Material 3 style bar, with Log pain as a floating button.

### Not included
- The optional "Log with Lumen" AI companion (design only, awaiting approval).

### Known gaps (see `docs/release/go-no-go.md`)
- Real-device accessibility, biometric, notification, calendar and PDF checks are still to be done.

# Release process, versioning and rollback (Prompt 6.4)

## Platforms and builds
Both iOS and Android, built with **EAS Build** (`eas.json`):
| Profile | Use | Output |
| --- | --- | --- |
| `development` | Day-to-day device testing (dev client) | Android APK / iOS dev build |
| `preview` | Testers and the pilot, internal distribution | APK / ad hoc |
| `production` | Stores | Android App Bundle / iOS archive, build numbers auto-incremented |

Native modules (SQLCipher, calendar, notifications, biometrics) mean **Expo Go cannot run Lumen**; always use a development or preview build.

First-time setup (a person must do these, they need accounts):
1. Create an Expo account and run `eas init`; set the project owner.
2. Choose the real app id and put it in `app.config.js` (`android.package`, `ios.bundleIdentifier`). Do this once; it cannot change after publishing.
3. Apple Developer account (paid) and Google Play Console account (one-off fee). Create the app records. Put the App Store Connect app id in `eas.json`.
4. `eas credentials` for signing keys (let EAS manage them, and store a backup of the Android upload key safely).
5. `npm run release:check` until it reports no blockers.

## Versioning
- `version` in `app.config.js` is the user-facing semantic version: **MAJOR** = a data-format or behaviour break, **MINOR** = new features, **PATCH** = fixes.
- Build numbers (`buildNumber` / `versionCode`) are bumped by EAS (`autoIncrement`, `appVersionSource: remote`).
- Every release gets a `CHANGELOG.md` entry and a git tag `v1.0.0`.
- **Database schema** changes are forward-only migrations (`src/db/migrations.ts`). A MINOR/MAJOR release that adds a migration must say so in the changelog.

## Release steps
1. `npm run check` and `npm run test:coverage` green; CI green on the release commit; `npm audit --omit=dev --audit-level=high` clean.
2. Update `CHANGELOG.md` and `version`; commit; tag.
3. `eas build --platform all --profile production`.
4. **Internal testing first:** Play internal track and TestFlight. Run `docs/device-test-script.md` on the actual build.
5. Fill in the go/no-go checklist (`go-no-go.md`) with a person signing it.
6. `eas submit` to the stores (Play: internal draft; iOS: TestFlight then review).
7. **Staged rollout:** Play 5% then 20% then 100%; iOS phased release over 7 days. Watch store crash and ANR reports and support email for 48 hours between steps.

## Rollback plan
There is no over-the-air update service (no `expo-updates`) on purpose: changes to a health app should only arrive through a store release she can see. So rollback means *another release*.

| Situation | Action |
| --- | --- |
| Serious bug, no data change involved | Halt the staged rollout (Play) / stop phased release (iOS), then ship a patched build with a higher number. Keep the previous build's artifacts. |
| Bug in a release that added a **database migration** | **Do not roll back to the old build:** the old app refuses to open a newer database ("Database version is newer than this app supports"), by design, to protect her data. Ship a fix-forward patch. Tell testers to **Export first** (Settings) before updating. |
| Data corruption suspected | Stop the rollout. Ask affected users to export and send the file; import is all-or-nothing and safe to retry. |
| Safety problem (wrong emergency number, shaming wording, medical-sounding claim) | Treated as P0: halt, fix wording or data, release a patch the same day, and note it in the changelog. |
| Store rejection | Fix the cited issue, re-submit; do not change app behaviour just to pass a check without telling the owner. |

Rules that make rollback safe: one migration per release at most; migrations tested on every earlier version (they are); never combine a migration with a risky UI change; keep each release's artifacts for at least 6 months; keep the last known good tag.

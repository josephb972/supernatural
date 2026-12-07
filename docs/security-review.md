# Security and privacy review (Prompt 6.2)

Reviewer stance: a security engineer for a health-data app, before any release. Date of review: Phase 5.1 build. Scope: the app code, its config, its dependencies. **Not** in scope: the Claude companion (not built, see `docs/companion-spec.md`), the app stores, and anything that needs a real phone.

Severity: **High** = could expose health data or lock her out of it; **Medium** = weakens a protection; **Low** = hygiene.

## Findings and what was done

| # | Area | Finding | Sev. | Status |
| --- | --- | --- | --- | --- |
| 1 | Encryption at rest | The SQLite file was plain text on the phone's storage | High | **Fixed.** SQLCipher is enabled (`expo-sqlite` plugin `useSQLCipher`); a random 256-bit key is made on first run and kept in the Keychain / Android Keystore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`, so it is not backed up or moved). The app proves the key works before opening. Key logic is unit-tested (`src/db/dbKey.test.ts`). **Unverified on a device.** An older unencrypted database from a development build will not open; reinstall. |
| 2 | Backups | Android auto-backup would copy app data to Google; iOS backups would copy an encrypted DB without its key | High | **Fixed for Android** (`allowBackup: false`, confirmed in the generated manifest). On iOS the encrypted file may be backed up but cannot be read without the device-only key, so it is useless to anyone else. Consequence for her: restoring to a new phone does not restore Lumen data, so Settings explains "export before changing phones". |
| 3 | App switcher / screenshots | Health screens would appear in the recent-apps preview | High | **Fixed.** An opaque cover hides the whole app whenever it is not active (tested). The passport, summary and clinician screens also block screenshots and screen recording while open (`expo-screen-capture`: Android uses FLAG_SECURE; on iOS the effect depends on the OS version, so **verify on a device**). |
| 4 | Calendar copies | Copies of moved events (with titles) could sync to a cloud calendar (iCloud/Google) | High | **Fixed.** The "Lumen" calendar is created on an on-device source when one exists; if it ends up in a cloud account, copies use the generic title "Moved by Lumen". Tested with mocks. |
| 5 | Data trapped / erase | No way to export, import or erase from the app | High (product rule) | **Fixed.** Settings: export one JSON file (temp file deleted after sharing), import with a preview and a confirm (all-or-nothing), erase everything (data, settings, reminders, Lumen calendar copies, temp files; her own calendar events are never touched). |
| 6 | Permissions | Requested vs needed | Medium | **Reviewed.** The generated Android manifest requests: calendar read/write (needed, optional feature), biometrics (needed), vibrate (notifications), internet. Storage, media, microphone and overlay permissions are explicitly removed. `POST_NOTIFICATIONS` and boot-completed come from the notifications library at build time: **verify in the release build's merged manifest.** `INTERNET` is only there for Expo's tooling (Metro). The companion is shelved and Lumen makes no network calls, so `app.config.js` adds `android.permission.INTERNET` to `blockedPermissions` when `EAS_BUILD_PROFILE` is `production` (checked by `src/release-config.test.ts`, and by running `expo prebuild` for both profiles: production has `INTERNET` with `tools:node="remove"`, preview keeps it). Development and preview builds keep it on purpose so the dev client can reach Metro. **Still to verify on a real production build:** the merged manifest has no `INTERNET`. |
| 7 | Logging | Health text in logs | High | **Clean and enforced.** No `console.*` anywhere in app code; a CI test fails if one is added. Errors shown to her are plain and carry no data. |
| 8 | Crash reporting / analytics | None installed | n/a | **Keep it that way.** If crash reporting is ever added it must scrub all strings, send no screen content, and be opt-in. A CI check (no analytics packages) is added to the dependency audit below. |
| 9 | Notifications | Medication names on the lock screen | Medium | **Fixed in 4.1.** Notification text is generic ("A gentle reminder"). |
| 10 | Export file handling | The export is plain JSON | Medium | **Accepted, disclosed.** The product rule is a single readable file. The screen says it is not encrypted and the temp copy is removed right after sharing. Option for later: an optional passphrase. |
| 11 | PDF summary | HTML injection from her own text; leftover PDFs in cache | Medium | **Fixed / accepted.** All text is escaped (tested). The PDF is made in the app's private cache and shared only on tap; "Erase everything" clears leftover PDFs and exports. |
| 12 | Deep links | `lumen://` routes accept parameters | Medium | **Reviewed.** Parameters are validated (day strings) and the routes only read local data. The passport, summary and clinician routes are behind the lock. |
| 13 | Pain history is not behind the lock | Only the passport is locked; the pain log, patterns and notes are not | Medium | **Decision for you.** An app-wide lock is a small change (wrap the root in the same gate). Recommended if the phone is shared. |
| 14 | Keyboard learning | The keyboard may learn health words typed into notes | Low | **Open.** Android and iOS offer no reliable per-field switch; mention in onboarding that incognito keyboards exist. |
| 15 | Lock bypass if no screen lock | If the phone has no screen lock the passport stays open | Low | **By design** (never lock her out), with a note on screen. |
| 16 | Dependencies | `npm audit` | Medium | **22 moderate findings, 0 high or critical.** 3 are in the production tree and all come from `minimatch`/`glob` used by Expo's build tooling (denial of service when matching file patterns); none run in the app on the phone. The other 19 are in the test tooling (Jest). CI now fails on any **high** finding in production dependencies. Re-check before each release. |
| 17 | Supply chain | Lockfile and install scripts | Low | `package-lock.json` is committed and CI uses `npm ci`. `legacy-peer-deps` is set only because one lint plugin has not declared ESLint 9 support. |
| 18 | Secrets | Any in the repo or app | High | **None found.** No keys, tokens or URLs with credentials. The companion proxy design keeps its key server-side. |
| 19 | Web build | `expo export --platform web` | Low | The app is for iOS and Android. Native-only features are turned off on web; do not ship a web build. |

## Needs a human or legal review
1. **Data-protection role and basis.** While it is purely for personal use the household exemption applies. The moment Lumen is given to anyone else, the person publishing it is likely a **data controller** of special-category (health) data. See `docs/data-protection-map.md`.
2. **Medical-device status.** Confirm with a regulatory adviser that the wording and features stay outside the definition of a medical device (no diagnosis, no treatment advice, no dosing). Flare "urgent help" text and crisis text need a clinician's read.
3. **Privacy policy and store disclosures** (`docs/privacy-policy.md`, `docs/store-privacy-labels.md`) need a legal read before publication.
4. **iOS and Android device passes** for items marked unverified (SQLCipher open/close, Keychain behaviour after restore, FLAG_SECURE, share sheet, biometrics).
5. **Penetration test or independent review** before any wider release; this review is code-level only.
6. **Companion (if built):** a processor agreement with the backend host and Anthropic, retention terms, and international-transfer analysis.

## Residual risks (accepted for now)
- Someone with her unlocked phone can read the unlocked parts of the app.
- A rooted or jailbroken device can read process memory.
- Notifications appear on the lock screen as "a gentle reminder" (reveals she uses reminders, not what for).

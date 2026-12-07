# Data-protection map (Prompt 6.2)

**Assumption: the UK** (UK GDPR and the Data Protection Act 2018), because your sample data uses GB and the first prompts mention a single user. **Please confirm your country**; for another country I will redo this table (EU GDPR is very similar; US state laws and HIPAA differ and HIPAA would usually not apply to a consumer app).

*This maps the app to the rules. It is not legal advice; "Needs review" items go to a qualified person.*

| Requirement | Where it applies | How Lumen meets it | Status |
| --- | --- | --- | --- |
| Household exemption (UK GDPR Art. 2(2)(c)) | Personal use only | While only she uses it, no controller duties arise. | **Ends when anyone else uses it.** Needs review before sharing the app. |
| Controller identity (Art. 4, 13) | Anyone distributing Lumen | Publisher named in the privacy policy. | Needs a named publisher. |
| Special-category data: health (Art. 9) | Everything in the app | Explicit consent is the proposed basis (Art. 9(2)(a)), given at first run with a plain explanation and withdrawable by erasing. | **Needs onboarding consent screen and legal read.** |
| Lawful basis and purpose limitation (Art. 5(1)(a),(b), Art. 6) | All processing | Used only to run the features she asks for. No secondary use, no profiling, no ads. | Met by design. |
| Data minimisation (Art. 5(1)(c)) | Calendar, companion, notifications | Calendar: id, title, times only. Companion (if built): redacted text only. Notifications: generic. | Met. |
| Storage limitation (Art. 5(1)(e)) | Retention | Data stays until she erases it. No server copies. | Met; consider an optional "auto-delete older than ..." later. |
| Integrity and confidentiality, security (Art. 5(1)(f), Art. 32) | Device storage, lock, screens | Encrypted DB, keychain key, biometric lock, capture blocking, app-switcher cover, no logs. See `docs/security-review.md`. | Met in code; **device-verify**. |
| Data protection by design and default (Art. 25) | Whole app | Local-first, off-by-default for calendar, notifications, companion; opt-in sharing with preview. | Met. |
| Transparency (Art. 12-14) | Policy and in-app text | `docs/privacy-policy.md`; Settings privacy card. | Needs legal read and publication URL. |
| Access and portability (Art. 15, 20) | Export | One-file JSON export (machine-readable). | Met. |
| Rectification (Art. 16) | Entries | Edit any record. | Met. |
| Erasure (Art. 17) | Erase everything | Deletes all data and settings on the device. | Met. |
| Restriction / objection (Art. 18, 21) | Optional features | Each optional feature can be switched off; Quiet mode pauses reminders. | Met. |
| Automated decisions (Art. 22) | Plan engine, insights | Deterministic rules she can override; no legal or similarly significant effect; insights are observations. | Met; keep wording non-diagnostic. |
| DPIA (Art. 35) | Large-scale special-category processing | Likely **required if distributed widely**; low risk for personal use. | **Needs review.** |
| Breach notification (Art. 33-34) | Publisher | No central store, so a breach would mean a phone compromise. A process is still needed if the companion proxy exists. | Needs a short process. |
| International transfers (Chapter V) | Companion only | None today. The companion would send redacted text to Anthropic (US) via the proxy. | **Needs review before 5.2.** |
| Processor contracts (Art. 28) | Companion backend, Anthropic | Not applicable until the companion exists. | Needs review. |
| PECR / cookies | n/a | No web tracking. | n/a |
| Medical-device regulation (UK MDR 2002 / MHRA) | Features that could be "medical purpose" | No diagnosis, no treatment advice, no dosing; says so in-app and in the store text. | **Needs a regulatory read**, especially "When to seek urgent help" and crisis wording. |
| Children (Art. 8) | Age | Not for children; age gate wording in store listing. | Needs decision on age. |
| App Store / Play data-safety disclosures | Release | See `docs/store-privacy-labels.md`. | Drafted in 6.4. |

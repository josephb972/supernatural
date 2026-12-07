# Privacy labels and store disclosures (Prompt 6.4)

For **v1 without the AI companion**. If the companion ships, redo all of this (data is then sent to a server). Needs a legal read.

## Apple App Privacy ("nutrition label")
Answer **Data Not Collected.** Reason: the publisher receives no data; everything stays on the device. Sharing a PDF or an export is a user action to a destination she chooses, not collection by the developer.

| Question | Answer |
| --- | --- |
| Do you or your third-party partners collect data? | No |
| Tracking | No |
| Third-party SDKs that collect data | None (see `docs/security-review.md`, no analytics or crash packages) |

Other App Store items:
- **Encryption export compliance:** the app uses on-device database encryption (SQLCipher) and platform crypto. Whether it needs a filing or an exemption statement (`ITSAppUsesNonExemptEncryption`) is **a question for a person**; I have not set the key.
- **Health-related app requirements:** no HealthKit, no clinical claims. Include the "not a medical device" disclaimer in the description (done) and in-app (Settings).
- **Permissions strings** (set in config): calendar, Face ID. Notifications use the standard prompt.
- **Age rating questionnaire:** infrequent mentions of medical/health topics; no user-generated content shared; no unrestricted web access.

## Google Play Data safety
| Question | Answer |
| --- | --- |
| Does your app collect or share any of the required user data types? | **No** |
| Is all of the user data encrypted in transit? | Not applicable (no data is transmitted). |
| Do you provide a way for users to request data deletion? | Yes: Settings > Erase everything deletes all data on the device. |
| Independent security review | Not done yet (optional). |

Other Play items:
- **Health apps declaration:** complete the form; the app is not a medical device and makes no clinical claims.
- **Permissions declaration:** calendar read/write (optional, to plan the day and keep its own copy calendar), biometrics, notifications. Storage, media and microphone are blocked.
- **Target audience:** adults. Not designed for children.
- **Content rating questionnaire:** health topics, no violence, no user interaction.
- **Government/financial/news apps:** none.

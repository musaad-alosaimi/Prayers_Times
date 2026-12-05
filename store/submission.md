# Submission guide

Package name: `com.musaed12.prayer_time` · Version 2.0.0 · versionCode 2 · targets Android 16 (API 36), runs on Android 7+.

## Before either store

1. **Signing key.** If this package was never published, run `npm run release:key`. If it was published, see "Existing Play listing" below. Back up `credentials/` and the password outside this computer.
2. **Contact email.** Replace `[CONTACT EMAIL]` in `privacy-policy.html` (two places) and host the file at a public HTTPS address.
3. **Azkar review.** Read through the azkar in the app, Arabic and translations, before publishing.
   **Adhan review.** Listen to every file in `assets/sounds` from start to end.
   **Adhan rights.** Get permission to distribute each recording listed in the project README, or remove it. This is not yet confirmed for any of them.
4. **Build:** `npm run release:android`.

## Google Play

### Existing Play listing

Check Play Console for `com.musaed12.prayer_time`.

- **Listed, with Play App Signing, upload key lost:** create a new key with `npm run release:key`, then request an upload key reset under *Test and release → App integrity → App signing*, using `credentials/upload-certificate.pem`. Only the account owner can do this.
- **Listed, you still have the key:** run `npm run release:use-key` (see the project README).
- `expo.android.versionCode` in `app.json` must be higher than the last one uploaded.

### New personal developer accounts

Personal accounts created after 13 November 2023 need a closed test with at least 12 testers, opted in for 14 days in a row, before production access.
([Google's page](https://support.google.com/googleplay/android-developer/answer/14151465))

### Store listing

- Text: `listing.md`
- App icon: `graphics/icon-512.png`
- Feature graphic: `graphics/feature-graphic-1024x500.png`
- Phone screenshots: `screenshots/en` and `screenshots/ar`
- Category: Books & Reference (or Lifestyle)

### App content forms

| Form | Answer |
| --- | --- |
| Privacy policy | The address where you host `privacy-policy.html` |
| Ads | No |
| App access | All features work without sign-in |
| Content rating | Utility/reference app with no objectionable content |
| Target audience | 13 and over (adding younger ages brings in the Families rules) |
| Data safety | No data collected or shared (see note) |
| Government, financial, health | None |

**Data safety note.** Location is used and stored only on the phone. The one step that can leave it is the operating system's own address lookup, used to show the town name. The app has no server, analytics or ads. The mosque map downloads tiles from OpenFreeMap, which sees the IP address and the map area requested, usually around the user; the Directions button opens Google Maps with the mosque's position. Read Google's current definition of "collection" and "sharing" before confirming, and declare approximate location if the map requests fall under it.

## Huawei AppGallery

1. Register as a developer in AppGallery Connect and complete identity verification.
2. Create an Android app with the package name above.
3. Upload the `-appgallery.apk` from `release/`. Keep using the same key for every update.
4. Listing: text from `listing.md`, icon `graphics/icon-216-appgallery.png`, at least three screenshots from `screenshots/`.
5. Privacy policy: the same address as for Google Play.
6. Distribution: leave out mainland China unless you hold the filings it requires for apps.

Location works on Huawei phones without Google services: the app falls back to Android's own location service.

## Permissions to explain if asked

| Permission | Why |
| --- | --- |
| Location (approximate, precise) | Prayer times, Qibla and nearby mosques for where you are; optional, a city can be picked instead |
| Notifications | Prayer alerts and reminders |
| Alarms & reminders (`SCHEDULE_EXACT_ALARM`) | Alerts at the exact prayer time; the user turns it on |
| Run at startup | Restores scheduled alerts after a restart |
| Network, vibration, wake lock, foreground service | Added by the underlying libraries for scheduling and background refresh |

`USE_EXACT_ALARM` is deliberately not requested: Google Play reserves it for alarm, timer and calendar apps.

## Apple App Store

Not prepared. Building for iOS needs Xcode 26.4 or newer and an Apple Developer account.

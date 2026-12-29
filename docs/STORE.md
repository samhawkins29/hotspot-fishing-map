# Google Play and Windows (Microsoft Store) launch

How the web app becomes an Android app on Google Play and a Windows app, what is already done in
this repo, and the steps only the owner can do (accounts, signing key, uploads). Written Dec 21, 2026.
Rules checked that day; Play and Microsoft change them often, so recheck the linked pages before each submission.

## How it works

The store apps are thin wrappers around the live site, so there is still one app to maintain.

| Where | Wrapper | Made with | Updates |
|---|---|---|---|
| Android, Google Play | Trusted Web Activity (TWA): the site full screen in Chrome, no address bar | [PWABuilder](https://www.pwabuilder.com) (Android package) | Web changes show up by themselves. Re-upload only for a new icon, name or manifest change, or Play's yearly target-API rule |
| Windows, Microsoft Store | MSIX package that opens the site in Edge's web app runtime | PWABuilder (Windows package) | Same as Android |
| Windows, no store | Install straight from Chrome or Edge (address bar install icon, or the app's Install button) | Nothing to build | Always current |
| iPhone | Safari > Share > Add to Home Screen | Nothing to build | Always current (no App Store version planned yet) |

## Done in the repo (Dec 21)

- `manifest.webmanifest`: fixed `id`, `lang`, `categories` (not "navigation"), separate `any` and `maskable` icons, 1024 px icon for Windows tiles.
- `related_applications` in the manifest (Dec 21 follow-up): lets the Install button ask the browser "is this app already installed?" with `navigator.getInstalledRelatedApps()` (Android Chrome 84+, Windows/Mac Chrome and Edge 140+). Has the web app itself and the Play app id; `prefer_related_applications` stays false so the browser's own install prompt still works.
- `icons/`: redrawn sharp at 192, 512, 1024 plus maskable 192/512 (same bullseye; rings sit inside the 80% safe circle). Built by `tools/build_store_assets.py`.
- `store/play-icon-512.png`: Play's 512 x 512 store icon.
- `privacy.html`: stand-alone privacy policy for the store listings, the same list as terms section 7 plus Android/Windows notes. `node dev/store-check.mjs` fails if the two lists drift.
- In-app Install button (Android/Windows one tap, iPhone steps): built in the offline thread (PR 73, `js/install.js`), not here.
- `store/user-site/`: files for the separate `samhawkins29.github.io` repo that prove to Android that the app owns the site (below).
- Screenshots, feature graphic and store description: made in the "Create marketing screenshots and selling points" thread; files go to project files `store/`.

## Prove the app owns the website (Android)

Without this, the Android app shows a Chrome address bar at the top. Android reads
`https://samhawkins29.github.io/.well-known/assetlinks.json`, the root of the site, not the
`/hotspot-fishing-map/` folder. The root is served by a separate repo named exactly `samhawkins29.github.io`.

1. Create a **public** repo `samhawkins29/samhawkins29.github.io` (Pages on a private repo needs a paid GitHub plan).
2. Copy in everything from `store/user-site/` (`.nojekyll`, `index.html`, `.well-known/assetlinks.json`).
3. Settings > Pages > Deploy from branch `main`, folder `/`.
4. After the first Play upload, put both SHA-256 fingerprints from Play Console
   (Test and release > App integrity > App signing: "App signing key certificate" and "Upload key certificate") into `assetlinks.json`.
5. Check: `https://samhawkins29.github.io/.well-known/assetlinks.json` opens, and Google's
   Digital Asset Links "Statement List Generator and Tester" says the link works.

## Android: build the package with PWABuilder

1. Open pwabuilder.com, enter `https://samhawkins29.github.io/hotspot-fishing-map/`, Package for stores > Android > Generate package (Google Play).
2. Options:

| Option | Value |
|---|---|
| Package ID | `io.github.samhawkins29.hotspot` (permanent: can never change after the first upload) |
| App name / Launcher name | Hotspot Fishing Map / Hotspot |
| Version / version code | 1.0.0 / 1 (raise the code by 1 on every upload) |
| Display mode | Standalone |
| Status bar / nav colors | leave from manifest |
| Location delegation | **On** (GPS uses the app's own Android permission, foreground only) |
| Notification delegation | Off (the app sends no notifications) |
| Google Play billing | On only once the $14.99 subscription is built with Play Billing (see Paid version) |
| Signing key | New: PWABuilder makes one. **Back up the `.keystore` file and `signing-key-info.txt` in two places (not in this repo).** Losing it means asking Google for an upload key reset |
| Fallback | Custom Tabs |

3. The zip has the `.aab` (upload this), an `.apk` (to test on the Tab S11 by sideloading), the key files and an `assetlinks.json` (its upload-key fingerprint can go in step 4 above).

## Google Play: account and release

- **Developer account**: $25 one time at play.google.com/console, personal account, ID check and phone/device check.
- **12 testers for 14 days** ([Play Help](https://support.google.com/googleplay/android-developer/answer/14151465)): new personal accounts must run a closed test with at least 12 testers opted in for 14 days in a row before they can apply for production. Ben, family and fishing friends with Android phones; they join through a Google Group or email list and install from the Play link.
- After 14 days: apply for production access (a short form about the test), then roll out.
- **Not just a website in a wrapper**: Play can reject wrapped sites under its minimum-functionality rule. The description and screenshots should show what a website can't: works offline at sea, live GPS, catch log, float plan, trip prep.

### Store listing (Main store listing)

| Field | Value or source |
|---|---|
| App name (30 max) | Hotspot Fishing Map |
| Short description (80 max) | from the marketing thread; must not promise fish or "navigation" |
| Full description | from the marketing thread. Must include: "Fishing aid only. Not for navigation."; size, bag and season limits must be confirmed in the FWC Fish Rules app or with FWC/NOAA; "Uses free public data from NOAA, FWC and other agencies. Not affiliated with or endorsed by any government agency." (Play's government-information rule) |
| App icon | `store/play-icon-512.png` |
| Feature graphic | 1024 x 500 from the marketing thread |
| Screenshots | phone 2 to 8; 7 inch and 10 inch tablet 4 or more each (needed to be shown to tablet users) |
| Category | Sports |
| Contact email | **owner picks** (shown publicly). Add the same email to the Contact section of `privacy.html` before submitting (Play wants a privacy contact, not only GitHub issues) |
| Website | https://samhawkins29.github.io/hotspot-fishing-map/ |
| Privacy policy | https://samhawkins29.github.io/hotspot-fishing-map/privacy.html |

### App content answers (as the app is today: no accounts, no payments)

- **Privacy policy**: the URL above.
- **Ads**: No.
- **App access**: All functionality available without special access. (Change to "restricted" with a reviewer login once paid features need an account.)
- **Content rating (IARC)**: category "Reference, News, or Educational". Violence, fear, sexuality, language, drugs, gambling: No. Users can interact or share content with other users: No. Shares the user's location with other users: No. Digital purchases: No today (Yes once the subscription ships). Expected result: Everyone / PEGI 3.
- **Target audience**: 18 and over (keeps it out of Play's Families rules; it is a boating tool).
- **News app**: No. **Government app**: No. **Financial features**: None. **Health**: None.
- **Data safety once trip reports are on** (`REPORTS_URL` set, [TRIP-REPORTS.md](TRIP-REPORTS.md)): the answer below no longer holds. Collected, optional: Location > Approximate location (check the form: Play's line is an area of 3 square km, and our rounding is finer, so answer **Precise location**), App activity > Other user-generated content (the report). Purpose: Analytics and App functionality. Shared: No (Cloudflare is a service provider). Encrypted in transit: Yes. Users can request deletion: Yes, in the app.
- **Data safety**: "No data collected" and "No data shared". Reason: GPS, waypoints, catch log, day plans (with the town you drive from), the last map view and fish, boat make, size, engines, speed and range, boat kit ticks, and float plan are processed only on the device, and anything the user sends (float plan email, GPX, catch file) is user-initiated to a place they pick, which Play does not count as collection. Encrypted in transit: Yes (HTTPS). Deletion: not applicable (nothing collected).
- **Location permission**: foreground only (location delegation). No background location, so no Play location declaration form.
- **Countries**: United States to start (the data and fish rules are Florida only).

### When accounts and the $14.99 monthly subscription ship (thread "Plan user accounts and free vs paid versions")

- **Billing on Android**: in-app subscriptions bought in the Android app go through Google Play Billing (Digital Goods API in a TWA; PWABuilder's "Google Play billing" option) or, in the US, Play's opt-in [alternative billing program](https://support.google.com/googleplay/android-developer/answer/16497028) (enroll in Play Console, report sales, 10% fee on auto-renewing subscriptions; US users only, so other countries would need Play Billing). Play Billing's own fee on subscriptions is 15%. A plain Stripe checkout inside the Android app without either is a policy violation.
- **Windows**: Microsoft Store lets non-game apps use their own payment system, so the web checkout can stay as is.
- **Data safety changes to**: Personal info > Email address and User IDs (collected, account management, required); Financial info > Purchase history (collected, app functionality); not shared; encrypted in transit; users can request deletion.
- **Account deletion**: Play requires an in-app "Delete account" path and a public web page to request deletion; its URL goes in Data safety.
- **App access**: give Play reviewers a test login.
- **Public address**: a personal Play account that sells anything must show a public physical address on the listing (a PO box or business address service works).
- **Terms and privacy**: `terms.html` says "free, non-commercial hobby project" and `privacy.html` says "no accounts". Both must be rewritten (subscription, auto-renew, cancel and refund terms) before the first paid sale; a lawyer review is worth it once money changes hands.

## Windows

### Right now, no store needed
Open the app in Chrome or Edge on Windows and click the install icon at the right of the address bar (or the app's Install button). It gets a Start menu and taskbar icon, its own window, and works offline like on the tablet.

### Microsoft Store
1. Microsoft developer account at [Partner Center](https://learn.microsoft.com/en-us/windows/apps/get-started/sign-up): free for individuals since Sep 2025 ([Windows blog](https://blogs.windows.com/windowsdeveloper/2025/09/10/free-developer-registration-for-individual-developers-on-microsoft-store/)). ID check.
2. Partner Center > Apps and games > New product > MSIX or PWA app > reserve the name "Hotspot Fishing Map".
3. Product management > Product identity: copy Package ID, Publisher ID and Publisher display name.
4. PWABuilder > Package for stores > Windows > paste those three values > download (has `.msixbundle` and a classic package).
5. Partner Center submission: upload the package; Properties: category Sports, privacy policy URL above; Age ratings: same IARC answers as Play; Store listing: description from the marketing thread, screenshots 1366 x 768 or larger, the same disclaimers; Pricing: Free; Markets: United States.
6. Submit. Review usually takes a few business days.

## Before each store upload
```
node dev/store-check.mjs
```
Plus the usual checks in CLAUDE.md. If the icon art changes, run `python3 -I tools/build_store_assets.py` and rebuild both packages.

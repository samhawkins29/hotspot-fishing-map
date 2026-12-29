# Trip reports ("How was the trip?")

Anglers can choose to tell us how a trip went, **fish or no fish**, so we can test the hot spots and improve them. Asked for by Samuel (Dec 28, 2026):
launch to collect data, and "let our users know that we are going to improve using their reports and AI".

**Status: built, off.** `REPORTS_URL` in `js/reports-url.js` is empty, so the row, the launch note and the sending are all hidden. It goes on once the server below exists.

## The rules it keeps

- **Off until they say yes**, and nothing is sent until they tap **Send** on a report. "See exactly what is sent" shows the real report.
- **What we say must be what we do.** The ask (`askView` in `js/tripshare.js`), the launch note (`js/safety.js`), `terms.html` section 7 and `privacy.html` say the same thing. Change what is sent or what it is
  used for, and all four change, `CONSENT` in `js/trip-format.js` goes up by one so everyone is asked again, and `TERMS_VERSION` in `js/safety.js` goes up too.
- **No promises.** We say reports help us check and improve the hot spots, never that a trip will change a score. It takes a lot of them (below).
- **Spots are rounded on the phone.** The exact spot never leaves it. Near a lone wreck the rounded spot can still give the wreck away, and the privacy page says so.
- **Reports never go in this repo**, into an issue or into a build log. No key goes in the app: the address is public, the read key is not.
- Nobody sees another person's report. If results are ever shown, only many reports added together.

## What a report holds (`hotspot-trip/1`)

The list is `js/trip-format.js`. The server rebuilds every report from the same file, so anything else is dropped. Add fields; don't rename them.

| Field | Meaning |
|---|---|
| `id`, `date` | Random id, the day fished |
| `rules`, `sat` | Which `data/hotspot-rules.json` gave the scores (first 12 characters of its SHA-256), and if a score had water temperature. It can be an older saved image: its age is not known |
| `consent` | Which version of the ask they said yes to |
| `places[]` | One per spot, up to 8 |
| `lat`, `lon`, `lat2`, `lon2` | Rounded spot; when trolling, where lines went out and came in |
| `grid` | The rounding step in degrees: 0.002 in bays and rivers (about 1/8 nm), 0.004 in open water (1/4 nm), 0.008 trolling (1/2 nm) |
| `hours` | Low end of the choice: 0.5 (under 1), 1, 2, 4, 6 |
| `picked` | `app` (a hot spot), `own`, `other`. Needed because people fish where the map says |
| `method`, `depth_ft` | How they fished; depth at the spot, rounded to 5 ft (10 past 100 ft, 50 past 300), because an exact depth helps undo the rounded spot |
| `fish[]` | `id`, `target` (they were after it), `caught` (0 is a real zero), `score` (0 to 100, `closed`, or null when unknown), read at the exact spot |

Left out on purpose: name, notes, mark names, typed-in fish names, the nearest reef and its distance (they would undo the rounding), water temperature, kept or released.

**A zero counts only for a fish they were after.** Other fish in the list were caught without being the target. The app never picks the target for them, and every spot has its own fish and method, so trout in the bay and snapper offshore don't give each other false zeros.

## Reading them

- How much rounding costs, how many trips are needed, and the tests themselves belong to the accuracy work. Its estimates on Dec 28: about 35 trips that caught the fish if the scores are as good as red snapper's, about 70 if weaker, plus every
  blank trip that goes with them. For wahoo, where about 7 trips in 100 catch one, that is 500 to 1,000 trips. If people only fish our top spots it takes about 3 times as many.
- `sender` in the export is the same for all reports from one phone. No single phone should be most of the data.
- A date two days back is scored with today's water, so don't use `score` from those to judge water temperature.
- Inshore scores use the tide when they tapped Send, not when they fished (redfish can differ by up to 15%). A trolling score is read where lines went out.
- Anyone can type anything. Look for impossible reports before using them.

## The server (`server/reports/`)

A Cloudflare Worker with a D1 database, chosen Dec 28 with the "prepare to sell" work, which plans to use the same account. The free plan covers it: 100,000 requests and 100,000 rows written a day, 500 MB a database, 5 GB in all
([Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)); over the limit it returns errors, and the app keeps the report and tries again. Supabase's free plan
[pauses after a quiet week](https://supabase.com/docs/guides/platform/free-project-pausing).

- One phone can send 20 reports a day, all phones 3,000, and one internet address 30 messages a minute. Someone with many addresses could still use up a day; real reports then wait on the phones. Only `ALLOWED_ORIGINS` may send (that stops other websites, not a determined person).
- A deleted report leaves its two random codes in the `gone` table for 30 days, so a late copy on a weak signal is refused.
- It stores no IP address and request logs are off. A deleted report can stay in Cloudflare's own backups for [7 days on the free plan, 30 on the paid one](https://developers.cloudflare.com/d1/reference/time-travel/).
- **When the app moves to a new address:** change `ALLOWED_ORIGINS` in `server/reports/wrangler.toml` and run the job again. Reports waiting on a phone, and the code that deletes sent ones, stay with the old address (`hotspot.trips.*` in local
  storage), so a move-my-data page must carry them.

### Turning it on

1. Samuel: a [Cloudflare account](https://dash.cloudflare.com/sign-up) on the free plan, with an email the business can keep and two-step sign-in.
2. Samuel: Cloudflare > My Profile > API Tokens > Create Token > **Edit Cloudflare Workers** template, and add **Account > D1 > Edit**. Zone Resources: "All zones from an account", so the same token covers the app's own address later.
3. Samuel: GitHub > this repo > Settings > Secrets and variables > Actions, three secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and `REPORTS_READ_KEY` (a long random password, 24 characters or more, also kept somewhere safe).
4. Merge the server, then run **Actions > Set up or update the trip report server**. The log ends with the address, `https://hotspot-reports.<name>.workers.dev`.
5. A second pull request puts that address in `js/reports-url.js`. Test on a real phone with `dev/tripshare-check.mjs` passing, then merge.
6. Update Data safety in [STORE.md](STORE.md) before any store upload.

To read reports: `GET <address>/v1/export` with `Authorization: Bearer <REPORTS_READ_KEY>`, 1,000 at a time (`?after=<next>`).

## Checks

`node dev/trip-server-check.mjs` (runs on GitHub) and `node dev/tripshare-check.mjs` (browser).

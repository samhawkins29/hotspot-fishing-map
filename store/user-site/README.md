# Files for the samhawkins29.github.io repo

Google Play only shows the Android app full screen (no address bar) if it can read
`https://samhawkins29.github.io/.well-known/assetlinks.json`. That address is the root of the
`samhawkins29.github.io` site, which is a separate GitHub repo from this one, so these files are
copied there once. See docs/STORE.md, "Prove the app owns the website".

- `.nojekyll` makes GitHub Pages serve the `.well-known` folder (Jekyll skips dot folders).
- `.well-known/assetlinks.json` swaps in the two SHA-256 fingerprints from Play Console
  (Test and release > App integrity > App signing): the app signing key and the upload key.
  PWABuilder also gives you this file in its download; either one works.
- `index.html` sends anyone who opens samhawkins29.github.io to the app.

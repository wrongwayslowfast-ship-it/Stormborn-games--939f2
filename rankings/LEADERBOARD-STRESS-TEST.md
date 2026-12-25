# Isolated leaderboard stress test (2026-12-24)

Base commit: e12f094c61d65a08eeb2f5b2deb1603902e43fb1; release 1.4.3.
This candidate is a local source patch, not a production deployment or a rebuilt APK.

`stress-isolated.mjs` starts an official local @netlify/blobs server with a unique
temporary site ID, a loopback-only HTTP wrapper around the actual rankings
function, and isolated Node VM clients executing the existing Sync module.
Run from repository root after `npm ci --ignore-scripts`:

- `VERSION=fixed node rankings/stress-isolated.mjs 100 stress-100.json`
- after passing, repeat with 1000, then 10000.
- `node rankings/stress-cross-instance-test.cjs`
- `node rankings/service-test.cjs`, `node rankings/netlify-test.mjs`,
  `node rankings/test.cjs`, `python3 scripts/worlds_i18n_test.py`

No real accounts or cloud credentials are used. Synthetic profiles each
submit one replayable offline score to a worldwide scope and one to a private
family scope. There are 10 synthetic members per family. Each test uses its
own store directory, then deletes only that temporary directory. 32 clients
can reconnect simultaneously; same-identity collision tests use 12 requests.

For compiled UI tests, compile identical web and Android-origin content:
`python3 scripts/embed-rankings.py --out /tmp/worlds-test-web.html`;
`python3 scripts/embed-rankings.py --android --out /tmp/worlds-test-android.html`.
Use a compatible headless Chromium and Playwright. Run
`node rankings/worlds-two-origin-test.cjs /tmp/worlds-test-web.html /tmp/worlds-test-android.html two-origin.json`;
`node rankings/android-parity-test.cjs /tmp/worlds-test-android.html`;
`node rankings/fresh-android-test.cjs /tmp/worlds-test-android.html`.
These tests route all API requests to an isolated in-memory implementation
of the same server logic; they never contact the production site. They
simulate the bundled Android application origin, not an actual Android
emulator. The native device/CI gate remains open.

Current fixes: deterministic tie ordering, shared position numbers across
100-row pages, own rank even when off-page, scoped per-player in-process
write serialization plus conditional write retry across instances, bounded
independent timed starts, and stable attempt/legacy trace deduplication.
Old app requests without pagination retain the previous response format.
New clients request bounded pages and cache them separately. Scores still use
the existing formulas and consent/audience rules. No identity credential is
copied between linked devices; separate consent and token identities protect
the separate online standings. Real production load/latency and anti-cheat
resistance require further authorized tests; a client-generated community
score is not proof of genuine play. No native APK or production website
was built, changed, or published for this isolated stress test.

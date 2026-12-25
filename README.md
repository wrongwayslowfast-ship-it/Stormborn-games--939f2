# Stormborn Worlds

## Complete displayed-world coverage, territory collections and cloud sync (v1.4.6 candidate)

237 World Builder areas, 246 registered geography puzzles, 239 collectible shelves and 11,950 items. All 38 previously neutral map units now route to independent territory puzzles, including Åland as an autonomous region of Finland with a separate gameplay placement. Puerto Rico and all 38 new territories have 50 collectibles each. Existing geography, player progress and 10,000 collectible identities/content remain preserved. See the [complete prerelease audit](planet/GEOGRAPHY-COVERAGE-REPORT.md). The new bounded, authenticated cloud sync protocol supports the entire 11,950-item collection in isolated actual browser and local Blob SDK tests, including resumable uploads, unchanged-chunk reuse and version conflicts. No production deployment or APK release has occurred in this workspace.

## Puerto Rico geography and small-island accessibility (1.4.5 release candidate)

Puerto Rico (PR / PRI) has a separate, playable 78-municipio board in the
Caribbean library. Complete Puerto Rico's board (not the United States'
50-state board) to earn its independent World Builder placement. World Builder
now has 199 geography placements and 208 registered puzzles; all original
puzzle and placement IDs, inventory items, rewards and save keys remain.
Puerto Rico's cultural shelf is not yet populated; the existing 10,000
collectibles remain unchanged. The World Builder picker also lists unearned
territories, and ambiguous tiny-island touches never choose a neighbor.
See [geography audit and data provenance](planet/GEOGRAPHY-AUDIT.md).

## Leaderboard reliability (1.4.4)

Deterministic tie ordering, shared ranks across 100-row pages, bounded timed
attempt tracking and idempotent score retries. Existing data keys, online
consent, private family scopes, Android application ID, signing certificate
and save format are unchanged. No synthetic leaderboard data is part of
the release. See [isolated stress test](rankings/LEADERBOARD-STRESS-TEST.md).

## Polar placement and practice (1.4.3)

Complete the Arctic and Antarctica geography boards to unlock their own
polar-region pieces. Return to the rotating Earth, select an earned region,
rotate to the correct pole and tap its marker. Both placements persist with
the player's existing wallet and portable backup, independently of the
198 countries and territories. They do not grant extra coins or ranking
scores. Previously completed polar boards unlock their pieces immediately.

Open **Tutorial** from the home screen or Settings for an optional,
replayable, offline two-piece practice board. Practice uses no real
inventory, scores, timers or rewards. The new UI is bundled in all 24
interface languages, including RTL layouts. The Android package name and
existing upgrade certificate are unchanged.

## Global field guide and polar puzzles (1.4.0)

The [game](https://stormborngames.netlify.app/) now includes Greenland, the Arctic and Antarctica. Find all three on the geography screen. Under **Cultural collections**, choose from 198 country and territory series and two additional polar series. Every series has 50 playable objects and 650 pieces. Players earn all currency through geography play. For the Arctic and Antarctica, finish the relevant geography board before placing objects in **My World**.

See the [field guide and development checklist](FIELD-GUIDE.md) for sources, page layout, remaining storage limits and instructions to reproduce the tests. This release continues to use the established Android package and certificate. Install over the existing app to keep local data. A backup from the Players panel gives an extra recovery option.


## Direct web-to-Android connection (1.3.0 test build)

The website creates a private, expiring transfer link to the signed app. Android App Links are scoped to the official HTTPS host and exact `/app-link` path; the one-time credential stays in the fragment and is never sent to the website. The app receives it through Capacitor App, validates the origin and path, and shows the existing save confirmation. No copying or entering a code is required when the verified link opens the app. The existing save protocol and storage identity remain intact. The test certificate is registered in `android-links/assetlinks.json`; add the eventual Play app-signing certificate before publishing a production-signed release. Validate native link dispatch on real Android and confirm two-way persistence before resolving issue #2. Existing older APKs do not have the new intent handler.

## Restore button behavior (1.2.9 test build)

Entering a recovery code changes Sync now to Restore entered code. Either restore button and the keyboard Enter key use the entered code; ordinary synchronization runs only when no code is entered. Recovery status stays visible beside the code. Automated transfer tests include this exact sequence. Existing website restore route and Android app identity remain unchanged.

## Existing-save recovery (1.2.8 test build)

From the website displaying the original progress, tap Transfer my progress to Android. Then tap Restore existing game progress on Android. The app reads a valid transfer code from the clipboard on that explicit action, previews the incoming save, and retains its receiving secret if confirmation is cancelled or a request is interrupted. Other devices cannot replay the code. Existing local and cloud saves are preserved. The build runs server and cross-origin transfer tests before creating the APK; physical-device verification is still required.

## Online access (1.2.7 test build)

The home-screen Online rankings button opens live standings without requiring score-sharing consent. New players can view worldwide standings; a joined private group can be viewed without publishing scores. Competition and sharing still require explicit consent. Existing players can open Restore existing game progress directly on Android to link their existing private website save. An automatic backup is the current device’s save, not proof of migration from another device. No existing save keys or Android application ID were changed. Physical Android verification remains required.

## Start playing on Android (1.2.6 test build)

Install over the previous Stormborn Worlds app (same app ID, signing test
certificate and local WebView origin). The Android app opens straight into
the game and creates a private installation-local player and save. It needs
no account, website visit, pairing, or manual backup. The game is packaged
in the app. It saves coins, unlocks, placements, inventory, achievements, and
unfinished puzzles locally, and resumes them after reopening. The Android bundle shows save status directly on the home screen. Private online
backup starts automatically when the app reaches the service. The sync
settings let a player pause online backup without pausing local saves. A
separate opt-in is still required to post online rankings.

The public website can play and save independently. Use **Shared game save**
on the website if you want private online backup there. On Android look under
**Game saves and online sync**. To migrate an existing save or play across
devices, open **Link another device or an existing save (optional)**, copy a
one-time pairing code from the source, and confirm the incoming player and coin
balance on the destination. No JSON file or clipboard save is needed. A pairing
code expires in five minutes and contains no gameplay or leaderboard data.

The previous app save is retained for recovery. Independent earn-only wallets
can combine by completion ID. If both devices have conflicting spends, neither
overwrites the other automatically. The player chooses which version to
continue; the other copy is retained. There is no email/password recovery.
Family standings keep their own invite and sharing setting. Cloud snapshots
exclude those codes, tokens, consent, and ranking outboxes; the installation
credential is not shared with rankings. Local profiles on the same unlocked
device remain switchable by anyone using the game.

Release gate: after local and hosted tests, run the fresh-install test on a
physical Android phone, including no initial connection, actual app closure
and phone reboot, reconnection, and an in-place APK update. Do not label the
build ready for worldwide distribution until that test passes.

## Web and Android parity

The website and APK build from the same compiled game. “Works offline”
is a capability, not a connection status. In Rankings → Groups, join the
family group and enable sharing to that private group on each device. The
app offers an Open online standings button after consent. It refreshes when the connection
returns or the app comes to the foreground, and keeps the last standings
visible if the service is unreachable. Native and website device saves
remain separate.

Install the verified test APK as an update without uninstalling or
clearing data. Its application ID, HTTPS localhost origin, and test
signing certificate are retained. Take a device backup first if unsure
which signer your installed APK uses.

Netlify builds the game using `python3 scripts/embed-rankings.py --out dist/index.html`.
The Android workflow uses the same compiler with only its local navigation
rewrites. After editing rankings locally, run `python3 scripts/embed-rankings.py`
to regenerate `index.html` for the existing browser tests.

## Family leaderboards (1.2.2)

Creating or joining a group preselects private sharing for players who have
sharing turned off. Sharing still needs explicit confirmation. An existing
worldwide connection stays worldwide until you stop sharing and choose
your group. The online table shows pending scores and supports manual
refresh. Network errors keep the last successful standings visible.

### Verify a GitHub release

Use the existing `wrongwayslowfast-ship-it/Stormborn-games--939f2` repository,
branch `main`. With a clean checkout of the release, run
`python3 scripts/verify-production.py` after Netlify publishes.
This compares the public service worker, homepage, offline entry point, restore page and library pilot script
at https://stormborngames.netlify.app/ with the checkout, then reads the
worldwide leaderboard. The check requires no account and writes no scores.
The Android build is a separate check. Its success alone cannot verify the site.

## Asia expansion (1.0.13)

Open `?game=asia` for the 49-piece continent puzzle. The library reuses Vietnam,
Armenia, Azerbaijan, Cyprus, Georgia and Türkiye across collections. Russia
is in Europe. Progress is local to each puzzle and browser.

The continent uses [Natural Earth](https://www.naturalearthdata.com/) public-domain
1:50m geography. The 43 new regional puzzles use simplified ADM1 boundaries
from [geoBoundaries gbOpen](https://www.geoboundaries.org/) by Runfola et al.
(2020), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), projected
and rounded into SVG paths. Regional divisions reflect the source editions.
All maps are embedded for offline play.

The one-time data import uses `python scripts/build-asia.py CACHE_DIR` on the
pre-expansion HTML. The cache contains world.json and ADM1 GeoJSON by ISO3.

## Africa, Oceania, Central America and the Caribbean (1.0.14)

The library has 204 puzzle IDs. Each appears once, including the six formerly
shared entries. Vietnam remains in Available now. Armenia, Azerbaijan, Cyprus,
Georgia and Türkiye remain under Europe. All original IDs and save keys are
unchanged.

| Collection | Regional board | Country puzzles |
| --- | --- | ---: |
| Africa | `?game=africa` | 54 |
| Oceania | `?game=oceania` | 14 |
| Central America | `?game=central-america` | 7 |
| Caribbean | `?game=caribbean` | 13 |

The regional boards cover UN member countries. Central America runs from
Belize and Guatemala to Panama. Mexico retains its existing puzzle.
Country outlines use Natural Earth 1:50m public-domain data. Regional
divisions use the geoBoundaries gbOpen ADM1 data credited above, projected
to SVG. The source editions may differ from current administrative boundaries.
Pacific longitudes wrap at the date line. Small islands use a touch target
anchored inside a polygon.

Run `python scripts/check-library.py` to check links, identifiers and repeated
map geometry. The one-time data import, `python scripts/build-regions.py CACHE`,
targets the 1.0.13 HTML before the accompanying renderer changes.

## Stormborn Rankings (1.1.0)

The browser runs the ranking engine and keeps data in localStorage for its
origin. No account, location lookup, network service or paid plan is needed.
Use Rankings on the library screen to open:

- **Rankings** compares one player, profiles on this device, a code group,
  or manually exchanged world cards. Weekly group standings serve as a family
  tournament. Quarterly standings use the Season filter. Ties share rank.
- **Passport** includes prior best times, trophies and new finish history.
  Existing saves and record keys stay with Solo even when renamed. Old
  partial runs can finish but have no verified hint history and are excluded
  from new performance statistics.
- **Players** adds or switches local profiles. This is a shared-device player
  selector without passwords. Use nicknames, especially for children.
- **Groups** creates a random code or joins one active group per profile.
  Exchange codes privately. On each device select the same audience and
  copy a prepared card to the other player. They paste it and choose Import.
  Each new card replaces the previous one for that tag. Card limits are
  2,500 finishes and 500,000 characters. Only share with trusted recipients.
  Cards contain timestamps, nickname, avatar, optional country, tag, audience,
  map IDs, difficulty, times, missed piece indexes, first-attempt status and
  assist counts. They are plaintext and self-reported. Validation checks
  structure only. Exchanged cards are independent of optional online
  standings. Recipients keep their copies after you stop sharing.
  Clearing browser data or uninstalling can remove scores and saves.

The daily map, difficulty and tray order are derived from the UTC day.
Daily progress uses a separate slot. The daily filter only counts challenge
finishes. Period filters use completion dates. Improvement compares the first
three with the last three qualifying finishes per map and mode. Speed awards
1–6 use actual seconds on a single map and normalized seconds otherwise.
Expected time is 3/4/5 seconds per weighted piece, with a 50% premium for
small pieces. Pace is 100 × expected / (expected + actual). Accuracy counts
misses against the selected piece. The clean score multiplies accuracy by
pieces / (pieces + assists). See rankings/engine.js for all 45 formulas.

Run `python scripts/embed-rankings.py` after editing the rankings source,
then `node rankings/test.cjs`, `python scripts/check-library.py` and
`node rankings/browser-test.cjs` (requires Playwright and Chromium).

## Offline saves and optional sync (1.1.1)

The bundled Android game requires no connection. The website additionally
uses a service worker on a secure origin. Let its first online visit finish
downloading the game before going offline. Increment the cache version in
sw.js with each website release. The Android and browser stores are separate.
Use Rankings → Players → Device backup and restore to move a local profile
set. Save a file or copy the backup text on WebViews that block downloads.
Restoring replaces device profiles and progress after confirmation. The
backup excludes network credentials, group codes, the outbox, external cards
and remote standings. Sync first. A restored profile has local records but
cannot claim an online identity on a new device. Browser storage quotas and
clearing site data can affect persistence.

### Service operation

The client suggests https://stormborngames.netlify.app and requires opt-in.
The function defaults on only at that exact origin. Set STORMBORN_SYNC
to disabled to suspend it, or enabled to enable a separate test deployment. It uses Netlify Blobs with
strong consistency. Check usage limits and billing before activating any
deployment. Use a private test deploy first. Regenerate rankings/catalog.json
with node scripts/ranking-catalog.cjs after map changes. Only index.html and
sw.js are published as website assets.

Under Rankings → Groups → Optional online competition, choose a trusted
HTTPS site origin and an audience. One audience is active per local player.
For family play create a random invite code, then have each participant join
with that code and choose the group audience on the same server. Treat codes
as private access credentials. There is no account recovery or moderation.
Scores and aliases are stored until the player removes them from that board.
To delete submissions, use Remove my online scores before disconnecting.

Sharing covers new runs only. A replay of piece indexes, misses, assists and
active timestamps travels with each queued result. Successful submission
retires it from the device queue. Invalid runs remain local and increment the
declined count. Pending requests retry at startup, online events and minute
intervals. Each player has a random device token. Per-player writes use
conditional updates and submission IDs. The server checks completeness,
ordering, event counts, duration, mode, date and catalog membership. It
recalculates standings with the same scoring engine. Well-formed runs made
offline appear in community results. The server-timed filter additionally
requires a matching start and wall clock. These checks cannot prove human
play or prevent every fabricated event stream. Deploy rate limits and abuse
controls before opening public registration. Ranking queries currently scan
the selected board's player records and suit small groups. Load testing
and a scalable aggregate index are needed for large public competitions.

Choose Online standings to query the active audience. The device caches
recent queries by player, audience and filters with the server timestamp
(up to 40 recent views, limited by storage). Previously cached results may
include players who have since withdrawn until the next refresh.

### Release checks

Run npm ci, then the Node scripts in rankings ending in test.cjs or
test.mjs individually. netlify-test.mjs uses the local Blobs emulator.
sync-test.cjs uses an isolated browser profile and a local HTTP server.
library-test.cjs loads once and plays all maps with networking disabled.
touch-test.cjs tests a sample in mobile Chromium. Physical device testing,
signing continuity and live hosting are separate release checks.

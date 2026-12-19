# Stormborn-games-
Puzzle game of the world in different sections 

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
  structure, not identity or honesty. There is no public server, live
  worldwide board, remote revocation, anti-cheat verification or cloud backup.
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

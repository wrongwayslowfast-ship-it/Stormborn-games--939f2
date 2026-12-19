For the current release, see the [1.4.0 field guide, test checklist and storage limits](FIELD-GUIDE.md). The notes below describe the earlier pilot.

# Stormborn Worlds 1.2.0 • Development checklist

## Implemented and exercised

- [x] The 204 original puzzles stay in the existing catalog. Earth uses the same
  PuzzleSession, SVG renderer and controls, as a progression layer outside the
  daily rotation. The seven multi-country boards give coins only. Each of
  197 distinct internal maps unlocks one assembled country.
- [x] Win, postpone placement, reload, place using a hint, reopen the country,
  replay and earn again. An existing record gives one introductory award per
  previously completed map, regardless of difficulty. Pre-update repeat counts
  are not estimated. Each subsequent attempt has an independent reward ID.
- [x] The profile ledger tracks coins, earned attempts, unlocked and placed
  countries, owned and fitted piece numbers, location, version and settings.
  Changes replace one local storage value. A previous snapshot is retained
  for recovery. Backups include the ledger. Device data is local to the game
  origin and player. Keep an exported backup before installing an update.
- [x] Inventory and five box tiers, confirmation, balance checks, purchase
  revision checks, guaranteed progress and configurable duplicate conversion.
  Selecting and dragging or tapping matches a cropped illustration tile to its
  correct slot. Completion requires every distinct owned tile to be fitted.
- [x] Vietnam pilot with 50 regional subjects, 650 tiles and 40 supported
  category identifiers. Each of the five tiers contains 10 items. Province
  IDs follow the existing 34-piece Vietnam puzzle. Select My World to explore
  provinces, grouped objects and educational notes. A placed country is a
  prerequisite for decorating it. Finishing Earth never disables play.
- [x] Rankings → World Builder uses country placement history in the same ranking
  engine. Categories 19 and 23 show distinct placements and percentage of
  Earth. Normal finishes and placement rows stay separate. The optional
  server requires an accepted country result before accepting a placement.
  Duplicate world uploads are ignored. Previously offline-only players
  may need a qualifying online replay before placing for a shared ranking.

## Economy proposal for owner review

All values below are provisional in planet/economy.js. No real currency or
payments. Each completed geography run pays 250 Stormborn Coins.

| Rarity | Coins | Tile grid | Draws per box | Pieces in pack |
| --- | ---: | --- | ---: | ---: |
| Common | 20 | 2 × 2 | 2 | 40 |
| Uncommon | 100 | 2 × 4 | 4 | 80 |
| Rare | 500 | 3 × 4 | 6 | 120 |
| Epic | 1,000 | 4 × 4 | 8 | 160 |
| Legendary | 2,500 | 5 × 5 | 13 | 250 |

Default policy samples uniformly without replacement from missing pieces in
the chosen collection and tier. The last box is capped at remaining pieces
and costs the displayed full price. Each missing piece has probability
draws / remaining. Completing this pack costs 82,400 coins across 100 boxes,
or 330 geography wins from a zero balance. The optional convert policy
guarantees one new piece, then uses newPieceRate for later draws and refunds
duplicateRefund coins per repeat. Conversion is off by default.

## Sources and adding content

Use the public-domain Natural Earth 1:50m Admin 0 Countries GeoJSON as input
to python scripts/build-atlas.py PATH. The world layer groups territories
for puzzle purposes and shows neutral background land. Country outlines are
simplified and the arrangement is not a statement of legal boundaries.
The atlas uses the project's existing 197 country IDs.

Vietnam is a geographic pilot containing multiple regional and cultural
affiliations. Each entry in planet/vietnam.js links to a Vietnam National
Authority of Tourism destination guide. The short texts are paraphrases and
the original vector postcards in planet/art.js are illustrative. No copied
tourism photos are embedded. All pilot subjects are documented real places,
objects or practices. No legends are presented as historical events.

Register packs in planet/ui.js with non-overlapping permanent numeric ranges,
a title and a loader. Keep IDs stable. Retain version metadata and explicit
arrays for cultures, countries, territories and locations. Each location
references a country puzzle and a valid region ID. The first pack uses
100001–100050. Never infer cultural identity from nationality. The artwork
renderer creates SVG only for displayed items. Tile assets are identified
by item ID, content version and tile index. They reference one illustration
through SVG view boxes. Use python scripts/embed-rankings.py to regenerate
the self-contained page after source changes. Increment sw.js for a release.

## Evidence and remaining work

- [x] node planet/catalog-test.cjs and node planet/economy-test.cjs validate
  IDs, metadata, references, tiers, counts, duplicate prevention and costs.
- [x] node planet/play-test.cjs uses offline mobile Chromium, UI controls
  and automated solver inputs. It earns all coins through puzzle completions,
  checks wrong positions and regions, drags a tile per tier, finishes the
  collection, restarts the browser and checks the saved world and player switch.
- [x] node rankings/library-test.cjs uses keyboard events for all 204 maps,
  places all 197 countries and reloads. node rankings/sync-test.cjs exercises
  offline replay, queue draining, Earth standings and backup on a local server.
- [x] node planet/desktop-test.cjs and its webkit option cover desktop
  placement, box purchases, drag and restoration. WebKit is a browser engine.
  Physical Safari and Android remain separate checks.
- [ ] Physical Android installation and update with the original signing
  certificate, physical pinch gestures and performance on low-memory devices.
- [ ] Apple Safari on hardware, production site and live Netlify synchronization.
- [ ] Owner balance approval and cultural expert review. Extend to additional
  sourced collections in batches. No global content coverage is claimed.
- [ ] Test large registries and concurrent writers. The pilot uses localStorage
  and embedded data. For tens of thousands of items, partition packs and
  migrate the ledger to transactional indexed storage before rollout.

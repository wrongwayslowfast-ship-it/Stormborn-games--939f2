# Stormborn Worlds v1.4.0 · Field guide and release checklist

## Playing

Open Cultural collections and choose a destination. Boxes and Inventory share the same selection. A geography finish pays 250 internal coins on each new attempt. Prices, missing-piece draws, duplicate protection and controls are unchanged. The player can earn, collect and assemble in any order.

The Arctic and Antarctica are two regional boards. Finishing either opens its own placement map in My World. The Arctic view extends to 64° N to show northern Iceland. Greenland also has an independent six-piece puzzle. Only that puzzle awards the Greenland piece. The eight Antarctic wedges are mathematical longitude sectors, without any political meaning.

## Catalog and rights

The 197 previous country slots retain their numbers. Greenland uses 397001–397050, Arctic 398001–398050 and Antarctica 399001–399050. There are 198 destinations on Earth and two additional regional collections. Each of the 200 series contains ten of each layout (4, 8, 12, 16 and 25). Total capacity is 10,000 playable puzzles and 130,000 pieces. The implementation uses the existing board, wallet, inventory, postcard cropping, play and placement code.

- The Vietnam and US definitions are unchanged. Canada and Mexico use the previously staged heritage entries. See the individual source links.
- The field series uses [GeoNames](https://www.geonames.org/) [country extracts](https://download.geonames.org/export/dump/) and feature codes, © GeoNames contributors under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Entries were selected, filtered, matched to regions and shortened into a local gazetteer. Each numbered feature links to its source. Geographic references are representative points. They do not establish ownership, exclusivity, official status, continuing operation or the entire extent of a site. Some place names are historical.
- New vector stamps use the actual game region as the centrepiece, a thematic symbol, a palette and a numbered caption. They are original schematic illustrations. They do not document the exact appearance of a building, garment or person. Educational text for geographic features combines the named site and its classification with general context about that kind of place. Selected named practices and objects have specific short descriptions and reference links, including UNESCO, Visit Greenland and the Vatican Museums. These are geographic collections, not an enumeration of cultures.
- Greenland uses the [geoBoundaries gbOpen GRL-ADM1-42512837 extract](https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/GRL/ADM1/geoBoundaries-GRL-ADM1.geojson), 2020, credited to geoBoundaries and [Wikipedia map contributors](https://en.wikipedia.org/wiki/Qeqertalik#/media/File:Qeqertalik_in_Greenland_2018.svg). The projected and simplified Greenland administrative paths and derived outlines retain [CC BY-SA 3.0 DE](https://creativecommons.org/licenses/by-sa/3.0/de/). Greenland is autonomous within the Kingdom of Denmark. These game divisions show five municipalities and Northeast Greenland National Park. Other regional artwork follows the existing map credits in README.md and in the game.
- The polar boards and Earth use public-domain Natural Earth 1:50m Admin 0 Countries. scripts/build-poles.py and scripts/build-greenland.py record the one-time projection steps. They are already applied to index.html.
- All series need ongoing subject review. Check local names, translations, cultural context and source currency before treating the catalog as an editorial reference. Unique IDs and distinct SVG markup cannot rule out every alternate name for the same real-world subject.

## Updating safely

The checked-in field-data.js is the frozen source, one encoded ten-record page per line. Keep existing rows in place. Each tuple contains a GeoNames ID, label, feature code, game region, latitude and longitude. A zero source ID denotes a curated row with category number, region, text and source URL. Never reorder a released page to regenerate IDs. Append a new allocation in global-collections.js and run the catalog and gameplay tests. Recompile the embedded copy with python3 scripts/embed-rankings.py. Netlify and Android build from the same sources. No external content download is required for play.

The hot path opens inventory pages by player, continent or region, destination, volume and page. A purchase, placement or fit publishes its changed pages before switching the wallet root. A previous root supports rollback. Flat v1.3.1 inventories migrate on edit. Unknown legacy IDs remain in the root. The lab can copy and verify the pages without changing a save. A portable backup contains full records without local pointers. Android and paired browsers send entries or individual changed item records with a checked base version. Same-wallet conflicts require a choice.

Limits remain. The local directory and history grow with use. Portable exports, the existing sync comparison and server responses still materialize a snapshot. Current transport requests are bounded to 250,000 bytes and the merged server copy to approximately 3 MB. Large initial syncs and long histories can exceed those limits. Browser quota also varies. The production localStorage adapter does not provide the capacity of the separate tree prototype. A larger IndexedDB-backed directory, chunked sync and testing under realistic long histories are needed for 1.8 million. Keep an exported backup before clearing browser data or uninstalling the app.

## Reproducible checks

- node planet/worldwide-test.cjs checks all 10,000 puzzles through the engine, including artwork output, tiers, box distribution, assembly, rejected placements, persistence and IDs.
- node planet/library-test.cjs checks migration, an interrupted publish, page isolation, rollback and a full synthetic inventory. node storage/library-tree-test.mjs exercises the separate tree prototype.
- node planet/play-test.cjs earns coins from 330 geography completions and plays the entire Vietnam collection in offline Chromium.
- ALL_PACKS=1 node planet/field-play-test.cjs plays the polar maps and Greenland, then uses test funds and pre-placed countries to exercise one object in every series and all 50 in Greenland. The default quick run covers eleven collections.
- node rankings/library-test.cjs solves all 207 geography maps, places 198 pieces and reopens Earth. The rankings, private-save and pairing tests use isolated data. The Android workflow checks the existing certificate and package identity.
- Pending beyond these checks are independent cultural review, every individual puzzle in a browser, physical-device performance and Safari, long-term quota testing and large-scale sync. The signed APK and live site require separate verification for each release.

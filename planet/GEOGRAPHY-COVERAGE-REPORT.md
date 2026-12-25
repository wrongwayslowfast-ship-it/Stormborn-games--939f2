# Stormborn Worlds — complete geographic coverage and collectible audit

**UNRELEASED, TESTED CANDIDATE — OWNER REVIEW REQUIRED BEFORE RELEASE**

Baseline v1.4.5, main revision 9110a3581ac1ec1ebb06113d495abb207ea61d18. Candidate release: v1.4.6 / Android version code 137, not deployed. No production or public data writes, no real accounts, no spending, no APK build or release. Every test used isolated synthetic profiles, mock endpoints or local fixtures.

## Executive result
| Metric | v1.4.5 | Tested candidate |
|---|---:|---:|
| World Builder placement areas | 199 | **237** |
| Registered geography/overview/polar puzzle maps | 208 | **246** |
| Regional pieces across all registered puzzles | 3,480 | **3,574** |
| Unassigned visible source map units | 38 | **0** |
| Unassigned visible source rings | 95 | **0** |
| Collectible shelves including both poles | 200 | **239** |
| Individual collectibles | 10,000 | **11,950** |
| Collectible puzzle tiles | 130,000 | **155,350** |
All 242 Natural Earth country-map features reconcile: 237 independently playable placement owners, four retained parent-grouped source units, and Antarctica as a separate polar board/cap. The actual projected source-ring multiset exactly equals the candidate: all 1,524 displayed rings assigned, no lost or extra geometry, no neutral ring, no duplicate owner. The separate 265-feature map-unit dataset reveals 34 distinct constituent map-unit identities, all routed explicitly. This is an exhaustive audit of the actual displayed 1:50m source, not a claim that every tiny island or micronation worldwide is represented at that map resolution. Puzzle groupings do not assert sovereignty or legal borders. The old continental overview boards and polar rules stay unchanged.
## 38 previously orphaned map units, repaired independently
The 38 were drawn only in the neutral background with 95 exact projected rings and no puzzle route. Their real source polygon components now form outline puzzles, without fictional administrative subdivisions. Indian Ocean Territories has two real named pieces, Christmas Island and Cocos (Keeling) Islands. Every row below has its own placement and 50 collectibles.
| Geography area | Natural Earth source code | Source ISO2/ISO3 | Actual puzzle pieces | Named sites | Map studies | Collectibles |
|---|---|---|---:|---:|---:|---:|
| American Samoa | ASM | AS / ASM | 1 | 50 | 0 | 50 |
| Anguilla | AIA | AI / AIA | 1 | 50 | 0 | 50 |
| Aruba | ABW | AW / ABW | 1 | 50 | 0 | 50 |
| Ashmore and Cartier Islands | ATC | -99 / -99 | 1 | 3 | 47 | 50 |
| Bermuda | BMU | BM / BMU | 1 | 50 | 0 | 50 |
| British Indian Ocean Territory | IOT | IO / IOT | 1 | 50 | 0 | 50 |
| British Virgin Islands | VGB | VG / VGB | 3 | 50 | 0 | 50 |
| Cayman Islands | CYM | KY / CYM | 3 | 50 | 0 | 50 |
| Cook Islands | COK | CK / COK | 1 | 50 | 0 | 50 |
| Curaçao | CUW | CW / CUW | 1 | 50 | 0 | 50 |
| Falkland Islands / Islas Malvinas | FLK | FK / FLK | 6 | 50 | 0 | 50 |
| Faroe Islands | FRO | FO / FRO | 5 | 50 | 0 | 50 |
| French Polynesia | PYF | PF / PYF | 21 | 50 | 0 | 50 |
| French Southern and Antarctic Lands | ATF | TF / ATF | 3 | 50 | 0 | 50 |
| Guam | GUM | GU / GUM | 1 | 50 | 0 | 50 |
| Guernsey | GGY | GG / GGY | 1 | 50 | 0 | 50 |
| Heard Island and McDonald Islands | HMD | HM / HMD | 1 | 50 | 0 | 50 |
| Indian Ocean Territories | IOA | -99 / -99 | 2 | 50 | 0 | 50 |
| Isle of Man | IMN | IM / IMN | 1 | 50 | 0 | 50 |
| Jersey | JEY | JE / JEY | 1 | 50 | 0 | 50 |
| Montserrat | MSR | MS / MSR | 1 | 50 | 0 | 50 |
| New Caledonia | NCL | NC / NCL | 6 | 50 | 0 | 50 |
| Niue | NIU | NU / NIU | 1 | 50 | 0 | 50 |
| Norfolk Island | NFK | NF / NFK | 1 | 50 | 0 | 50 |
| Northern Mariana Islands | MNP | MP / MNP | 6 | 50 | 0 | 50 |
| Pitcairn Islands | PCN | PN / PCN | 1 | 43 | 7 | 50 |
| Saint Barthélemy | BLM | BL / BLM | 1 | 50 | 0 | 50 |
| Saint Helena, Ascension and Tristan da Cunha | SHN | SH / SHN | 2 | 50 | 0 | 50 |
| Saint Martin | MAF | MF / MAF | 1 | 50 | 0 | 50 |
| Saint Pierre and Miquelon | SPM | PM / SPM | 2 | 50 | 0 | 50 |
| Siachen Glacier | KAS | -99 / -99 | 1 | 22 | 28 | 50 |
| Sint Maarten | SXM | SX / SXM | 1 | 50 | 0 | 50 |
| South Georgia and the South Sandwich Islands | SGS | GS / SGS | 2 | 50 | 0 | 50 |
| Turks and Caicos Islands | TCA | TC / TCA | 3 | 50 | 0 | 50 |
| U.S. Virgin Islands | VIR | VI / VIR | 3 | 50 | 0 | 50 |
| Wallis and Futuna | WLF | WF / WLF | 2 | 50 | 0 | 50 |
| Western Sahara | SAH | EH / ESH | 1 | 50 | 0 | 50 |
| Åland Islands (autonomous region) | ALD | AX / ALA | 3 | 50 | 0 | 50 |
Åland is an autonomous region of Finland (see [Finnish Ministry for Foreign Affairs](https://um.fi/the-special-status-of-the-aland-islands)), not a sovereign country. At the owner’s request it is a separate gameplay area. Its exact three previously neutral rings belong solely to the new Åland placement. Finland’s existing 19-region puzzle including its Åland piece, original world outline, scores and inventory are unchanged. Puerto Rico was already independently playable in v1.4.5 but had no collectible shelf; 50 named municipio-linked items are now added without changing its 78-region board.
## Retained parent placement routes
Northern Cyprus (CYN) → Cyprus; Somaliland (SOL) → Somalia; Hong Kong (HKG) → China; Macau/Macao (MAC) → China. These original grouped shapes retain one placement owner and reward. Hong Kong and Macau have named regions in the existing China puzzle. These are source map groupings, not sovereignty declarations.
### All 34 distinct constituent map-unit routes
The 265-feature map-unit dataset has 34 distinct subordinate identities (different GU_A3 and ADM0_A3). The source country feature is their gameplay owner. 24 have every projected disjoint ring matching the source parent feature; the other ten share internal boundaries which are not drawn as separate world rings. Distinct names are searchable aliases; identical names use the primary entry. Parent completion unlocks the combined world shape.
| Constituent area | Unit code | Source parent | Puzzle/placement owner | Exact source rings |
|---|---|---|---|---:|
| Wales | WLS | GBR | united-kingdom | 1/2 |
| Scotland | SCT | GBR | united-kingdom | 19/20 |
| Northern Ireland | NIR | GBR | united-kingdom | 1/1 |
| England | ENG | GBR | united-kingdom | 1/2 |
| Zanzibar | TZZ | TZA | tanzania | 2/2 |
| Serbia | SRS | SRB | serbia | 0/1 |
| Vojvodina | SRV | SRB | serbia | 0/1 |
| Madeira | PMD | PRT | portugal | 1/1 |
| Portugal | PRX | PRT | portugal | 1/1 |
| Azores | PAZ | PRT | portugal | 7/7 |
| Papua New Guinea | PNX | PNG | papua-new-guinea | 24/24 |
| Bougainville | PNB | PNG | papua-new-guinea | 2/2 |
| Jan Mayen | NJM | NOR | norway | 1/1 |
| Svalbard | NSV | NOR | norway | 9/9 |
| Tokelau | TKL | NZL | new-zealand | 2/2 |
| Caribbean Netherlands | NLY | NLD | netherlands | 3/3 |
| Gaza | GAZ | PSX | palestine | 1/1 |
| West Bank | WEB | PSX | palestine | 1/1 |
| Georgia | GEG | GEO | georgia | 1/1 |
| France | FXX | FRA | france | 3/3 |
| Mayotte | MYT | FRA | france | 1/1 |
| Reunion | REU | FRA | france | 1/1 |
| Martinique | MTQ | FRA | france | 1/1 |
| Guadeloupe | GLP | FRA | france | 3/3 |
| French Guiana | GUF | FRA | france | 1/1 |
| Republic Srpska | BIS | BIH | bosnia-and-herzegovina | 0/1 |
| Bosnia and Herzegovina | BHF | BIH | bosnia-and-herzegovina | 0/2 |
| Flemish Region | BFR | BEL | belgium | 0/2 |
| Walloon Region | BWR | BEL | belgium | 0/2 |
| Brussels Capital Region | BCR | BEL | belgium | 0/1 |
| Christmas Island | CXR | IOA | indian-ocean-territories | 1/1 |
| Cocos (Keeling) Islands | CCK | IOA | indian-ocean-territories | 2/2 |
| Antigua | ACA | ATG | antigua-and-barbuda | 1/1 |
| Barbuda | ACB | ATG | antigua-and-barbuda | 1/1 |
### Identifier audit
The historic atlas property named iso contains Natural Earth ADM0_A3 codes, not necessarily official ISO codes. Keep old internal IDs for existing saves; record the actual underlying source ISO2 and ISO3 separately. A source value of -99 indicates missing data, not an ISO code. Below are all source-code mismatches/sentinels; every one has a stable gameplay route.
| Area | Natural Earth code | Source ISO2 | Source ISO3 | Gameplay route |
|---|---|---|---|---|
| South Sudan | SDS | SS | SSD | south-sudan |
| Somaliland | SOL | -99 | -99 | somalia |
| Norway | NOR | -99 | -99 | norway |
| Western Sahara | SAH | EH | ESH | western-sahara |
| Kosovo | KOS | -99 | -99 | kosovo |
| Palestine | PSX | PS | PSE | palestine |
| France | FRA | -99 | -99 | france |
| Åland Islands (autonomous region) | ALD | AX | ALA | aland-islands |
| Northern Cyprus | CYN | -99 | -99 | cyprus |
| Indian Ocean Territories | IOA | -99 | -99 | indian-ocean-territories |
| Ashmore and Cartier Islands | ATC | -99 | -99 | ashmore-and-cartier-islands |
| Siachen Glacier | KAS | -99 | -99 | siachen-glacier |
## Touch access, collectibles and Florida
Direct polygon hits win. Geography coastline hit assistance uses constant CSS-pixel tolerance regardless of zoom; close competing areas open an explicit selection dialog instead of automatically choosing a neighbor. The searchable accessible picker includes all 237 primary routes plus constituent aliases; supports diacritics and aliases such as Åland/Aland, Curaçao/Curacao, USVI, Guadeloupe and Christmas Island. Tests triggered a real ambiguous Saint Martin/Sint Maarten choice with no accidental reward. Hard difficulty remains exact. Existing Hawaii and Rhode Island regression passed.
Florida actual mobile touch completed 1/50 states, reload retained Florida and USA was not prematurely unlocked. Finishing the 50-state puzzle and placing USA in World Builder colored the whole USA shape including an actual Orlando coordinate. This persisted through the v1.4.5 migration on both test origins. No evidence of a missing Florida state geometry; individual player data or an unavailable screenshot was not accessed. Partial regional progress and completed World Builder country placement are different states.
All prior 198 geography shelves and two polar shelves each held 50 items. 39 additions (38 new areas plus Puerto Rico) provide 1,950 new items: 1,868 actual unique named GeoNames feature records and 82 explicitly labeled map-study stamps (Ashmore and Cartier 47, Siachen 28, Pitcairn 7) from real generalized source geometry. 58 named territory-wide records explicitly note that the coarse source may omit their exact island; no fictitious attractions or cultural claims. All 39 shelves use the original FieldGuide renderer, valid existing/new region identifiers, 10 per original five rarity tiers, 4/8/12/16/25 pieces, same coin rules and safe permanent ID blocks.
The existing 40 categories are retained. This new batch uses 27 categories; not represented in this batch: 2 Farming equipment, 9 Traditional housing, 14 Traditional clothing, 15 Musical instruments, 17 Food, 18 Beverages, 19 Handicrafts, 25 Space exploration, 34 Festivals, 35 National symbols, 36 Historical figures, 37 Mythology and folklore, 38 Prehistoric life. The request was 50 items per area, not 50 per category. New search controls have the 24-language interface dictionary entries; existing actual play regression passed 24 languages. Proper names retain original/native spellings; full translation or native proofreading of 1,950 new description strings is not claimed (English source descriptions, as existing field guide).
## Actual test results
- Native SVG audit both mobile-size compiled origins: 237/237 world anchors, 3,574/3,574 regional anchors, 246 registered puzzle maps, zero invalid targets. Separate raw-source multiset validation: 1,524/1,524 displayed rings mapped exactly once.
- Both actual bundled browser origins solved all 39 territory pages (38 new plus Puerto Rico), reward per board; touched all 39 independent world targets; completed all 237 actual World Builder placement slots and reopened the completed map. Åland did not complete Finland. Whole combined test: web 193.312 s; simulated Android-origin 192.682 s. Zero page errors.
- Actual shop → inventory → solve → place → reload on both origins: Puerto Rico Mayaguez Zoo ID 526001 (municipio 097), Åland Kastelholms Slott ID 538001 (land-01), Sint Maarten Zorg en Rust ID 532001 (land-01). Old USA inventory, 230 coins, identity, previous run and unfinished Singapore 1/5 preserved in same-origin old v1.4.5 migration.
- Both prior full sets 198 world/207 maps and 199 world/208 maps tested before/after migration; wallet, runs and individual records byte-identical, original achievements earned, same-count replacement with missing original area correctly rejected. Source equivalence: all 199 prior atlas objects, 208 ranking registry rows, 200 shelf allocations, 10,000 old item metadata and rendered SVGs byte-equivalent.
- Whole existing collectible engine: 239 packs, 11,950 unique ID/SVGs, 11,644 unique real GeoNames IDs, 155,350 tiles through purchase, fitting, placement and persistence.
- Expanded isolated local storage tests: 11,950 assembled items, 1,195 pages; atomic wallet/page update, old revision readable, interrupted save preserved, isolation passed. Segmented prototype: 2,816,093-byte snapshot; one item update rewrote 1 and reused 246 chunks. Neither storage prototype is the production cloud protocol.
- Existing leaderboard stress 100 simulated clients: 12/12 scenarios passed, 3.354 s overall. Two actual compiled origin mock leaderboard sync reconnect: Android 276.97 ms, website 262.76 ms; 15 isolated requests, zero errors. Existing progress protocol, privacy, version conflict, save/recovery tests passed. Existing Hawaii/Rhode Island small-island tests, all 24 locale controls and actual offline polar/tap-drag tutorial tests passed BOTH platform origins.
## Historical cloud sync limitation (v1.4.5 protocol)
The actual existing server has a 250,000-byte request cap and snapshot size/entry limits. Using the unchanged protocol with an isolated mock server, an Android old-save upgrade containing **150 completed new collectibles** in PR/Åland/Sint Maarten synced successfully: 33,611-byte normal snapshot and HTTP 200 create, paired website restored all 150 and old inventory/profile, 203-byte new-range Anguilla item delta accepted with HTTP 200.
An actual browser full local fixture with **11,950 items**, 1,038,905-byte local snapshot, produced a 1,347,422-byte attempted delta. The unchanged server returned **HTTP 413**. Local snapshot item count and SHA-256 were byte-identical before/after (66cb87088b94959c71bd15568515cf8c7d5bcc4596e57bc69043f358768a431e); the prior ordinary cloud copy was unchanged. This historical failure was reproduced before developing the separate versioned sync protocol below; local saving and portable backup remained available.
## v1.4.6 cloud sync repair (isolated tests, not deployed)
A versioned authenticated chunked protocol preserves the original inline v1 behavior for ordinary saves. Canonical bounded parts, SHA-256, per-account keys, immutable parts, conditional version commit, resumable staging, conflict preservation and verified restore solve the historical request-cap failure without changing the 250 KB application cap. Full synthetic 11,950-item saves (up to 2,590,580 bytes in the actual browser fixture) were uploaded and exactly restored between compiled Android-origin and website clients; an offline one-item change uploaded exactly one part. Lost response, interrupted download, repeated chunks, HTTP 429 read/write retry, stale revisions, concurrent edits, old-client update-required and bounded cleanup all passed isolated tests. The genuine installed Netlify SDK and local BlobsServer also passed full 11,950-item commit/materialization, one-item incremental update, retirement and deletion. Provider performance, physical Android and full production sync remain unverified.
## Source provenance and reproducibility
- [Natural Earth 1:50m public-domain Admin 0 source](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/), pinned SHA-256 3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb; map-unit source SHA-256 b8d421aca6e9e08e8cdf09cc26af111cc3e0deba4fe915611d58ade71e8a4db0. Exact source rings retained.
- [GeoNames free source gazetteer](https://download.geonames.org/export/dump/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), individual source CSV/ZIP hashes and feature IDs in the generated collectible artifact. Existing field art is illustrative, not photographic/official artwork. Existing Puerto Rico 78 municipio geometry remains US Census 2024 county-equivalent data.
- Deterministic scripts build-geography-coverage.py and build-territory-collectibles.py and immutable manifests geography-coverage.json, territory-puzzles.json, territory-collectibles.json. Final compiled website and Android-origin parity checked; only established Android identity/URL differences. No package/application ID/signing change. Physical Android/emulator or production deployment has not been tested, so install and real-device validation remain a separate gate after review.
**Release decision: candidate is private pending verified release procedure. No deployment, APK creation, production/cloud migration, public leaderboard writes, or spending performed here.**

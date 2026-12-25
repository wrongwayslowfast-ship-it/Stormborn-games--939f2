# Puerto Rico geography repair

Baseline: Stormborn Worlds v1.4.4, main 4b889a7bb7edab48518c7a91710094985439a848.

## Root cause and behavior

Natural Earth's Puerto Rico polygon (ISO alpha-2 **PR**, alpha-3 **PRI**) was already drawn in the neutral, unplayable background. It was missing from both playable atlas geometry and the registered puzzle catalog. Completing the US puzzle awards only the USA geography ID. Puerto Rico requires its own territory puzzle. This change moves its exact original Natural Earth path out of neutral land and adds a separate 78-municipio puzzle with stable three-digit Census county-equivalent codes (STATEFP 72).

All previous 198 atlas geometry objects and all previous 207 ranking catalog rows are byte-equivalent when parsed. Every existing collectible ID, package identity, local-save key, economy schema and score schema is retained. The world completion denominator legitimately grows from 198 to 199; previous earned/placed IDs remain complete. The original Planet builder and World atlas trophy requirements remain permanently keyed to precisely the original 198 world IDs and 207 maps, respectively, so an earned trophy cannot be revoked by a new territory. Replacing one original country with Puerto Rico does not qualify. Earth leaderboard completion percentage uses the updated denominator (199), while all original placement records and scores remain unchanged. Puerto Rico itself awards the existing standard 250 coins on completion, not an extra award on world placement. There is not yet a Puerto Rico-specific collectible shelf, so the existing 10,000 objects are unchanged.

The same-origin upgrade test exposed a second existing-player startup defect: the segmented inventory referenced `CollectionShelves` before its script ran on World Builder. The compiler now places the unchanged collection address table ahead of InventoryLibrary and World initialization. This is an initialization-order repair, not an inventory-data migration.

World Builder's picker now lists all 199 playable countries and territories, including unearned regions. A direct world browse touch uses the exact geographic fill first and a bounded tiny-island anchor only if unambiguous. Previous selected-piece hit testing remains in effect, including no neighbor stealing and hard-mode behavior. An exhaustive native SVG audit also exposed 183 pre-existing subregion hint centers outside their own fill. Corrected only these interior coordinates, not any polygon geometry, ID, bounding box, or weight.

## Data and reproduction

- U.S. Census Bureau [2024 Cartographic Boundary Files](https://www.census.gov/geographies/mapping-files/2024/geo/carto-boundary-file.html), 1:500,000 national county and equivalent shapefile: https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_county_500k.zip . SHA-256: `da4051717caec55c75e3748c3608c2a3dbde8d1ff401bbaf4f952e3c3fb63ef1`. Source features filtered by STATEFP=72 and official COUNTYFP codes; name fields use UTF-8. The Census Bureau's [Puerto Rico geography guide](https://www2.census.gov/geo/pdfs/reference/guidestloc/pr_gslcg.pdf) identifies the 78 municipios as county equivalents.
- Natural Earth public-domain [1:50m Admin 0 Countries](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/), https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson . Downloaded snapshot SHA-256: `3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb`. Its PRI path exactly matches the original neutral-land segment. See [Natural Earth terms](https://www.naturalearthdata.com/about/terms-of-use/). No downloaded data is required at runtime.
- Regenerate with `python scripts/build-puerto-rico.py COUNTY_ZIP NATURAL_EARTH_GEOJSON` using pyshp and shapely. The script validates exactly 78 municipio codes, exact PR/PRI identifiers, and exact existing world background path. It modifies only Puerto Rico data.
- `rankings/geography-anchor-test.cjs COMPILLED_HTML` validates every world and puzzle fill using native Chromium SVG. Before corrected anchors were integrated, optional output path produces proposed coordinates for invalid anchors. The correction file is bundled offline through the same compilation on both platforms.
- `rankings/puerto-rico-browser-test.cjs WEB_HTML ANDROID_HTML [OLD_WEB_HTML OLD_ANDROID_HTML]` exercises the independent USA/Puerto Rico unlocks, world placement, real phone-size browser touch inputs, all Caribbean atlas territories, reload, inventory and progress. Optional old compiled v1.4.4 inputs test same-origin upgrade preservation. All requests are isolated/intercepted, not production.

Native Android emulator and actual phone installation are separate verification gates; Chromium Android-origin testing is not native emulator proof.

## Neutral background scope

The 199 playable world geometry IDs (198 original plus Puerto Rico) were audited against the exact registration catalog. All 198 original registrations have matching world geometry and playable boards. This is not a claim that every geopolitical map unit is separately playable: four Natural Earth units are merged into existing playable geometry (CYN, SOL, HKG, MAC) and Antarctica is handled as a separate polar region. The input has 242 features, leaving 38 source-defined map units shown as neutral rather than separately playable; these are recorded below as a possible future expansion, not changed by this repair. The names are those of the source dataset, not separate political classifications by the game.

| Source code | Neutral map unit |
|---|---|
| MNP | Northern Mariana Islands |
| VIR | United States Virgin Islands |
| GUM | Guam |
| ASM | American Samoa |
| SGS | South Georgia and the Islands |
| IOT | British Indian Ocean Territory |
| SHN | Saint Helena |
| PCN | Pitcairn Islands |
| AIA | Anguilla |
| FLK | Falkland Islands |
| CYM | Cayman Islands |
| BMU | Bermuda |
| VGB | British Virgin Islands |
| TCA | Turks and Caicos Islands |
| MSR | Montserrat |
| JEY | Jersey |
| GGY | Guernsey |
| IMN | Isle of Man |
| NIU | Niue |
| COK | Cook Islands |
| ABW | Aruba |
| CUW | Curaçao |
| SAH | Western Sahara |
| SPM | Saint Pierre and Miquelon |
| WLF | Wallis and Futuna |
| MAF | Saint Martin |
| BLM | Saint Barthelemy |
| PYF | French Polynesia |
| NCL | New Caledonia |
| ATF | French Southern and Antarctic Lands |
| ALD | Aland |
| FRO | Faroe Islands |
| IOA | Indian Ocean Territories |
| HMD | Heard Island and McDonald Islands |
| NFK | Norfolk Island |
| ATC | Ashmore and Cartier Islands |
| KAS | Siachen Glacier |
| SXM | Sint Maarten |

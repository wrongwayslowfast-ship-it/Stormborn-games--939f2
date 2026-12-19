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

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

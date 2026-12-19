# Stormborn internal storage prototype

Current production saves use one JSON snapshot with a 250,000-byte request cap. The full initial inventory is about 2 MB before other records. This branch adds an isolated Node storage core, not a production route. It divides inventory into stable country-ID buckets, slices large non-inventory records into bounded byte chunks, and publishes a revisioned manifest last via compare-and-swap. A one-item change should reuse all other content chunks. Old manifests survive interrupted writes. All content keys are scoped to a save namespace; authentication must be enforced by the eventual API, not by namespace alone.

Next integration gates: browser/app IndexedDB with atomic local commits; compact per-item representation; authenticated segmented API, rate limiting, quotas, chunk garbage collection, integrity verification, transactional wallet/purchase updates, conflict handling, versioned migration preserving old credentials and local copies, real offline/restart/two-device tests. Never silently upload a full inventory on every wake. No production storage or sync changed by this prototype. No claim of support for 1.8 million puzzles yet.

## Layered library experiment

A private player library has profile sections, continent aisles, country shelves, volumes, and pages of ten collectibles. A small immutable-tree root points to all sections. Read only requested shelves; update a page and its wallet in one revision transaction. The original root remains readable during updates. This is an isolated prototype; authentication, deletion/garbage collection, browser IndexedDB, actual network API, migration, and economic validation are not implemented. Future volume allocations need a stable expanded ID scheme.

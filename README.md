# Uni-Map: Interactive World Map of Universities

**[Uni-Map](https://www.uni-map.dev/)** is an open-source web app for finding universities and higher education institutions anywhere in the world on an interactive map. Search by university name, city, country, region or website domain, filter the results, and switch between standard, satellite and heatmap views.

It is built with Vue 3, Vite, Leaflet and OpenStreetMap. The enrichment pipeline matches Wikidata institutions with the open [Hipo University Domains List](https://github.com/Hipo/university-domains-list).

**Live site: [uni-map.dev](https://www.uni-map.dev/)**

## Contents

- [Features](#features)
- [Data sources](#data-sources)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Search, filters and data quality](#search-filters-and-data-quality)
- [Heatmap: university density by region](#heatmap-university-density-by-region)
- [Map layers: satellite and hybrid](#map-layers-satellite-and-hybrid)
- [SEO and static pages](#seo-and-static-pages)
- [Project structure](#project-structure)
- [Commands](#commands)
- [Coordinate enrichment pipeline](#coordinate-enrichment-pipeline)

## Features

- **Interactive university map** with marker clustering, powered by Leaflet and OpenStreetMap tiles
- **Flexible search** across names, cities, countries, regions and domains, with typo tolerance and keyboard-navigable suggestions
- **Combined filters** with removable chips above the map
- **Heatmap view** showing relative concentration of institutions at the current zoom
- **Satellite and Hybrid layers** via MapTiler (optional)
- **Dataset statistics** generated from the university catalog
- **Light and dark mode** built with Tailwind CSS
- **Build-time HTML generation** for search-engine-friendly pages without replacing the Vue map

See [SEO-AUDIT.md](SEO-AUDIT.md) for the original routes, deployment/404 rules,
verification results, remaining performance work and Search Console/GA4 setup.

## Data sources

| Source | Used for |
| --- | --- |
| [Hipo University Domains List](https://github.com/Hipo/university-domains-list) | University names, countries and website domains (preserved verbatim) |
| [Wikidata](https://www.wikidata.org/) | Entity matching and coordinates (SPARQL and MediaWiki lookups) |
| [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/) | Historical fallback geocoding. The current enrichment command does not call this service. |
| [OpenStreetMap](https://www.openstreetmap.org/) | Map tiles |

## University profiles

Every source row has a page at `/universities/{country}/{slug}`. The production
build writes real HTML, schema, a sitemap and a small embedded profile payload.
Use `npm start` after building to test directory pagination and canonical URLs.
Historic `/university/{slug}` pages forward to the new paths. The old eligibility
rules now apply only to these aliases. Duplicate slugs use domain suffixes.
Country totals count listings, including aliases. The map and directory use the same profile paths. HIPO-only rows without a type
are available under Unclassified listings. The default map still filters to universities. Profile maps withhold uncertain matches and can have different
points when the old match identifies another institution.

Builds use the local datasets and require no API access. Run `npm run data:refresh`
from the repository root to refresh the data. The refresh needs Node.js 22.14+
and Python 3.9+ on PATH (or set `PYTHON` to the interpreter executable).
It fetches Hipo, enriches coordinates, updates institution types, refreshes
existing detailed profiles and bulk facts, imports Australian and US reports,
then updates the URL registry. The national reports target fixed releases.
Run `npm run build` and `npm test` after reviewing the data diff.

- `npm run data:refresh -- --dry-run` runs the jobs without publishing changes.
- `npm run data:refresh -- --offline --dry-run` uses existing global data and
  reruns the national imports from cached archives, updates slugs and validates
  profiles without network access. Omit `--dry-run` to publish those changes.
- `npm run data:refresh -- --osm` also queries Overpass for detailed profiles.

Jobs run serially in `.data-refresh/`. Failed jobs and validation errors leave
the previous datasets in place. If a run is interrupted, inspect that directory
and any `originals/` backups before removing it. Run only one writer at a time.
Source removals or changed identities require review before publication.
Individual commands below write directly to the working data.

`src/data/university_profiles.json` stores detailed records by canonical path.
Each entry retains the source identity key, fields, citations and media credits.
Use the targeted `profiles` command below to add a university to future refreshes.

| Command | Input and scope |
| --- | --- |
| `npm run profiles:bulk` | Wikidata SPARQL in groups of 150 for matched entities. Imports dated student headcounts, inception, English articles and ROR IDs. |
| `npm run profiles:types` | Wikidata labels for common institution types in the existing entity cache. |
| `npm run profiles:ipeds` | US NCES IPEDS 2023 fall enrolment, faculty ratios, instructional staff and directory. Requires Python 3. |
| `npm run profiles:au` | Australian Department of Education 2024 tables 2.5, 2.6, 2.10 and 2.12. Requires Python 3. |
| `npm run profiles -- /universities/canada/university-of-toronto --osm` | Detailed entity, rankings, English Wikipedia summary, credited Commons media, ROR location, OpenAlex research and optional Overpass results. |

With no paths, the detailed job processes up to ten candidates. Set
`PROFILE_OFFSET` and `PROFILE_LIMIT` to advance through the input. Use a path
with `=Q123` to propose a different ID. A name or alias, country and exact
website host must agree. Existing detailed identities are locked against
automatic replacement. Review the generated JSON diff before publishing.
Legacy entity caches have no retrieval dates. These remain unknown.

Response caches under `scripts/cache/profiles` are ignored by Git. JSON requests
are serial with a 60-day lifetime (30 days for OpenAlex). The national importers
reuse downloads for 180 days and target specific release schemas. Run only one
job at a time. Failed Wikidata batches can be retried with the same command.
Keep the generated data in `src/data`, including source URLs and media credits.
The detailed job uses Wikipedia text under CC BY-SA 4.0 and links each Commons
file to its own license. Map tiles and photographs still require connectivity.

For an official report, use the format in `src/data/universities_students.json`.
Match both entity and domain and retain the reporting period and measurement
notes. At equal reporting years official sources take precedence. Keep FTE,
headcount, residency and nationality definitions separate. The NCES faculty
ratio uses its own population and is never calculated from dashboard totals.

## Tech stack

- **Vue.js 3** and **Vue Router**
- **Vite**
- **Tailwind CSS** (light and dark mode)
- **Leaflet.js**, **Leaflet.markercluster** and **Leaflet.heat** with **OpenStreetMap** tiles

## Quick start

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Build before running the full test suite. The SEO tests read the generated pages in `dist/`. The final command serves that build locally.

```bash
npm run build
npm test
npm start
```

## Search, filters and data quality

Search accepts partial names, cities, countries, regions and domains. Exact country and city queries scope the results geographically. Name matching tolerates one edit or adjacent transposition per word of four or more characters. Use the arrow keys and Enter to select a suggestion. The Filters tab combines criteria, and the chips above the map remove them individually.

**Complete records** have a name, country, city, valid coordinates, a listed HTTP(S) website and a Wikidata ID. Website availability means a link was supplied, not that the site has been checked recently. Unmapped records stay in the directory.

Run `node --test tests/universityFilters.test.js` to check filtering with the bundled data.

## Heatmap: university density by region

The heatmap uses Leaflet.heat over the same OpenStreetMap tiles as the Standard layer. Each matching geocoded institution contributes one point. Colors show relative concentration at the current zoom, not a count per square kilometre. Interactive markers and clusters stay above the density overlay and use the same filters. No university data is sent to a heatmap service.

## Map layers: satellite and hybrid

Standard uses OpenStreetMap and works without a key. To enable Satellite and Hybrid, set `VITE_MAPTILER_KEY=your_browser_key` in the ignored project-root `.env.local` and restart Vite. For production, set the variable before building. Vite embeds this public key in the client bundle, so restrict it to your allowed origins in MapTiler Cloud.

The layer picker uses [MapTiler raster maps](https://docs.maptiler.com/cloud/api/maps/) with 256px tiles. Leaflet usage is metered by requests. The free plan includes 100,000 requests per month for noncommercial use. Check [current plans](https://www.maptiler.com/cloud/pricing/) before deploying commercially or at higher traffic. Keep the linked logo and credits visible per [MapTiler attribution guidance](https://docs.maptiler.com/guides/map-design/attribution/add-attribution/). Imagery errors return the map to Standard. Hover labels use local metadata only.

## SEO and static pages

Production SEO for [uni-map.dev](https://www.uni-map.dev/) uses build-time HTML generation without replacing the Vue map. See [SEO-AUDIT.md](SEO-AUDIT.md) for routes, eligibility, deployment and 404 rules, verification results, remaining performance work, and Search Console and GA4 setup.

After refreshing the data, run:

```bash
npm run seo:update-slugs
```

Then review and commit the URL registry.

## Project structure

- `src/data/universities.json`: original Hipo University Domains List records, preserved verbatim
- `src/data/universities_enriched.json`: enriched dataset extending each university with a validated `location` object
- `src/services/wikidataService.js`: Wikidata SPARQL and MediaWiki entity lookup helpers
- `src/services/universityService.js`: client-side dataset loading, verification state merging, and live statistics calculation
- `src/utils/coordinateValidator.js`: coordinate validation, WKT point parsing and location normalization
- `src/utils/universityMatcher.js`: domain, base-domain, and institution name similarity matching
- `scripts/data/fetch-hipo.js`: fetches the latest Hipo dataset from GitHub
- `scripts/data/enrich-universities.js`: enriches institutions using local caches and optional Wikidata requests
- `scripts/generate-social.ps1`: run `./scripts/generate-social.ps1` in Windows PowerShell to regenerate `public/social/unimap.png` from the enriched coordinates. This overwrites the tracked image. Review it before building.

### Cache ownership

Keep `scripts/cache/country-qids-cache.json` and `scripts/cache/wikidata-entities-cache.json` available for local profile generation. Enrichment also merges `wikidata-sparql-cache.json` with `wikidata-universities-cache.json` when available. Preserve these inputs across builds.

The enrichment job writes local diagnostics to `scripts/cache/data-quality-report.json` and `scripts/cache/enrich-checkpoint.json`. The ignored `scripts/cache/profiles/` directory holds API responses and national archives needed for offline national imports.

## Commands

```bash
# Refresh all data sources before rebuilding
npm run data:refresh

# Refresh raw Hipo dataset
npm run fetch-hipo

# Run coordinate enrichment pipeline (resumable via scripts/cache/)
npm run enrich

# Update SEO URL slugs after refreshing data
npm run seo:update-slugs
```

## Coordinate enrichment pipeline

Pass flags after `npm run enrich --`. Even offline enrichment writes the dataset and quality report.

- `--offline` or `--skip-network` uses local data. Setting `UNIMAP_OFFLINE=1` has the same effect.
- `--refresh-wikidata` refreshes the Wikidata candidate cache when online.
- `--no-hydrate` skips fetching missing entity details.
- `--hydrate-limit=<N>` caps entity hydration. The default of zero leaves it uncapped.
- `--pretty` formats the enriched JSON for readability.

# Global University Explorer

Production SEO now uses build-time HTML generation without replacing the Vue map.
See [SEO-AUDIT.md](SEO-AUDIT.md) for the original routes, deployment/404 rules,
verification results, remaining performance work and Search Console/GA4 setup.
Run `npm run build`, `npm test`, then `npm start` to serve the production output.
Run `npm run seo:update-slugs` after refreshing data and review/commit the URL registry.

An interactive web platform for discovering universities and higher education institutions worldwide on an interactive OpenStreetMap map, powered by the open-source [Hipo University Domains List](https://github.com/Hipo/university-domains-list) and enriched with validated coordinates from **Wikidata** and **OpenStreetMap Nominatim**.

## University profiles

Every source row has a page at `/universities/{country}/{slug}`. The production
build writes real HTML, schema, a sitemap and a small embedded profile payload.
Use `npm start` after building to test directory pagination and canonical URLs.
Historic `/university/{slug}` pages forward to the new paths. The old eligibility
rules now apply only to these aliases. Duplicate slugs use domain suffixes.
Country totals count listings, including aliases. The global map keeps its
original data. Profile maps withhold uncertain matches and can have different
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

## Tech Stack

- **Vue.js 3** & **Vue Router**
- **Vite**
- **Tailwind CSS** (Light & Dark mode)
- **Leaflet.js** & **Leaflet.markercluster** with **OpenStreetMap** tiles
- **Chart.js** for live dataset statistics

## Discovery and density

Search accepts partial names, cities, countries, regions and domains. Exact country
and city queries scope the results geographically. Name matching tolerates one
edit or adjacent transposition per word of four or more characters. Use the
arrow keys and Enter to select a suggestion. The Filters tab combines criteria
and the chips above the map remove them individually.

Complete records have a name, country, city, valid coordinates, a listed HTTP(S)
website and a Wikidata ID. Website availability means a link was supplied, not
that the site has been checked recently. Unmapped records stay in the directory.

Heatmap uses Leaflet.heat over the same OpenStreetMap tiles as Standard. Each
matching geocoded institution contributes one point. Colors show relative
concentration at the current zoom, not a count per square kilometre. Interactive
markers and clusters stay above the density overlay and use the same filters.
No university data is sent to a heatmap service.

Run `node --test tests/universityFilters.test.js` to check filtering with the bundled data.

## Map layers

Standard uses OpenStreetMap and works without a key. To enable Satellite and Hybrid,
set `VITE_MAPTILER_KEY=your_browser_key` in the ignored project-root `.env.local`
and restart Vite. For production, set the variable before building. Vite embeds this
public key in the client bundle, so restrict it to your allowed origins in MapTiler Cloud.

The layer picker uses [MapTiler raster maps](https://docs.maptiler.com/cloud/api/maps/)
with 256px tiles. Leaflet usage is metered by requests. The free plan includes
100,000 requests per month for noncommercial use. Check [current plans](https://www.maptiler.com/cloud/pricing/)
before deploying commercially or at higher traffic. Keep the linked logo and credits
visible per [MapTiler attribution guidance](https://docs.maptiler.com/guides/map-design/attribution/add-attribution/).
Imagery errors return the map to Standard. Hover labels use local metadata only.

## Project Structure

- `src/data/universities.json` – Original Hipo University Domains List records preserved verbatim
- `src/data/universities_enriched.json` – Enriched dataset extending each university with a validated `location` object
- `src/services/wikidataService.js` – Wikidata SPARQL & MediaWiki entity lookup helpers
- `src/services/geocodingService.js` – OpenStreetMap Nominatim lookup and educational-entity validation
- `src/services/universityService.js` – Client-side dataset loading, verification state merging, and live statistics calculation
- `src/utils/coordinateValidator.js` – Anti-centroid and coordinate sanity validation
- `src/utils/universityMatcher.js` – Domain, base-domain, and institution name similarity matching
- `scripts/data/fetch-hipo.js` – Fetches the latest Hipo dataset from GitHub
- `scripts/data/enrich-universities.js` – Resumable, disk-cached multi-stage coordinate enrichment script

## Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Refresh all data sources before rebuilding
npm run data:refresh

# Refresh raw Hipo dataset
npm run fetch-hipo

# Run coordinate enrichment pipeline (resumable via scripts/cache/)
npm run enrich
```

### Enrichment Options

`scripts/data/enrich-universities.js` supports optional flags:
- `--search-limit=<N>` – Maximum uncached records to query via Wikidata `wbsearchentities` (default: `2500`)
- `--nominatim-limit=<N>` – Maximum uncached live Nominatim requests per run, rate-limited at >1.1s/request (default: `120`)
- `--skip-wikidata-search` / `--skip-nominatim` – Skip individual fallback stages

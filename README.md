# Uni-Map: Interactive World Map of Universities

**[Uni-Map](https://uni-map.dev/)** is an open-source web app for finding universities and higher education institutions anywhere in the world on an interactive map. Search by university name, city, country, region or website domain, filter the results, and switch between standard, satellite and heatmap views.

It is built with Vue 3, Vite, Leaflet and OpenStreetMap, and uses the open [Hipo University Domains List](https://github.com/Hipo/university-domains-list) enriched with validated coordinates from **Wikidata** and **OpenStreetMap Nominatim**.

**Live site: [uni-map.dev](https://uni-map.dev/)**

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
- **Live dataset statistics** charted with Chart.js
- **Light and dark mode** built with Tailwind CSS
- **Build-time HTML generation** for search-engine-friendly pages without replacing the Vue map

## Data sources

| Source | Used for |
| --- | --- |
| [Hipo University Domains List](https://github.com/Hipo/university-domains-list) | University names, countries and website domains (preserved verbatim) |
| [Wikidata](https://www.wikidata.org/) | Entity matching and coordinates (SPARQL and MediaWiki lookups) |
| [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/) | Fallback geocoding with educational-entity validation |
| [OpenStreetMap](https://www.openstreetmap.org/) | Map tiles |

Coordinates pass anti-centroid and sanity checks before they appear on the map.

## Tech stack

- **Vue.js 3** and **Vue Router**
- **Vite**
- **Tailwind CSS** (light and dark mode)
- **Leaflet.js**, **Leaflet.markercluster** and **Leaflet.heat** with **OpenStreetMap** tiles
- **Chart.js** for live dataset statistics

## Quick start

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

To serve the production output:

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

Production SEO for [uni-map.dev](https://uni-map.dev/) uses build-time HTML generation without replacing the Vue map. See [SEO-AUDIT.md](SEO-AUDIT.md) for routes, eligibility, deployment and 404 rules, verification results, remaining performance work, and Search Console and GA4 setup.

After refreshing the data, run:

```bash
npm run seo:update-slugs
```

Then review and commit the URL registry.

## Project structure

- `src/data/universities.json`: original Hipo University Domains List records, preserved verbatim
- `src/data/universities_enriched.json`: enriched dataset extending each university with a validated `location` object
- `src/services/wikidataService.js`: Wikidata SPARQL and MediaWiki entity lookup helpers
- `src/services/geocodingService.js`: OpenStreetMap Nominatim lookup and educational-entity validation
- `src/services/universityService.js`: client-side dataset loading, verification state merging, and live statistics calculation
- `src/utils/coordinateValidator.js`: anti-centroid and coordinate sanity validation
- `src/utils/universityMatcher.js`: domain, base-domain, and institution name similarity matching
- `scripts/fetch-hipo.js`: fetches the latest Hipo dataset from GitHub
- `scripts/enrich-universities.js`: resumable, disk-cached multi-stage coordinate enrichment script

## Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Refresh raw Hipo dataset
npm run fetch-hipo

# Run coordinate enrichment pipeline (resumable via scripts/cache/)
npm run enrich

# Update SEO URL slugs after refreshing data
npm run seo:update-slugs
```

## Coordinate enrichment pipeline

`scripts/enrich-universities.js` supports optional flags:

- `--search-limit=<N>`: maximum uncached records to query via Wikidata `wbsearchentities` (default: `2500`)
- `--nominatim-limit=<N>`: maximum uncached live Nominatim requests per run, rate-limited at more than 1.1s per request (default: `120`)
- `--skip-wikidata-search` / `--skip-nominatim`: skip individual fallback stages

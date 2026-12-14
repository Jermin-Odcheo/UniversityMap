# Global University Explorer

An interactive web platform for discovering universities and higher education institutions worldwide on an interactive OpenStreetMap map, powered by the open-source [Hipo University Domains List](https://github.com/Hipo/university-domains-list) and enriched with validated coordinates from **Wikidata** and **OpenStreetMap Nominatim**.

## Tech Stack

- **Vue.js 3** & **Vue Router**
- **Vite**
- **Tailwind CSS** (Light & Dark mode)
- **Leaflet.js** & **Leaflet.markercluster** with **OpenStreetMap** tiles
- **Chart.js** for live dataset statistics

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
- `scripts/fetch-hipo.js` – Fetches the latest Hipo dataset from GitHub
- `scripts/enrich-universities.js` – Resumable, disk-cached multi-stage coordinate enrichment script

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
```

### Enrichment Options

`scripts/enrich-universities.js` supports optional flags:
- `--search-limit=<N>` – Maximum uncached records to query via Wikidata `wbsearchentities` (default: `2500`)
- `--nominatim-limit=<N>` – Maximum uncached live Nominatim requests per run, rate-limited at >1.1s/request (default: `120`)
- `--skip-wikidata-search` / `--skip-nominatim` – Skip individual fallback stages

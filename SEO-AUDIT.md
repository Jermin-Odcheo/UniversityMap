# UniMap SEO audit and implementation

Production origin: **https://uni-map.dev**. This is a repository/build audit, not a live deployment certification. The public URL could not be retrieved by the research tool. No changes were deployed.

Homepage layout update: the interactive map is now the first screen and starts loading immediately. A short crawlable introduction and continent links follow below the map. The longer distribution explanation, country comparisons and data-source information live in `/universities`, accessible from the map navbar’s University Directory link. Directory and profile maps continue to load on approach.

Navigation fix: `/universities` now uses a dedicated Vue DirectoryView rather than MapView. It reuses generated directory HTML in production and renders the shared directory content in development or when a host falls back to the application shell. The directory index contains no map and does not load map data when its static HTML is available. Country, continent and institution pages retain their scoped maps. This fixes the two navbar links resolving to the same map view. A Vite/Vue server-rendering check confirmed distinct route resolution, directory headings/country links and navigation without map markup or the map dataset-loading screen. Native browser preview connections to both localhost and 127.0.0.1 timed out, so visual click-through verification remains unconfirmed.

## Architecture and original findings

UniMap uses Vue 3, Vue Router history routing, Vite and Tailwind. The only route was `/`. There was no SSR or static generation, and the HTML contained an empty app container, a generic title, and no description, canonical, structured data, social metadata, robots.txt or sitemap. University data was imported on mount; important content depended on JavaScript and dataset loading. Leaflet was part of the eager application graph. Google Fonts added external rendering dependencies.

The enriched HIPO dataset contains 10,278 source records. Coordinates, cities and Wikidata IDs have varying availability and confidence. No bundled records are flagged manually verified. Shared Wikidata identities sometimes appear under different institution names, so blindly creating a profile for every record would publish questionable identities and duplicates.

Existing uncommitted map, search, filtering, heatmap and style work was retained.

## Implemented pages and crawlability

`npm run build` runs Vite followed by `scripts/build-seo.js`. It generates real HTML for all visitors, independent of JavaScript and map rendering. The static article remains visible when Vue mounts the existing application in its separate container. Country/profile navigation uses normal anchors and full document navigation so HTML, metadata and map scope stay in sync.

Current build: **552 canonical URLs**, including:

- `/`: the map first, the requested homepage title and description, followed by a short introduction, H1 and continent links below the map.
- `/universities`: country and continent directory.
- `/universities/{continent}`: six regions with country breakdowns, dataset counts and a scoped map.
- `/universities/{country}`: 154 country/territory directories, with counts, mapped coverage, city-label coverage, listings, official websites and available profile links.
- `/universities/{country}/page/{n}`: listings capped at 60 institutions per page, crawlable page navigation, unique metadata and self-canonicals. These pages appear in the sitemap.
- `/university/{name-country-wikidata-id}`: 292 eligible profiles, with city, country, coordinates, listed official website, Wikidata link, source/confidence statement, country navigation and coordinate-based suggestions.
- `404.html`: helpful noindex error document, excluded from the sitemap.

Country directories require at least two distinct dataset institutions and one valid mapped location. University profiles require a listed HTTP(S) website, known city, valid coordinates, a Wikidata ID and either manual verification or a high-confidence `domain+name` / `base-domain+name` match. Uncertain/manual-review records, domain-only/name-only matches and conflicting Wikidata names are withheld from profiles. They can still appear in directory listings. This conservative rule deliberately favors reliable information over page volume; it does not replace editorial verification.

Descriptions explain recorded facts rather than inventing academic programs, accreditation, rankings, founding dates or institutional biographies. Counts describe dataset coverage, not comprehensive national statistics. Nearby suggestions use coordinate proximity within the country, not travel distance.

`src/data/university-seo-slugs.json` preserves readable URLs by Wikidata identity across name changes. After a data refresh, run `npm run seo:update-slugs`, review and commit the registry before building. Review removed/retired identities and configure specific permanent redirects when an institution is merged or its identity corrected; do not redirect every missing profile to the homepage.

## Metadata and structured data

Each generated indexable page has a unique title/description, absolute HTTPS canonical, `lang="en"`, English structured-data language, Open Graph title/description/URL/site name/locale, and Twitter large-card metadata. The shared 1200×630 PNG uses actual dataset coordinates and UniMap branding. Country/profile cards use their own title and description with that branded image. There are no translated pages, so no speculative hreflang declarations.

JSON-LD includes Organization, WebSite, WebPage and BreadcrumbList; country listing pages include ItemList; eligible profiles include CollegeOrUniversity, PostalAddress and GeoCoordinates with available facts. Official websites and Wikidata are linked without claiming independent verification.

The HTML strategy follows [Google’s JavaScript SEO guidance](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics). Institution properties were checked against [Schema.org CollegeOrUniversity](https://schema.org/CollegeOrUniversity). Automated tests parse all generated JSON-LD, but **Google Rich Results Test and Schema.org Validator have not been run against deployed pages**. These schema types do not imply a Google rich-result entitlement.

## Sitemap, HTTP and deployment

`dist/sitemap.xml` contains all 552 canonical indexable URLs, without query combinations, errors or fabricated modification dates. `dist/robots.txt` allows crawling (including JavaScript/CSS) and advertises the absolute sitemap. Query URLs remain crawlable so crawlers can see canonical/noindex signals rather than being blocked from them.

Deploy with:

```powershell
$env:SITE_URL = 'https://uni-map.dev'
npm run build
npm start
```

`SITE_URL` and `GOOGLE_SITE_VERIFICATION` are Node build environment variables; put them in the hosting build environment or PowerShell environment, not only a Vite `.env.local` file. `VITE_GA_MEASUREMENT_ID` is a Vite build variable. The default origin is the user-confirmed production URL.

The supplied Node server serves extensionless generated deep links as 200, missing resources/pages as 404, unsupported methods as 405, directory/index.html aliases with a single 301, and query variants with `X-Robots-Tag: noindex, follow`. Canonical URLs discard filter/tracking parameters; map query filters remain functional. Hashed assets receive long-lived caching; HTML, sitemap and robots revalidate. Use a reverse proxy/CDN for HTTPS and Brotli/gzip compression.

On another static host, serve `/universities/australia` from `/universities/australia/index.html`, normalize slash/index aliases, use a **real 404 response**, and apply the same query noindex header. Do not use a blanket SPA fallback to `/index.html`: it would return the homepage content and 200 status for invalid university URLs. Keep only one preferred HTTPS origin (redirect www/HTTP at the edge). Test the deployed hosting rules; Vite’s development/preview server is not the production HTTP contract. SEO pages are generated during production build, not by `npm run dev`.

## Performance and mobile

Vue app/map/router/data modules are deferred until the map container approaches the viewport. Country/profile text and links need no map, network API enrichment or JavaScript. The existing map UI, mobile drawer, filters, clustering and heatmap remain in place. The new article has responsive wrapping, headings and column layouts; the external font request was removed in favor of system fallbacks. The PNG is a small social asset and is not downloaded by the page itself. There are no new in-page content images to lazy-load or resize.

The initial JS bootstrap is approximately 3.2 kB (1.5 kB gzip); Vue runtime chunks are deferred with the application. The map chunk is approximately 249 kB (71 kB gzip); the enriched dataset is still **4.75 MB / 542 kB gzip**, fetched only when the map starts. This is a remaining performance cost, especially for mobile users. Splitting map data by geography or serving compact JSON is the next performance priority.

No Lighthouse, mobile browser rendering or field Core Web Vitals score is claimed. The browser preview could not connect to the local server; Node HTTP tests did connect successfully. Measure LCP, INP and CLS on the deployed HTTPS site on mobile and desktop. Lazy loading alone cannot establish a Core Web Vitals pass.

## Verification performed during the original audit

To check the current checkout, run `npm run build` followed by `npm test`.
The SEO tests read the generated files in `dist/` and start a temporary
loopback server. The filtering tests use the bundled university dataset.
The following results describe the original audit.

- Production Vite build and full static generation.
- All generated canonical URLs checked for unique titles/descriptions, one static H1, parseable JSON-LD, and correct canonical metadata.
- Every generated internal article link and referenced asset checked against generated output.
- Catalog eligibility, identity deduplication, order-independent URLs and rename preservation checked.
- Production HTTP integration tests for valid country deep links, missing pages, filter noindex headers and slash redirects.
- Existing university filtering tests retained and run.

External official website availability was not checked for every source record. A listed website is not a guarantee that it is still reachable or institution-controlled. The generated sharing PNG was visually inspected.

## Manual Search Console and Analytics setup

1. Deploy the generated build and production routing rules at `https://uni-map.dev`.
2. Add a Search Console domain property and verify with its real DNS TXT record. Alternatively use a URL-prefix property and set the real `GOOGLE_SITE_VERIFICATION` token in the build environment; rebuild. No token was invented.
3. Submit `https://uni-map.dev/sitemap.xml`. Inspect the homepage, a continent, a country, a paginated listing and a profile with URL Inspection. Confirm that initial HTML and Google’s selected canonical match expectations.
4. Upload/paste representative page HTML into [Schema.org Validator](https://validator.schema.org/) and run [Google Rich Results Test](https://search.google.com/test/rich-results) on deployed URLs. Record results and fix actual errors. Not every schema type is eligible for a rich result.
5. Create a GA4 web data stream. Set its real `VITE_GA_MEASUREMENT_ID` and rebuild. Connect your consent UI to `window.enableUniMapAnalytics()` once analytics is permitted, including restoring the saved preference after full-page navigation. Tracking remains disabled until that function is called; no consent UI or account access was assumed. Verify page_view events in DebugView/Realtime and test consent behavior.
6. Link GA4 and Search Console in their account settings. Use Search Console for search queries, impressions, clicks, indexing and landing-page performance; use GA4 for organic acquisition and engagement. Monitor Page Indexing, sitemap processing and Core Web Vitals after release.

## Recommended next work

1. Verify the deployment status rules, external validators and field performance before expanding the page set.
2. Review conflicting Wikidata identities and corroborate matches against institution-controlled sources. Publish richer profiles only where facts support them.
3. Split the map dataset by geography and measure the effect on mobile interaction and transfer sizes.
4. Add an external-link health check on a controlled schedule, with review rather than automatic removal.
5. Track sitemap coverage and retire/redirect corrected institution URLs deliberately after each data refresh.
6. Add curated geographical analysis with dated, reproducible dataset methods; expand genuine explanatory content rather than mass-producing repetitive articles.
7. Review Search Console impressions and landing-page queries before adjusting copy or expanding country coverage. Organic rankings are an outcome to measure, not guaranteed by implementation.


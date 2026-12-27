# UniMap SEO audit and implementation

**Scope** — Vue 3, Vue Router, Tailwind, Vite, the static generator, local datasets and the Node production server. The configured origin is [uni-map.dev](https://www.uni-map.dev/). The apex domain redirects to www on Vercel. The generator uses www for both configured forms of the production URL. Search performance, Google indexing and field Core Web Vitals require separate verification.

## Findings and changes

| Priority | Finding | Resolution and scope |
| --- | --- | --- |
| High | The client computed paths from 26,744 records. The generator used 32,669. This changed 391 name-collision paths. | Vite now imports the generator’s catalog. Search, markers and directory links use its paths. The extra 5,925 HIPO listings have an opt-in Unclassified filter. Default map filters remain unchanged. |
| High | Legacy profile pages relied on HTML refresh. Invalid deep links could mount the map or show two error headings. | The Node server uses 6,958 one-hop 301 mappings and preserves query strings. Vercel rewrites legacy URLs to api/legacy.js using the generated redirect table. Static refresh pages remain for other hosts. Error documents return 404 with noindex and no Vue route mounting. |
| High | Remote images and tiles could hold the entire page behind a loader. The directory fetched the map dataset before readers could browse. | The loader no longer waits for those remote resources. A 1.8-second fallback reveals static content if the bundle stalls. Directory search loads data on interaction. Profiles reserve map space and request Leaflet near the viewport. |
| High | A generic institution schema covered every source row. The homepage had a single-item breadcrumb. | WebPage links to its breadcrumb and, where applicable, its main entity. Only university-classified profiles with mapped points and nonhistorical country codes receive CollegeOrUniversity. No homepage breadcrumb. Organization and WebSite identify UniMap. ItemList describes country listings. Article, Product and LocalBusiness do not fit these templates. |
| High | Counts were described as deduplicated. The Russia directory included 20 records coded SU, some in other countries. | Statistics now count listings, explain coverage and give the mapped share. Historical SU records have a distinct label at their existing path. They are excluded from continental breakdowns. Current Russian Federation entries retain their own directory. |
| Medium | Many profiles repeated the name and place or a generic invitation. | Fallback overviews and descriptions use available location, domain and dated enrolment facts. Added Wikidata source links where the base identity is available, clearer static headings, contextual official links and a corrections link to About. No new contact details were inferred. |
| Medium | The map data chunk was large and the Node server sent it uncompressed. | Removed redundant fields in the client copy, yielded between enrichment batches and added negotiated gzip for JS, CSS and sitemap XML. Catalog size is about 15.93 MB uncompressed and 1.92 MB gzip. The earlier local chunk was 18.08 MB uncompressed. Transfer savings depend on the host. |
| Medium | Mobile and shared-image presentation needed checks. | Preserved the branded 1200 × 630 PNG, added Twitter image alt, preloaded available Wikimedia covers and sized logo boxes. Externally hosted originals keep their filenames and credits. No new image library. |
| Low | No machine-readable overview for readers of llms.txt. | Generated a short guide with canonical links and limitations. It is optional and has no assumed Google ranking benefit. |

## Crawl inventory and release checks

The production build generates **33,351 canonical URLs**. There are four top-level pages, six continent directories, 203 country, territory or historical directories, 469 additional listing pages and 32,669 profiles. The catalog has 26,337 listings with coordinates and 6,332 without. Counts describe the input snapshot. Automated matches can be wrong.

- The homepage, /universities, /statistics and /about use distinct titles and intent. Country listings paginate at 60 records, with self-canonicals and ordinary links to other pages. Profile paths use /universities/{country}/{slug}. Keep existing URL registries and review slug changes on refresh.
- The build writes /robots.txt, /sitemap.xml, /llms.txt, /seo-manifest.json, /redirects.json and /404.html. Robots allows crawling and points to the sitemap. Query combinations are outside the sitemap. The Node server retains noindex for query URLs. Review the handling of tracking parameters if campaign links become a major source of discovery.
- Run **npm run build**, **npm test**, then **node tests/directory-check.mjs** with Edge installed or BROWSER_PATH set. Run **npm start** for the production server. Use SITE_URL for a different HTTPS origin. Deploy the generated dist tree. On another host, configure equivalent 301 rules using redirects.json, real 404 responses, query handling, compression, cache headers and redirects to the HTTPS canonical host. Avoid a catch-all homepage rewrite.
- Local tests cover unique metadata, one static H1, sitemap membership, profile path parity, local links and assets, JSON-LD parsing and relationships, HTTP routing and filters. Browser checks block remote requests, so they do not verify tile availability, image delivery or external websites. Local schema checks do not establish rich-result eligibility.

The implementation follows [Google Search Essentials](https://developers.google.com/search/docs/essentials) for discoverable links and helpful content. The redirect and canonical strategy follows [Google’s canonicalization guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls). Breadcrumbs follow the [two-item minimum](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb).

## Verified locally

The production build, all 10 automated tests and the Edge browser smoke test passed. The generated-page scan covered all 33,351 canonical documents. The browser checked one H1 and horizontal overflow at 360 × 800 on the map, directory, country, profile, statistics and About templates. It exercised the campus map on scroll, blocked-bundle fallback, Perth search with the Australia filter, Europe and Netherlands map routes, and statistics charts. The sitemap measured 3,361,418 bytes before compression and 329,751 bytes with gzip.

Of 32,669 profiles, 14,722 link to a listed website. All 10,269 distinct website URLs parsed locally. This does not verify external HTTP status or ownership. Shared websites alone are insufficient evidence to merge records.

## Production checks

Vercel deployed the www build from main. The apex host, trailing slashes and index.html variants returned 308. A missing URL returned 404. The robots file referenced the www sitemap and all 33,351 unique sitemap URLs matched the build. Sampled HTML, JS, CSS and XML responses used Brotli. Live metadata and JSON-LD were checked on the homepage, About, Statistics, directory, Europe, Australia, page two and university profiles. Legacy redirects returned 301 but Vercel injected an extra slug query field. The redirect function now discards that route capture and has a regression check for each alias.

## Remaining work by priority

1. **High — Monitor production.** Check Search Console after release using the steps below. Monitor crawl errors, excluded pages, selected canonicals and duplicates. Sample both directory and profile URLs. No verified traffic, ranking or indexing change is available.
2. **High — Review sparse and overlapping records.** 154 profiles lack a website, a mapped point and an enriched description. Keep them accessible while checking current names, campus status, official domains and location against institutional sources. Review historical codes and conflicting identities manually. Merge only confirmed duplicates with a permanent redirect. Do not assume two campuses with the same name are identical.
3. **High — Measure mobile performance.** Compare LCP, INP and CLS by template using mobile field data when available. The map still downloads the catalog and builds a search index. Test geographic partitioning or worker-based indexing on low-end hardware. Measure server compression of HTML and third-party image and tile requests. Keep the existing layout space reserved.
4. **Medium — Trust and images.** Check external link status and ownership in batches. Validate the creator’s preferred contact channel. Review reporting years, data licenses and image rights before producing smaller local WebP or AVIF derivatives. The current dataset contains five cover images and three logos.
5. **Medium — Grow existing pages.** Use Search Console queries to validate the intent groups below before developing more content. Review impressions, clicks and click-through rate by template and country over comparable periods. Track changes in dataset coverage alongside traffic.
6. **Low — Sitemap growth.** The build guards against exceeding 50,000 entries. Split into a sitemap index and grouped files before reaching the limit.

## Search intent and content opportunities

These are topic groups derived from existing tools and fields. Search volumes and ranking potential have not been measured.

| Existing page | Search intent | Helpful next improvement |
| --- | --- | --- |
| Map | Find university locations or search by city | Explain map coverage and how to display institutions beyond the default filter. |
| Country and continent directories | Browse universities by country or region | Add a sourced city breakdown where coverage supports it. Link to the existing map filters. |
| Institution profile | Find an official website, campus location or student count | Verify the domain, add current institutional reports and label the reporting year. Avoid unsupported rankings and admissions claims. |
| Statistics | Compare mapped university listings by country | Retain a concise answer above the chart and add dated comparisons only when comparable snapshots exist. |
| About | Understand sources and correct records | Document a confirmed review process and refresh dates when available. |

## Manual Search Console and Analytics setup

1. Deploy the generated build and production routing rules at `https://www.uni-map.dev`.
2. Add a Search Console domain property and verify with its real DNS TXT record. Alternatively use a URL-prefix property and set the real `GOOGLE_SITE_VERIFICATION` token in the build environment; rebuild. No token was invented.
3. Submit `https://www.uni-map.dev/sitemap.xml`. Inspect the homepage, a continent, a country, a paginated listing and a profile with URL Inspection. Confirm that initial HTML and Google’s selected canonical match expectations.
4. Upload/paste representative page HTML into [Schema.org Validator](https://validator.schema.org/) and run [Google Rich Results Test](https://search.google.com/test/rich-results) on deployed URLs. Record results and fix actual errors. Not every schema type is eligible for a rich result.
5. Create a GA4 web data stream. Set its real `VITE_GA_MEASUREMENT_ID` and rebuild. Connect your consent UI to `window.enableUniMapAnalytics()` once analytics is permitted, including restoring the saved preference after full-page navigation. Tracking remains disabled until that function is called; no consent UI or account access was assumed. Verify page_view events in DebugView/Realtime and test consent behavior.
6. Link GA4 and Search Console in their account settings. Use Search Console for search queries, impressions, clicks, indexing and landing-page performance; use GA4 for organic acquisition and engagement. Monitor Page Indexing, sitemap processing and Core Web Vitals after release.

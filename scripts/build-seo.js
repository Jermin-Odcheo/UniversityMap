import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { buildCatalog, slugify, safeWebsite } from '../src/utils/seoCatalog.js';
import { isValidLatLng } from '../src/utils/coordinateValidator.js';

const origin = new URL(process.env.SITE_URL || 'https://uni-map.dev').origin;
if (!origin.startsWith('https://')) throw new Error('SITE_URL must use HTTPS');
const data = JSON.parse(await readFile('src/data/universities_enriched.json', 'utf8'));
const slugRegistry = JSON.parse(await readFile('src/data/university-seo-slugs.json', 'utf8'));
const catalog = buildCatalog(data, slugRegistry);
const template = await readFile('dist/index.html', 'utf8');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link = (url, name) => `<a href="${esc(url)}">${esc(name)}</a>`;
const list = items => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
const urls = [];
const profileById = new Map(catalog.profiles.map(p => [p.location.wikidataId, p]));
const countryUrl = c => `/universities/${c.slug}`;
const profileUrl = p => `/university/${p.slug}`;
const sourceText = `<section><h2>About the university data</h2><p>University names and listed official websites come from the <a href="https://github.com/Hipo/university-domains-list">HIPO University Domains List</a>. Location matches use <a href="https://www.wikidata.org/">Wikidata</a> and OpenStreetMap. Counts describe this dataset, which includes universities and other higher education institutions; they are not a complete national census or a ranking. Automated location matches may contain errors. Check the institution’s official website before making decisions.</p></section>`;
const continentNames = ['Africa','Asia','Europe','North America','South America','Oceania'];
function breadcrumb(items) {
  return `<nav aria-label="Breadcrumb">${items.map(([path, name]) => link(path, name)).join(' / ')}</nav>`;
}
async function page(path, title, description, body, { crumbs = [['/', 'UniMap']], schema = [], context = {}, noindex = false } = {}) {
  const url = origin + path;
  const graph = [
    { '@type': 'Organization', '@id': origin + '/#organization', name: 'UniMap', url: origin },
    { '@type': 'WebSite', '@id': origin + '/#website', name: 'UniMap', url: origin, publisher: { '@id': origin + '/#organization' }, inLanguage: 'en' },
    { '@type': 'WebPage', '@id': url + '#webpage', url, name: title, description, inLanguage: 'en', isPartOf: { '@id': origin + '/#website' } },
    { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([p,n],i) => ({ '@type': 'ListItem', position: i+1, name:n, item: origin+p })) }, ...schema
  ];
  const head = `<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow'}"><link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="UniMap"><meta property="og:locale" content="en_US"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${origin}/social/unimap.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="UniMap global university locations map"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${origin}/social/unimap.png">
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':graph}).replace(/</g,'\\u003c')}</script>`;
  const verification = process.env.GOOGLE_SITE_VERIFICATION;
  const html = template.replace(/<title>.*?<\/title>/s, head + (verification ? `<meta name="google-site-verification" content="${esc(verification)}">` : ''))
    .replace('<!--seo-content-->', `<article id="seo-content" class="seo-content">${breadcrumb(crumbs)}${body}${sourceText}<p>${link('/', 'World university map')} · ${link('/universities', 'Universities by country and continent')} · <a href="#app">Open interactive map and filters</a></p></article><script id="unimap-context" type="application/json">${JSON.stringify(context).replace(/</g,'\\u003c')}</script>`);
  const file = path === '/' ? 'dist/index.html' : path === '/404' ? 'dist/404.html' : `dist${path}/index.html`;
  await mkdir(file.slice(0,file.lastIndexOf('/')), { recursive: true });
  await writeFile(file, html);
  if (!noindex) urls.push(url);
}
function distribution(countries) {
  return list(countries.map(c => `${link(countryUrl(c), c.name)} — ${c.records.length.toLocaleString('en')} listed institutions`));
}
const homeTitle = 'UniMap – Explore Universities Around the World on an Interactive Map';
await page('/', homeTitle, 'Discover universities around the world with UniMap. Explore global university locations through an interactive map, search by country or city, and visualize university distribution worldwide.', `<h1>Explore Universities Around the World</h1><p>UniMap is an interactive global university map for discovering higher education institutions worldwide. Search by university name, country or city, filter by continent, and explore locations on an OpenStreetMap map.</p><p><a href="#app">Explore the interactive university map</a> or browse the ${link('/universities','global university directory')}.</p><h2>Universities by continent</h2>${list(continentNames.map(n => link('/universities/'+slugify(n), n)))}<h2>Understanding global university distribution</h2><p>Switch between markers, clusters and the heatmap to explore where listed universities are concentrated. Each mapped institution contributes a point; heatmap colors show relative concentration at the current zoom, rather than universities per square kilometre. Institutions without coordinates remain searchable in the directory.</p><h2>Countries with the most listed institutions</h2>${distribution([...catalog.countries].sort((a,b)=>b.records.length-a.records.length).slice(0,8))}<p>Coverage varies by country and reflects the source dataset rather than the total number of universities worldwide.</p>`);
await page('/universities', 'Universities by Country and Continent | UniMap', `Browse ${catalog.countries.length} country directories in UniMap’s global university dataset. Explore institutions and their geographical distribution.`, `<h1>Explore Universities by Country and Continent</h1><p>Browse ${data.length.toLocaleString('en')} source records. Country directories group institution names, known cities and available university profiles. Duplicate Wikidata identities are consolidated within each country.</p><h2>Continents</h2>${list(continentNames.map(n => link('/universities/'+slugify(n),n)))}<h2>Country directory</h2>${distribution(catalog.countries)}`, {crumbs:[['/','UniMap'],['/universities','Directory']]} );
for (const name of continentNames) {
  const countries = catalog.countries.filter(c=>c.continent===name);
  await page('/universities/'+slugify(name), `Universities in ${name} – Interactive University Map | UniMap`, `Explore university locations in ${name}. Browse ${countries.length} country directories and compare the distribution of institutions in the UniMap dataset.`, `<h1>Universities in ${esc(name)}</h1><p>This directory covers ${countries.reduce((n,c)=>n+c.records.length,0).toLocaleString('en')} listed institutions across ${countries.length} country and territory directories in ${esc(name)}. Use the country breakdown to explore university locations and known cities.</p><h2>University distribution by country</h2>${distribution(countries)}<p>The interactive map below starts filtered to ${esc(name)}. Search by name or city and use clusters or the heatmap to explore the distribution of mapped records. Counts reflect dataset coverage, not higher education quality.</p>`, {context:{continent:name}, crumbs:[['/','UniMap'],['/universities','Directory'],['/universities/'+slugify(name),name]]});
}
for (const c of catalog.countries) {
  const records = [...c.records].sort((a,b)=>a.name.localeCompare(b.name));
  const mapped = records.filter(r=>isValidLatLng(r.location?.latitude,r.location?.longitude)).length;
  const cities = new Set(records.map(r=>r.location?.city).filter(Boolean));
  const pages = Math.ceil(records.length/60);
  for(let n=1;n<=pages;n++) {
    const path = countryUrl(c)+(n===1?'':`/page/${n}`);
    const slice = records.slice((n-1)*60,n*60);
    const items = slice.map(r=> { const p=profileById.get(r.location?.wikidataId); return `${p ? link(profileUrl(p),r.name) : esc(r.name)}${r.location?.city ? ' — '+esc(r.location.city):''}${safeWebsite(r) ? ' · '+link(safeWebsite(r),'Official website'):''}`; });
    const suffix = n===1?'':` – Page ${n}`;
    const crumbs = [['/','UniMap'],['/universities','Directory'],['/universities/'+slugify(c.continent),c.continent],[countryUrl(c),c.name]];
    if(n>1) crumbs.push([path,`Page ${n}`]);
    await page(path, `Universities in ${c.name}${suffix} – Interactive University Map | UniMap`, `Explore ${records.length} listed institutions in ${c.name} with UniMap. Browse university locations and official websites${n>1?`, page ${n} of ${pages}`:''}.`, `<h1>Universities in ${esc(c.name)}${suffix}</h1><p>Explore ${records.length} listed higher education institutions in ${esc(c.name)}, ${esc(c.continent)}. The dataset provides coordinates for ${mapped} institutions and city information covering ${cities.size} distinct city labels. Use the map below to search and filter by city, name or location availability.</p><h2>University listings${suffix}</h2>${list(items)}<nav aria-label="Listing pages">${Array.from({length:pages},(_,i)=> i+1===n?`<span aria-current="page">Page ${n}</span>`:link(countryUrl(c)+(i===0?'':`/page/${i+1}`),`Page ${i+1}`)).join(' · ')}</nav>`, {crumbs,context:{country:c.name},schema:[{'@type':'ItemList',itemListElement:slice.map((r,i)=>({'@type':'ListItem',position:(n-1)*60+i+1,name:r.name,...(profileById.has(r.location?.wikidataId)?{url:origin+profileUrl(profileById.get(r.location.wikidataId))}:{})}))}]});
  }
}
for (const p of catalog.profiles) {
  const l=p.location;
  const country=catalog.countries.find(c=>c.slug===slugify(p.normalizedCountry));
  const near=catalog.profiles.filter(q=>q!==p && q.alpha_two_code===p.alpha_two_code).map(q=>({q,d:(q.location.latitude-l.latitude)**2+(Math.cos(l.latitude*Math.PI/180)*(q.location.longitude-l.longitude))**2})).sort((a,b)=>a.d-b.d).slice(0,4);
  const description=`Find ${p.name} in ${l.city}, ${p.normalizedCountry}. Explore its mapped location, listed official website and other university profiles in the same country.`;
  await page(profileUrl(p), `${p.name}, ${p.normalizedCountry} – Location & Map | UniMap`, description, `<h1>${esc(p.name)}</h1><p>${esc(p.name)} is a higher education institution listed in the HIPO dataset in ${esc(l.city)}, ${esc(p.normalizedCountry)}. Its location was matched using ${esc(l.source || 'the enrichment dataset')}. This profile describes the available directory record; it does not assess accreditation or academic quality.</p><dl><dt>City</dt><dd>${esc(l.city)}</dd><dt>Country</dt><dd>${link(countryUrl(country),p.normalizedCountry)}</dd><dt>Coordinates</dt><dd>${l.latitude}, ${l.longitude}</dd><dt>Location confidence</dt><dd>${l.verified?'Manually verified':'High-confidence automated match; not manually verified'}</dd><dt>Official website</dt><dd>${link(safeWebsite(p),safeWebsite(p))}</dd><dt>Wikidata record</dt><dd>${link('https://www.wikidata.org/wiki/'+l.wikidataId,l.wikidataId)}</dd></dl><h2>Other mapped institutions nearby in this country</h2>${list(near.map(({q})=>link(profileUrl(q),q.name)+' — '+esc(q.location.city)))}<p>Suggestions use straight-line coordinate proximity within this country, not travel distance.</p>`, {context:{country:p.normalizedCountry,wikidataId:l.wikidataId},crumbs:[['/','UniMap'],['/universities','Directory'],[countryUrl(country),p.normalizedCountry],[profileUrl(p),p.name]],schema:[{'@type':'CollegeOrUniversity','@id':origin+profileUrl(p)+'#institution',name:p.name,url:safeWebsite(p),sameAs:['https://www.wikidata.org/wiki/'+l.wikidataId],address:{'@type':'PostalAddress',addressLocality:l.city,addressCountry:p.alpha_two_code},geo:{'@type':'GeoCoordinates',latitude:l.latitude,longitude:l.longitude}}]});
}
await page('/404','Page Not Found | UniMap','This UniMap page could not be found. Browse the global university directory.', '<h1>Page not found</h1><p>Explore the university directory to find a country or institution.</p>', {noindex:true});
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u=>`<url><loc>${esc(u)}</loc></url>`).join('')}</urlset>`);
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile('dist/seo-manifest.json', JSON.stringify({origin,pages:urls.length,countries:catalog.countries.length,profiles:catalog.profiles.length}));
console.log(`SEO: ${urls.length} canonical pages, ${catalog.countries.length} countries, ${catalog.profiles.length} profiles at ${origin}`);

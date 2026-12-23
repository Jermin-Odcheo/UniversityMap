import { gzipSync } from 'node:zlib';
import { records, loader } from './data/profile-data.js';
import { statisticsContent, statisticsTitle, statisticsDescription } from '../src/utils/statisticsContent.js';
import { aboutContent, aboutTitle, aboutDescription } from '../src/utils/aboutContent.js';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { buildCatalog, slugify, safeWebsite } from '../src/utils/seoCatalog.js';
import { isValidLatLng } from '../src/utils/coordinateValidator.js';
import { CONTINENTS as continentNames } from '../src/utils/continents.js';
import { homeContent, directoryContent, directoryDescription, directorySources, directoryTitle } from '../src/utils/directoryContent.js';

const configuredOrigin = new URL(process.env.SITE_URL || 'https://www.uni-map.dev').origin;
const origin = configuredOrigin === 'https://uni-map.dev' ? 'https://www.uni-map.dev' : configuredOrigin;
if (!origin.startsWith('https://')) throw new Error('SITE_URL must use HTTPS');
const data = records();
const loadProfile = loader();
const slugRegistry = JSON.parse(await readFile('src/data/university-seo-slugs.json', 'utf8'));
const catalog = buildCatalog(data, slugRegistry);
const template = await readFile('dist/index.html', 'utf8');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link = (url, name) => `<a href="${esc(url)}">${esc(name)}</a>`;
const list = items => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
const urls = [];

const countryUrl = c => `/universities/${c.slug}`;

const sourceText = directorySources;

function breadcrumb(items) {
  return `<nav aria-label="Breadcrumb">${items.map(([path, name]) => link(path, name)).join(' / ')}</nav>`;
}
async function page(path, title, description, body, { crumbs = [['/', 'UniMap']], schema = [], context = {}, profile, noindex = false } = {}) {
  const url = origin + path;
  const webPage = { '@type': 'WebPage', '@id': url + '#webpage', url, name: title, description, inLanguage: 'en', isPartOf: { '@id': origin + '/#website' } };
  const graph = [
    { '@type': 'Organization', '@id': origin + '/#organization', name: 'UniMap', url: origin },
    { '@type': 'WebSite', '@id': origin + '/#website', name: 'UniMap', url: origin, publisher: { '@id': origin + '/#organization' }, inLanguage: 'en' },
    webPage,
    ...(crumbs.length > 1 ? [{ '@type': 'BreadcrumbList', '@id': url+'#breadcrumb', itemListElement: crumbs.map(([p,n],i) => ({ '@type': 'ListItem', position: i+1, name:n, item: origin+p })) }] : []), ...schema
  ];
  if (crumbs.length > 1) webPage.breadcrumb = { '@id': url+'#breadcrumb' };
  if (schema[0]?.['@id']) webPage.mainEntity = { '@id': schema[0]['@id'] };
  const head =
    `<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow'}"><link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="UniMap"><meta property="og:locale" content="en_US"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${origin}/social/unimap.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="UniMap global university locations map">
<meta name="twitter:image:alt" content="UniMap global university locations map"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${origin}/social/unimap.png">
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':graph}).replace(/</g,'\\u003c')}</script>`;
  const verification = process.env.GOOGLE_SITE_VERIFICATION;
  const isHomepage = path === '/';
  const isStatistics = path === '/statistics';
  const isAbout = path === '/about';
  const article = `<article id="seo-content" class="seo-content">${isHomepage ? '' : breadcrumb(crumbs)}${body}${isHomepage || isAbout ? '' : sourceText}<p>${link('/', 'World university map')} · ${link('/universities', 'Universities by country and continent')}${isStatistics ? '' : ' · ' + link('/statistics', 'World university statistics')}${isAbout ? '' : ' · ' + link('/about', 'About UniMap')}${isHomepage || isStatistics || isAbout || path === '/universities' || profile || noindex ? '' : ' · <a href="#app">Open interactive map and filters</a>'}</p></article>`;
  const payload = profile ? `<script id="profile-data" type="application/json">${JSON.stringify(profile).replace(/</g,'\\u003c')}</script>` : '';
  const cover = profile?.fields.cover?.value;
  const preload = cover?.startsWith('https://upload.wikimedia.org/') ? '<link rel="preload" as="image" fetchpriority="high" href="'+esc(cover)+'">' : '';
  let html = template.replace(/<title>.*?<\/title>/s, () => head + preload + (verification ? `<meta name="google-site-verification" content="${esc(verification)}">` : ''))
    .replace('<!--seo-content-->', () => `${payload}${isHomepage ? '' : article}<script id="unimap-context" type="application/json">${JSON.stringify(context).replace(/</g,'\\u003c')}</script>`)
    .replace('<!--seo-after-map-->', isHomepage ? article : '');
  // Unknown paths must never mount a valid map route or a second error heading.
  if (noindex) html = html.replace(/<script type="module"[^>]*><\/script>/g, '').replace(/<div id="page-loader"[^]*?<\/div>/, '').replace(/<div id="app"[^]*?<\/div>/, '');
  const file = path === '/' ? 'dist/index.html' : path === '/404' ? 'dist/404.html' : `dist${path}/index.html`;
  await mkdir(file.slice(0,file.lastIndexOf('/')), { recursive: true });
  await writeFile(file, html);
  if (!noindex) urls.push(url);
  if (urls.length > 50000) throw new Error("Split the sitemap before publishing more than 50,000 URLs");
}
function distribution(countries) {
  return list(countries.map(c => `${link(countryUrl(c), c.name)} — ${c.records.length.toLocaleString('en')} listed institutions`));
}
const homeTitle = template.match(/<title>(.*?)<\/title>/)[1];
await page('/', homeTitle,
  'Find universities around the world with UniMap’s interactive university map. Search by name or city, browse by country or continent, and explore the heatmap.',
  homeContent(catalog));
await page('/statistics', statisticsTitle, statisticsDescription, statisticsContent(catalog), {
  crumbs: [['/', 'UniMap'], ['/statistics', 'Statistics']]
});
await page('/about', aboutTitle, aboutDescription, aboutContent, {
  crumbs: [['/', 'UniMap'], ['/about', 'About']]
});
await page('/universities', directoryTitle, directoryDescription(catalog.countries.length), directoryContent(catalog, data.length), {crumbs:[['/','UniMap'],['/universities','Directory']]} );
for (const name of continentNames) {
  const countries = catalog.countries.filter(c=>c.continent===name);
  await page('/universities/'+slugify(name), `Universities in ${name} – Map and Country Directory | UniMap`, `Explore university locations in ${name}. Browse ${countries.length} country directories and compare the distribution of institutions in the UniMap dataset.`, `<h1>Universities in ${esc(name)}</h1><p>This directory covers ${countries.reduce((n,c)=>n+c.records.length,0).toLocaleString('en')} listed institutions across ${countries.length} country and territory directories in ${esc(name)}. Use the country breakdown to explore university locations and known cities.</p><h2>University distribution by country</h2>${distribution(countries)}<p>${link("#app", "Open the interactive university map")} for ${esc(name)}. The map starts filtered to ${esc(name)}. Search by name or city and use clusters or the heatmap to explore the distribution of mapped records. Counts reflect dataset coverage, not higher education quality.</p>`, {context:{continent:name}, crumbs:[['/','UniMap'],['/universities','Directory'],['/universities/'+slugify(name),name]]});
}
for (const c of catalog.countries) {
  const records = [...c.records].sort((a,b)=>a.name.localeCompare(b.name));
  const mapped = records.filter(r=>isValidLatLng(r.location?.latitude,r.location?.longitude)).length;
  const cities = new Set(records.map(r=>r.location?.city).filter(Boolean));
  const pages = Math.ceil(records.length/60);
  for(let n=1;n<=pages;n++) {
    const path = countryUrl(c)+(n===1?'':`/page/${n}`);
    const slice = records.slice((n-1)*60,n*60);
    const items = slice.map(r=> { return `${link(r.path,r.name)}${r.location?.city ? ' — '+esc(r.location.city):''}${safeWebsite(r) ? ' · '+link(safeWebsite(r),'Official website'):''}`; });
    const suffix = n===1?'':` – Page ${n}`;
    const crumbs = [['/','UniMap'],['/universities','Directory']];
    if (continentNames.includes(c.continent)) crumbs.push(['/universities/'+slugify(c.continent),c.continent]);
    crumbs.push([countryUrl(c),c.name]);
    if(n>1) crumbs.push([path,`Page ${n}`]);
    await page(path, `Universities in ${c.name}${suffix} – Map and Directory | UniMap`, `Browse ${records.length} listings in ${c.name}, including ${mapped} with map coordinates. Find university profiles and available websites${n>1?`, page ${n} of ${pages}`:''}.`, `<h1>Universities in ${esc(c.name)}${suffix}</h1><p>Explore ${records.length} listed higher education institutions in ${esc(c.name)}${c.continent === 'Unknown' ? '' : ', '+esc(c.continent)}. Of these listings, ${mapped} have coordinates. The directory includes ${cities.size} distinct city labels. ${link("#app", "Open the university map for "+c.name)} to search and filter by city, name or location availability.</p><h2>University listings${suffix}</h2>${list(items)}<nav aria-label="Listing pages">${Array.from({length:pages},(_,i)=> i+1===n?`<span aria-current="page">Page ${n}</span>`:link(countryUrl(c)+(i===0?'':`/page/${i+1}`),`Page ${i+1}`)).join(' · ')}</nav>`, {crumbs,context:{country:c.name},schema:[{'@type':'ItemList',itemListElement:slice.map((r,i)=>({'@type':'ListItem',position:(n-1)*60+i+1,name:r.name,url:origin+r.path}))}]});
  }
}
async function profilePage(record) {
  const p = loadProfile(record);
  const { fields, points, path, name, country, website } = p;
  const countryPath = path.slice(0,path.lastIndexOf('/'));
  const links = Object.values(fields).filter(f=>f.url).map(f=>link(f.url,f.source));
  if (p.domains.length) links.push(link('https://github.com/Hipo/university-domains-list','HIPO University Domains List'));
  const body = [
    `<h1>${esc(name)}</h1><p>${esc(p.place)}</p>`,
    '<h2>Overview</h2>',
    '<p>'+esc(fields.description?.value || p.summary)+'</p>',
    website && link(website,'Official website of '+name),
    fields.founded && `<p>Inception · ${esc(fields.founded.value)}</p>`,
    fields.students && `<p>Students · ${fields.students.value} (${fields.students.year}) · ${link(fields.students.url,fields.students.source)}</p>`,
    points.length && '<h2>Location and campuses</h2>',
    points.length ? list(points.map(pt=>esc([pt.name,pt.address,pt.latitude,pt.longitude].filter(v=>v!=null).join(', ')))) : '',
    links.length ? '<h2>Sources</h2>'+list([...new Set(links)]) : ''
  ].filter(Boolean).join('');
  const schema = record.institution_type === 'university' && !['DD','SU'].includes(record.alpha_two_code) && points.length ? [{
    '@type':'CollegeOrUniversity','@id':origin+path+'#institution',name,url:website || origin+path,
    address:{'@type':'PostalAddress',addressCountry:record.alpha_two_code,addressRegion:record['state-province'] || undefined,addressLocality:points[0]?.city || fields.city?.value},
    sameAs:[fields.wikidata?.url,fields.wikipedia?.url,fields.ror?.url].filter(Boolean),
    foundingDate:fields.founded?.value, description:fields.description?.value,
    geo:points.map(({latitude,longitude})=>({'@type':'GeoCoordinates',latitude,longitude}))
  }] : [];
  await page(path,p.title,p.description,body,{profile:p,schema,crumbs:[['/','UniMap'],['/universities','Directory'],[countryPath,country],[path,name]]});
}
// Bound simultaneous filesystem operations on large directories.
for (let i=0; i<data.length; i+=32) await Promise.all(data.slice(i,i+32).map(profilePage));
const redirects = {};
for (const {slug,path,name} of catalog.profiles) {
  redirects['/university/'+slug] = path;
  // On Vercel a static file would take precedence over the redirect function.
  if (process.env.VERCEL === '1') continue;
  const dir = 'dist/university/'+slug;
  await mkdir(dir,{recursive:true});
  await writeFile(dir+'/index.html', `<!doctype html><meta charset="utf-8"><title>${esc(name)}</title><link rel="canonical" href="${origin+path}"><meta http-equiv="refresh" content="0;url=${path}">${link(path,name)}`);
}
await writeFile('dist/redirects.json', JSON.stringify(redirects));
await writeFile('dist/llms.txt', `# UniMap

> Explore higher education listings by location. Records may overlap and automated matches can contain errors. Check current details with each institution.

## Explore
- [World university map](${origin}/)
- [University directory](${origin}/universities)
- [University statistics and coverage](${origin}/statistics)
- [Sources, creator and corrections](${origin}/about)
`);
await page('/404','Page Not Found | UniMap','This UniMap page could not be found. Browse the global university directory.', '<h1>Page not found</h1><p>Explore the university directory to find a country or institution.</p>', {noindex:true});
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u=>`<url><loc>${esc(u)}</loc></url>`).join('')}</urlset>`);
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile('dist/seo-manifest.json', JSON.stringify({origin,pages:urls.length,countries:catalog.countries.length,profiles:data.length}));
for (const file of ['sitemap.xml', ...(await readdir('dist/assets')).filter(f => /\.(js|css)$/.test(f)).map(f => 'assets/'+f)]) {
  const bytes = await readFile('dist/'+file);
  if (bytes.length > 1024) await writeFile('dist/'+file+'.gz', gzipSync(bytes));
}
console.log(`SEO: ${urls.length} canonical pages, ${catalog.countries.length} countries, ${data.length} profiles at ${origin}`);

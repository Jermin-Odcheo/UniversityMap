import { records, loader } from './data/profile-data.js';
import { statisticsContent, statisticsTitle, statisticsDescription } from '../src/utils/statisticsContent.js';
import { aboutContent, aboutTitle, aboutDescription } from '../src/utils/aboutContent.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { buildCatalog, slugify, safeWebsite } from '../src/utils/seoCatalog.js';
import { isValidLatLng } from '../src/utils/coordinateValidator.js';
import { CONTINENTS as continentNames } from '../src/utils/continents.js';
import { homeContent, directoryContent, directoryDescription, directorySources, directoryTitle } from '../src/utils/directoryContent.js';

const origin = new URL(process.env.SITE_URL || 'https://uni-map.dev').origin;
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
  const isHomepage = path === '/';
  const isStatistics = path === '/statistics';
  const isAbout = path === '/about';
  const article = `<article id="seo-content" class="seo-content">${isHomepage ? '' : breadcrumb(crumbs)}${body}${isHomepage || isAbout ? '' : sourceText}<p>${link('/', 'World university map')} · ${link('/universities', 'Universities by country and continent')}${isStatistics ? '' : ' · ' + link('/statistics', 'World university statistics')}${isAbout ? '' : ' · ' + link('/about', 'About UniMap')}${isHomepage || isStatistics || isAbout || path === '/universities' || profile || noindex ? '' : ' · <a href="#app">Open interactive map and filters</a>'}</p></article>`;
  const shell = isStatistics || isAbout || profile ? template.replace(/<div id="app">[\s\S]*?<\/noscript>\s*<\/div>/, '<div id="app"></div>') : template;
  const payload = profile ? `<script id="profile-data" type="application/json">${JSON.stringify(profile).replace(/</g,'\\u003c')}</script>` : '';
  const html = shell.replace(/<title>.*?<\/title>/s, () => head + (verification ? `<meta name="google-site-verification" content="${esc(verification)}">` : ''))
    .replace('<!--seo-content-->', () => `${payload}${isHomepage ? '' : article}<script id="unimap-context" type="application/json">${JSON.stringify(context).replace(/</g,'\\u003c')}</script>`)
    .replace('<!--seo-after-map-->', isHomepage ? article : '');
  const file = path === '/' ? 'dist/index.html' : path === '/404' ? 'dist/404.html' : `dist${path}/index.html`;
  await mkdir(file.slice(0,file.lastIndexOf('/')), { recursive: true });
  await writeFile(file, html);
  if (!noindex) urls.push(url);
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
  await page('/universities/'+slugify(name), `Universities in ${name} – Interactive University Map | UniMap`, `Explore university locations in ${name}. Browse ${countries.length} country directories and compare the distribution of institutions in the UniMap dataset.`, `<h1>Universities in ${esc(name)}</h1><p>This directory covers ${countries.reduce((n,c)=>n+c.records.length,0).toLocaleString('en')} listed institutions across ${countries.length} country and territory directories in ${esc(name)}. Use the country breakdown to explore university locations and known cities.</p><h2>University distribution by country</h2>${distribution(countries)}<p>${link("#app", "Open the interactive university map")} for ${esc(name)}. The map starts filtered to ${esc(name)}. Search by name or city and use clusters or the heatmap to explore the distribution of mapped records. Counts reflect dataset coverage, not higher education quality.</p>`, {context:{continent:name}, crumbs:[['/','UniMap'],['/universities','Directory'],['/universities/'+slugify(name),name]]});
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
    await page(path, `Universities in ${c.name}${suffix} – Interactive University Map | UniMap`, `Explore ${records.length} listed institutions in ${c.name} with UniMap. Browse university locations and official websites${n>1?`, page ${n} of ${pages}`:''}.`, `<h1>Universities in ${esc(c.name)}${suffix}</h1><p>Explore ${records.length} listed higher education institutions in ${esc(c.name)}, ${esc(c.continent)}. The dataset provides coordinates for ${mapped} institutions and city information covering ${cities.size} distinct city labels. ${link("#app", "Open the university map for "+c.name)} to search and filter by city, name or location availability.</p><h2>University listings${suffix}</h2>${list(items)}<nav aria-label="Listing pages">${Array.from({length:pages},(_,i)=> i+1===n?`<span aria-current="page">Page ${n}</span>`:link(countryUrl(c)+(i===0?'':`/page/${i+1}`),`Page ${i+1}`)).join(' · ')}</nav>`, {crumbs,context:{country:c.name},schema:[{'@type':'ItemList',itemListElement:slice.map((r,i)=>({'@type':'ListItem',position:(n-1)*60+i+1,name:r.name,url:origin+r.path}))}]});
  }
}
async function profilePage(record) {
  const p = loadProfile(record);
  const { fields, points, path, name, country, website } = p;
  const countryPath = path.slice(0,path.lastIndexOf('/'));
  const links = Object.values(fields).filter(f=>f.url).map(f=>link(f.url,f.source));
  const body = [
    `<h1>${esc(name)}</h1><p>${esc(p.place)}</p>`,
    fields.description && `<p>${esc(fields.description.value)}</p>`,
    website && link(website,'Official website'),
    fields.founded && `<p>Inception · ${esc(fields.founded.value)}</p>`,
    fields.students && `<p>Students · ${fields.students.value} (${fields.students.year}) · ${link(fields.students.url,fields.students.source)}</p>`,
    points.length ? list(points.map(pt=>esc([pt.name,pt.address,pt.latitude,pt.longitude].filter(v=>v!=null).join(', ')))) : '',
    links.length ? '<h2>Sources</h2>'+list([...new Set(links)]) : ''
  ].filter(Boolean).join('');
  const schema = [{
    '@type':'CollegeOrUniversity','@id':origin+path+'#institution',name,url:website || origin+path,
    address:{'@type':'PostalAddress',addressCountry:record.alpha_two_code,addressRegion:record['state-province'] || undefined,addressLocality:points[0]?.city || fields.city?.value},
    sameAs:[fields.wikidata?.url,fields.wikipedia?.url,fields.ror?.url].filter(Boolean),
    foundingDate:fields.founded?.value, description:fields.description?.value,
    geo:points.map(({latitude,longitude})=>({'@type':'GeoCoordinates',latitude,longitude}))
  }];
  await page(path,p.title,p.description,body,{profile:p,schema,crumbs:[['/','UniMap'],['/universities','Directory'],[countryPath,country],[path,name]]});
}
// Bound simultaneous filesystem operations on large directories.
for (let i=0; i<data.length; i+=32) await Promise.all(data.slice(i,i+32).map(profilePage));
for (const {slug,path,name} of catalog.profiles) {
  const dir = 'dist/university/'+slug;
  await mkdir(dir,{recursive:true});
  await writeFile(dir+'/index.html', `<!doctype html><meta charset="utf-8"><title>${esc(name)}</title><link rel="canonical" href="${origin+path}"><meta http-equiv="refresh" content="0;url=${path}">${link(path,name)}`);
}
await page('/404','Page Not Found | UniMap','This UniMap page could not be found. Browse the global university directory.', '<h1>Page not found</h1><p>Explore the university directory to find a country or institution.</p>', {noindex:true});
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u=>`<url><loc>${esc(u)}</loc></url>`).join('')}</urlset>`);
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile('dist/seo-manifest.json', JSON.stringify({origin,pages:urls.length,countries:catalog.countries.length,profiles:data.length}));
console.log(`SEO: ${urls.length} canonical pages, ${catalog.countries.length} countries, ${data.length} profiles at ${origin}`);

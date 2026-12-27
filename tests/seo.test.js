import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access, readdir } from 'node:fs/promises';
import { records } from '../scripts/data/profile-data.js';
import { buildCatalog } from '../src/utils/seoCatalog.js';
import { productionServer } from '../scripts/serve.js';

test('Vercel redirects omit route captures and keep visitor query parameters', async () => {
  const { default: legacy } = await import('../api/legacy.js');
  const aliases = JSON.parse(await readFile('dist/redirects.json', 'utf8'));
  for (const [from, target] of Object.entries(aliases)) {
    const slug = from.split('/').at(-1);
    legacy({ query: { legacySlug: slug, slug, ref: 'test' } }, {
      writeHead(status, headers) {
        assert.equal(status, 301);
        assert.equal(headers.Location, target+'?ref=test');
      },
      end() {}
    });
  }
});

test('legacy alias selection excludes uncertain matches and ignores dataset ordering', async () => {
  const raw = JSON.parse(await readFile('src/data/universities_enriched.json','utf8'));
  const a = buildCatalog(raw), b = buildCatalog([...raw].reverse());
  assert.equal(new Set(a.profiles.map(p=>p.wikidata_id || p.location.wikidataId)).size,a.profiles.length);
  assert.deepEqual(new Set(a.profiles.map(p=>p.slug)),new Set(b.profiles.map(p=>p.slug)));
  assert.ok(a.profiles.every(p=>p.location.status!=='uncertain' && !p.location.needsManualVerification));
  assert.ok(a.profiles.length > 0);
  const p = a.profiles[0];
  const renamed = {...p, name: 'A renamed university'};
  const withRegistry = buildCatalog([renamed], {[p.wikidata_id || p.location.wikidataId]:p.slug});
  assert.equal(withRegistry.profiles[0].slug,p.slug);
});
test('every client catalog entry opens its own generated profile', async () => {
  const asset = (await readdir('dist/assets')).find(name => name.includes('unimap-catalog') && name.endsWith('.js'));
  assert.ok(asset);
  const chunk = await import('../dist/assets/'+asset);
  const client = Object.values(chunk).find(Array.isArray);
  const expected = records();
  assert.equal(client.length, expected.length);
  assert.equal(new Set(client.map(row => row.path)).size, expected.length);
  const xml = await readFile('dist/sitemap.xml','utf8');
  const paths = new Set([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]).pathname));
  for (const [i,row] of client.entries()) {
    assert.equal(row.name, expected[i].name);
    assert.equal(row.path, expected[i].path);
    assert.ok(paths.has(row.path),row.path);
  }
});
test('built pages contain unique metadata, crawlable links, valid JSON-LD and canonical sitemap entries', async () => {
  const xml = await readFile('dist/sitemap.xml','utf8');
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  const png = await readFile('dist/social/unimap.png');
  assert.equal(png.readUInt32BE(16),1200);
  assert.equal(png.readUInt32BE(20),630);
  assert.ok(urls.length>100);
  assert.equal(new Set(urls).size,urls.length);
  const manifest = JSON.parse(await readFile('dist/seo-manifest.json', 'utf8'));
  assert.equal(urls.length, manifest.pages);
  const assets = new Set();
  const issues = new Map();
  function report(issue, path) {
    if (!issues.has(issue)) issues.set(issue, new Set());
    issues.get(issue).add(path);
  }
  const titles = new Set(), descriptions = new Set();
  const files = new Set(urls.map(u=>new URL(u).pathname));
  const canonicalUrls = new Set(urls);
  const redirects = JSON.parse(await readFile('dist/redirects.json','utf8'));
  for (const [from,to] of Object.entries(redirects)) {
    assert.ok(!files.has(from) && files.has(to), from);
  }
  assert.ok((await readFile('dist/robots.txt','utf8')).includes('Sitemap: '+manifest.origin+'/sitemap.xml'));
  assert.ok((await readFile('dist/llms.txt','utf8')).includes(manifest.origin+'/universities'));
  for (const url of urls) {
    const path = new URL(url).pathname;
    const html = await readFile(path==='/'?'dist/index.html':`dist${path}/index.html`,'utf8');
    assert.ok(html.includes(`rel="canonical" href="${url}"`),url);
    const title=html.match(/<title>(.*?)<\/title>/s)?.[1];
    const description=html.match(/name="description" content="(.*?)"/)?.[1];
    if (!title || titles.has(title)) report('Missing or duplicate title', path);
    if (!description || descriptions.has(description)) report('Missing or duplicate description', path);
    titles.add(title);
    descriptions.add(description);
    assert.equal((html.match(/<h1\b/g)||[]).length, 1, path);
    assert.ok(html.includes('type="application/ld+json"'), path);
    for (const m of html.matchAll(/type="application\/ld\+json">(.*?)<\/script>/gs)) {
      const graph = JSON.parse(m[1])['@graph'];
      const crumbs = graph.find(node => node['@type'] === 'BreadcrumbList');
      const page = graph.find(node => node['@type'] === 'WebPage');
      assert.equal(page.url, url);
      assert.equal(page.description.includes('undefined'), false, path);
      if (path !== '/') {
        assert.ok(crumbs?.itemListElement.length >= 2, path);
        assert.equal(page.breadcrumb['@id'], crumbs['@id']);
        assert.equal(crumbs.itemListElement.at(-1).item, url);
      } else assert.equal(crumbs, undefined);
      const institution = graph.find(node => node['@type'] === 'CollegeOrUniversity');
      if (institution) {
        assert.equal(page.mainEntity['@id'], institution['@id']);
        assert.ok(institution.geo.length && institution.geo.every(p => Math.abs(p.latitude)<=90 && Math.abs(p.longitude)<=180), path);
      }
      for (const { item } of crumbs?.itemListElement || []) {
        if (!canonicalUrls.has(item)) report(`Breadcrumb outside sitemap: ${item}`, path);
      }
    }
    assert.ok(html.includes('property="og:url" content="'+url+'"'), path);
    assert.ok(html.includes('name="robots" content="index, follow"'), path);
    for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)["?#]/g)) {
      if (m[1].startsWith('/assets/') || m[1]==='/favicon.svg') assets.add(m[1]);
      else if (!files.has(m[1])) report(`Link outside sitemap: ${m[1]}`, path);
    }
  }
  for (const asset of assets) await access('dist' + asset);
  for (const [issue, paths] of issues) {
    console.error(`${issue} on ${paths.size} pages. Examples: ${[...paths].slice(0, 3).join(', ')}`);
  }
  assert.equal(issues.size, 0, 'Generated page checks failed. See examples above.');
});
test('production HTTP preserves deep links, 404 status and query exclusion', async () => {
  const server=productionServer();
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try {
    const base=`http://127.0.0.1:${server.address().port}`;
    assert.equal((await fetch(base+'/universities/australia')).status,200);
    assert.equal((await fetch(base+'/does-not-exist')).status,404);
    const filtered=await fetch(base+'/?country=Australia');
    assert.equal(filtered.headers.get('x-robots-tag'),'noindex, follow');
    const slash=await fetch(base+'/universities/australia/',{redirect:'manual'});
    assert.equal(slash.status,301);
    assert.equal(slash.headers.get('location'),'/universities/australia');
    const [from,to] = Object.entries(JSON.parse(await readFile('dist/redirects.json','utf8')))[0];
    const old = await fetch(base+from+'/index.html?ref=test',{redirect:'manual'});
    assert.equal(old.status,301);
    assert.equal(old.headers.get('location'),to+'?ref=test');
    const missing = await fetch(base+'/universities/australia/nonexistent');
    assert.equal(missing.status,404);
    assert.doesNotMatch(await missing.text(), /<script type="module"/);
    const compressed = await fetch(base+'/sitemap.xml',{headers:{'Accept-Encoding':'gzip'}});
    assert.equal(compressed.headers.get('content-encoding'),'gzip');
    assert.match(await compressed.text(), /<urlset/);
    const plain = await fetch(base+'/sitemap.xml',{method:'HEAD',headers:{'Accept-Encoding':'gzip;q=0'}});
    assert.equal(plain.headers.get('content-encoding'),null);
  } finally { await new Promise(r=>server.close(r)); }
});

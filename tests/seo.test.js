import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { buildCatalog } from '@/utils/seoCatalog.js';
import { productionServer } from '../scripts/serve.js';

test('catalog excludes uncertain profiles, deduplicates institutions and ignores dataset ordering', async () => {
  const raw = JSON.parse(await readFile('src/data/universities_enriched.json','utf8'));
  const a = buildCatalog(raw), b = buildCatalog([...raw].reverse());
  assert.equal(new Set(a.profiles.map(p=>p.location.wikidataId)).size,a.profiles.length);
  assert.deepEqual(new Set(a.profiles.map(p=>p.slug)),new Set(b.profiles.map(p=>p.slug)));
  assert.ok(a.profiles.every(p=>p.location.status!=='uncertain' && !p.location.needsManualVerification));
  const p = a.profiles[0];
  const renamed = {...p, name: 'A renamed university'};
  const withRegistry = buildCatalog([renamed, {...renamed, name:'Other institution', location:{}}], {[p.location.wikidataId]:p.slug});
  assert.equal(withRegistry.profiles[0].slug,p.slug);
});
test('built pages contain unique metadata, crawlable links, valid JSON-LD and canonical sitemap entries', async () => {
  const xml = await readFile('dist/sitemap.xml','utf8');
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  const png = await readFile('dist/social/unimap.png');
  assert.equal(png.readUInt32BE(16),1200);
  assert.equal(png.readUInt32BE(20),630);
  assert.ok(urls.length>100);
  assert.equal(new Set(urls).size,urls.length);
  const titles = new Set(), descriptions = new Set();
  const files = new Set(urls.map(u=>new URL(u).pathname));
  for (const url of urls) {
    const path = new URL(url).pathname;
    const html = await readFile(path==='/'?'dist/index.html':`dist${path}/index.html`,'utf8');
    assert.ok(html.includes(`rel="canonical" href="${url}"`),url);
    const title=html.match(/<title>(.*?)<\/title>/s)?.[1];
    const description=html.match(/name="description" content="(.*?)"/)?.[1];
    assert.ok(title && !titles.has(title),`Duplicate title ${title}`); titles.add(title);
    assert.ok(description && !descriptions.has(description),`Duplicate description ${description}`); descriptions.add(description);
    assert.equal((html.match(/<h1>/g)||[]).length,1);
    for (const m of html.matchAll(/type="application\/ld\+json">(.*?)<\/script>/gs)) assert.ok(JSON.parse(m[1])['@graph']);
    for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
      if (m[1].startsWith('/assets/')) await access('dist'+m[1]);
      else assert.ok(files.has(m[1]),`Broken link ${m[1]} on ${path}`);
    }
  }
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
  } finally { await new Promise(r=>server.close(r)); }
});

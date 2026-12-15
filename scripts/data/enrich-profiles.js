import { writeFile, rename } from 'node:fs/promises';
import { cached, wikidata, wikidataLabels } from './profile-cache.js';
import { key, records, matches, profilesFile, detailedProfiles, read } from './profile-data.js';

const profiles = detailedProfiles();
const countries = read('scripts/cache/country-qids-cache.json');
const systems = { Q1790510:'QS World University Rankings', Q1318318:'Times Higher Education World University Rankings', Q478743:'ShanghaiRanking · ARWU' };
const value = statement => statement.mainsnak.datavalue?.value;
const qualifier = (s,p) => s.qualifiers?.[p]?.[0]?.datavalue?.value;
const yearOf = date => date?.precision >= 9 && Number(date.time.match(/^\+(\d+)-/)?.[1]);
const reference = s => s.references?.flatMap(r => r.snaks.P854 || []).map(v => v.datavalue?.value).find(url => /^https?:\/\//.test(url));
const unique = items => [...new Set(items.filter(Boolean))];
const clean = s => s?.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
const wiki = 'https://www.wikidata.org/wiki/';

async function enrich(r,id) {
  const response = await wikidata(id);
  const e = response?.data.entities[id];
  if (!e) return;
  const claims = p => (e.claims[p] || []).filter(s => s.rank !== 'deprecated' && value(s) != null);
  const current = p => claims(p).filter(s => !s.qualifiers?.P582);
  const ids = p => current(p).map(s => value(s).id);
  const altNames = (e.aliases?.en || []).map(a => a.value);
  if (!matches(r,{name:e.labels.en?.value,altNames,p17:ids('P17'),websites:current('P856').map(value)},countries)) {
    console.warn('Skipped identity mismatch',r.name,id);
    return;
  }
  const old = profiles[r.path] || {};
  if (old.key && (old.key !== key(r) || old.fields.wikidata.value !== id)) throw Error('Review conflicting identity: '+r.path);
  const fields = old.fields || {};
  function put(k,v,extra={}) {
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return;
    const prev = fields[k];
    if (prev?.verified || prev?.year > extra.year) return;
    fields[k] = {value:v,source:'Wikidata',url:wiki+id,retrieved:response.retrieved,verified:false,...extra};
  }
  put('wikidata',id);
  put('description',e.descriptions.en?.value);
  put('aliases',altNames.filter(n=>n!==r.name));
  put('official',unique(current('P1448').map(s=>value(s).text)));
  put('previous',unique(claims('P1448').filter(s=>s.qualifiers?.P582).map(s=>value(s).text)));
  put('acronym',unique(current('P1813').map(s=>value(s).text)));
  const inception = claims('P571').map(value).find(yearOf);
  if (inception) put('founded',inception.time.slice(1, inception.precision===11 ? 11 : inception.precision===10 ? 8 : 5));
  for (const s of claims('P2196')) {
    const year = yearOf(qualifier(s,'P585'));
    const n = Number(value(s).amount);
    if (!year || year > new Date().getFullYear() || !Number.isSafeInteger(n) || n < 0 || value(s).unit !== '1') continue;
    if (Object.keys(s.qualifiers||{}).some(k=>!['P585','P1012'].includes(k))) continue;
    put('students',n,{year,url:wiki+id+'#P2196',reference:reference(s)});
  }
  for (const s of claims('P1352')) {
    const system = systems[qualifier(s,'P459')?.id];
    const year = yearOf(qualifier(s,'P585'));
    const rank = Number(value(s).amount);
    if (system && year && Number.isInteger(rank) && rank>0 && !s.qualifiers?.P518)
      put('rank:'+system,rank,{year,url:wiki+id+'#P1352',reference:reference(s)});
  }
  const parts = ids('P527').slice(0,30);
  const coordinates = current('P625').filter(s=>value(s).globe?.endsWith('/Q2'));
  const labelIds = unique([...ids('P31'),...ids('P101'),...coordinates.map(s=>qualifier(s,'P518')?.id),...parts]).slice(0,50);
  if (labelIds.length) {
    const labels = await wikidataLabels(labelIds);
    const label = q => labels?.get(q)?.name;
    const types = unique(ids('P31').map(label));
    put('type',types.filter(n=>/university|college|school|institute/i.test(n)));
    put('ownership',types.find(n=>/^(public|private) (research )?university$/i.test(n))?.split(' ')[0]);
    put('disciplines',unique(ids('P101').map(label)));
    put('faculties',unique(parts.map(label)).filter(n=>!/secondary school/i.test(n) && /\b(faculty|school|department) of\b/i.test(n)));
    put('coordinates',coordinates.map(s=>({
      latitude:value(s).latitude,longitude:value(s).longitude,name:label(qualifier(s,'P518')?.id),source:'Wikidata',url:wiki+id+'#P625'
    })));
  }
  const title = e.sitelinks?.enwiki?.title;
  if (title) {
    const page = encodeURIComponent(title.replaceAll(' ','_'));
    const url = 'https://en.wikipedia.org/wiki/'+page;
    put('wikipedia',title,{url});
    const summary = await cached('https://en.wikipedia.org/api/rest_v1/page/summary/'+page);
    if (summary?.data.wikibase_item===id && summary.data.type==='standard')
      put('background',summary.data.extract,{source:'Wikipedia contributors',url,retrieved:summary.retrieved});
  }
  for (const [field,p,width] of [['cover','P18',1600],['logo','P154',320]]) {
    const name = current(p).map(value)[0];
    if (!name) continue;
    const image = await cached('https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth='+width+'&titles='+encodeURIComponent('File:'+name));
    const info = Object.values(image?.data.query?.pages || {})[0]?.imageinfo?.[0];
    const meta = info?.extmetadata;
    const artist = clean(meta?.Artist?.value);
    const license = meta?.LicenseShortName?.value;
    if (artist && /^(CC BY(-SA)? [0-9.]+|CC0|Public domain)$/.test(license) && /^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(info.thumburl))
      put(field,info.thumburl.split('?')[0],{source:'Wikimedia Commons',artist,license,licenseUrl:meta.LicenseUrl?.value,url:info.descriptionurl,retrieved:image.retrieved});
  }
  const ror = current('P6782').map(value)[0];
  if (/^0[a-z0-9]{8}$/.test(ror)) {
    const url = 'https://ror.org/'+ror;
    put('ror',ror,{url});
    const org = await cached('https://api.ror.org/v2/organizations/'+ror);
    if (org?.data.id===url && org.data.locations?.length===1 && org.data.locations[0].geonames_details?.country_code===r.alpha_two_code)
      put('city',org.data.locations[0].geonames_details.name,{source:'ROR',url,retrieved:org.retrieved});
    const alex = await cached('https://api.openalex.org/institutions/'+url,30);
    if (alex?.data.ror===url && alex.data.country_code===r.alpha_two_code) {
      const source = {source:'OpenAlex',url:alex.data.id,retrieved:alex.retrieved};
      put('topics',alex.data.topics?.slice(0,6).map(t=>t.display_name),source);
      put('works',alex.data.works_count,source);
      put('citations',alex.data.cited_by_count,source);
    }
  }
  if (process.argv.includes('--osm')) {
    const query = '[out:json][timeout:20];(nwr["amenity"="university"]["wikidata"="'+id+'"];nwr["amenity"="university"]["operator:wikidata"="'+id+'"];);out center 50;';
    const osm = await cached('https://overpass-api.de/api/interpreter?data='+encodeURIComponent(query));
    if (osm) put('osm',osm.data.elements.map(item=>{
      const t = item.tags;
      return {name:t.name,latitude:(item.center||item).lat,longitude:(item.center||item).lon,
        address:[t['addr:housenumber'],t['addr:street'],t['addr:city']].filter(Boolean).join(' '),
        source:'OpenStreetMap',url:'https://www.openstreetmap.org/'+item.type+'/'+item.id};
    }),{source:'OpenStreetMap contributors',url:'https://www.openstreetmap.org/copyright',retrieved:osm.retrieved});
  }
  profiles[r.path] = {key:key(r),fields};
  await writeFile(profilesFile+'.tmp',JSON.stringify(profiles,null,2)+'\n');
  await rename(profilesFile+'.tmp',profilesFile);
  console.log(r.name,Object.keys(fields).length,'fields');
}

const existing = process.argv.includes('--existing');
const args = process.argv.slice(2).filter(a=>!a.startsWith('--'));
const targets = new Map(args.map(a=>a.split('=')));
const rows = records().filter(r => {
  if (existing) return profiles[r.path];
  if (targets.size) return targets.has(r.path);
  return r.location?.wikidataId && !r.location.needsManualVerification;
});
const offset = existing ? 0 : Number(process.env.PROFILE_OFFSET || 0);
const limit = existing ? rows.length : Number(process.env.PROFILE_LIMIT || 10);
for (const r of rows.slice(offset,offset+limit)) {
  const id = targets.get(r.path) || profiles[r.path]?.fields.wikidata.value || r.location.wikidataId;
  if (/^Q\d+$/.test(id)) await enrich(r,id);
}

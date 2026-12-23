import { readFileSync, existsSync } from 'node:fs';
import { profilePaths } from '../../src/utils/profilePaths.js';
import { isValidLatLng } from '../../src/utils/coordinateValidator.js';
import { safeWebsite, slugify } from '../../src/utils/seoCatalog.js';
import { normalizeCountryName } from '../../src/utils/continents.js';

export const read = file => JSON.parse(readFileSync(file,'utf8'));
export const key = r => JSON.stringify([r.alpha_two_code,r.name,r.domains]);
export function records() {
  const rows = read('src/data/universities_enriched.json');
  const keys = new Set(rows.map(key));
  rows.push(...read('src/data/universities.json').filter(r => !keys.has(key(r))).map(r => ({...r,location:{}})));
  const paths = profilePaths(rows);
  const entries = rows.map((r,i) => ({...r,path:paths[i], normalizedCountry: normalizeCountryName(r.country,r.alpha_two_code)}));
  // Resolve shared names and domains before preview or build loads a single profile.
  const groups = new Map();
  for (const entry of entries) {
    const domain = entry.path.endsWith('/' + slugify(entry.name)) ? '' : entry.domains?.join(', ');
    entry.metadataLabel = domain ? entry.name + ' · ' + domain : entry.name;
    const group = JSON.stringify([entry.metadataLabel, entry.normalizedCountry]);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(entry);
  }
  for (const group of groups.values()) {
    if (group.length === 1) continue;
    const ids = group.map(r => r.wikidata_id || r.location?.wikidataId);
    for (const [i, entry] of group.entries()) {
      const id = ids[i];
      const unique = id && ids.indexOf(id) === ids.lastIndexOf(id);
      entry.metadataLabel += ' · ' + (unique ? id : entry.path.split('/').pop());
    }
  }
  return entries;
}

export const host = url => {
  try { return new URL(url).hostname.replace(/^www\./,''); } catch { return ''; }
};
export const normalize = name => name?.normalize('NFKC').toLowerCase().trim().replace(/^the /,'');
export function matches(r,e,countries) {
  return e?.p17?.includes(countries[r.alpha_two_code]) &&
    [e.name,...(e.altNames || [])].some(n => normalize(n) === normalize(r.name)) &&
    e.websites?.some(url => host(url) && [...(r.domains || []),...(r.web_pages || []).map(host)].includes(host(url)));
}
export const profilesFile = 'src/data/university_profiles.json';
export const detailedProfiles = () => read(profilesFile);
export function loader() {
  const profiles = detailedProfiles();
  const types = read('src/data/profile-types.json');
  const bulkFile = 'src/data/profile-facts.json';
  const bulk = existsSync(bulkFile) ? read(bulkFile) : {};
  const australia = read('src/data/australia.json');
  const ipeds = read('src/data/ipeds.json');
  const us = new Map(Object.entries(ipeds.institutions).map(([id,row])=>[row.name+'|'+row.domain,{...row,id}]));
  const reports = read('src/data/universities_students.json');
  const entities = read('scripts/cache/wikidata-entities-cache.json');
  const countries = read('scripts/cache/country-qids-cache.json');
  return r => {
    const stored = profiles[r.path] || {};
    const fields = stored.key === key(r) ? {...stored.fields} : {};
    const l = r.location || {};
    const entity = entities[l.wikidataId];
    if (!fields.wikidata && matches(r,entity,countries)) {
      const fact = value => ({value,source:'Wikidata',url:'https://www.wikidata.org/wiki/'+entity.qid,verified:false,retrieved:null});
      fields.wikidata = fact(entity.qid);
      const classifications = (entity.p31 || []).map(id=>types[id]).filter(Boolean);
      const labels = classifications.map(t=>t.name);
      if (labels.length) {
        fields.type = {...fact(labels),labelsRetrieved:classifications.map(t=>t.retrieved)};
        const ownership = labels.find(n=>/^(public|private) (research )?university$/i.test(n))?.split(' ')[0];
        if (ownership) fields.ownership = fact(ownership);
      }
      if (entity.description) fields.description = fact(entity.description);
      const names = entity.altNames?.filter(n => n !== r.name);
      if (names?.length) fields.aliases = fact(names);
    }
    for (const [k,fact] of Object.entries(bulk[fields.wikidata?.value] || {})) {
      if (!fields[k] || (!fields[k].verified && fact.year > fields[k].year)) fields[k] = fact;
    }
    if (r.alpha_two_code === 'US') {
      const domains = new Set([...(r.domains || []),...(r.web_pages || []).map(host)]);
      const institutions = [...domains].map(d=>us.get(r.name+'|'+d)).filter(Boolean);
      if (institutions.length === 1) {
        const row = institutions[0];
        const { year, retrieved } = ipeds;
        const url = 'https://nces.ed.gov/collegenavigator/?id='+row.id;
        const values = {city:row.city,highest:row.highest,ownership:row.ownership,...row.values};
        for (const [k,value] of Object.entries(values)) {
          if (value == null || fields[k]?.verified || fields[k]?.year > year) continue;
          const file = k==='instructional' ? 'S2023_IS' : k==='facultyRatio' ? 'EF2023D' : k in row.values ? 'EF2023A' : 'HD2023';
          fields[k] = { value,year,source:'NCES IPEDS',url,verified:false,retrieved:retrieved[file],
            reference:'https://nces.ed.gov/ipeds/datacenter/data/'+file+'.zip' };
        }
      }
    }
    const provider = australia.institutions[r.name];
    if (r.alpha_two_code === 'AU' && provider && provider.state === r['state-province'] &&
        provider.domains.some(domain=>r.domains.includes(domain))) {
      const {year,url,retrieved} = australia;
      for (const [k,value] of Object.entries(provider.values)) {
        if (fields[k]?.verified || fields[k]?.year > year) continue;
        fields[k] = {value,year,source:'Australian Department of Education',url,retrieved,verified:false};
      }
    }
    for (const report of reports) {
      if (!report.wikidata || report.wikidata !== fields.wikidata?.value || !r.domains.includes(report.domain)) continue;
      const {values,year,source,url,retrieved,note} = report;
      if (!Number.isInteger(year) || !source || !retrieved || !/^https?:\/\//.test(url)) continue;
      for (const [metric,value] of Object.entries(values)) {
        if (!Number.isFinite(value) || value < 0 || fields[metric]?.year > year) continue;
        fields[metric] = { value,year,source,url,retrieved,note,verified:true };
      }
    }
    const conflict = l.wikidataId && (fields.wikidata ? fields.wikidata.value !== l.wikidataId :
      entity && ![entity.name,...(entity.altNames || [])].some(n=>normalize(n)===normalize(r.name)) && !entity.websites?.some(url=>(r.web_pages || []).map(host).includes(host(url))));
    const location = l.verified || (!conflict && !l.needsManualVerification && l.status !== 'uncertain') ? l : {};
    const points = [];
    for (const point of [location,...(fields.coordinates?.value || []),...(location.campuses || []),...(fields.osm?.value || [])]) {
      const {latitude,longitude} = point;
      if (!isValidLatLng(latitude,longitude)) continue;
      // OSM relations can cover dispersed properties. Only use named campus features.
      if (point.source === 'OpenStreetMap') {
        if (!point.name || normalize(point.name) === normalize(r.name)) continue;
        const same = points.find(p=>normalize(p.name)===normalize(point.name) &&
          Math.abs(p.latitude-latitude)<0.01 && Math.abs(p.longitude-longitude)<0.01);
        if (same) {
          if (!same.address && point.address) {
            same.address = point.address;
            same.addressUrl = point.url;
          }
          continue;
        }
      }
      const existing = points.find(p => Math.abs(p.latitude-latitude)<0.00001 && Math.abs(p.longitude-longitude)<0.00001);
      if (existing) {
        if (point.name && !existing.verified) existing.name = point.name;
        continue;
      }
      points.push({latitude,longitude,name:point.name || point.campus,city:point.city,address:point.address,
        source:point.source || location.source,verified:!!point.verified,url:point.url});
    }
    // The old map pipeline synthesized names from a city or array position.
    for (const [i,point] of points.entries()) {
      if (!point.verified && point.source === 'Wikidata' &&
          (point.name === point.city+' Campus' || /^(Main Campus|Campus \d+)$/.test(point.name))) {
        point.name = points.length>1 ? 'Location '+(i+1) : undefined;
      }
    }
    const country = r.normalizedCountry;
    const place = [...new Set([location.city || fields.city?.value,r['state-province'],country].filter(Boolean))].join(', ');
    const label = r.metadataLabel || r.name;
    const website = safeWebsite(r);
    // Link the base dataset identity without importing unconfirmed entity facts.
    if (!fields.wikidata && /^Q\d+$/.test(r.wikidata_id) && !conflict) {
      fields.wikidata = { value:r.wikidata_id, source:'Wikidata', url:'https://www.wikidata.org/wiki/'+r.wikidata_id };
    }
    const summary = [
      points.length ? (points.length === 1 ? 'View the mapped location in ' : 'Explore '+points.length+' mapped locations in ') + place + '.'
        : 'UniMap lists this institution in ' + place + ' without a confirmed map location.',
      website ? 'Visit ' + host(website) + ' for current information.' : 'No official website is listed in this record.',
      fields.students && 'Reported enrolment in ' + fields.students.year + ' was ' + fields.students.value.toLocaleString('en') + '.'
    ].filter(Boolean).join(' ');
    const title = label + ' – ' + country + ' | UniMap';
    const description = label + ' in ' + place + '. ' + [
      fields.students && fields.students.value.toLocaleString('en') + ' students ('+fields.students.year+').',
      points.length && 'Explore the location on the map.',
      website && 'Find the listed website at '+host(website)+'.',
      !points.length && !website && 'Check the source record for location information.'
    ].filter(Boolean).join(' ');
    return {name:r.name,country,place,path:r.path,domains:r.domains || [],website,fields,points,title,description,summary};
  };
}

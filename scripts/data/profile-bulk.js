import { writeFile, rename, readFile } from 'node:fs/promises';
import { cached } from './profile-cache.js';
import { loader, records } from './profile-data.js';

const file = 'src/data/profile-facts.json';
const output = await readFile(file,'utf8').then(JSON.parse).catch(e => {
  if (e.code === 'ENOENT') return {};
  throw e;
});
const load = loader();
const ids = [...new Set(records().map(r => load(r).fields.wikidata?.value).filter(Boolean))].sort();
const limit = Number(process.env.PROFILE_LIMIT || ids.length);
let errors = 0;
for (let i=0; i<Math.min(limit,ids.length); i+=150) {
  const batch = ids.slice(i,Math.min(i+150,limit));
  const query = `SELECT ?item ?n ?date ?ref ?start ?precision ?ror ?page WHERE {
    VALUES ?item { ${batch.map(q=>'wd:'+q).join(' ')} }
    OPTIONAL {
      ?item p:P2196 ?claim.
      ?claim ps:P2196 ?n; pq:P585 ?date; wikibase:rank ?rank.
      FILTER(?rank != wikibase:DeprecatedRank)
      FILTER NOT EXISTS {
        ?claim ?q ?value. ?prop wikibase:qualifier ?q.
        FILTER(?q NOT IN (pq:P585, pq:P1012))
      }
      OPTIONAL { ?claim prov:wasDerivedFrom/pr:P854 ?ref }
    }
    OPTIONAL {
      ?item p:P571 ?founding. ?founding a wikibase:BestRank; psv:P571 ?time.
      ?time wikibase:timeValue ?start; wikibase:timePrecision ?precision
    }
    OPTIONAL { ?item wdt:P6782 ?ror }
    OPTIONAL { ?page schema:about ?item; schema:isPartOf <https://en.wikipedia.org/> }
  }`;
  const result = await cached('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(query));
  if (!result?.data.results?.bindings?.length) {
    if (++errors >= 2) break;
    continue;
  }
  for (const binding of result.data.results.bindings) {
    const {item,n,date,start,precision,ror,page,ref} = Object.fromEntries(Object.entries(binding).map(([k,v])=>[k,v.value]));
    const id = item.split('/').pop();
    if (!batch.includes(id)) continue;
    const facts = output[id] ||= {};
    const fact = value => ({value,retrieved:result.retrieved,verified:false,source:'Wikidata',url:'https://www.wikidata.org/wiki/'+id});
    if (precision>=9 && /^\d{4}-/.test(start) && !facts.founded?.verified) facts.founded=fact(start.slice(0,4));
    if (/^0[a-z0-9]{8}$/.test(ror) && !facts.ror?.verified) facts.ror={...fact(ror),url:'https://ror.org/'+ror};
    if (page?.startsWith('https://en.wikipedia.org/wiki/') && !facts.wikipedia?.verified)
      facts.wikipedia={...fact(decodeURIComponent(page.slice(30)).replaceAll('_',' ')),url:page};
    const year = Number(date?.slice(0,4));
    if (year && year<=new Date().getFullYear() && Number.isSafeInteger(+n) && +n>0 && !facts.students?.verified && !(facts.students?.year>=year)) {
      const students = fact(+n);
      students.url += '#P2196';
      if (/^https?:\/\//.test(ref)) students.reference=ref;
      facts.students={...students,year};
    }
  }
  await writeFile(file+'.tmp',JSON.stringify(output,null,2)+'\n');
  await rename(file+'.tmp',file);
  console.log(Object.keys(output).length,'Wikidata entities processed');
}
if (errors) process.exitCode=1;

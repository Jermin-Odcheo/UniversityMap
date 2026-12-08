import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractClaimCoordsWithQualifiers,
  extractClaimEntityIds,
  extractClaimStrings,
  fetchCountryQidMap,
  fetchWikidataEntitiesBatch,
  fetchWikidataInstitutionsByCountryQids,
  getEntityAllNames,
  getEntityPrimaryName,
  isEducationalWikidataEntity,
  searchWikidataEntities,
  sleep
} from '../src/services/wikidataService.js';
import { queryNominatimForUniversity } from '../src/services/geocodingService.js';
import { isValidLatLng, normalizeLocation } from '../src/utils/coordinateValidator.js';
import {
  extractHost,
  getRegisteredBaseDomain,
  getUniversityHosts,
  normalizeName,
  scoreCandidateMatch
} from '../src/utils/universityMatcher.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../src/data');
const CACHE_DIR = path.resolve(__dirname, 'cache');

const INPUT_PATH = path.join(DATA_DIR, 'universities.json');
const OVERRIDES_PATH = path.join(DATA_DIR, 'verified_overrides.json');
const OUTPUT_PATH = path.join(DATA_DIR, 'universities_enriched.json');

const COUNTRY_QID_CACHE_PATH = path.join(CACHE_DIR, 'country-qids-cache.json');
const WIKIDATA_SPARQL_CACHE_PATH = path.join(CACHE_DIR, 'wikidata-sparql-cache.json');
const WIKIDATA_ENTITIES_CACHE_PATH = path.join(CACHE_DIR, 'wikidata-entities-cache.json');
const WIKIDATA_SEARCH_CACHE_PATH = path.join(CACHE_DIR, 'wikidata-search-cache.json');
const NOMINATIM_CACHE_PATH = path.join(CACHE_DIR, 'nominatim-cache.json');

// Wikidata P31 classes that represent countries/states/provinces (not cities)
const ADMIN_REGION_QIDS = new Set([
  'Q6256',    // country
  'Q3624078', // sovereign state
  'Q10864048',// first-level administrative division
  'Q35657',   // U.S. state
  'Q11828004',// province of Canada
  'Q1221156', // state of Germany
  'Q5852411', // state of Australia
  'Q131596',  // prefecture of Japan
  'Q107390',  // federated state
  'Q82794',   // geographic region
  'Q1615742'  // province of China
]);

const CITY_QIDS = new Set([
  'Q515',     // city
  'Q1549591', // big city
  'Q3957',    // town
  'Q532',     // village
  'Q15284',   // municipality
  'Q1093829', // city in the United States
  'Q484170',  // commune of France
  'Q262166',  // municipality of Germany
  'Q702492',  // urban municipality of Canada
  'Q18511725',// city of Japan
  'Q7930989', // city/town
  'Q5119'     // capital city
]);

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    nominatimLimit: 120,
    wikidataSearchLimit: 2500,
    skipNominatim: false,
    skipWikidataSearch: false
  };
  for (const arg of args) {
    if (arg.startsWith('--nominatim-limit=')) {
      opts.nominatimLimit = Number.parseInt(arg.split('=')[1], 10) || 0;
    } else if (arg.startsWith('--search-limit=')) {
      opts.wikidataSearchLimit = Number.parseInt(arg.split('=')[1], 10) || 0;
    } else if (arg === '--skip-nominatim') {
      opts.skipNominatim = true;
    } else if (arg === '--skip-wikidata-search') {
      opts.skipWikidataSearch = true;
    }
  }
  return opts;
}

async function readJsonSafe(filePath, fallback) {
  try {
    const content = await fs.readFile(filePath, 'utf8');
    return JSON.parse(content);
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data), 'utf8');
  await fs.rename(tmpPath, filePath);
}

function buildRecordKey(uni) {
  return `${uni.alpha_two_code}::${uni.name}::${(uni.domains && uni.domains[0]) || ''}`;
}

async function batchFetchEntitiesWithCache(qids, cache) {
  const missing = [...new Set(qids)].filter((q) => q && !cache[q]);
  if (missing.length === 0) return;

  console.log(`Fetching ${missing.length} Wikidata entities in batches of 50...`);
  for (let i = 0; i < missing.length; i += 50) {
    const chunk = missing.slice(i, i + 50);
    try {
      const entities = await fetchWikidataEntitiesBatch(chunk);
      for (const qid of chunk) {
        const ent = entities[qid];
        if (!ent || ent.missing !== undefined) {
          cache[qid] = { missing: true };
          continue;
        }
        cache[qid] = {
          qid,
          name: getEntityPrimaryName(ent),
          altNames: getEntityAllNames(ent),
          description: ent.descriptions?.en?.value || '',
          p31: extractClaimEntityIds(ent.claims, 'P31'),
          p17: extractClaimEntityIds(ent.claims, 'P17'),
          p131: extractClaimEntityIds(ent.claims, 'P131'),
          p159: extractClaimEntityIds(ent.claims, 'P159'),
          websites: extractClaimStrings(ent.claims, 'P856'),
          addresses: extractClaimStrings(ent.claims, 'P6375'),
          coords: extractClaimCoordsWithQualifiers(ent.claims, 'P625'),
          isEdu: isEducationalWikidataEntity(ent)
        };
      }
      if ((i / 50) % 10 === 0 && i > 0) {
        await writeJson(WIKIDATA_ENTITIES_CACHE_PATH, cache);
        console.log(`  hydrated ${Math.min(i + 50, missing.length)} / ${missing.length} entities`);
      }
      await sleep(120);
    } catch (err) {
      console.warn(`  entity batch warning at ${i}: ${err.message}`);
      await sleep(1000);
    }
  }
  await writeJson(WIKIDATA_ENTITIES_CACHE_PATH, cache);
}

function pickCityFromEntity(uni, entity, entityCache) {
  const p131Ids = entity?.p131 || [];
  if (p131Ids.length === 0) return null;

  const stateNorm = normalizeName(uni['state-province'] || '');
  const countryNorm = normalizeName(uni.country || '');

  const candidates = p131Ids
    .map((id) => entityCache[id])
    .filter((e) => e && !e.missing && e.name);

  // Prefer entities explicitly tagged as city/town/municipality
  const explicitCity = candidates.find(
    (e) =>
      e.p31?.some((t) => CITY_QIDS.has(t)) &&
      normalizeName(e.name) !== stateNorm &&
      normalizeName(e.name) !== countryNorm
  );
  if (explicitCity) return explicitCity.name;

  // Otherwise first admin entity that isn't a country/state/province
  const nonState = candidates.find(
    (e) =>
      !e.p31?.some((t) => ADMIN_REGION_QIDS.has(t)) &&
      normalizeName(e.name) !== stateNorm &&
      normalizeName(e.name) !== countryNorm
  );
  if (nonState) return nonState.name;

  return null;
}

function buildWikidataLocation(uni, qid, matchResult, entityCache, sparqlRow = null) {
  const entity = entityCache[qid];
  let coords = entity?.coords?.length ? entity.coords : sparqlRow?.coords || [];

  // Fallback to headquarters P159 coordinates if item lacks direct P625
  if ((!coords || coords.length === 0) && entity?.p159?.length) {
    for (const hqQid of entity.p159) {
      const hq = entityCache[hqQid];
      if (hq?.coords?.length) {
        coords = hq.coords;
        break;
      }
    }
  }

  const validCoords = (coords || []).filter((c) => isValidLatLng(c.latitude, c.longitude));
  if (validCoords.length === 0) return null;

  const city = pickCityFromEntity(uni, entity, entityCache);
  const address = entity?.addresses?.[0] || null;

  let campuses;
  if (validCoords.length > 1) {
    campuses = validCoords.map((c, idx) => {
      const qLabel = c.qualifierQids?.map((q) => entityCache[q]?.name).find(Boolean);
      return {
        name: qLabel || (idx === 0 ? 'Main Campus' : `Campus ${idx + 1}`),
        city: city || null,
        latitude: Number(c.latitude.toFixed(6)),
        longitude: Number(c.longitude.toFixed(6))
      };
    });
  }

  const primary = validCoords[0];
  const campusLabel =
    campuses && campuses.length > 1
      ? campuses[0].name
      : primary.qualifierQids?.map((q) => entityCache[q]?.name).find(Boolean) ||
        (city ? `${city} Campus` : null);

  const isUncertain = matchResult.confidence !== 'high';

  return normalizeLocation({
    latitude: primary.latitude,
    longitude: primary.longitude,
    city,
    campus: campusLabel,
    address,
    source: 'Wikidata',
    verified: false,
    status: isUncertain ? 'uncertain' : 'matched',
    needsManualVerification: isUncertain,
    wikidataId: qid,
    matchMethod: matchResult.method,
    matchConfidence: matchResult.confidence,
    ...(campuses ? { campuses } : {})
  });
}

async function run() {
  const opts = parseArgs();
  console.log('=== Global University Explorer Enrichment Pipeline ===');
  const rawUniversities = await readJsonSafe(INPUT_PATH, []);
  if (!Array.isArray(rawUniversities) || rawUniversities.length === 0) {
    throw new Error(`Missing or empty ${INPUT_PATH}. Run "npm run fetch-hipo" first.`);
  }
  console.log(`Loaded ${rawUniversities.length} Hipo records.`);

  const overrides = await readJsonSafe(OVERRIDES_PATH, {});
  const sparqlCache = await readJsonSafe(WIKIDATA_SPARQL_CACHE_PATH, {});
  const entityCache = await readJsonSafe(WIKIDATA_ENTITIES_CACHE_PATH, {});
  const searchCache = await readJsonSafe(WIKIDATA_SEARCH_CACHE_PATH, {});
  const nominatimCache = await readJsonSafe(NOMINATIM_CACHE_PATH, {});

  // 1. Country QID map
  let countryQids = await readJsonSafe(COUNTRY_QID_CACHE_PATH, null);
  if (!countryQids) {
    console.log('Fetching country alpha-2 -> Wikidata QID map...');
    countryQids = await fetchCountryQidMap();
    await writeJson(COUNTRY_QID_CACHE_PATH, countryQids);
  }

  // Group Hipo countries by volume so large countries query individually and small ones batch cleanly
  const countryCounts = new Map();
  for (const u of rawUniversities) {
    const cc = u.alpha_two_code?.toUpperCase();
    if (cc) countryCounts.set(cc, (countryCounts.get(cc) || 0) + 1);
  }

  const allCountryCodes = [...countryCounts.keys()].sort(
    (a, b) => (countryCounts.get(b) || 0) - (countryCounts.get(a) || 0)
  );
  const missingSparqlCountries = allCountryCodes.filter((cc) => countryQids[cc] && !sparqlCache[cc]);

  if (missingSparqlCountries.length > 0) {
    console.log(`Querying Wikidata SPARQL for ${missingSparqlCountries.length} countries...`);
    const large = missingSparqlCountries.filter((cc) => (countryCounts.get(cc) || 0) >= 60);
    const small = missingSparqlCountries.filter((cc) => (countryCounts.get(cc) || 0) < 60);

    const batches = [];
    for (const cc of large) batches.push([cc]);
    for (let i = 0; i < small.length; i += 10) batches.push(small.slice(i, i + 10));

    for (let bIdx = 0; bIdx < batches.length; bIdx++) {
      const ccBatch = batches[bIdx];
      const qids = ccBatch.map((cc) => countryQids[cc]);
      try {
        const rows = await fetchWikidataInstitutionsByCountryQids(qids);
        for (const cc of ccBatch) {
          const cQid = countryQids[cc];
          sparqlCache[cc] = rows.filter((r) => r.countryQid === cQid);
        }
        console.log(
          `  SPARQL batch ${bIdx + 1}/${batches.length} [${ccBatch.join(',')}]: ${rows.length} institutions`
        );
        if (bIdx % 5 === 0) await writeJson(WIKIDATA_SPARQL_CACHE_PATH, sparqlCache);
        await sleep(350);
      } catch (err) {
        console.warn(`  SPARQL batch [${ccBatch.join(',')}] failed: ${err.message}`);
        // Fallback one-by-one if a batch failed
        for (const cc of ccBatch) {
          try {
            const rows = await fetchWikidataInstitutionsByCountryQids([countryQids[cc]]);
            sparqlCache[cc] = rows;
            await sleep(500);
          } catch (innerErr) {
            console.warn(`    single country ${cc} failed: ${innerErr.message}`);
          }
        }
      }
    }
    await writeJson(WIKIDATA_SPARQL_CACHE_PATH, sparqlCache);
  } else {
    console.log('Wikidata SPARQL country cache hit for all countries.');
  }

  // Build per-country domain indexes from SPARQL rows
  const countryHostIndex = new Map();
  const countryBaseHostIndex = new Map();
  const sparqlRowByQid = new Map();
  const allSparqlQids = [];

  for (const [cc, rows] of Object.entries(sparqlCache)) {
    const hMap = new Map();
    const bMap = new Map();
    for (const row of rows) {
      sparqlRowByQid.set(row.qid, row);
      allSparqlQids.push(row.qid);
      for (const host of row.hosts || []) {
        if (!hMap.has(host)) hMap.set(host, []);
        hMap.get(host).push(row);
        const base = getRegisteredBaseDomain(host);
        if (base) {
          if (!bMap.has(base)) bMap.set(base, []);
          bMap.get(base).push(row);
        }
      }
    }
    countryHostIndex.set(cc, hMap);
    countryBaseHostIndex.set(cc, bMap);
  }

  // Pass 1a: Exact domain / base-domain matching against SPARQL results
  const matchedByIndex = new Map(); // index -> { qid, matchResult }
  const qidsToHydrate = new Set();

  for (let i = 0; i < rawUniversities.length; i++) {
    const u = rawUniversities[i];
    const cc = u.alpha_two_code?.toUpperCase();
    const uniHosts = getUniversityHosts(u);
    const hMap = countryHostIndex.get(cc);
    const bMap = countryBaseHostIndex.get(cc);

    let candidateRow = null;
    if (hMap) {
      for (const h of uniHosts) {
        const list = hMap.get(h);
        if (list?.length) {
          candidateRow = list[0];
          break;
        }
      }
    }
    if (!candidateRow && bMap) {
      for (const h of uniHosts) {
        const base = getRegisteredBaseDomain(h);
        const list = base ? bMap.get(base) : null;
        if (list?.length === 1) {
          candidateRow = list[0];
          break;
        }
      }
    }
    if (candidateRow) {
      qidsToHydrate.add(candidateRow.qid);
      matchedByIndex.set(i, {
        qid: candidateRow.qid,
        matchResult: { matched: true, confidence: 'high', method: 'domain', score: 0.94 }
      });
    }
  }
  console.log(`Pass 1a (SPARQL domain match): ${matchedByIndex.size} / ${rawUniversities.length}`);

  // Hydrate ALL SPARQL QIDs in countries that still have unmatched entries so we can name-match them accurately!
  const unmatchedCountryCodes = new Set();
  for (let i = 0; i < rawUniversities.length; i++) {
    if (!matchedByIndex.has(i)) unmatchedCountryCodes.add(rawUniversities[i].alpha_two_code?.toUpperCase());
  }
  for (const cc of unmatchedCountryCodes) {
    for (const row of sparqlCache[cc] || []) {
      qidsToHydrate.add(row.qid);
    }
  }
  await batchFetchEntitiesWithCache([...qidsToHydrate], entityCache);

  // Build normalized name index per country from hydrated SPARQL entities
  const countryNameIndex = new Map();
  for (const [cc, rows] of Object.entries(sparqlCache)) {
    const list = [];
    for (const row of rows) {
      const ent = entityCache[row.qid];
      if (!ent || ent.missing) continue;
      list.push({
        qid: row.qid,
        name: ent.name,
        altNames: ent.altNames || [],
        websites: ent.websites || row.websites || [],
        normName: normalizeName(ent.name)
      });
    }
    countryNameIndex.set(cc, list);
  }

  // Pass 1b: Name + domain cross-scoring against hydrated SPARQL entities
  let pass1bCount = 0;
  for (let i = 0; i < rawUniversities.length; i++) {
    if (matchedByIndex.has(i)) continue;
    const u = rawUniversities[i];
    const cc = u.alpha_two_code?.toUpperCase();
    const candidates = countryNameIndex.get(cc) || [];
    if (candidates.length === 0) continue;

    let best = null;
    let bestScore = null;
    for (const cand of candidates) {
      const score = scoreCandidateMatch(u, {
        name: cand.name,
        altNames: cand.altNames,
        website: cand.websites[0]
      });
      if (score.matched && (!bestScore || score.score > bestScore.score)) {
        best = cand;
        bestScore = score;
      }
    }
    if (best && bestScore) {
      matchedByIndex.set(i, { qid: best.qid, matchResult: bestScore });
      pass1bCount++;
    }
  }
  console.log(`Pass 1b (SPARQL name match): +${pass1bCount} (total Wikidata SPARQL: ${matchedByIndex.size})`);

  // Stage 2: Wikidata wbsearchentities fallback for remaining unmatched institutions
  if (!opts.skipWikidataSearch) {
    const remainingIndices = [];
    for (let i = 0; i < rawUniversities.length; i++) {
      if (!matchedByIndex.has(i)) remainingIndices.push(i);
    }
    const toSearch = remainingIndices.slice(0, opts.wikidataSearchLimit);
    console.log(
      `Stage 2 (Wikidata search API): checking up to ${toSearch.length} of ${remainingIndices.length} remaining records...`
    );

    const searchMissing = toSearch.filter((idx) => !searchCache[buildRecordKey(rawUniversities[idx])]);
    if (searchMissing.length > 0) {
      console.log(`  Running wbsearchentities for ${searchMissing.length} uncached universities...`);
      const concurrency = 4;
      let cursor = 0;
      async function worker() {
        while (cursor < searchMissing.length) {
          const pos = cursor++;
          const idx = searchMissing[pos];
          const u = rawUniversities[idx];
          const key = buildRecordKey(u);
          try {
            const results = await searchWikidataEntities(u.name, 5);
            searchCache[key] = results.map((r) => r.qid);
          } catch {
            searchCache[key] = [];
          }
          if (pos > 0 && pos % 100 === 0) {
            await writeJson(WIKIDATA_SEARCH_CACHE_PATH, searchCache);
            console.log(`    searched ${pos} / ${searchMissing.length}`);
          }
          await sleep(110);
        }
      }
      await Promise.all(Array.from({ length: concurrency }, () => worker()));
      await writeJson(WIKIDATA_SEARCH_CACHE_PATH, searchCache);
    }

    const candidateQidsFromSearch = [];
    for (const idx of toSearch) {
      const qids = searchCache[buildRecordKey(rawUniversities[idx])] || [];
      for (const q of qids) candidateQidsFromSearch.push(q);
    }
    await batchFetchEntitiesWithCache(candidateQidsFromSearch, entityCache);

    let stage2Matches = 0;
    for (const idx of toSearch) {
      const u = rawUniversities[idx];
      const cc = u.alpha_two_code?.toUpperCase();
      const expectedCountryQid = countryQids[cc];
      const candQids = searchCache[buildRecordKey(u)] || [];

      let best = null;
      let bestScore = null;
      for (const qid of candQids) {
        const ent = entityCache[qid];
        if (!ent || ent.missing || !ent.isEdu) continue;
        if (expectedCountryQid && ent.p17?.length > 0 && !ent.p17.includes(expectedCountryQid)) {
          continue;
        }
        const hasAnyCoords = ent.coords?.length > 0 || ent.p159?.length > 0;
        if (!hasAnyCoords) continue;

        const score = scoreCandidateMatch(u, {
          name: ent.name,
          altNames: ent.altNames,
          website: ent.websites?.[0]
        });
        if (score.matched && (!bestScore || score.score > bestScore.score)) {
          best = qid;
          bestScore = score;
        }
      }
      if (best && bestScore) {
        matchedByIndex.set(idx, { qid: best, matchResult: bestScore });
        stage2Matches++;
      }
    }
    console.log(`Stage 2 matched: +${stage2Matches} (total Wikidata: ${matchedByIndex.size})`);
  }

  // Stage 3: Hydrate P131 city labels, P159 HQ coords, and P518/P276 campus qualifiers for all matched QIDs
  const extraQids = new Set();
  for (const { qid } of matchedByIndex.values()) {
    const ent = entityCache[qid];
    if (!ent || ent.missing) continue;
    for (const c of ent.p131 || []) extraQids.add(c);
    for (const hq of ent.p159 || []) extraQids.add(hq);
    for (const coord of ent.coords || []) {
      for (const q of coord.qualifierQids || []) extraQids.add(q);
    }
  }
  await batchFetchEntitiesWithCache([...extraQids], entityCache);

  // Build final enriched records (preserving all original Hipo fields)
  const enriched = rawUniversities.map((u, idx) => {
    const match = matchedByIndex.get(idx);
    let location = null;
    if (match) {
      location = buildWikidataLocation(
        u,
        match.qid,
        match.matchResult,
        entityCache,
        sparqlRowByQid.get(match.qid)
      );
    }
    return {
      ...u,
      location: normalizeLocation(location)
    };
  });

  // Stage 4: OpenStreetMap Nominatim fallback for still-unmatched universities
  if (!opts.skipNominatim) {
    let nominatimRequestsMade = 0;
    let nominatimCacheHits = 0;
    let nominatimMatched = 0;

    for (let i = 0; i < enriched.length; i++) {
      if (isValidLatLng(enriched[i].location.latitude, enriched[i].location.longitude)) continue;

      const u = rawUniversities[i];
      const key = buildRecordKey(u);

      if (key in nominatimCache) {
        nominatimCacheHits++;
        if (nominatimCache[key]) {
          enriched[i].location = normalizeLocation(nominatimCache[key]);
          nominatimMatched++;
        }
        continue;
      }

      if (nominatimRequestsMade >= opts.nominatimLimit) continue;

      try {
        const result = await queryNominatimForUniversity(u);
        nominatimCache[key] = result;
        nominatimRequestsMade++;
        if (result) {
          enriched[i].location = normalizeLocation(result);
          nominatimMatched++;
        }
        if (nominatimRequestsMade % 20 === 0) {
          await writeJson(NOMINATIM_CACHE_PATH, nominatimCache);
          console.log(
            `  Nominatim progress: ${nominatimRequestsMade}/${opts.nominatimLimit} queries, ${nominatimMatched} matched`
          );
        }
      } catch (err) {
        console.warn(`  Nominatim error for "${u.name}": ${err.message}`);
      }
      // Strictly respect Nominatim's 1 req/sec policy
      await sleep(1150);
    }
    await writeJson(NOMINATIM_CACHE_PATH, nominatimCache);
    console.log(
      `Stage 4 (Nominatim): liveRequests=${nominatimRequestsMade}, cacheHits=${nominatimCacheHits}, totalNominatimMatched=${nominatimMatched}`
    );
  }

  // Stage 5: Apply manual verification overrides if provided
  let overrideCount = 0;
  for (let i = 0; i < enriched.length; i++) {
    const key = buildRecordKey(enriched[i]);
    if (overrides[key]) {
      enriched[i].location = normalizeLocation({
        ...enriched[i].location,
        ...overrides[key],
        verified: true
      });
      overrideCount++;
    }
  }

  await writeJson(OUTPUT_PATH, enriched);

  const withCoords = enriched.filter((x) =>
    isValidLatLng(x.location.latitude, x.location.longitude)
  ).length;
  const verified = enriched.filter((x) => x.location.verified).length;
  const uncertain = enriched.filter((x) => x.location.status === 'uncertain').length;
  const unmatched = enriched.length - withCoords;

  console.log('\n=== Enrichment Summary ===');
  console.log(`Total universities:     ${enriched.length}`);
  console.log(`With coordinates:       ${withCoords} (${((withCoords / enriched.length) * 100).toFixed(1)}%)`);
  console.log(`Manually verified:      ${verified}`);
  console.log(`Uncertain (needs check):${uncertain}`);
  console.log(`Unmatched (flagged):    ${unmatched}`);
  console.log(`Manual overrides used:  ${overrideCount}`);
  console.log(`Saved enriched dataset to ${OUTPUT_PATH}`);
}

run().catch((err) => {
  console.error('Enrichment pipeline failed:', err);
  process.exit(1);
});

import fs from 'node:fs/promises';
import path from 'node:path';
import {
  extractClaimCoordsWithQualifiers,
  extractClaimEntityIds,
  extractClaimStrings,
  extractClaimYear,
  extractCommonsFileUrl,
  extractWikipediaUrl,
  fetchCountryQidMap,
  fetchWikidataEntitiesBatch,
  fetchWikidataUniversityIdsByCountryQids,
  getEntityAllNames,
  getEntityPrimaryName,
  isEducationalWikidataEntity,
  sleep
} from '../../src/services/wikidataService.js';
import { isValidLatLng, normalizeLocation } from '../../src/utils/coordinateValidator.js';
import {
  buildHipoIndexes,
  matchWikidataToHipo,
  normalizeName
} from '../../src/utils/universityMatcher.js';
import { classifyInstitutionType, classifyUniversityEntity } from '../../src/utils/entityFilter.js';

const DATA_DIR = path.resolve('src/data');
const CACHE_DIR = path.resolve('scripts/cache');

const HIPO_PATH = path.join(DATA_DIR, 'universities.json');
const OVERRIDES_PATH = path.join(DATA_DIR, 'verified_overrides.json');
const OUTPUT_PATH = path.join(DATA_DIR, 'universities_enriched.json');
const REPORT_PATH = path.join(CACHE_DIR, 'data-quality-report.json');

const COUNTRY_QID_CACHE_PATH = path.join(CACHE_DIR, 'country-qids-cache.json');
const WIKIDATA_SPARQL_CACHE_PATH = path.join(CACHE_DIR, 'wikidata-sparql-cache.json');
const WIKIDATA_UNIVERSITIES_CACHE_PATH = path.join(CACHE_DIR, 'wikidata-universities-cache.json');
const WIKIDATA_ENTITIES_CACHE_PATH = path.join(CACHE_DIR, 'wikidata-entities-cache.json');
const CHECKPOINT_PATH = path.join(CACHE_DIR, 'enrich-checkpoint.json');

// Wikidata P31 classes that represent countries (not state/province or city)
const COUNTRY_QIDS = new Set([
  'Q6256',    // country
  'Q3624078', // sovereign state
  'Q3024240'  // historical country
]);

// Wikidata P31 classes that represent states/provinces/regions (not cities)
const ADMIN_REGION_QIDS = new Set([
  'Q6256',     // country
  'Q3624078',  // sovereign state
  'Q10864048', // first-level administrative division
  'Q35657',    // U.S. state
  'Q11828004', // province of Canada
  'Q1221156',  // state of Germany
  'Q5852411',  // state of Australia
  'Q131596',   // prefecture of Japan
  'Q107390',   // federated state
  'Q82794',    // geographic region
  'Q1615742',  // province of China
  'Q150093'    // voivodeship of Poland
]);

const CITY_QIDS = new Set([
  'Q515',      // city
  'Q1549591',  // big city
  'Q3957',     // town
  'Q532',      // village
  'Q15284',    // municipality
  'Q1093829',  // city in the United States
  'Q484170',   // commune of France
  'Q262166',   // municipality of Germany
  'Q702492',   // urban municipality of Canada
  'Q18511725', // city of Japan
  'Q7930989',  // city/town
  'Q5119'      // capital city
]);

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    offline: process.env.UNIMAP_OFFLINE === '1',
    refreshWikidata: false,
    hydrateMissing: true,
    hydrateLimit: 0, // 0 = no artificial cap
    pretty: false
  };
  for (const arg of args) {
    if (arg === '--offline' || arg === '--skip-network') {
      opts.offline = true;
    } else if (arg === '--refresh-wikidata') {
      opts.refreshWikidata = true;
    } else if (arg === '--no-hydrate') {
      opts.hydrateMissing = false;
    } else if (arg.startsWith('--hydrate-limit=')) {
      opts.hydrateLimit = Number.parseInt(arg.split('=')[1], 10) || 0;
    } else if (arg === '--pretty') {
      opts.pretty = true;
    }
  }
  return opts;
}

async function readJsonSafe(filePath, fallback) {
  try {
    const content = await fs.readFile(filePath, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return fallback;
  }
}

async function writeJsonAtomic(filePath, data, pretty = false) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  const payload = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
  await fs.writeFile(tmpPath, payload, 'utf8');
  await fs.rename(tmpPath, filePath);
}

function resolveCountryName(alphaTwoCode, countryQid, entityCache, hipoCountryNames) {
  const cc = alphaTwoCode ? String(alphaTwoCode).toUpperCase() : null;
  if (cc && hipoCountryNames.has(cc)) return hipoCountryNames.get(cc);
  if (countryQid && entityCache[countryQid]?.name) return entityCache[countryQid].name;
  if (cc && /^[A-Z]{2}$/.test(cc)) {
    try {
      const display = regionNames.of(cc);
      if (display && display !== cc) return display;
    } catch {
      // ignore invalid region code
    }
  }
  return cc || null;
}

function cacheEntityPayload(qid, ent) {
  if (!ent || ent.missing !== undefined) {
    return { missing: true };
  }
  const imageName = extractClaimStrings(ent.claims, 'P18')[0] || null;
  const logoName = extractClaimStrings(ent.claims, 'P154')[0] || null;
  return {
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
    established: extractClaimYear(ent.claims, 'P571'),
    dissolved: extractClaimYear(ent.claims, 'P576'),
    image: imageName ? extractCommonsFileUrl(imageName) : null,
    logo: logoName ? extractCommonsFileUrl(logoName) : null,
    wikipedia_url: extractWikipediaUrl(ent),
    isEdu: isEducationalWikidataEntity(ent)
  };
}

async function batchFetchEntitiesWithCheckpoint(qids, cache, { limit = 0 } = {}) {
  let missing = [...new Set(qids)].filter((q) => q && /^Q\d+$/.test(q) && !cache[q]);
  if (limit > 0) missing = missing.slice(0, limit);
  if (missing.length === 0) return 0;

  console.log(`Hydrating ${missing.length} Wikidata entities in batches of 50...`);
  let fetched = 0;
  for (let i = 0; i < missing.length; i += 50) {
    const chunk = missing.slice(i, i + 50);
    try {
      const entities = await fetchWikidataEntitiesBatch(
        chunk,
        'labels|aliases|claims|descriptions|sitelinks'
      );
      for (const qid of chunk) {
        cache[qid] = cacheEntityPayload(qid, entities[qid]);
        fetched++;
      }
      if ((i / 50) % 10 === 0 && i > 0) {
        await writeJsonAtomic(WIKIDATA_ENTITIES_CACHE_PATH, cache);
        await writeJsonAtomic(CHECKPOINT_PATH, {
          stage: 'hydrate_entities',
          completed: i + chunk.length,
          total: missing.length,
          updatedAt: new Date().toISOString()
        });
        console.log(`  hydrated ${Math.min(i + 50, missing.length)} / ${missing.length}`);
      }
      await sleep(150);
    } catch (err) {
      console.warn(`  entity batch warning at offset ${i}: ${err.message}`);
      await writeJsonAtomic(WIKIDATA_ENTITIES_CACHE_PATH, cache);
      await sleep(1000);
    }
  }
  await writeJsonAtomic(WIKIDATA_ENTITIES_CACHE_PATH, cache);
  return fetched;
}

function extractAdminHierarchy(entity, entityCache, countryName) {
  const p131Ids = entity?.p131 || [];
  if (p131Ids.length === 0) return { city: null, stateProvince: null };

  const countryNorm = normalizeName(countryName || '');
  const candidates = p131Ids
    .map((id) => entityCache[id])
    .filter((e) => e && !e.missing && e.name);

  let stateProvince = null;
  const stateCand = candidates.find(
    (e) =>
      e.p31?.some((t) => ADMIN_REGION_QIDS.has(t) && !COUNTRY_QIDS.has(t)) &&
      normalizeName(e.name) !== countryNorm
  );
  if (stateCand) stateProvince = stateCand.name;

  const stateNorm = normalizeName(stateProvince || '');
  let city = null;
  const explicitCity = candidates.find(
    (e) =>
      e.p31?.some((t) => CITY_QIDS.has(t)) &&
      normalizeName(e.name) !== stateNorm &&
      normalizeName(e.name) !== countryNorm
  );
  if (explicitCity) {
    city = explicitCity.name;
  } else {
    const nonState = candidates.find(
      (e) =>
        !e.p31?.some((t) => ADMIN_REGION_QIDS.has(t)) &&
        normalizeName(e.name) !== stateNorm &&
        normalizeName(e.name) !== countryNorm
    );
    if (nonState) city = nonState.name;
  }

  return { city, stateProvince };
}

function buildLocation(entity, sparqlRow, entityCache, countryName) {
  let coords = entity?.coords?.length ? entity.coords : sparqlRow?.coords || [];

  // Fallback to headquarters P159 coordinates if entity lacks direct P625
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
  const { city, stateProvince } = extractAdminHierarchy(entity, entityCache, countryName);
  const address = entity?.addresses?.[0] || null;

  if (validCoords.length === 0) {
    return {
      stateProvince,
      location: normalizeLocation(null)
    };
  }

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
      : primary.qualifierQids?.map((q) => entityCache[q]?.name).find(Boolean) || null;

  return {
    stateProvince,
    location: normalizeLocation({
      latitude: primary.latitude,
      longitude: primary.longitude,
      city,
      campus: campusLabel,
      address,
      source: 'wikidata',
      verified: false,
      status: 'matched',
      needsManualVerification: false,
      wikidataId: entity?.qid || sparqlRow?.qid || undefined,
      ...(campuses ? { campuses } : {})
    })
  };
}

function isLikelyUniversityEntity(entity, hasSparqlMembership) {
  if (!entity || entity.missing || !entity.name) return false;
  if (hasSparqlMembership) return true;
  return Boolean(entity.isEdu);
}

async function run() {
  const opts = parseArgs();
  console.log('=== UniMap Wikidata-Primary Enrichment Pipeline ===');
  console.log(`Mode: ${opts.offline ? 'OFFLINE (cached data)' : 'ONLINE (with cache & checkpoints)'}`);

  // 1. Load supplementary Hipo dataset
  const hipoRecords = await readJsonSafe(HIPO_PATH, []);
  if (!Array.isArray(hipoRecords)) {
    throw new Error(`Invalid Hipo dataset at ${HIPO_PATH}`);
  }
  console.log(`Loaded ${hipoRecords.length} Hipo supplementary records.`);

  const hipoCountryNames = new Map();
  for (const h of hipoRecords) {
    const cc = h.alpha_two_code?.toUpperCase();
    if (cc && h.country && !hipoCountryNames.has(cc)) {
      hipoCountryNames.set(cc, h.country);
    }
  }

  // 2. Load caches & overrides
  const overrides = await readJsonSafe(OVERRIDES_PATH, {});
  const sparqlCache = await readJsonSafe(WIKIDATA_SPARQL_CACHE_PATH, {});
  const wdUniversitiesCache = await readJsonSafe(WIKIDATA_UNIVERSITIES_CACHE_PATH, {});
  const entityCache = await readJsonSafe(WIKIDATA_ENTITIES_CACHE_PATH, {});

  // 3. Country QID map
  let countryQids = await readJsonSafe(COUNTRY_QID_CACHE_PATH, null);
  if (!countryQids) {
    if (opts.offline) {
      throw new Error(`Missing ${COUNTRY_QID_CACHE_PATH} in offline mode.`);
    }
    console.log('Fetching country alpha-2 -> Wikidata QID map...');
    countryQids = await fetchCountryQidMap();
    await writeJsonAtomic(COUNTRY_QID_CACHE_PATH, countryQids);
  }
  const qidToAlpha2 = new Map();
  for (const [cc, qid] of Object.entries(countryQids)) {
    if (qid && cc && !qidToAlpha2.has(qid)) qidToAlpha2.set(qid, cc.toUpperCase());
  }

  // 4. Retrieve Wikidata universities (Q3918 + P31/P279* subclasses, NO coordinate requirement)
  const targetCountries = Object.keys(countryQids).filter((cc) => /^[A-Z]{2}$/.test(cc));
  const missingUniversityCountries = targetCountries.filter(
    (cc) => opts.refreshWikidata || !wdUniversitiesCache[cc]
  );

  if (!opts.offline && missingUniversityCountries.length > 0) {
    console.log(
      `Querying Wikidata SPARQL (Q3918 + P31/P279*, no coord requirement) for ${missingUniversityCountries.length} countries...`
    );
    const largeCountries = new Set(['US', 'CN', 'IN', 'GB', 'DE', 'FR', 'BR', 'JP', 'RU', 'IT', 'ES', 'CA', 'MX', 'ID', 'TR', 'PL', 'KR', 'IR', 'PK', 'AU']);
    const batches = [];
    const small = [];
    for (const cc of missingUniversityCountries) {
      if (largeCountries.has(cc)) batches.push([cc]);
      else small.push(cc);
    }
    for (let i = 0; i < small.length; i += 8) batches.push(small.slice(i, i + 8));

    for (let bIdx = 0; bIdx < batches.length; bIdx++) {
      const ccBatch = batches[bIdx];
      const qids = ccBatch.map((cc) => countryQids[cc]);
      try {
        const rows = await fetchWikidataUniversityIdsByCountryQids(qids);
        for (const cc of ccBatch) {
          const cQid = countryQids[cc];
          wdUniversitiesCache[cc] = rows.filter((r) => r.countryQid === cQid);
        }
        console.log(
          `  SPARQL batch ${bIdx + 1}/${batches.length} [${ccBatch.join(',')}]: ${rows.length} universities`
        );
        if (bIdx % 5 === 0) {
          await writeJsonAtomic(WIKIDATA_UNIVERSITIES_CACHE_PATH, wdUniversitiesCache);
          await writeJsonAtomic(CHECKPOINT_PATH, {
            stage: 'sparql_universities',
            completed: bIdx + 1,
            total: batches.length,
            updatedAt: new Date().toISOString()
          });
        }
        await sleep(400);
      } catch (err) {
        console.warn(`  SPARQL batch [${ccBatch.join(',')}] failed: ${err.message}`);
        for (const cc of ccBatch) {
          try {
            const rows = await fetchWikidataUniversityIdsByCountryQids([countryQids[cc]]);
            wdUniversitiesCache[cc] = rows;
            await sleep(600);
          } catch (innerErr) {
            console.warn(`    single country ${cc} failed (preserving previous data): ${innerErr.message}`);
          }
        }
      }
    }
    await writeJsonAtomic(WIKIDATA_UNIVERSITIES_CACHE_PATH, wdUniversitiesCache);
  }

  // 5. Merge primary Wikidata candidate universe from both wdUniversitiesCache and legacy sparqlCache
  //    (deduplicated by QID)
  const primaryRowsByQid = new Map();
  let duplicatesSkipped = 0;

  const ingestCache = (cacheObj) => {
    for (const [cc, rows] of Object.entries(cacheObj || {})) {
      if (!Array.isArray(rows)) continue;
      for (const row of rows) {
        if (!row?.qid || !/^Q\d+$/.test(row.qid)) continue;
        if (primaryRowsByQid.has(row.qid)) {
          duplicatesSkipped++;
          const existing = primaryRowsByQid.get(row.qid);
          if (!existing.alpha_two_code && cc) existing.alpha_two_code = cc.toUpperCase();
          if ((!existing.coords || !existing.coords.length) && row.coords?.length) {
            existing.coords = row.coords;
          }
          if (row.websites?.length) {
            existing.websites = [...new Set([...(existing.websites || []), ...row.websites])];
          }
          continue;
        }
        primaryRowsByQid.set(row.qid, {
          ...row,
          alpha_two_code: cc ? cc.toUpperCase() : qidToAlpha2.get(row.countryQid) || null
        });
      }
    }
  };

  ingestCache(wdUniversitiesCache);
  ingestCache(sparqlCache);

  // Also include any educational entities already hydrated in entityCache that weren't in SPARQL lists
  for (const [qid, ent] of Object.entries(entityCache)) {
    if (primaryRowsByQid.has(qid) || !/^Q\d+$/.test(qid)) continue;
    if (!ent || ent.missing || !ent.name || !ent.isEdu) continue;
    const countryQid = ent.p17?.[0] || null;
    const cc = countryQid ? qidToAlpha2.get(countryQid) || null : null;
    if (!cc) continue;
    primaryRowsByQid.set(qid, {
      qid,
      countryQid,
      alpha_two_code: cc,
      websites: ent.websites || [],
      coords: ent.coords || [],
      fromEntityCacheOnly: true
    });
  }

  console.log(
    `Primary Wikidata universe: ${primaryRowsByQid.size} unique QIDs (${duplicatesSkipped} duplicate rows merged).`
  );

  // 6. Hydrate missing entities if online
  if (!opts.offline && opts.hydrateMissing) {
    await batchFetchEntitiesWithCheckpoint([...primaryRowsByQid.keys()], entityCache, {
      limit: opts.hydrateLimit
    });
  }

  // 7. Build fast Map indexes for Hipo dataset
  const hipoIndexes = buildHipoIndexes(hipoRecords);
  const matchedHipoIndices = new Set();
  const matchMethodCounts = new Map();

  // 8. Build enriched Wikidata-primary records (applying UniMap display policy)
  const enriched = [];
  let skippedWithoutEntityName = 0;
  let excludedByPolicy = 0;
  const exclusionReasons = new Map();

  for (const [qid, sparqlRow] of primaryRowsByQid.entries()) {
    const ent = entityCache[qid];
    if (!isLikelyUniversityEntity(ent, !sparqlRow.fromEntityCacheOnly)) {
      skippedWithoutEntityName++;
      continue;
    }

    const classification = classifyUniversityEntity(ent);
    if (!classification.allowed) {
      excludedByPolicy++;
      exclusionReasons.set(
        classification.reason,
        (exclusionReasons.get(classification.reason) || 0) + 1
      );
      continue;
    }

    const countryQid = ent?.p17?.[0] || sparqlRow.countryQid || null;
    const alphaTwoCode =
      (countryQid && qidToAlpha2.get(countryQid)) || sparqlRow.alpha_two_code || null;
    const country = resolveCountryName(alphaTwoCode, countryQid, entityCache, hipoCountryNames);

    const { stateProvince, location } = buildLocation(ent, sparqlRow, entityCache, country);

    // Match against Hipo supplementary dataset (strictly for domains and web_pages)
    const wdWebsites = [...new Set([...(ent?.websites || []), ...(sparqlRow.websites || [])])];
    const hipoMatch = matchWikidataToHipo(
      {
        name: ent.name,
        altNames: ent.altNames || [],
        alpha_two_code: alphaTwoCode,
        websites: wdWebsites
      },
      hipoIndexes
    );

    let domains = [];
    let webPages = [];
    let hipoMeta = {
      matched: false,
      matchMethod: null,
      confidence: null
    };

    if (hipoMatch.matched && hipoMatch.hipoRecord) {
      matchedHipoIndices.add(hipoMatch.hipoIndex);
      domains = Array.isArray(hipoMatch.hipoRecord.domains) ? hipoMatch.hipoRecord.domains : [];
      webPages = Array.isArray(hipoMatch.hipoRecord.web_pages) ? hipoMatch.hipoRecord.web_pages : [];
      hipoMeta = {
        matched: true,
        matchMethod: hipoMatch.matchMethod,
        confidence: hipoMatch.confidence
      };
      matchMethodCounts.set(
        hipoMatch.matchMethod,
        (matchMethodCounts.get(hipoMatch.matchMethod) || 0) + 1
      );
    }

    // Apply manual overrides if present (supports both QID key and legacy Hipo key)
    let finalLocation = location;
    const legacyKey =
      hipoMatch.matched && hipoMatch.hipoRecord
        ? `${hipoMatch.hipoRecord.alpha_two_code}::${hipoMatch.hipoRecord.name}::${hipoMatch.hipoRecord.domains?.[0] || ''}`
        : null;
    const override = overrides[qid] || (legacyKey ? overrides[legacyKey] : null);
    if (override) {
      finalLocation = normalizeLocation({
        ...finalLocation,
        ...override,
        verified: true,
        needsManualVerification: false
      });
    }

    const institutionType = classifyInstitutionType(ent);

    enriched.push({
      wikidata_id: qid,
      name: ent.name,
      institution_type: institutionType,
      country,
      domains,
      web_pages: webPages,
      alpha_two_code: alphaTwoCode,
      'state-province': stateProvince || null,
      description: ent.description || null,
      established: ent.established ?? null,
      image: ent.image || null,
      logo: ent.logo || null,
      wikipedia_url: ent.wikipedia_url || null,
      wikidata_url: `https://www.wikidata.org/wiki/${qid}`,
      location: finalLocation,
      hipo: hipoMeta
    });
  }

  // Stable deterministic sort by country then name then wikidata_id
  enriched.sort(
    (a, b) =>
      String(a.country || '').localeCompare(String(b.country || '')) ||
      String(a.name || '').localeCompare(String(b.name || '')) ||
      a.wikidata_id.localeCompare(b.wikidata_id)
  );

  // Guardrail: never overwrite existing dataset with an empty array
  if (enriched.length === 0) {
    throw new Error('Generated 0 enriched records; aborting to preserve existing dataset.');
  }

  // 9. Save minified enriched JSON atomically (preserves previous file on failure)
  await writeJsonAtomic(OUTPUT_PATH, enriched, opts.pretty);

  // 10. Compute and save data quality report
  const validCoordsCount = enriched.filter((u) =>
    isValidLatLng(u.location.latitude, u.location.longitude)
  ).length;
  const missingCoordsCount = enriched.length - validCoordsCount;
  const verifiedCount = enriched.filter((u) => u.location.verified).length;
  const hipoMatchedCount = enriched.filter((u) => u.hipo.matched).length;
  const hipoUnmatchedRecords = hipoRecords.length - matchedHipoIndices.size;
  const mapMarkersCount = validCoordsCount;

  const report = {
    generatedAt: new Date().toISOString(),
    mode: opts.offline ? 'offline' : 'online',
    universitiesRetrieved: enriched.length,
    skippedWithoutEntityName,
    excludedByPolicy,
    exclusionReasons: Object.fromEntries(
      [...exclusionReasons.entries()].sort((a, b) => b[1] - a[1])
    ),
    duplicatesMerged: duplicatesSkipped,
    validCoordinates: validCoordsCount,
    missingCoordinates: missingCoordsCount,
    verifiedCount,
    hipoTotalRecords: hipoRecords.length,
    hipoMatchedUniversities: hipoMatchedCount,
    hipoUniqueRecordsMatched: matchedHipoIndices.size,
    hipoUnmatchedRecords,
    totalMapMarkers: mapMarkersCount,
    institutionTypes: {
      university: enriched.filter((u) => u.institution_type === 'university').length,
      higher_education: enriched.filter((u) => u.institution_type === 'higher_education').length
    },
    matchMethods: Object.fromEntries(
      [...matchMethodCounts.entries()].sort((a, b) => b[1] - a[1])
    ),
    statusMatrix: {
      matched_hipo_true: enriched.filter((u) => u.location.status === 'matched' && u.hipo.matched).length,
      matched_hipo_false: enriched.filter((u) => u.location.status === 'matched' && !u.hipo.matched).length,
      unmatched_hipo_true: enriched.filter((u) => u.location.status === 'unmatched' && u.hipo.matched).length,
      unmatched_hipo_false: enriched.filter((u) => u.location.status === 'unmatched' && !u.hipo.matched).length
    }
  };

  await writeJsonAtomic(REPORT_PATH, report, true);

  console.log('\n=== Data Quality Report ===');
  console.log(`Universities retrieved:     ${report.universitiesRetrieved.toLocaleString()}`);
  console.log(`Skipped (no hydrated name): ${report.skippedWithoutEntityName.toLocaleString()}`);
  console.log(`Excluded by display policy: ${report.excludedByPolicy.toLocaleString()}`);
  console.log('Exclusion reasons:', report.exclusionReasons);
  console.log(`Duplicates merged:          ${report.duplicatesMerged.toLocaleString()}`);
  console.log(`Valid coordinates:          ${report.validCoordinates.toLocaleString()} (${((report.validCoordinates / report.universitiesRetrieved) * 100).toFixed(1)}%)`);
  console.log(`Missing coordinates:        ${report.missingCoordinates.toLocaleString()}`);
  console.log(`Hipo matches (WD records):  ${report.hipoMatchedUniversities.toLocaleString()}`);
  console.log(`Hipo unique matched:        ${report.hipoUniqueRecordsMatched.toLocaleString()} / ${report.hipoTotalRecords.toLocaleString()}`);
  console.log(`Hipo unmatched records:     ${report.hipoUnmatchedRecords.toLocaleString()}`);
  console.log(`Total map markers:          ${report.totalMapMarkers.toLocaleString()}`);
  console.log('Match methods:', report.matchMethods);
  console.log('Status matrix:', report.statusMatrix);
  console.log(`Saved enriched dataset to ${OUTPUT_PATH}`);
  console.log(`Saved quality report to ${REPORT_PATH}`);
}

run().catch((err) => {
  console.error('Enrichment pipeline failed (previous dataset preserved):', err);
  process.exit(1);
});

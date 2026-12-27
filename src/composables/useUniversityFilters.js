import { computed, reactive, ref, watch } from 'vue';

function fold(text) {
  return (text || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

// One insertion, deletion, substitution or adjacent transposition in a name word.
function near(a, b) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) {
    return a.slice(i + Number(a.length > b.length)) === b.slice(i + Number(b.length > a.length));
  }
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

export const DEFAULT_INSTITUTION_TYPES = ['university'];
export const DEFAULT_DATA_SOURCES = ['wikidata', 'hipo'];

export const INSTITUTION_TYPE_OPTIONS = [
  { value: 'university', label: 'University' },
  { value: 'higher_education', label: 'Higher Education' },
  { value: 'unclassified', label: 'Unclassified listings' }
];

export const DATA_SOURCE_OPTIONS = [
  { value: 'wikidata', label: 'Wikidata' },
  { value: 'hipo', label: 'Hipo — University Domains List' }
];

const SAME_ARRAY = (a, b) =>
  Array.isArray(a) && Array.isArray(b) && a.length === b.length && [...a].sort().join(',') === [...b].sort().join(',');

const defaults = {
  institutionTypes: DEFAULT_INSTITUTION_TYPES,
  dataSources: DEFAULT_DATA_SOURCES,
  continent: '', country: '', stateProvince: '', city: '', universityName: '',
  verificationStatus: 'all', wikidata: false, website: false, completeness: ''
};

const labels = {
  institutionTypes: 'Type',
  dataSources: 'Source',
  continent: 'Continent', country: 'Country', stateProvince: 'Region', city: 'City',
  universityName: 'Name', verificationStatus: 'Coordinates', wikidata: 'Wikidata',
  website: 'Website', completeness: 'Metadata'
};

const typeLabelMap = Object.fromEntries(INSTITUTION_TYPE_OPTIONS.map(({value,label}) => [value,label]));

const sourceLabelMap = {
  wikidata: 'Wikidata',
  hipo: 'Hipo'
};

export function useUniversityFilters(universities) {
  const searchInput = ref('');
  const filters = reactive({
    ...defaults,
    institutionTypes: [...DEFAULT_INSTITUTION_TYPES],
    dataSources: [...DEFAULT_DATA_SOURCES]
  });

  const index = computed(() => universities.value.map(u => {
    const name = fold(u.name);
    const country = u.normalizedCountry || u.country;
    const city = u.location.city?.trim();
    const domains = Array.isArray(u.domains) ? u.domains : [];
    const webPages = Array.isArray(u.web_pages) ? u.web_pages : [];
    const website = webPages.some(url => /^https?:\/\/[^\s/]+/i.test(url));
    const wikidata = Boolean(u.wikidata_id || u.location.wikidataId);
    const hipo = Boolean(u.hipo?.matched);
    const dataSources = Array.isArray(u.dataSources) && u.dataSources.length
      ? u.dataSources
      : [...(wikidata ? ['wikidata'] : []), ...(hipo ? ['hipo'] : [])];

    return {
      u, country, city, website, wikidata, hipo, dataSources, name, words: name.split(' '),
      countryKey: fold(country), cityKey: fold(city),
      text: fold([u.wikidata_id, u.name, u.description, country, u.country, city, u['state-province'], u.location.campus,
        ...domains, ...webPages].join(' ')),
      complete: Boolean(name && country && city && u.hasCoordinates && website && wikidata)
    };
  }));

  function distinct(rows, get) {
    return [...new Set(rows.map(get).filter(v => v && v !== 'Unknown'))].sort();
  }

  // Faceted counts for Institution Type and Data Source checkboxes
  const institutionTypeCounts = computed(() => {
    const counts = { university: 0, higher_education: 0, unclassified: 0 };
    for (const row of index.value) {
      if (Object.hasOwn(counts, row.u.institution_type)) counts[row.u.institution_type]++;
    }
    return counts;
  });

  const dataSourceCounts = computed(() => {
    const counts = { wikidata: 0, hipo: 0 };
    for (const row of index.value) {
      if (row.wikidata) counts.wikidata++;
      if (row.hipo) counts.hipo++;
    }
    return counts;
  });

  const continents = computed(() => distinct(index.value, r => r.u.continent));
  const inContinent = computed(() => index.value.filter(r => !filters.continent || r.u.continent === filters.continent));
  const countries = computed(() => distinct(inContinent.value, r => r.country));
  const inCountry = computed(() => inContinent.value.filter(r => !filters.country || r.country === filters.country));
  const statesProvinces = computed(() => distinct(inCountry.value, r => r.u['state-province']));
  const inState = computed(() => inCountry.value.filter(r => !filters.stateProvince || r.u['state-province'] === filters.stateProvince));
  const cities = computed(() => distinct(inState.value, r => r.city));

  for (const [key, choices] of Object.entries({ country: countries, stateProvince: statesProvinces, city: cities })) {
    watch(choices, values => {
      if (universities.value.length && filters[key] && !values.includes(filters[key])) filters[key] = '';
    });
  }

  const activeFilters = computed(() => {
    const chips = [];
    if (searchInput.value.trim()) chips.push({ key: 'query', label: searchInput.value.trim() });
    for (const [key, label] of Object.entries(labels)) {
      const value = filters[key];
      if (key === 'institutionTypes') {
        if (!SAME_ARRAY(value, DEFAULT_INSTITUTION_TYPES)) {
          const text = value.length ? value.map(v => typeLabelMap[v] || v).join(', ') : 'None';
          chips.push({ key, label: `${label} / ${text}` });
        }
      } else if (key === 'dataSources') {
        if (!SAME_ARRAY(value, DEFAULT_DATA_SOURCES)) {
          const text = value.length ? value.map(v => sourceLabelMap[v] || v).join(', ') : 'None';
          chips.push({ key, label: `${label} / ${text}` });
        }
      } else if (value !== defaults[key]) {
        chips.push({ key, label: value === true ? label : label + ' / ' + value });
      }
    }
    return chips;
  });

  const places = computed(() => ({
    countries: new Set(index.value.map(r => r.countryKey)),
    cities: new Set(index.value.map(r => r.cityKey))
  }));

  const filteredUniversities = computed(() => {
    const q = fold(searchInput.value);
    const terms = q.split(' ');
    const nameFilter = fold(filters.universityName);
    const countryQuery = q && places.value.countries.has(q);
    const cityQuery = q && !countryQuery && places.value.cities.has(q);
    const selectedTypes = new Set(filters.institutionTypes);
    const selectedSources = new Set(filters.dataSources);
    const seenIds = new Set();
    const ranks = [[], [], [], [], []];

    if (selectedTypes.size === 0 || selectedSources.size === 0) return [];

    for (const row of inState.value) {
      const { u, name, text } = row;
      // OR logic within Institution Type
      if (!selectedTypes.has(u.institution_type)) continue;
      // OR logic within Data Source
      if (!row.dataSources.some(src => selectedSources.has(src))) continue;
      // Deduplicate by Wikidata QID / id so enabling both sources never creates duplicates
      const dedupeKey = u.wikidata_id || u.id;
      if (dedupeKey) {
        if (seenIds.has(dedupeKey)) continue;
        seenIds.add(dedupeKey);
      }

      if (filters.city && row.city !== filters.city) continue;
      if (nameFilter && !name.includes(nameFilter)) continue;
      if (filters.website && !row.website || filters.wikidata && !row.wikidata) continue;
      if (filters.completeness && row.complete !== (filters.completeness === 'complete')) continue;
      const status = filters.verificationStatus;
      if (status === 'verified' && !u.location.verified ||
          status === 'auto-matched' && (!u.hasCoordinates || u.location.verified) ||
          status === 'unmatched' && u.hasCoordinates ||
          status === 'uncertain' && u.location.status !== 'uncertain' ||
          status === 'has-coords' && !u.hasCoordinates) continue;

      if (countryQuery && row.countryKey !== q || cityQuery && row.cityKey !== q) continue;
      if (!q || name === q) ranks[0].push(u);
      else if (name.startsWith(q)) ranks[1].push(u);
      else if (name.includes(q)) ranks[2].push(u);
      else if (terms.every(t => text.includes(t))) ranks[3].push(u);
      else if (!countryQuery && !cityQuery && terms.every(t =>
        text.includes(t) || row.words.some(w => near(t, w)))) ranks[4].push(u);
    }
    return ranks.flat();
  });

  const mapQuery = computed(() => {
    const query = {};
    if (searchInput.value.trim()) query.q = searchInput.value.trim();
    for (const key of Object.keys(defaults)) {
      if (key === 'institutionTypes') {
        if (!SAME_ARRAY(filters.institutionTypes, DEFAULT_INSTITUTION_TYPES)) {
          query.institutionTypes = filters.institutionTypes.join(',');
        }
      } else if (key === 'dataSources') {
        if (!SAME_ARRAY(filters.dataSources, DEFAULT_DATA_SOURCES)) {
          query.dataSources = filters.dataSources.join(',');
        }
      } else if (filters[key] !== defaults[key]) {
        query[key] = String(filters[key]);
      }
    }
    return query;
  });

  function applyMapQuery(query) {
    clearAllFilters();
    if (typeof query.q === 'string') searchInput.value = query.q;
    if (typeof query.institutionTypes === 'string') {
      filters.institutionTypes = query.institutionTypes
        .split(',')
        .filter(v => Object.hasOwn(typeLabelMap, v));
    }
    if (typeof query.dataSources === 'string') {
      filters.dataSources = query.dataSources
        .split(',')
        .filter(v => ['wikidata', 'hipo'].includes(v));
    }
    for (const [key, initial] of Object.entries(defaults)) {
      if (key === 'institutionTypes' || key === 'dataSources') continue;
      const value = query[key];
      if (typeof value !== 'string') continue;
      if (key === 'verificationStatus' && !['all', 'has-coords', 'verified', 'auto-matched', 'uncertain', 'unmatched'].includes(value)) continue;
      if (key === 'completeness' && !['complete', 'incomplete'].includes(value)) continue;
      filters[key] = typeof initial === 'boolean' ? value === 'true' : value;
    }
  }

  function removeFilter(key) {
    if (key === 'query') searchInput.value = '';
    else if (key === 'institutionTypes') filters.institutionTypes = [...DEFAULT_INSTITUTION_TYPES];
    else if (key === 'dataSources') filters.dataSources = [...DEFAULT_DATA_SOURCES];
    else filters[key] = defaults[key];
  }

  function clearAllFilters() {
    searchInput.value = '';
    filters.institutionTypes = [...DEFAULT_INSTITUTION_TYPES];
    filters.dataSources = [...DEFAULT_DATA_SOURCES];
    filters.continent = '';
    filters.country = '';
    filters.stateProvince = '';
    filters.city = '';
    filters.universityName = '';
    filters.verificationStatus = 'all';
    filters.wikidata = false;
    filters.website = false;
    filters.completeness = '';
  }

  return {
    searchInput, filters, continents, countries, statesProvinces, cities,
    institutionTypeCounts, dataSourceCounts,
    activeFilters,
    activeFilterCount: computed(() => activeFilters.value.length),
    filteredUniversities,
    mappableUniversities: computed(() => filteredUniversities.value.filter(u => u.hasCoordinates)),
    mapQuery, applyMapQuery, removeFilter, clearAllFilters
  };
}

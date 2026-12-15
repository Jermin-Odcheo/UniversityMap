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

const defaults = {
  continent: '', country: '', stateProvince: '', city: '', universityName: '',
  verificationStatus: 'all', wikidata: false, website: false, completeness: ''
};

const labels = {
  continent: 'Continent', country: 'Country', stateProvince: 'Region', city: 'City',
  universityName: 'Name', verificationStatus: 'Coordinates', wikidata: 'Wikidata',
  website: 'Website', completeness: 'Metadata'
};

export function useUniversityFilters(universities) {
  const searchInput = ref('');
  const filters = reactive({ ...defaults });
  const index = computed(() => universities.value.map(u => {
    const name = fold(u.name);
    const country = u.normalizedCountry || u.country;
    const city = u.location.city?.trim();
    const website = u.web_pages.some(url => /^https?:\/\/[^\s/]+/i.test(url));
    const wikidata = Boolean(u.location.wikidataId);
    return {
      u, country, city, website, wikidata, name, words: name.split(' '),
      countryKey: fold(country), cityKey: fold(city),
      text: fold([u.name, country, u.country, city, u['state-province'], u.location.campus,
        ...u.domains, ...u.web_pages].join(' ')),
      complete: Boolean(name && country && city && u.hasCoordinates && website && wikidata)
    };
  }));

  function distinct(rows, get) {
    return [...new Set(rows.map(get).filter(v => v && v !== 'Unknown'))].sort();
  }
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
      if (value !== defaults[key]) chips.push({ key, label: value === true ? label : label + ' / ' + value });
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
    const ranks = [[], [], [], [], []];
    for (const row of inState.value) {
      const { u, name, text } = row;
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
      if (filters[key] !== defaults[key]) query[key] = String(filters[key]);
    }
    return query;
  });

  function applyMapQuery(query) {
    clearAllFilters();
    if (typeof query.q === 'string') searchInput.value = query.q;
    for (const [key, initial] of Object.entries(defaults)) {
      const value = query[key];
      if (typeof value !== 'string') continue;
      if (key === 'verificationStatus' && !['all', 'has-coords', 'verified', 'auto-matched', 'uncertain', 'unmatched'].includes(value)) continue;
      if (key === 'completeness' && !['complete', 'incomplete'].includes(value)) continue;
      filters[key] = typeof initial === 'boolean' ? value === 'true' : value;
    }
  }

  function removeFilter(key) {
    if (key === 'query') searchInput.value = '';
    else filters[key] = defaults[key];
  }

  function clearAllFilters() {
    searchInput.value = '';
    Object.assign(filters, defaults);
  }

  return {
    searchInput, filters, continents, countries, statesProvinces, cities, activeFilters,
    activeFilterCount: computed(() => activeFilters.value.length),
    filteredUniversities,
    mappableUniversities: computed(() => filteredUniversities.value.filter(u => u.hasCoordinates)),
    mapQuery, applyMapQuery, removeFilter, clearAllFilters
  };
}

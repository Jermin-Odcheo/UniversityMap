import { computed, reactive, ref, watch } from 'vue';

export function useUniversityFilters(universities) {
  const searchInput = ref('');
  const debouncedQuery = ref('');

  const filters = reactive({
    country: '',
    continent: '',
    stateProvince: '',
    universityName: '',
    verificationStatus: 'all' // 'all' | 'verified' | 'auto-matched' | 'unmatched' | 'uncertain' | 'has-coords'
  });

  let debounceTimer = null;
  watch(searchInput, (val) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debouncedQuery.value = val.trim().toLowerCase();
    }, 180);
  });

  // Reset stateProvince when country changes if it no longer applies
  watch(
    () => filters.country,
    () => {
      filters.stateProvince = '';
    }
  );

  const continents = computed(() => {
    const set = new Set();
    for (const u of universities.value) {
      if (u.continent && u.continent !== 'Unknown') set.add(u.continent);
    }
    return [...set].sort();
  });

  const countries = computed(() => {
    const set = new Set();
    for (const u of universities.value) {
      if (filters.continent && u.continent !== filters.continent) continue;
      set.add(u.normalizedCountry || u.country);
    }
    return [...set].sort();
  });

  const statesProvinces = computed(() => {
    const set = new Set();
    for (const u of universities.value) {
      if (filters.continent && u.continent !== filters.continent) continue;
      if (filters.country && (u.normalizedCountry || u.country) !== filters.country) continue;
      if (u['state-province']) set.add(u['state-province']);
    }
    return [...set].sort();
  });

  const activeFilterCount = computed(() => {
    let count = 0;
    if (debouncedQuery.value) count++;
    if (filters.country) count++;
    if (filters.continent) count++;
    if (filters.stateProvince) count++;
    if (filters.universityName.trim()) count++;
    if (filters.verificationStatus !== 'all') count++;
    return count;
  });

  const filteredUniversities = computed(() => {
    const q = debouncedQuery.value;
    const nameFilter = filters.universityName.trim().toLowerCase();
    const countryFilter = filters.country;
    const continentFilter = filters.continent;
    const stateFilter = filters.stateProvince;
    const statusFilter = filters.verificationStatus;

    return universities.value.filter((u) => {
      if (continentFilter && u.continent !== continentFilter) return false;
      if (countryFilter && (u.normalizedCountry || u.country) !== countryFilter) return false;
      if (stateFilter && u['state-province'] !== stateFilter) return false;
      if (nameFilter && !u.name.toLowerCase().includes(nameFilter)) return false;

      if (statusFilter === 'verified') {
        if (!(u.hasCoordinates && u.location.verified)) return false;
      } else if (statusFilter === 'auto-matched') {
        if (!(u.hasCoordinates && !u.location.verified)) return false;
      } else if (statusFilter === 'unmatched') {
        if (u.hasCoordinates) return false;
      } else if (statusFilter === 'uncertain') {
        if (!(u.hasCoordinates && u.location.status === 'uncertain')) return false;
      } else if (statusFilter === 'has-coords') {
        if (!u.hasCoordinates) return false;
      }

      if (q && !u.searchText.includes(q)) return false;

      return true;
    });
  });

  const mappableUniversities = computed(() =>
    filteredUniversities.value.filter((u) => u.hasCoordinates)
  );

  function clearAllFilters() {
    searchInput.value = '';
    debouncedQuery.value = '';
    filters.country = '';
    filters.continent = '';
    filters.stateProvince = '';
    filters.universityName = '';
    filters.verificationStatus = 'all';
  }

  return {
    searchInput,
    debouncedQuery,
    filters,
    continents,
    countries,
    statesProvinces,
    activeFilterCount,
    filteredUniversities,
    mappableUniversities,
    clearAllFilters
  };
}

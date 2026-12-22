<template>
  <div class="relative flex h-[calc(100vh-3.5rem)] w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
    <!-- Desktop Collapsible Sidebar -->
    <div
      class="hidden h-full shrink-0 transition-all duration-200 md:block"
      :class="sidebarOpen ? 'w-80 lg:w-96' : 'w-0 overflow-hidden'"
    >
      <UniversitySidebar
        v-if="sidebarOpen"
        v-model:search-query="searchInput"
        :filtered-universities="filteredUniversities"
        :mappable-count="mappableUniversities.length"
        :filters="filters"
        :cities="cities"
        :continents="continents"
        :countries="countries"
        :states-provinces="statesProvinces"
        :institution-type-counts="institutionTypeCounts"
        :data-source-counts="dataSourceCounts"
        :active-filter-count="activeFilterCount"
        @select-university="handleSelectUniversity"
        @clear-all="handleClearFilters"
        @collapse="toggleSidebar(false)"
      />
    </div>

    <!-- Main Map Area -->
    <div class="relative min-w-0 flex-1 h-full">
      <!-- Floating Top Search & Controls Overlay -->
      <div class="pointer-events-none absolute left-3 right-14 top-3 z-[410] flex flex-wrap items-center gap-2 sm:left-4 sm:right-16">
        <button
          v-if="!sidebarOpen"
          type="button"
          class="pointer-events-auto hidden h-10 items-center gap-2 rounded-xl border border-slate-200/90 bg-white/95 px-3 text-xs font-semibold text-slate-700 shadow-lg backdrop-blur-md transition hover:bg-slate-50 md:inline-flex dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800"
          @click="toggleSidebar(true)"
        >
          <PanelLeftOpen class="h-4 w-4" />
          <span>Filters</span>
        </button>

        <div v-if="!sidebarOpen" class="pointer-events-auto min-w-0 w-full max-w-md flex-1">
          <UniversitySearch
            v-model="searchInput"
            :results="filteredUniversities"
            @select-university="handleSelectUniversity"
          />
        </div>

        <!-- Mobile Filters Drawer Toggle -->
        <FilterToggle class="md:hidden" :active-filter-count="activeFilterCount" @click="mobileDrawerOpen = true" />

        <ActiveFilters
          :active-filters="activeFilters"
          :count="filteredUniversities.length"
          @clear-all="handleClearFilters"
          @remove="removeFilter"
        />
      </div>

      <!-- Leaflet Interactive Map -->
      <UniversityMap
        ref="mapRef"
        :universities="mappableUniversities"
        :selected-university="selectedUniversity"
        :is-dark="isDark"
        :fit-trigger-key="fitTriggerKey"
        :region-bounds="bounds"
        @select-university="handleMarkerSelect"
        @view-details="handleViewDetailsById"
      />

      <!-- Desktop University Details Slide-Over Panel -->
      <div
        v-if="selectedUniversity"
        class="map-details pointer-events-auto absolute bottom-3 right-3 top-28 z-[420] hidden w-96 max-w-[48%] overflow-hidden rounded-2xl border border-slate-200 shadow-2xl md:block dark:border-slate-800"
      >
        <UniversityDetails
          :university="selectedUniversity"
          @close="selectUniversity(null)"
          @focus-map="focusSelectedOnMap"
          @focus-coords="focusCoordsOnMap"
          @update-verification="updateUniversityVerification"
        />
      </div>

      <!-- Mobile Bottom Sheet for University Details -->
      <div
        v-if="selectedUniversity"
        class="map-details pointer-events-auto fixed inset-x-0 bottom-0 z-[450] max-h-[48vh] overflow-hidden rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl md:hidden dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="mx-auto my-2 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700"></div>
        <div class="max-h-[calc(48vh-1.25rem)] overflow-y-auto">
          <UniversityDetails
            :university="selectedUniversity"
            @close="selectUniversity(null)"
            @focus-map="focusSelectedOnMap"
            @focus-coords="focusCoordsOnMap"
            @update-verification="updateUniversityVerification"
          />
        </div>
      </div>
    </div>

    <!-- Mobile Directory & Filters Drawer -->
    <div
      v-if="mobileDrawerOpen"
      class="fixed inset-0 z-[500] flex md:hidden"
    >
      <div class="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" @click="mobileDrawerOpen = false"></div>
      <div class="relative z-10 h-full w-80 max-w-[88vw] bg-white shadow-2xl dark:bg-slate-900">
        <UniversitySidebar
          v-model:search-query="searchInput"
          :filtered-universities="filteredUniversities"
          :mappable-count="mappableUniversities.length"
          :cities="cities"
          :filters="filters"
          :continents="continents"
          :countries="countries"
          :states-provinces="statesProvinces"
          :institution-type-counts="institutionTypeCounts"
          :data-source-counts="dataSourceCounts"
          :active-filter-count="activeFilterCount"
          @select-university="handleMobileSelect"
          @clear-all="handleClearFilters"
          @collapse="mobileDrawerOpen = false"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { regionBounds, regionQuery } from '../utils/mapRegions.js';
import { useRoute } from 'vue-router';
import ActiveFilters from '../components/ActiveFilters.vue';
import FilterToggle from '../components/FilterToggle.vue';
import { PanelLeftOpen } from 'lucide-vue-next';
import UniversityDetails from '../components/UniversityDetails.vue';
import UniversityMap from '../components/UniversityMap.vue';
import UniversitySearch from '../components/UniversitySearch.vue';
import UniversitySidebar from '../components/UniversitySidebar.vue';
import { useUniversities } from '../composables/useUniversities.js';
import { useUniversityFilters } from '../composables/useUniversityFilters.js';

defineProps({
  isDark: { type: Boolean, default: false }
});

const route = useRoute();
const {
  universities,
  selectedUniversity,
  selectUniversity,
  updateUniversityVerification
} = useUniversities();

const {
  searchInput,
  filters,
  continents,
  countries,
  statesProvinces,
  cities,
  institutionTypeCounts,
  dataSourceCounts,
  activeFilters,
  removeFilter,
  activeFilterCount,
  filteredUniversities,
  mappableUniversities,
  applyMapQuery,
  clearAllFilters
} = useUniversityFilters(universities);

const bounds = computed(() => {
  const narrowed = activeFilters.value.some(chip => !['continent', 'country'].includes(chip.key));
  if (narrowed && mappableUniversities.value.length) return null;
  return regionBounds(filters, universities.value, mappableUniversities.value.length > 0);
});

const mapRef = ref(null);
const sidebarOpen = ref(true);
const mobileDrawerOpen = ref(false);

const fitTriggerKey = computed(() =>
  activeFilters.value.map(chip => chip.label).join('|')
);

function toggleSidebar(open) {
  sidebarOpen.value = open;
  setTimeout(() => mapRef.value?.invalidateSize(), 220);
}

watch(filteredUniversities, rows => {
  if (selectedUniversity.value && !rows.includes(selectedUniversity.value)) selectUniversity(null);
});

function handleSelectUniversity(uni) {
  selectUniversity(uni);
  if (uni?.hasCoordinates) {
    mapRef.value?.focusUniversity(uni);
  }
}

function handleMobileSelect(uni) {
  mobileDrawerOpen.value = false;
  handleSelectUniversity(uni);
}

function handleMarkerSelect(uni) {
  selectUniversity(uni);
}

function handleViewDetailsById(id) {
  selectUniversity(id);
}

function focusSelectedOnMap(uni) {
  mapRef.value?.focusUniversity(uni);
}

function focusCoordsOnMap({ latitude, longitude }) {
  mapRef.value?.focusCoordinates(latitude, longitude, 15);
}

function handleClearFilters() {
  clearAllFilters();
}

const context = JSON.parse(document.getElementById('unimap-context')?.textContent || '{}');
const initialRegion = route.params.region;
watch(
  [() => route.params.region, () => route.query],
  ([region, query]) => {
    const place = region === initialRegion && (context.country || context.continent)
      ? context : regionQuery(region, universities.value);
    applyMapQuery({ ...place, ...query });
  },
  { immediate: true }
);

onMounted(() => {
  if (context.wikidataId) {
    const university = universities.value.find(
      u => u.wikidata_id === context.wikidataId || u.location.wikidataId === context.wikidataId
    );
    if (university) handleSelectUniversity(university);
  }
});
</script>

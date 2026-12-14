<template>
  <div class="relative flex h-[calc(100vh-3.5rem)] w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
    <!-- Desktop Collapsible Sidebar -->
    <div
      class="hidden h-full shrink-0 transition-all duration-200 md:block"
      :class="sidebarOpen ? 'w-80 lg:w-96' : 'w-0 overflow-hidden'"
    >
      <UniversitySidebar
        v-if="sidebarOpen"
        :filtered-universities="filteredUniversities"
        :mappable-count="mappableUniversities.length"
        :selected-id="selectedUniversity?.id"
        :filters="filters"
        :cities="cities"
        :continents="continents"
        :countries="countries"
        :states-provinces="statesProvinces"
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
          <span>Directory</span>
        </button>

        <div class="pointer-events-auto min-w-0 w-full max-w-md flex-1">
          <UniversitySearch
            v-model="searchInput"
            :results="filteredUniversities"
            @select-university="handleSelectUniversity"
          />
        </div>

        <!-- Mobile Filters / Directory Drawer Toggle -->
        <button
          type="button"
          class="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/95 px-3 text-xs font-semibold text-slate-700 shadow-lg backdrop-blur-md md:hidden dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"
          @click="mobileDrawerOpen = true"
        >
          <SlidersHorizontal class="h-4 w-4" />
          <span>Filters</span>
          <span
            v-if="activeFilterCount > 0"
            class="rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white"
          >
            {{ activeFilterCount }}
          </span>
        </button>

        <div v-if="activeFilterCount" class="pointer-events-auto flex w-full min-w-0 items-center gap-2 text-xs">
          <div class="flex max-w-full items-center gap-1.5 overflow-x-auto rounded-xl bg-white/95 p-1.5 shadow-md dark:bg-slate-900/95">
            <span aria-live="polite" class="whitespace-nowrap px-1 font-semibold text-slate-700 dark:text-slate-200">
              {{ filteredUniversities.length.toLocaleString() }} results
            </span>
            <button type="button" class="shrink-0 px-1 text-blue-600 dark:text-blue-300" @click="handleClearFilters">Clear all</button>
            <button v-for="chip in activeFilters" :key="chip.key" type="button"
              :aria-label="'Remove ' + chip.label" @click="removeFilter(chip.key)"
              class="flex shrink-0 items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-blue-800 dark:bg-blue-950 dark:text-blue-200">
              <span class="max-w-44 truncate">{{ chip.label }}</span><X class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <!-- Leaflet Interactive Map -->
      <UniversityMap
        ref="mapRef"
        :universities="mappableUniversities"
        :selected-university="selectedUniversity"
        :is-dark="isDark"
        :fit-trigger-key="fitTriggerKey"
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
          :filtered-universities="filteredUniversities"
          :mappable-count="mappableUniversities.length"
          :selected-id="selectedUniversity?.id"
          start-with-filters
          :cities="cities"
          :filters="filters"
          :continents="continents"
          :countries="countries"
          :states-provinces="statesProvinces"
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
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { X, PanelLeftOpen, SlidersHorizontal } from 'lucide-vue-next';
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
  activeFilters,
  removeFilter,
  activeFilterCount,
  filteredUniversities,
  mappableUniversities,
  clearAllFilters
} = useUniversityFilters(universities);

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

async function applyRouteQueryParams() {
  const context = JSON.parse(document.getElementById('unimap-context')?.textContent || '{}');
  if (context.continent) filters.continent = context.continent;
  if (context.country) filters.country = context.country;
  if (typeof route.query.continent === 'string') {
    filters.continent = route.query.continent;
  }
  if (typeof route.query.country === 'string') {
    filters.country = route.query.country;
  }
  if (typeof route.query.q === 'string') {
    searchInput.value = route.query.q;
  }
  // Apply country bounds before focusing the individual profile location.
  await nextTick();
  if (context.wikidataId) {
    const university = universities.value.find(u => u.location.wikidataId === context.wikidataId);
    if (university) handleSelectUniversity(university);
  }
}

watch(
  () => route.query,
  () => applyRouteQueryParams(),
  { deep: true }
);

onMounted(() => {
  applyRouteQueryParams();
});
</script>

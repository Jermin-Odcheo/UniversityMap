<template>
  <aside
    class="flex h-full flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    aria-label="Map filters"
  >
    <!-- Compact Sidebar Header -->
    <div class="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
      <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
        <SlidersHorizontal class="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
        <span>Filters</span>
        <span
          v-if="activeFilterCount > 0"
          class="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"
        >
          {{ activeFilterCount }}
        </span>
      </div>

      <button
        type="button"
        class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        title="Collapse sidebar"
        aria-label="Collapse sidebar"
        @click="$emit('collapse')"
      >
        <PanelLeftClose class="h-4 w-4" />
      </button>
    </div>

    <!-- Scrollable Filter Content -->
    <div class="flex-1 space-y-3.5 overflow-y-auto p-3.5">
      <!-- 1. Search -->
      <div class="relative z-20">
        <UniversitySearch
          :model-value="searchQuery"
          :results="filteredUniversities"
          @update:model-value="$emit('update:searchQuery', $event)"
          @select-university="$emit('select-university', $event)"
        />
      </div>

      <!-- 2. Institution Type (highlighted), 3. Data Source, 4. Geo Filters, 5. More Filters -->
      <UniversityFilters
        :filters="filters"
        :cities="cities"
        :continents="continents"
        :countries="countries"
        :states-provinces="statesProvinces"
        :institution-type-counts="institutionTypeCounts"
        :data-source-counts="dataSourceCounts"
        :active-filter-count="activeFilterCount"
        @clear-all="$emit('clear-all')"
      />

      <!-- 6. Reset Filters -->
      <button
        type="button"
        class="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        :disabled="activeFilterCount === 0"
        @click="$emit('clear-all')"
      >
        <RotateCcw class="h-3.5 w-3.5" />
        <span>Reset Filters</span>
      </button>

      <!-- 7. Total Matching Institutions / Empty State -->
      <div
        v-if="filteredUniversities.length === 0"
        class="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-center text-xs dark:border-amber-800/60 dark:bg-amber-950/30"
      >
        <SearchX class="mx-auto h-5 w-5 text-amber-500" />
        <p class="mt-1.5 font-semibold text-amber-900 dark:text-amber-200">
          No matching institutions
        </p>
        <p class="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
          Try selecting another institution type, data source, or clearing active filters.
        </p>
        <button
          type="button"
          class="mt-2.5 rounded-lg bg-amber-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-amber-700"
          @click="$emit('clear-all')"
        >
          Reset to Defaults
        </button>
      </div>

      <div
        v-else
        class="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50"
      >
        <div class="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Matching Institutions
        </div>
        <div class="mt-2 grid grid-cols-2 gap-2 text-xs">
          <div class="rounded-lg bg-white p-2 dark:bg-slate-900">
            <div class="text-[11px] text-slate-500 dark:text-slate-400">Total Matched</div>
            <div class="mt-0.5 text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {{ filteredUniversities.length.toLocaleString() }}
            </div>
          </div>
          <div class="rounded-lg bg-white p-2 dark:bg-slate-900">
            <div class="text-[11px] text-slate-500 dark:text-slate-400">On Map</div>
            <div class="mt-0.5 text-base font-bold tabular-nums text-blue-600 dark:text-blue-400">
              {{ mappableCount.toLocaleString() }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { PanelLeftClose, RotateCcw, SearchX, SlidersHorizontal } from 'lucide-vue-next';
import UniversityFilters from './UniversityFilters.vue';
import UniversitySearch from './UniversitySearch.vue';

defineProps({
  searchQuery: { type: String, default: '' },
  filteredUniversities: { type: Array, default: () => [] },
  mappableCount: { type: Number, default: 0 },
  filters: { type: Object, required: true },
  cities: { type: Array, required: true },
  continents: { type: Array, default: () => [] },
  countries: { type: Array, default: () => [] },
  statesProvinces: { type: Array, default: () => [] },
  institutionTypeCounts: { type: Object, default: null },
  dataSourceCounts: { type: Object, default: null },
  activeFilterCount: { type: Number, default: 0 }
});

defineEmits(['update:searchQuery', 'select-university', 'clear-all', 'collapse']);
</script>

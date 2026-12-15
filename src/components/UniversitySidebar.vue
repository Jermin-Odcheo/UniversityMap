<template>
  <aside
    class="flex h-full flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
  >
    <!-- Header Tabs -->
    <div class="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
      <div class="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
        <button
          type="button"
          class="rounded-md px-2.5 py-1 text-xs font-medium transition"
          :class="
            activeTab === 'directory'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          "
          @click="activeTab = 'directory'"
        >
          Directory ({{ filteredUniversities.length.toLocaleString() }})
        </button>
        <button
          type="button"
          class="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition"
          :class="
            activeTab === 'filters'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          "
          @click="activeTab = 'filters'"
        >
          <span>Filters</span>
          <span
            v-if="activeFilterCount > 0"
            class="rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white"
          >
            {{ activeFilterCount }}
          </span>
        </button>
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

    <!-- Filters Tab -->
    <div v-if="activeTab === 'filters'" class="flex-1 overflow-y-auto p-3.5">
      <UniversityFilters
        :filters="filters"
        :cities="cities"
        :continents="continents"
        :countries="countries"
        :states-provinces="statesProvinces"
        :active-filter-count="activeFilterCount"
        @clear-all="$emit('clear-all')"
      />

      <div class="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
        <div class="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Matching Summary
        </div>
        <div class="mt-2 grid grid-cols-2 gap-2 text-xs">
          <div class="rounded-lg bg-white p-2 dark:bg-slate-900">
            <div class="text-slate-400">Total Matched</div>
            <div class="text-sm font-bold text-slate-900 dark:text-white">
              {{ filteredUniversities.length.toLocaleString() }}
            </div>
          </div>
          <div class="rounded-lg bg-white p-2 dark:bg-slate-900">
            <div class="text-slate-400">On Map</div>
            <div class="text-sm font-bold text-blue-600 dark:text-blue-400">
              {{ mappableCount.toLocaleString() }}
            </div>
          </div>
        </div>
        <button
          type="button"
          class="mt-3 w-full rounded-lg bg-blue-600 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
          @click="activeTab = 'directory'"
        >
          View Matching Universities
        </button>
      </div>
    </div>

    <!-- Directory Tab -->
    <UniversityResults
      v-else
      :filtered-universities="filteredUniversities"
      :mappable-count="mappableCount"
      :selected-id="selectedId"
      :active-filter-count="activeFilterCount"
      @select-university="$emit('select-university', $event)"
      @clear-all="$emit('clear-all')"
    />
  </aside>
</template>

<script setup>
import { ref } from 'vue';
import { PanelLeftClose } from 'lucide-vue-next';
import UniversityResults from './UniversityResults.vue';
import UniversityFilters from './UniversityFilters.vue';

const props = defineProps({
  filteredUniversities: { type: Array, default: () => [] },
  mappableCount: { type: Number, default: 0 },
  selectedId: { type: String, default: null },
  filters: { type: Object, required: true },
  cities: { type: Array, required: true },
  startWithFilters: Boolean,
  continents: { type: Array, default: () => [] },
  countries: { type: Array, default: () => [] },
  statesProvinces: { type: Array, default: () => [] },
  activeFilterCount: { type: Number, default: 0 }
});

defineEmits(['select-university', 'clear-all', 'collapse']);

const activeTab = ref(props.startWithFilters ? 'filters' : 'directory');
</script>

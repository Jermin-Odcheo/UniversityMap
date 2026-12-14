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
    <div v-else class="flex flex-1 flex-col overflow-hidden">
      <div
        v-if="activeFilterCount > 0"
        class="flex items-center justify-between border-b border-slate-100 bg-blue-50/70 px-3.5 py-1.5 text-[11px] text-blue-700 dark:border-slate-800 dark:bg-blue-950/30 dark:text-blue-300"
      >
        <span>{{ mappableCount.toLocaleString() }} mapped · {{ filteredUniversities.length.toLocaleString() }} total</span>
        <button type="button" class="font-semibold underline" @click="$emit('clear-all')">
          Reset
        </button>
      </div>

      <div v-if="filteredUniversities.length === 0" class="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <SearchX class="h-8 w-8 text-slate-300 dark:text-slate-600" />
        <p class="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">No universities match</p>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Try clearing one or more active filters.
        </p>
      </div>

      <div v-else class="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
        <button
          v-for="uni in visibleList"
          :key="uni.id"
          type="button"
          class="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/70"
          :class="
            selectedId === uni.id
              ? 'bg-blue-50/80 dark:bg-blue-950/40'
              : ''
          "
          @click="$emit('select-university', uni)"
        >
          <span
            class="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white dark:ring-slate-900"
            :class="statusDotClass(uni)"
          ></span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {{ uni.name }}
            </span>
            <span class="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span class="truncate">
                {{ [uni.location.city, uni['state-province'], uni.normalizedCountry].filter(Boolean).join(', ') }}
              </span>
            </span>
            <span class="mt-1 flex items-center gap-2 text-[11px]">
              <span v-if="uni.domains[0]" class="truncate font-mono text-slate-400 dark:text-slate-500">
                {{ uni.domains[0] }}
              </span>
              <span
                v-if="!uni.hasCoordinates"
                class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400"
              >
                No coordinates
              </span>
              <span
                v-else-if="uni.location.verified"
                class="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                Verified
              </span>
            </span>
          </span>
        </button>

        <div v-if="visibleLimit < filteredUniversities.length" class="p-3 text-center">
          <button
            type="button"
            class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            @click="visibleLimit += 60"
          >
            Load more ({{ (filteredUniversities.length - visibleLimit).toLocaleString() }} remaining)
          </button>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { PanelLeftClose, SearchX } from 'lucide-vue-next';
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
const visibleLimit = ref(60);

watch(
  () => props.filteredUniversities,
  () => {
    visibleLimit.value = 60;
  }
);

const visibleList = computed(() => props.filteredUniversities.slice(0, visibleLimit.value));

function statusDotClass(uni) {
  if (!uni.hasCoordinates) return 'bg-slate-400';
  if (uni.location.verified) return 'bg-emerald-500';
  if (uni.location.status === 'uncertain') return 'bg-amber-500';
  return 'bg-blue-500';
}
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
    <div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Global University Statistics
        </h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Live metrics computed directly from the enriched Hipo University Domains dataset.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          @click="downloadOverrides"
        >
          <Download class="h-3.5 w-3.5" />
          <span>Export Manual Verifications</span>
        </button>
        <router-link
          to="/"
          class="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <MapIcon class="h-3.5 w-3.5" />
          <span>Open Map Explorer</span>
        </router-link>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>Total Universities</span>
          <GraduationCap class="h-4 w-4 text-slate-400" />
        </div>
        <div class="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
          {{ statistics.total.toLocaleString() }}
        </div>
        <div class="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Original Hipo records preserved
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>With Coordinates</span>
          <MapPin class="h-4 w-4 text-blue-500" />
        </div>
        <div class="mt-2 text-2xl font-bold text-blue-600 dark:text-blue-400">
          {{ statistics.withCoordinates.toLocaleString() }}
        </div>
        <div class="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {{ pct(statistics.withCoordinates, statistics.total) }}% geocoded coverage
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>Verified Locations</span>
          <CheckCircle2 class="h-4 w-4 text-emerald-500" />
        </div>
        <div class="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
          {{ statistics.verifiedCount.toLocaleString() }}
        </div>
        <div class="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {{ statistics.autoMatchedUnverifiedCount.toLocaleString() }} auto-matched pending review
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>Unmatched Institutions</span>
          <AlertCircle class="h-4 w-4 text-amber-500" />
        </div>
        <div class="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">
          {{ statistics.unmatchedCount.toLocaleString() }}
        </div>
        <div class="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Flagged for manual verification
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>Represented Countries</span>
          <Globe2 class="h-4 w-4 text-indigo-500" />
        </div>
        <div class="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
          {{ statistics.countriesCount.toLocaleString() }}
        </div>
        <div class="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Across {{ statistics.byContinent.filter(c => c.continent !== 'Unknown').length }} continents
        </div>
      </div>
    </div>

    <!-- Charts Row -->
    <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
      <!-- Continent Distribution Chart -->
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="mb-4 flex items-center justify-between">
          <div>
            <h2 class="text-base font-semibold text-slate-900 dark:text-white">
              Universities by Continent
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Total institutions vs. coordinate-enriched count per continent
            </p>
          </div>
        </div>
        <div class="h-72">
          <canvas ref="continentChartRef"></canvas>
        </div>
      </div>

      <!-- Top Countries Chart -->
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="mb-4 flex items-center justify-between">
          <div>
            <h2 class="text-base font-semibold text-slate-900 dark:text-white">
              Top 12 Countries by University Count
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Stacked comparison of mapped vs. unmatched institutions
            </p>
          </div>
        </div>
        <div class="h-72">
          <canvas ref="countryChartRef"></canvas>
        </div>
      </div>
    </div>

    <!-- Continent Breakdown & Coordinate Sources -->
    <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
        <h2 class="mb-3 text-base font-semibold text-slate-900 dark:text-white">
          Continental Coverage Breakdown
        </h2>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead>
              <tr class="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th class="pb-2 font-semibold">Continent</th>
                <th class="pb-2 text-right font-semibold">Total</th>
                <th class="pb-2 text-right font-semibold">Mapped</th>
                <th class="pb-2 text-right font-semibold">Unmatched</th>
                <th class="pb-2 text-right font-semibold">Coverage</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr
                v-for="row in statistics.byContinent"
                :key="row.continent"
                class="hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <td class="py-2.5 font-medium text-slate-900 dark:text-slate-100">
                  {{ row.continent }}
                </td>
                <td class="py-2.5 text-right text-slate-700 dark:text-slate-300">
                  {{ row.total.toLocaleString() }}
                </td>
                <td class="py-2.5 text-right font-medium text-blue-600 dark:text-blue-400">
                  {{ row.withCoordinates.toLocaleString() }}
                </td>
                <td class="py-2.5 text-right text-amber-600 dark:text-amber-400">
                  {{ row.unmatched.toLocaleString() }}
                </td>
                <td class="py-2.5 text-right font-mono text-slate-600 dark:text-slate-300">
                  {{ pct(row.withCoordinates, row.total) }}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Coordinate Sources -->
      <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 class="mb-3 text-base font-semibold text-slate-900 dark:text-white">
          Coordinate Data Sources
        </h2>
        <div class="space-y-3">
          <div
            v-for="src in statistics.bySource"
            :key="src.source"
            class="space-y-1"
          >
            <div class="flex items-center justify-between text-xs">
              <span class="font-medium text-slate-700 dark:text-slate-200">{{ src.source }}</span>
              <span class="font-mono text-slate-500 dark:text-slate-400">
                {{ src.count.toLocaleString() }} ({{ pct(src.count, statistics.total) }}%)
              </span>
            </div>
            <div class="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                class="h-full rounded-full transition-all"
                :class="sourceBarColor(src.source)"
                :style="{ width: `${pct(src.count, statistics.total)}%` }"
              ></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip
} from 'chart.js';
import { AlertCircle, CheckCircle2, Download, Globe2, GraduationCap, Map as MapIcon, MapPin } from 'lucide-vue-next';
import { useUniversities } from '../composables/useUniversities.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const props = defineProps({
  isDark: { type: Boolean, default: false }
});

const { statistics, exportOverridesJson } = useUniversities();

const continentChartRef = ref(null);
const countryChartRef = ref(null);
let continentChart = null;
let countryChart = null;

function pct(part, total) {
  if (!total) return '0.0';
  return ((part / total) * 100).toFixed(1);
}

function sourceBarColor(source) {
  if (source === 'Wikidata') return 'bg-blue-600';
  if (source.includes('OpenStreetMap')) return 'bg-emerald-500';
  if (source === 'Unavailable') return 'bg-amber-500';
  return 'bg-indigo-500';
}

function downloadOverrides() {
  const json = exportOverridesJson();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'verified_overrides.json';
  a.click();
  URL.revokeObjectURL(url);
}

function renderCharts() {
  const stats = statistics.value;
  if (!stats || stats.total === 0) return;

  const isDark = document.documentElement.classList.contains('dark');
  const tickColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(148, 163, 184, 0.2)';

  if (continentChartRef.value) {
    continentChart?.destroy();
    const items = stats.byContinent.filter((c) => c.continent !== 'Unknown');
    continentChart = new Chart(continentChartRef.value, {
      type: 'bar',
      data: {
        labels: items.map((c) => c.continent),
        datasets: [
          {
            label: 'With Coordinates',
            data: items.map((c) => c.withCoordinates),
            backgroundColor: '#2563eb',
            borderRadius: 6
          },
          {
            label: 'Unmatched',
            data: items.map((c) => c.unmatched),
            backgroundColor: '#f59e0b',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: tickColor, boxWidth: 12, font: { size: 11 } } }
        },
        scales: {
          x: { stacked: true, ticks: { color: tickColor, font: { size: 11 } }, grid: { display: false } },
          y: { stacked: true, ticks: { color: tickColor, font: { size: 11 } }, grid: { color: gridColor } }
        }
      }
    });
  }

  if (countryChartRef.value) {
    countryChart?.destroy();
    const topCountries = stats.byCountry.slice(0, 12);
    countryChart = new Chart(countryChartRef.value, {
      type: 'bar',
      data: {
        labels: topCountries.map((c) => c.country),
        datasets: [
          {
            label: 'With Coordinates',
            data: topCountries.map((c) => c.withCoordinates),
            backgroundColor: '#10b981',
            borderRadius: 4
          },
          {
            label: 'Unmatched',
            data: topCountries.map((c) => c.unmatched),
            backgroundColor: '#cbd5e1',
            borderRadius: 4
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: tickColor, boxWidth: 12, font: { size: 11 } } }
        },
        scales: {
          x: { stacked: true, ticks: { color: tickColor, font: { size: 11 } }, grid: { color: gridColor } },
          y: { stacked: true, ticks: { color: tickColor, font: { size: 11 } }, grid: { display: false } }
        }
      }
    });
  }
}

watch([statistics, () => props.isDark], () => renderCharts());

onMounted(() => renderCharts());
onBeforeUnmount(() => {
  continentChart?.destroy();
  countryChart?.destroy();
});
</script>

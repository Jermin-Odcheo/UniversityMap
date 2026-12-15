<template>
  <div ref="wrapperRef" :class="{ 'has-imagery': imagery }" class="relative h-full w-full select-none">
    <div ref="mapContainerRef" class="h-full w-full z-0"></div>

    <!-- Top-Right Map Action Controls -->
    <div class="pointer-events-auto absolute right-3 top-3 flex flex-col gap-2"
      :class="menuOpen ? 'z-[460]' : 'z-[400]'">
      <div class="relative" @keydown.esc="menuOpen = false"
        @focusout="!$event.currentTarget.contains($event.relatedTarget) && (menuOpen = false)">
        <button type="button" aria-label="Map layers" :title="'Map layers - ' + styleName"
          :aria-expanded="menuOpen" @click="menuOpen = !menuOpen"
          class="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-blue-700 shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300">
          <component :is="styles[styleName]" class="h-5 w-5" />
        </button>
        <div v-if="menuOpen" @mousedown.prevent class="absolute right-11 top-12 w-48 rounded-xl bg-white p-2 text-xs text-slate-800 shadow-xl dark:bg-slate-900 dark:text-white">
          <button v-for="(icon, name) in styles" :key="name" type="button"
            :aria-pressed="styleName === name" :disabled="isImagery(name) && !apiKey"
            class="flex w-full items-center gap-2 rounded-lg p-3 font-semibold hover:bg-slate-100 disabled:opacity-50 aria-pressed:bg-blue-100 aria-pressed:text-blue-900 dark:hover:bg-slate-700"
            @click="switchStyle(name)">
            <component :is="icon" class="h-4 w-4" />{{ name }}
            <Check v-if="styleName === name" class="ml-auto h-4 w-4" />
          </button>
          <p v-if="!apiKey" class="p-2">Satellite and Hybrid require a MapTiler key.</p>
        </div>
      </div>
      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white/95 text-slate-700 shadow-md backdrop-blur transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800"
        :title="universities[0]?.campusPoint ? 'Show all locations' : 'Reset map to global view'"
        aria-label="Reset map view"
        @click="resetView"
      >
        <RotateCcw class="h-4 w-4" />
      </button>

      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white/95 text-slate-700 shadow-md backdrop-blur transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800"
        :title="isFullscreen ? 'Exit fullscreen' : 'Fullscreen map'"
        :aria-label="isFullscreen ? 'Exit fullscreen' : 'Fullscreen map'"
        @click="toggleFullscreen"
      >
        <Minimize2 v-if="isFullscreen" class="h-4 w-4" />
        <Maximize2 v-else class="h-4 w-4" />
      </button>
    </div>


    <div v-if="notice" role="status"
      class="absolute left-3 top-28 z-[390] max-w-[65%] rounded-lg bg-white px-3 py-2 text-xs text-slate-800 shadow">
      {{ notice }}
      <button v-if="notice" class="ml-2 underline" @click="notice = ''">Dismiss</button>
    </div>
    <a v-if="imagery" href="https://www.maptiler.com/" target="_blank" rel="noopener"
      class="absolute bottom-1 left-2 z-[390]">
      <img src="https://api.maptiler.com/resources/logo.svg" alt="MapTiler" width="100" />
    </a>
    <div v-if="styleName === 'Heatmap'" class="pointer-events-none absolute bottom-8 left-3 z-[390] w-44 rounded-xl bg-white/95 px-3 py-2 text-[11px] text-slate-700 shadow-md dark:bg-slate-900/95 dark:text-white">
      <div class="flex justify-between font-semibold">
        <span>Density</span><span>{{ universities.length.toLocaleString() }} mapped</span>
      </div>
      <div class="my-1 h-1.5 rounded-full bg-gradient-to-r" :style="{ background: gradientBar }"></div>
      <div class="flex justify-between"><span>Low</span><span>Medium</span><span>High</span></div>
    </div>
    <div v-else
      class="pointer-events-auto absolute bottom-12 left-3 z-[400] hidden rounded-xl border border-slate-200/90 bg-white/92 px-3 py-2 text-[11px] shadow-md backdrop-blur-md lg:block dark:border-slate-700 dark:bg-slate-900/92"
    >
      <div class="flex items-center gap-3 font-medium text-slate-700 dark:text-slate-200">
        <span class="inline-flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
          Verified
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-full bg-blue-600"></span>
          Auto-Matched
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-full bg-amber-500"></span>
          Uncertain
        </span>
        <span class="border-l border-slate-200 pl-3 text-slate-500 dark:border-slate-700 dark:text-slate-400">
          {{ universities.length.toLocaleString() }} plotted
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import L from '../utils/leafletSetup.js';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.heat';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { isValidLatLng } from '../utils/coordinateValidator.js';
import { Flame, Layers, Map as MapIcon, Satellite, Check, Maximize2, Minimize2, RotateCcw } from 'lucide-vue-next';
import { escapeHtml, markerPlace, buildUniversityPopupHtml, createUniversityMarkerIcon } from './UniversityMarker.vue';

const props = defineProps({
  universities: { type: Array, default: () => [] },
  selectedUniversity: { type: Object, default: null },
  isDark: { type: Boolean, default: false },
  regionBounds: { type: Array, default: null },
  fitTriggerKey: { type: String, default: '' }
});

const emit = defineEmits(['select-university', 'view-details']);

const wrapperRef = ref(null);
const mapContainerRef = ref(null);
const isFullscreen = ref(false);

let map = null;
let tileLayer = null;
let clusterGroup = null;
const markerById = new Map();

const styles = { Standard: MapIcon, Heatmap: Flame, Satellite, Hybrid: Layers };
const apiKey = import.meta.env.VITE_MAPTILER_KEY?.trim();
const menuOpen = ref(false);
const styleName = ref('Standard');
const loadingTiles = ref(false);
const plotting = ref(false);
const notice = ref('');
const osmCredit = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const isImagery = name => name === 'Satellite' || name === 'Hybrid';
const imagery = computed(() => isImagery(styleName.value));
const gradient = { 0.15: '#2563eb', 0.38: '#10b981', 0.6: '#facc15', 0.78: '#f97316', 0.95: '#dc2626' };
const gradientBar = `linear-gradient(to right, ${Object.values(gradient).join(', ')})`;
let heatLayer;

function heatOptions() {
  const zoom = map.getZoom();
  return {
    radius: Math.min(28, 10 + zoom),
    blur: Math.min(22, 10 + zoom),
    maxZoom: 6, max: 3, minOpacity: 0.18, gradient
  };
}

// Leaflet.heat draws in overlayPane, below the shared marker and cluster pane.
function syncHeatmap() {
  if (styleName.value !== 'Heatmap') {
    heatLayer?.remove();
    heatLayer = null;
    return;
  }

  const points = props.universities.filter(hasPoint).map(u => [u.location.latitude, u.location.longitude]);
  if (heatLayer) heatLayer.setLatLngs(points);
  else heatLayer = L.heatLayer(points, heatOptions()).addTo(map);
}

function switchStyle(name) {
  menuOpen.value = false;
  if (tileLayer && name === styleName.value) return;
  const standard = !isImagery(name);
  if (!standard && !apiKey) return;
  const reuseOSM = tileLayer && standard && !imagery.value;
  const changeOverlay = (name === 'Heatmap') !== (styleName.value === 'Heatmap');
  styleName.value = name;
  notice.value = '';
  if (changeOverlay) syncHeatmap();
  if (reuseOSM) return;
  const url = standard
    ? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
    : `https://api.maptiler.com/maps/${name.toLowerCase()}-v4/256/{z}/{x}/{y}.jpg?key=${encodeURIComponent(apiKey)}`;
  tileLayer?.remove();
  const layer = L.tileLayer(url, {
    attribution: standard ? osmCredit : '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> ' + osmCredit,
    className: standard && props.isDark ? 'osm-dark-tiles' : '',
    maxZoom: 19,
    updateWhenIdle: true
  });
  tileLayer = layer;
  let failures = 0;
  layer.on('loading', () => {
    failures = 0;
    loadingTiles.value = true;
  });
  layer.on('tileerror', () => failures++);
  layer.on('load', () => {
    if (layer !== tileLayer) return;
    loadingTiles.value = false;
    if (failures && !standard) {
      // Leaflet still reads the layer's map after firing its load event.
      queueMicrotask(() => {
        if (!map || layer !== tileLayer) return;
        switchStyle('Standard');
        notice.value = `${name} unavailable. Showing Standard.`;
      });
    }
  });
  layer.addTo(map);
}

let tip;
function showTip({ layer }) {
  if (layer.isPopupOpen()) return;
  const cluster = Boolean(layer.getChildCount);
  const projected = map.latLngToContainerPoint(layer.getLatLng());
  tip.options.direction = projected.y < 160 ? 'bottom' : 'top';
  const records = cluster ? layer.getAllChildMarkers().map(m => m.options.university) : [layer.options.university];
  const title = cluster ? markerPlace(records) : records[0].name || 'Unnamed university';
  const subtitle = cluster ? `${records.length.toLocaleString()} universities` : markerPlace(records);
  tip.options.offset = L.point(0, tip.options.direction === 'bottom' ? (cluster ? 32 : 6) : (cluster ? -32 : -45));
  tip.setContent(`${escapeHtml(title)}<small>${escapeHtml(subtitle)}</small>`)
    .setLatLng(layer.getLatLng()).openOn(map);
}

function initMap() {
  if (!mapContainerRef.value) return;

  map = L.map(mapContainerRef.value, {
    center: [22, 12],
    zoom: 2,
    minZoom: 2,
    maxZoom: 18,
    zoomControl: false,
    worldCopyJump: true
  });

  L.control.zoom({ position: 'bottomright' }).addTo(map);

  map.attributionControl.setPrefix(false);
  switchStyle('Standard');
  tip = L.tooltip({ direction: 'top', className: 'uni-tip', opacity: 1 });
  map.on('movestart popupopen', () => tip.remove());
  map.on('click', () => { menuOpen.value = false; });

  clusterGroup = L.markerClusterGroup({
    zoomToBoundsOnClick: true,
    spiderfyDistanceMultiplier: 1.6,
    maxClusterRadius: zoom => zoom < 5 ? 66 : zoom < 10 ? 54 : 42,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    iconCreateFunction(cluster) {
      const count = cluster.getChildCount();
      let sizeClass = 'marker-cluster-uni-sm';
      let dim = 34;
      if (count >= 1000) {
        sizeClass = 'marker-cluster-uni-xl';
        dim = 54;
      } else if (count >= 100) {
        sizeClass = 'marker-cluster-uni-lg';
        dim = 46;
      } else if (count >= 20) {
        sizeClass = 'marker-cluster-uni-md';
        dim = 40;
      }
      return L.divIcon({
        html: `<span>${count}</span>`,
        className: `marker-cluster-uni ${sizeClass}`,
        iconSize: L.point(dim, dim)
      });
    }
  });

  clusterGroup.on('mouseover clustermouseover', showTip);
  clusterGroup.on('mouseout clustermouseout click clusterclick', () => tip.remove());
  map.addLayer(clusterGroup);
  map.on('zoomend', () => heatLayer?.setOptions(heatOptions()));

  // Delegate clicks on "View Details" inside any Leaflet popup
  map.on('popupopen', (e) => {
    const popupEl = e.popup.getElement();
    if (!popupEl) return;
    const btn = popupEl.querySelector('[data-view-details-id]');
    if (btn) {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-view-details-id');
        if (id) emit('view-details', id);
      });
    }
  });

  renderMarkers();
}

let batchFrame;
function hasPoint(uni) {
  return uni?.hasCoordinates && isValidLatLng(uni.location?.latitude, uni.location?.longitude);
}

function renderMarkers() {
  if (!clusterGroup) return;
  cancelAnimationFrame(batchFrame);
  tip.remove();
  clusterGroup.clearLayers();
  markerById.clear();

  const rows = props.universities;
  let index = 0;

  // Keep both icon construction and clustering inside cancellable batches.
  function addBatch() {
    const markers = [];
    const selectedId = props.selectedUniversity?.id;
    const end = Math.min(index + 800, rows.length);
    for (; index < end; index++) {
      const uni = rows[index];
      if (!hasPoint(uni) || markerById.has(uni.id)) continue;
      const { latitude, longitude } = uni.location;
      const isSelected = uni.id === selectedId;
      const marker = L.marker([latitude, longitude], {
        university: uni,
        title: uni.name,
        riseOnHover: true,
        zIndexOffset: isSelected ? 1000 : 0,
        icon: createUniversityMarkerIcon(uni, isSelected)
      });

      marker.bindPopup(() => buildUniversityPopupHtml(uni), {
        maxWidth: 310,
        closeButton: true
      });

      marker.on('click', () => {
        emit('select-university', uni);
      });

      markerById.set(uni.id, marker);
      markers.push(marker);
    }
    clusterGroup.addLayers(markers);
    plotting.value = index < rows.length;
    if (plotting.value) batchFrame = requestAnimationFrame(addBatch);
  }
  plotting.value = rows.length > 800;
  if (plotting.value) batchFrame = requestAnimationFrame(addBatch);
  else addBatch();
}

function focusCoordinates(lat, lng, zoom = 14) {
  if (!map || !isValidLatLng(lat, lng)) return;
  map.flyTo([lat, lng], Math.max(map.getZoom(), zoom), { duration: 0.75 });
}

function focusUniversity(uni) {
  if (!map || !hasPoint(uni)) return;
  const { latitude, longitude } = uni.location;
  const marker = markerById.get(uni.id);
  if (marker && clusterGroup.hasLayer(marker)) {
    clusterGroup.zoomToShowLayer(marker, () => {
      if (!map || markerById.get(uni.id) !== marker) return;
      map.flyTo([latitude, longitude], Math.max(map.getZoom(), 14), { duration: 0.65 });
      marker.openPopup();
    });
  } else {
    focusCoordinates(latitude, longitude, 14);
  }
}

function fitToCurrentUniversities() {
  if (!map) return;
  const latLngs = props.regionBounds ?? props.universities
    .filter(hasPoint)
    .map((u) => [u.location.latitude, u.location.longitude]);
  if (latLngs.length === 0) return;
  if (latLngs.length === 1) {
    map.flyTo(latLngs[0], 13, { duration: 0.65 });
    return;
  }
  const bounds = L.latLngBounds(latLngs);
  map.fitBounds(bounds, { padding: [48, 48], maxZoom: 12, animate: true });
}

function resetView() {
  if (!map) return;
  if (props.universities[0]?.campusPoint) return fitToCurrentUniversities();
  map.flyTo([22, 12], 2, { duration: 0.7 });
}

async function toggleFullscreen() {
  if (!wrapperRef.value) return;
  try {
    if (!document.fullscreenElement) {
      await wrapperRef.value.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch {
    isFullscreen.value = !isFullscreen.value;
  }
}

function onFullscreenChange() {
  isFullscreen.value = Boolean(document.fullscreenElement);
  setTimeout(() => map?.invalidateSize(), 150);
}

watch(
  [() => props.universities, () => props.fitTriggerKey],
  ([rows, key], [previous, oldKey]) => {
    if (rows !== previous) {
      renderMarkers();
      syncHeatmap();
    }
    if (key !== oldKey || (key && !previous.length && rows.length)) {
      if (key) fitToCurrentUniversities();
      else resetView();
    }
  }
);

watch(
  () => props.selectedUniversity,
  (next, prev) => {
    if (prev && markerById.has(prev.id)) {
      markerById.get(prev.id).setZIndexOffset(0).setIcon(createUniversityMarkerIcon(prev, false));
    }
    if (next && markerById.has(next.id)) {
      markerById.get(next.id).setZIndexOffset(1000).setIcon(createUniversityMarkerIcon(next, true));
    }
  }
);

watch(
  () => props.isDark,
  (dark) => {
    if (!tileLayer || imagery.value) return;
    const container = tileLayer.getContainer();
    if (container) {
      container.classList.toggle('osm-dark-tiles', dark);
    }
  }
);

onMounted(() => {
  initMap();
  if (props.fitTriggerKey) fitToCurrentUniversities();
  document.addEventListener('fullscreenchange', onFullscreenChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  cancelAnimationFrame(batchFrame);
  heatLayer = null;
  map?.remove();
  map = null;
});

defineExpose({
  focusUniversity,
  focusCoordinates,
  fitToCurrentUniversities,
  resetView,
  invalidateSize: () => map?.invalidateSize()
});
</script>

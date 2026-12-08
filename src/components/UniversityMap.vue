<template>
  <div ref="wrapperRef" class="relative h-full w-full select-none">
    <div ref="mapContainerRef" class="h-full w-full z-0"></div>

    <!-- Top-Right Map Action Controls -->
    <div class="pointer-events-auto absolute right-3 top-3 z-[400] flex flex-col gap-2">
      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white/95 text-slate-700 shadow-md backdrop-blur transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800"
        title="Reset map to global view"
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

    <!-- Bottom-Left Legend & Coverage Pill -->
    <div
      class="pointer-events-auto absolute bottom-5 left-3 z-[400] hidden rounded-xl border border-slate-200/90 bg-white/92 px-3 py-2 text-[11px] shadow-md backdrop-blur-md sm:block dark:border-slate-700 dark:bg-slate-900/92"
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
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import L from '../utils/leafletSetup.js';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { Maximize2, Minimize2, RotateCcw } from 'lucide-vue-next';
import { buildUniversityPopupHtml, createUniversityMarkerIcon } from './UniversityMarker.vue';

const props = defineProps({
  universities: { type: Array, default: () => [] },
  selectedUniversity: { type: Object, default: null },
  isDark: { type: Boolean, default: false },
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

  tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
    className: props.isDark ? 'osm-dark-tiles' : ''
  }).addTo(map);

  clusterGroup = L.markerClusterGroup({
    chunkedLoading: true,
    chunkInterval: 100,
    chunkDelay: 20,
    maxClusterRadius: 50,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    iconCreateFunction(cluster) {
      const count = cluster.getChildCount();
      let sizeClass = 'marker-cluster-uni-sm';
      let dim = 34;
      if (count >= 100) {
        sizeClass = 'marker-cluster-uni-lg';
        dim = 44;
      } else if (count >= 20) {
        sizeClass = 'marker-cluster-uni-md';
        dim = 38;
      }
      return L.divIcon({
        html: `<span>${count}</span>`,
        className: `marker-cluster-uni ${sizeClass}`,
        iconSize: L.point(dim, dim)
      });
    }
  });

  map.addLayer(clusterGroup);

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

function renderMarkers() {
  if (!clusterGroup) return;
  clusterGroup.clearLayers();
  markerById.clear();

  const markers = [];
  const selectedId = props.selectedUniversity?.id;

  for (const uni of props.universities) {
    if (!uni.hasCoordinates) continue;
    const { latitude, longitude } = uni.location;
    const isSelected = uni.id === selectedId;
    const marker = L.marker([latitude, longitude], {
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
}

function focusCoordinates(lat, lng, zoom = 14) {
  if (!map || typeof lat !== 'number' || typeof lng !== 'number') return;
  map.flyTo([lat, lng], Math.max(map.getZoom(), zoom), { duration: 0.75 });
}

function focusUniversity(uni) {
  if (!map || !uni?.hasCoordinates) return;
  const { latitude, longitude } = uni.location;
  const marker = markerById.get(uni.id);
  if (marker && clusterGroup) {
    clusterGroup.zoomToShowLayer(marker, () => {
      map.flyTo([latitude, longitude], Math.max(map.getZoom(), 14), { duration: 0.65 });
      marker.openPopup();
    });
  } else {
    focusCoordinates(latitude, longitude, 14);
  }
}

function fitToCurrentUniversities() {
  if (!map || props.universities.length === 0) return;
  if (props.universities.length > 3500) {
    resetView();
    return;
  }
  const latLngs = props.universities
    .filter((u) => u.hasCoordinates)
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
  () => props.universities,
  (next, prev) => {
    renderMarkers();
    if ((!prev || prev.length === 0) && next.length > 0 && props.fitTriggerKey.replace(/\|/g, '')) {
      fitToCurrentUniversities();
    }
  }
);

watch(
  () => props.fitTriggerKey,
  (val, prev) => {
    if (val !== prev) {
      fitToCurrentUniversities();
    }
  }
);

watch(
  () => props.selectedUniversity,
  (next, prev) => {
    if (prev && markerById.has(prev.id)) {
      markerById.get(prev.id).setIcon(createUniversityMarkerIcon(prev, false));
    }
    if (next && markerById.has(next.id)) {
      markerById.get(next.id).setIcon(createUniversityMarkerIcon(next, true));
    }
  }
);

watch(
  () => props.isDark,
  (dark) => {
    if (!tileLayer) return;
    const container = tileLayer.getContainer();
    if (container) {
      container.classList.toggle('osm-dark-tiles', dark);
    }
  }
);

onMounted(() => {
  initMap();
  document.addEventListener('fullscreenchange', onFullscreenChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onFullscreenChange);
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

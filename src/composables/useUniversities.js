import { computed, ref, shallowRef } from 'vue';
import {
  computeUniversityStatistics,
  loadEnrichedUniversities,
  loadLocalOverrides,
  saveLocalOverrides
} from '../services/universityService.js';
import { isValidLatLng } from '../utils/coordinateValidator.js';

const universities = shallowRef([]);
const loading = ref(false);
const loaded = ref(false);
const error = ref(null);
const selectedUniversityId = ref(null);

export function useUniversities() {
  async function init() {
    if (loaded.value || loading.value) return;
    loading.value = true;
    error.value = null;
    try {
      const list = await loadEnrichedUniversities();
      universities.value = list;
      loaded.value = true;
    } catch (err) {
      error.value = err?.message || 'Failed to load university dataset.';
    } finally {
      loading.value = false;
    }
  }

  const selectedUniversity = computed(() => {
    if (!selectedUniversityId.value) return null;
    return universities.value.find((u) => u.id === selectedUniversityId.value) || null;
  });

  function selectUniversity(universityOrId) {
    if (!universityOrId) {
      selectedUniversityId.value = null;
      return;
    }
    selectedUniversityId.value =
      typeof universityOrId === 'string' ? universityOrId : universityOrId.id;
  }

  function updateUniversityVerification(id, patch) {
    const idx = universities.value.findIndex((u) => u.id === id);
    if (idx === -1) return;
    const current = universities.value[idx];
    const nextLoc = {
      ...current.location,
      ...patch
    };
    const hasCoords = isValidLatLng(nextLoc.latitude, nextLoc.longitude);
    const updated = {
      ...current,
      hasCoordinates: hasCoords,
      location: {
        ...nextLoc,
        latitude: hasCoords ? Number(nextLoc.latitude) : null,
        longitude: hasCoords ? Number(nextLoc.longitude) : null,
        status: hasCoords ? (nextLoc.verified ? 'verified' : nextLoc.status || 'matched') : 'unmatched',
        needsManualVerification: hasCoords ? !nextLoc.verified : true
      }
    };

    const nextList = [...universities.value];
    nextList[idx] = updated;
    universities.value = nextList;

    const overrides = loadLocalOverrides();
    overrides[id] = {
      latitude: updated.location.latitude,
      longitude: updated.location.longitude,
      city: updated.location.city,
      campus: updated.location.campus,
      address: updated.location.address,
      source: updated.location.source,
      verified: updated.location.verified,
      status: updated.location.status
    };
    saveLocalOverrides(overrides);
  }

  function exportOverridesJson() {
    return JSON.stringify(loadLocalOverrides(), null, 2);
  }

  const statistics = computed(() => computeUniversityStatistics(universities.value));

  return {
    universities,
    loading,
    loaded,
    error,
    selectedUniversity,
    selectedUniversityId,
    statistics,
    init,
    selectUniversity,
    updateUniversityVerification,
    exportOverridesJson
  };
}

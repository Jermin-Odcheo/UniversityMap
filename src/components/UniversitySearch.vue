<template>
  <div ref="containerRef" class="relative w-full">
    <div
      class="flex items-center rounded-xl border border-slate-200/90 bg-white/95 shadow-lg shadow-slate-900/5 backdrop-blur-md transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900/95"
    >
      <Search class="ml-3.5 h-4 w-4 shrink-0 text-slate-400" />
      <input
        aria-label="Search universities, countries or cities"
        :value="modelValue"
        type="text"
        :placeholder="placeholder"
        class="min-w-0 w-full bg-transparent px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
        @input="onInput"
        @focus="dropdownOpen = true"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="selectTopMatch"
        @keydown.esc="dropdownOpen = false"
      />
      <button
        v-if="modelValue"
        type="button"
        class="mr-2 flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        aria-label="Clear search"
        @click="clearSearch"
      >
        <X class="h-3.5 w-3.5" />
      </button>
    </div>

    <!-- Instant Autocomplete Suggestions -->
    <div
      v-if="!loading && dropdownOpen && modelValue.trim().length >= 2"
      class="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
    >
      <div
        v-if="suggestions.length === 0"
        class="px-4 py-3 text-xs text-slate-500 dark:text-slate-400"
      >
        No matching universities found for "{{ modelValue.trim() }}".
      </div>
      <button
        v-for="(uni, index) in suggestions"
        :class="{ 'bg-blue-50 dark:bg-blue-950': highlighted === index }"
        :data-suggestion="index"
        :key="uni.id"
        type="button"
        class="flex w-full items-start gap-2.5 px-3.5 py-2 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/80"
        @click="pickSuggestion(uni)"
      >
        <span
          class="mt-1.5 h-2 w-2 shrink-0 rounded-full"
          :class="statusDotClass(uni)"
          :title="statusLabel(uni)"
        ></span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
            {{ uni.name }}
          </span>
          <span class="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{{ uni.location.city ? `${uni.location.city}, ` : '' }}{{ uni.normalizedCountry }}</span>
            <span v-if="uni.domains?.[0]" class="text-slate-400 dark:text-slate-500">· {{ uni.domains[0] }}</span>
          </span>
        </span>
        <span
          v-if="!uni.hasCoordinates"
          class="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400"
        >
          No coords
        </span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { nextTick, watch, computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { Search, X } from 'lucide-vue-next';

const props = defineProps({
  loading: Boolean,
  modelValue: { type: String, default: '' },
  results: { type: Array, default: () => [] },
  placeholder: {
    type: String,
    default: 'University, country or city'
  }
});

const emit = defineEmits(['update:modelValue', 'select-university']);

const containerRef = ref(null);
const dropdownOpen = ref(false);

const suggestions = computed(() => props.results.slice(0, 8));

const highlighted = ref(-1);
watch(suggestions, () => { highlighted.value = -1; });

function move(direction) {
  dropdownOpen.value = true;
  const size = suggestions.value.length;
  if (!size) return;
  highlighted.value = highlighted.value < 0 ? (direction > 0 ? 0 : size - 1)
    : (highlighted.value + direction + size) % size;
  nextTick(() => containerRef.value?.querySelector(`[data-suggestion="${highlighted.value}"]`)?.scrollIntoView({ block: 'nearest' }));
}

function onInput(event) {
  emit('update:modelValue', event.target.value);
  dropdownOpen.value = true;
}

function clearSearch() {
  emit('update:modelValue', '');
  dropdownOpen.value = false;
}

function pickSuggestion(uni) {
  dropdownOpen.value = false;
  emit('select-university', uni);
}

function selectTopMatch() {
  if (props.modelValue.trim() && suggestions.value.length > 0) {
    pickSuggestion(suggestions.value[Math.max(0, highlighted.value)]);
  }
}

function statusDotClass(uni) {
  if (!uni.hasCoordinates) return 'bg-slate-400';
  if (uni.location.verified) return 'bg-emerald-500';
  if (uni.location.status === 'uncertain') return 'bg-amber-500';
  return 'bg-blue-500';
}

function statusLabel(uni) {
  if (!uni.hasCoordinates) return 'Unavailable coordinates';
  if (uni.location.verified) return 'Verified coordinates';
  if (uni.location.status === 'uncertain') return 'Uncertain match';
  return 'Auto-matched coordinates';
}

function handleOutsideClick(e) {
  if (containerRef.value && !containerRef.value.contains(e.target)) {
    dropdownOpen.value = false;
  }
}

onMounted(() => document.addEventListener('click', handleOutsideClick));
onBeforeUnmount(() => document.removeEventListener('click', handleOutsideClick));
</script>

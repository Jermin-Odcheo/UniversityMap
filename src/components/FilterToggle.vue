<template>
  <button
    type="button"
    class="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/95 px-3 text-xs font-semibold text-slate-700 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"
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
</template>

<script setup>
import { SlidersHorizontal } from 'lucide-vue-next';

defineProps({ activeFilterCount: { type: Number, required: true } });
</script>

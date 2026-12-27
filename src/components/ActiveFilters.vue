<template>
  <div v-if="activeFilters.length" class="pointer-events-auto flex w-full min-w-0 items-center gap-2 text-xs">
    <div class="flex max-w-full items-center gap-1.5 overflow-x-auto rounded-xl bg-white/95 p-1.5 shadow-md dark:bg-slate-900/95">
      <span aria-live="polite" class="whitespace-nowrap px-1 font-semibold text-slate-700 dark:text-slate-200">
        {{ count.toLocaleString() }} results
      </span>
      <button type="button" class="shrink-0 px-1 text-blue-600 dark:text-blue-300" @click="$emit('clear-all')">Clear all</button>
      <button v-for="chip in activeFilters" :key="chip.key" type="button"
        :aria-label="'Remove ' + chip.label" @click="$emit('remove', chip.key)"
        class="flex shrink-0 items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-blue-800 dark:bg-blue-950 dark:text-blue-200">
        <span class="max-w-44 truncate">{{ chip.label }}</span><X class="h-3.5 w-3.5" />
      </button>
    </div>
  </div>
</template>

<script setup>
import { X } from 'lucide-vue-next';

defineProps({
  activeFilters: { type: Array, required: true },
  count: { type: Number, required: true }
});
defineEmits(['remove', 'clear-all']);
</script>

<template>
  <header
    class="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90"
  >
    <div class="mx-auto flex h-14 max-w-full items-center justify-between gap-3 px-4 sm:px-6">
      <!-- Brand -->
      <a href="/" class="flex items-center gap-2.5 text-slate-900 dark:text-white">

        <div class="leading-tight">
          <div class="text-blue-400 font-bold tracking-tight lg:text-lg">
            UniMap
          </div>
          <div class="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 lg:block">
            Hipo Dataset · Wikidata &amp; OpenStreetMap
          </div>
        </div>
      </a>

      <!-- Desktop Nav Links -->
      <nav class="hidden items-center gap-1 md:flex">
        <a
          v-for="item in navItems"
          :key="item.to"
          :href="item.to"
          class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors"
          :class="
            isActive(item.to)
              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
          "
        >
          <component :is="item.icon" class="h-4 w-4" />
          <span>{{ item.label }}</span>
        </a>
      </nav>

      <!-- Right Controls -->
      <div class="flex items-center gap-2">
        <div
          v-if="statistics.total > 0"
          class="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 xl:flex"
        >
          <span class="inline-block h-2 w-2 rounded-full bg-blue-500"></span>
          <span>{{ statistics.withCoordinates.toLocaleString() }} / {{ statistics.total.toLocaleString() }} mapped</span>
        </div>

        <button
          type="button"
          class="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
          :title="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
          @click="$emit('toggle-theme')"
        >
          <Sun v-if="isDark" class="h-4 w-4 text-amber-400" />
          <Moon v-else class="h-4 w-4" />
        </button>

        <button
          type="button"
          class="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 md:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          aria-label="Toggle navigation menu"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          <X v-if="mobileMenuOpen" class="h-4 w-4" />
          <Menu v-else class="h-4 w-4" />
        </button>
      </div>
    </div>

    <!-- Mobile Nav Drawer -->
    <div
      v-if="mobileMenuOpen"
      class="border-t border-slate-200 bg-white px-4 py-2 md:hidden dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex flex-col gap-1">
        <a
          v-for="item in navItems"
          :key="item.to"
          :href="item.to"
          class="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
          :class="
            isActive(item.to)
              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          "
          @click="mobileMenuOpen = false"
        >
          <component :is="item.icon" class="h-4 w-4" />
          <span>{{ item.label }}</span>
        </a>
      </div>
    </div>
  </header>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { BarChart3, Compass, Info, Map as MapIcon, Menu, Moon, Sun, X } from 'lucide-vue-next';

defineProps({
  isDark: { type: Boolean, default: false },
  statistics: {
    type: Object,
    default: () => ({ total: 0, withCoordinates: 0 })
  }
});

defineEmits(['toggle-theme']);

const route = useRoute();
const mobileMenuOpen = ref(false);

const navItems = [
  { to: '/', label: 'Interactive Map', icon: MapIcon },
  { to: '/universities', label: 'University Directory', icon: Compass },
  { to: '/statistics', label: 'Statistics', icon: BarChart3 },
  { to: '/about', label: 'About', icon: Info },
];

function isActive(path) {
  return path === '/universities' ? route.path.startsWith('/universities') || route.path.startsWith('/university/') : route.path === path;
}
</script>


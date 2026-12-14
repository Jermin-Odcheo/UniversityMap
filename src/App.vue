<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
    <Navbar :is-dark="isDark" :statistics="statistics" @toggle-theme="toggleTheme" />

    <div v-if="!isDirectory && loading && !loaded" class="flex h-[calc(100vh-3.5rem)] items-center justify-center p-6">
      <div class="flex flex-col items-center gap-3 text-center">
        <div class="h-9 w-9 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
        <p class="text-sm font-medium text-slate-600 dark:text-slate-300">
          Loading global university dataset...
        </p>
      </div>
    </div>

    <div v-else-if="!isDirectory && error" class="mx-auto max-w-lg p-6">
      <div class="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
        <div class="font-semibold">Unable to load dataset</div>
        <p class="mt-1 text-xs">{{ error }}</p>
      </div>
    </div>

    <main v-else>
      <router-view :is-dark="isDark" />
    </main>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import Navbar from './components/Navbar.vue';
import { useUniversities } from './composables/useUniversities.js';

const { loading, loaded, error, statistics, init } = useUniversities();
const route = useRoute();
const isDirectory = computed(() => route.name === 'directory');

const THEME_KEY = 'gue_theme';
const isDark = ref(false);

function applyTheme(dark) {
  isDark.value = dark;
  document.documentElement.classList.toggle('dark', dark);
}

function toggleTheme() {
  const next = !isDark.value;
  applyTheme(next);
  try {
    localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
  } catch {
    // Ignore storage error
  }
}

onMounted(() => {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') {
      applyTheme(true);
    } else if (saved === 'light') {
      applyTheme(false);
    } else if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      applyTheme(true);
    }
  } catch {
    // Ignore storage error
  }
  if (!isDirectory.value) init();
});
</script>

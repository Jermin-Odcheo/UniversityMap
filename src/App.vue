<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
    <Navbar :is-dark="isDark" :statistics="statistics" @toggle-theme="toggleTheme" />

    <div v-if="!isDirectory && error" class="mx-auto max-w-lg p-6">
      <div class="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
        <div class="font-semibold">Unable to load dataset</div>
        <p class="mt-1 text-xs">{{ error }}</p>
      </div>
    </div>

    <main v-else>
      <router-view :is-dark="isDark" />
    </main>
    
    <Analytics />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Analytics } from '@vercel/analytics/vue';
import Navbar from './components/Navbar.vue';
import { useUniversities } from './composables/useUniversities.js';

const { error, statistics } = useUniversities();
const route = useRoute();
const isDirectory = computed(() => route.name === 'directory');

const THEME_KEY = 'gue_theme';
const isDark = ref(document.documentElement.classList.contains('dark'));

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

</script>

<template>
  <div class="atlas">
    <article class="sheet atlas-content" v-html="content"></article>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { statisticsContent, statisticsTitle } from '../utils/statisticsContent.js';
import { directorySources } from '../utils/directoryContent.js';
import { buildCatalog } from '../utils/seoCatalog.js';

const article = document.getElementById('seo-content');
const content = ref(article?.querySelector('.geo-stats') ? article.innerHTML : '');
onMounted(async () => {
  article?.remove();
  if (content.value) return;
  document.title = statisticsTitle;
  try {
    const { default: records } = await import('../data/universities_enriched.json');
    content.value = statisticsContent(buildCatalog(records)) + directorySources;
  } catch {
    content.value = '<p>Unable to load statistics. <a href="/statistics">Try again</a>.</p>';
  }
});
</script>

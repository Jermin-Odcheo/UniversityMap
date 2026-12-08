import { createRouter, createWebHashHistory } from 'vue-router';
import StatisticsDashboard from '../components/StatisticsDashboard.vue';
import MapView from "@/views/MapView.vue";

const routes = [
  {
    path: '/',
    name: 'map',
    component: MapView,
    meta: { title: 'Interactive Map — Global University Explorer' }
  }
];

const router = createRouter({
  history: createWebHashHistory(),
  routes
});

router.afterEach((to) => {
  if (to.meta?.title) {
    document.title = to.meta.title;
  }
});

export default router;

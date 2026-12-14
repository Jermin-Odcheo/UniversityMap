import { createRouter, createWebHistory } from 'vue-router';
const MapView = () => import('../views/MapView.vue');

const routes = [
  {
    path: '/',
    name: 'map',
    component: MapView,
    meta: { title: 'UniMap' }
  },
  { path: '/statistics', name: 'statistics', component: () => import('../views/StatisticsView.vue') },
  { path: '/universities', name: 'directory', component: () => import('../views/DirectoryView.vue') },
  { path: '/universities/:region', component: MapView },
  { path: '/universities/:region/page/:page', component: MapView },
  { path: '/university/:slug', component: MapView },
  { path: '/:pathMatch(.*)*', component: () => import('../views/NotFound.vue') }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;

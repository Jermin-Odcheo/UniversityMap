import { createRouter, createWebHistory } from 'vue-router';
const MapView = () => import('../views/MapView.vue');

const routes = [
  {
    path: '/',
    name: 'map',
    component: MapView,
    meta: { title: 'UniMap', needsUniversities: true }
  },
  { path: '/statistics', name: 'statistics', component: () => import('../views/StatisticsView.vue') },
  { path: '/about', name: 'about', component: () => import('../views/AboutView.vue') },
  { path: '/universities', name: 'directory', component: () => import('../views/DirectoryView.vue') },
  { path: '/universities/:region', component: MapView, meta: { needsUniversities: true } },
  { path: '/universities/:region/page/:page', component: MapView, meta: { needsUniversities: true } },
  { path: '/universities/:region/:slug', name: 'profile', component: () => import('../views/ProfileView.vue') },
  { path: '/university/:slug', component: () => import('../views/ProfileView.vue') },
  { path: '/:pathMatch(.*)*', component: () => import('../views/NotFound.vue') }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;

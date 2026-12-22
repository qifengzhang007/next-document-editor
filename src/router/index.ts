import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'article-list',
    component: () => import('../views/ArticleList.vue'),
  },
  {
    path: '/editor',
    name: 'article-create',
    component: () => import('../views/ArticleEditor.vue'),
  },
  {
    path: '/editor/:id',
    name: 'article-edit',
    component: () => import('../views/ArticleEditor.vue'),
  },
  {
    path: '/preview/:id',
    name: 'article-preview',
    component: () => import('../views/ArticlePreview.vue'),
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router

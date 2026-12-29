import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const DocView = () => import('./views/DocView.vue')
const PlaygroundView = () => import('./views/PlaygroundView.vue')
const EditorView = () => import('./views/EditorView.vue')
const ProLandingView = () => import('./views/ProLandingView.vue')
const ProDemoView = () => import('./pro/ProDemoView.vue')
const SceneDemoView = () => import('./pro/SceneDemoView.vue')

export const playgroundRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: DocView,
    beforeEnter(to) {
      if (typeof to.query.example === 'string' && to.query.example) {
        return { path: '/examples', query: to.query }
      }
    },
  },
  { path: '/examples', name: 'examples', component: PlaygroundView },
  { path: '/editor', name: 'editor', component: EditorView },
  { path: '/pro', name: 'pro', component: ProLandingView },
  { path: '/pro/demo', name: 'pro-demo', component: ProDemoView },
  { path: '/pro/demo/:path(.*)*', name: 'pro-demo-sub', component: ProDemoView },
  { path: '/pro/scene-demo', name: 'pro-scene-demo', component: SceneDemoView },
  { path: '/pro/scene-demo/:path(.*)*', name: 'pro-scene-demo-sub', component: SceneDemoView },
  { path: '/docs', redirect: '/' },
  { path: '/docs/style', redirect: '/style/' },
  {
    path: '/docs/style/:path(.*)*',
    redirect: (to) => {
      const rest = ([] as string[]).concat((to.params.path as string | string[]) || []).filter(Boolean).join('/')
      return rest ? `/style/${rest}` : '/style/'
    },
  },
  { path: '/docs/:path(.*)*', name: 'docs-page', component: DocView },
  { path: '/components', name: 'components', component: DocView },
  { path: '/components/:path(.*)*', name: 'component-page', component: DocView },
  { path: '/style', name: 'style', component: DocView },
  { path: '/style/:path(.*)*', name: 'style-page', component: DocView },
]

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior() {
    return false
  },
  routes: playgroundRoutes,
})

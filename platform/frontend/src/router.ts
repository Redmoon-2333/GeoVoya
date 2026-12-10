import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'
import { demoMode } from './demo'

export const router = createRouter({
  // The shared Site serves another course at its root. Keep demo navigation
  // and refreshed deep links inside the woodland entry when mounted there.
  history: /^\/woodland(?:\/|$)/.test(location.pathname) ? createWebHashHistory() : createWebHistory(),
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.path === '/' && from.path === '/') return false
    const top = (document.querySelector('.app-header')?.clientHeight || 64) + 18
    return to.hash ? { el: to.hash, top } : { top: 0 }
  },
  routes: [
    { path: '/', component: () => import('./pages/ExpeditionEntry.vue'), meta: { title: '课程入口' } },
    { path: '/explore', component: () => import('./pages/ExplorePage.vue'), meta: { title: '空间探索' } },
    { path: '/inquiry', component: () => import('./pages/InquiryPage.vue'), meta: { title: '专题探究' } },
    { path: '/archive', component: () => import('./pages/ArchivePage.vue'), meta: { title: '科考档案馆' } },
    { path: '/outcomes', component: () => import('./pages/OutcomesPage.vue'), meta: { title: '成果交流' } },
    { path: '/feedback', component: () => import('./pages/FeedbackPage.vue'), meta: { title: '学习反馈' } },
    { path: '/library', component: () => import('./pages/LibraryPage.vue'), meta: { title: '课程资料库' } },
    { path: '/methods', component: () => import('./pages/MethodsPage.vue'), meta: { title: '望闻问切' } },
    { path: '/geography', redirect: '/geography/tianmu' },
    { path: '/geography/tianmu', component: () => import('./pages/GeographyPage.vue'), meta: { title: '垂直地带性探究' } },
    { path: '/geography/atlas', component: () => import('./pages/GeographyPage.vue'), meta: { title: '星球植被图鉴' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach((to, from) => {
  const tab = to.path === '/archive' ? String(to.query.tab) : ''
  if (tab === 'workbench' || tab === 'board') {
    const { tab: _tab, ...rest } = to.query
    return { path: '/inquiry', query: demoMode && rest.demo !== '1' ? { ...rest, tab, demo: '1' } : { ...rest, tab } }
  }
  if (demoMode && to.query.demo !== '1') return { ...to, query: { ...to.query, demo: '1' } }
  if (typeof from.query.journey === 'string' && !to.query.journey && /^\/(?:methods|explore|inquiry|outcomes|feedback|archive|library|geography)(?:\/|$)/.test(to.path)) {
    return { path: to.path, hash: to.hash, query: { ...to.query, journey: from.query.journey } }
  }
})

router.afterEach((to) => {
  document.title = `${to.meta.title || '课程入口'} · 天目·寻境`
})

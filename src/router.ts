import { watch } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { configured, loadMe, me, supabase } from './supabase.ts'
import AuthView from './views/AuthView.vue'
import OrdersView from './views/OrdersView.vue'
import OrderNewView from './views/OrderNewView.vue'
import OrderView from './views/OrderView.vue'
import ReportView from './views/ReportView.vue'
import UsersView from './views/UsersView.vue'
import TrackView from './views/TrackView.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: OrdersView },
    { path: '/new', component: OrderNewView, meta: { role: 'client' } },
    { path: '/order/:id', component: OrderView },
    { path: '/report', component: ReportView, meta: { role: 'dispatcher' } },
    { path: '/users', component: UsersView, meta: { role: 'dispatcher' } },
    { path: '/login', component: AuthView, meta: { public: true } },
    { path: '/track/:token', component: TrackView, meta: { public: true } },
    { path: '/:any(.*)', redirect: '/' },
  ],
})

let ready: Promise<void> | null = null
router.beforeEach(async (to) => {
  if (!configured) return
  // A failed profile request must not lock the app: fall through to the login page and allow a retry.
  ready ??= loadMe().catch((e) => {
    console.error(e)
    ready = null
  })
  await ready
  if (to.path === '/login' && me.value) return '/'
  if (to.meta.public) return
  if (!me.value) return '/login'
  if (to.meta.role && to.meta.role !== me.value.role) return '/'
})

if (configured)
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') me.value = null
  })
watch(me, (user) => {
  if (!user && !router.currentRoute.value.meta.public) void router.push('/login')
})

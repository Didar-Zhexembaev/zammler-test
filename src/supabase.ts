import { ref, onMounted, onUnmounted } from 'vue'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database, FailReason, OrderStatus, Profile, Slot } from './types/database.ts'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const configured = Boolean(url && key)

// PKCE returns ?code= after email confirmation; the default #access_token would clash with hash routing.
// The cast is safe: without a configuration App.vue shows a hint instead of the screens that use the client.
export const supabase = (
  url && key ? createClient<Database>(url, key, { auth: { flowType: 'pkce' } }) : null
) as SupabaseClient<Database>

export const me = ref<Profile | null>(null)

export async function loadMe() {
  const {
    data: { session },
  } = await supabase.auth.getSession()
  me.value = session ? await run(supabase.from('profiles').select('*').eq('id', session.user.id).single()) : null
}

/** Awaits a Supabase query, returns its data, throws its error. */
export async function run<R extends { data: unknown; error: unknown }>(query: PromiseLike<R>) {
  const { data, error } = await query
  if (error) throw error as Error
  return data as Extract<R, { error: null }>['data']
}

export const ACTIVE: readonly OrderStatus[] = ['new', 'assigned', 'in_transit', 'failed']
export const CLOSED: readonly OrderStatus[] = ['delivered', 'returned', 'cancelled']
export const SLOTS = ['09-12', '12-15', '15-18', '18-21'] as const satisfies Slot[]
export const REASONS: readonly FailReason[] = ['no_answer', 'refused', 'wrong_address', 'reschedule', 'damaged']

// shortcut: newest 500 closed orders only, add server-side search and paging when history outgrows it.
export async function fetchOrders() {
  const byStatus = (list: readonly OrderStatus[]) => supabase.from('orders').select('*').in('status', list)
  const [active, closed] = await Promise.all([
    run(byStatus(ACTIVE).order('delivery_date').order('slot').order('number')),
    run(byStatus(CLOSED).order('number', { ascending: false }).limit(500)),
  ])
  return [...active, ...closed]
}

// shortcut: 15 s polling, switch to Supabase Realtime when dispatchers need instant updates.
export function usePolling(load: () => Promise<void>) {
  const tick = () => {
    if (!document.hidden) void load()
  }
  let timer: ReturnType<typeof setInterval> | undefined
  onMounted(() => {
    void load()
    timer = setInterval(tick, 15000)
    document.addEventListener('visibilitychange', tick)
  })
  onUnmounted(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', tick)
  })
}

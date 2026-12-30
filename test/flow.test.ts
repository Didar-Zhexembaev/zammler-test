import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { startLocalSupabase } from './local-supabase.ts'

const K1 = 'a0000000-0000-4000-8000-000000000002'
const K2 = 'a0000000-0000-4000-8000-000000000003'
type Local = { url: string; key: string; stop(): void | Promise<void> }
// Clients have no database types on purpose: these tests also send what the app never would.
let local: Local
let anon: SupabaseClient
let client1: SupabaseClient, client2: SupabaseClient, dispatcher: SupabaseClient
let courier1: SupabaseClient, courier2: SupabaseClient
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty' }).format(new Date())

const connect = () => createClient(local.url, local.key, { auth: { persistSession: false, autoRefreshToken: false } })
async function login(name: string) {
  const c = connect()
  const { error } = await c.auth.signInWithPassword({ email: `${name}@example.com`, password: 'Demo2026!' })
  assert.equal(error, null)
  return c
}
type Reply = PromiseLike<{ data: any; error: { message: string } | null }>
async function ok(q: Reply) {
  const { data, error } = await q
  assert.equal(error, null, error?.message)
  return data
}
async function fails(q: Reply, message: string) {
  const { error } = await q
  assert.ok(error, `expected ${message}`)
  assert.match(error.message, new RegExp(message))
}
const newOrder = (over = {}) => ({
  p_pickup_address: 'Алматы, Толе би 1',
  p_delivery_address: 'Алматы, Абая 10',
  p_recipient_name: 'Тест',
  p_recipient_phone: '+7 700 100 20 30',
  p_description: 'Коробка',
  p_weight_kg: 1.5,
  p_comment: '',
  p_delivery_date: today,
  p_slot: '18-21',
  ...over,
})
const assign = (id: string, courier = K1) =>
  dispatcher.rpc('assign_courier', { p_order: id, p_courier: courier, p_delivery_date: today, p_slot: '18-21' })
const secret = async (id: string) => (await ok(client1.from('order_secrets').select('*').eq('order_id', id)))[0]
const status = async (id: string) => (await ok(dispatcher.from('orders').select('*').eq('id', id)))[0].status

before(async () => {
  // TEST_SUPABASE_URL runs the same tests on a real stack and changes its data, so the usual SUPABASE_URL is ignored.
  const { TEST_SUPABASE_URL: url, TEST_SUPABASE_KEY: key } = process.env
  local = url ? { url, key: key ?? '', stop() {} } : { key: 'key', ...(await startLocalSupabase()) }
  anon = connect()
  client1 = await login('client1')
  client2 = await login('client2')
  dispatcher = await login('dispatcher')
  courier1 = await login('courier1')
  courier2 = await login('courier2')
})
after(() => local.stop())

test('happy path: create, assign, pick up, deliver with the code', async () => {
  const id = await ok(client1.rpc('create_order', newOrder()))
  await ok(assign(id))
  await ok(courier1.rpc('pick_up_order', { p_order: id }))
  const { code, track_token } = await secret(id)
  const tracked = await ok(anon.rpc('track_order', { p_token: track_token }))
  assert.equal(tracked.code, code)
  assert.equal(tracked.courier_name, 'Ерлан Жумабеков')
  const wrong = code === '0000' ? '1111' : '0000'
  assert.equal(await ok(courier1.rpc('deliver_order', { p_order: id, p_code: wrong })), false)
  assert.equal(await status(id), 'in_transit')
  assert.equal(await ok(courier1.rpc('deliver_order', { p_order: id, p_code: code })), true)
  assert.equal(await status(id), 'delivered')
  const done = await ok(anon.rpc('track_order', { p_token: track_token }))
  assert.equal(done.code, null)
  assert.deepEqual(
    done.events.map((e: { status: string }) => e.status),
    ['new', 'assigned', 'in_transit', 'delivered'],
  )
})

test('failed attempt: reassign to another courier or return', async () => {
  const id = await ok(client1.rpc('create_order', newOrder()))
  await ok(assign(id))
  await fails(courier1.rpc('fail_order', { p_order: id, p_reason: 'no_answer' }), 'bad_status')
  await ok(courier1.rpc('pick_up_order', { p_order: id }))
  await fails(courier1.rpc('fail_order', { p_order: id, p_reason: null }), 'reason_required')
  await ok(courier1.rpc('fail_order', { p_order: id, p_reason: 'no_answer', p_note: 'x' }))
  await ok(assign(id, K2))
  assert.equal((await ok(courier1.from('orders').select('*').eq('id', id))).length, 0)
  await ok(courier2.rpc('pick_up_order', { p_order: id }))
  await ok(courier2.rpc('fail_order', { p_order: id, p_reason: 'refused' }))
  await ok(dispatcher.rpc('return_order', { p_order: id }))
  assert.equal(await status(id), 'returned')
  await fails(assign(id), 'bad_status')
})

test('code locks after five wrong tries and reassigning unlocks it', async () => {
  const id = await ok(client1.rpc('create_order', newOrder()))
  await ok(assign(id))
  await ok(courier1.rpc('pick_up_order', { p_order: id }))
  const { code } = await secret(id)
  for (let i = 0; i < 5; i++) {
    assert.equal(await ok(courier1.rpc('deliver_order', { p_order: id, p_code: 'nope' })), false)
  }
  await fails(courier1.rpc('deliver_order', { p_order: id, p_code: code }), 'code_locked')
  await ok(courier1.rpc('fail_order', { p_order: id, p_reason: 'reschedule' }))
  await ok(assign(id))
  await ok(courier1.rpc('pick_up_order', { p_order: id }))
  assert.equal(await ok(courier1.rpc('deliver_order', { p_order: id, p_code: code })), true)
})

test('isolation: nobody reads or changes what is not theirs', async () => {
  const id = await ok(client1.rpc('create_order', newOrder()))
  await ok(assign(id))
  assert.equal((await ok(client2.from('orders').select('*').eq('id', id))).length, 0)
  assert.equal((await ok(courier2.from('orders').select('*').eq('id', id))).length, 0)
  assert.equal((await ok(courier1.from('orders').select('*').eq('id', id))).length, 1)
  assert.equal((await ok(courier1.from('order_secrets').select('*'))).length, 0, 'courier must not see codes')
  assert.equal((await ok(client2.from('order_events').select('*').eq('order_id', id))).length, 0)
  await fails(anon.from('orders').select('*'), 'permission denied')
  await fails(client1.from('orders').update({ status: 'delivered' }).eq('id', id), 'permission denied')
  await fails(client1.from('profiles').update({ role: 'dispatcher' }).eq('id', K1), 'permission denied')
  await fails(client1.rpc('move_order', { p_order: id, p_status: 'delivered' }), 'permission denied')
  await fails(anon.rpc('create_order', newOrder()), 'permission denied')
  await fails(courier2.rpc('pick_up_order', { p_order: id }), 'forbidden')
  await fails(client2.rpc('cancel_order', { p_order: id }), 'forbidden')
  await fails(courier1.rpc('cancel_order', { p_order: id }), 'forbidden')
  await fails(client1.rpc('cancel_order', { p_order: id }), 'bad_status')
  await fails(
    client1.rpc('assign_courier', { p_order: id, p_courier: K1, p_delivery_date: today, p_slot: '18-21' }),
    'forbidden',
  )
  await fails(client1.rpc('report', { p_from: today, p_to: today }), 'forbidden')
  await fails(client1.rpc('set_role', { p_user: K1, p_role: 'client' }), 'forbidden')
  await ok(dispatcher.rpc('cancel_order', { p_order: id }))
})

test('input rules', async () => {
  await fails(client1.rpc('create_order', newOrder({ p_delivery_date: '2020-01-01' })), 'date_in_past')
  await fails(client1.rpc('create_order', newOrder({ p_recipient_phone: 'abc' })), 'check constraint')
  await fails(client1.rpc('create_order', newOrder({ p_weight_kg: 0 })), 'check constraint')
  await fails(dispatcher.rpc('create_order', newOrder()), 'forbidden')
  const id = await ok(client1.rpc('create_order', newOrder()))
  await fails(assign(id, 'a0000000-0000-4000-8000-000000000004'), 'not_a_courier')
  await ok(client1.rpc('cancel_order', { p_order: id }))
})

test('sign-up always gives the client role; the dispatcher can promote', async () => {
  const c = connect()
  const { data, error } = await c.auth.signUp({
    email: `new-${Date.now()}@example.com`,
    password: 'Secret123',
    options: { data: { full_name: 'Новый', phone: '+77001112233', role: 'dispatcher' } },
  })
  assert.equal(error, null)
  const mine = await ok(c.from('profiles').select('*'))
  assert.deepEqual(
    mine.map((p: { full_name: string; role: string }) => [p.full_name, p.role]),
    [['Новый', 'client']],
  )
  await ok(dispatcher.rpc('set_role', { p_user: data.user!.id, p_role: 'courier' }))
  await fails(
    dispatcher.rpc('set_role', { p_user: 'a0000000-0000-4000-8000-000000000001', p_role: 'client' }),
    'own_role',
  )
  await fails(dispatcher.rpc('set_role', { p_user: K2, p_role: 'client' }), 'has_active_orders')
})

test('report counts seeded history', async () => {
  // Days before today are untouched by the other tests.
  const day = (n: number) => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10)
  const r = await ok(dispatcher.rpc('report', { p_from: day(-6), p_to: day(-1) }))
  assert.equal(r.total, 7)
  assert.deepEqual(r.by_status, { delivered: 5, returned: 1, cancelled: 1 })
  assert.equal(r.first_attempt, 4)
  assert.deepEqual(
    r.couriers.map((c: { full_name: string; delivered: number; failed: number }) => [
      c.full_name,
      c.delivered,
      c.failed,
    ]),
    [
      ['Ерлан Жумабеков', 3, 1],
      ['Марина Ким', 2, 1],
    ],
  )
})

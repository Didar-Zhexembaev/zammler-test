import { test } from 'node:test'
import assert from 'node:assert/strict'
import { effectScope, nextTick, ref } from 'vue'
import { useOrderTable, type OrderColumnId, type OrderRow } from '../src/orderTable.ts'

const order = (id: number, o: Partial<OrderRow>): OrderRow => ({
  id: String(id),
  number: id,
  client_id: 'c',
  courier_id: null,
  courier: undefined,
  recipient_phone: '',
  comment: '',
  created_at: '',
  delivery_date: '2027-01-05',
  slot: '09-12',
  pickup_address: 'А',
  delivery_address: 'А',
  recipient_name: 'А',
  description: 'А',
  weight_kg: 1,
  status: 'new',
  ...o,
})
const a = order(999, {
  status: 'delivered',
  slot: '12-15',
  recipient_name: 'Яна',
  delivery_address: 'Абая, 10',
  weight_kg: 2.5,
  courier: 'Ержан',
})
const b = order(1000, { status: 'new', recipient_name: 'Әсел', delivery_address: 'Абая, 9', weight_kg: 2.25 })
const c = order(1001, {
  status: 'failed',
  delivery_date: '2026-12-31',
  slot: '18-21',
  recipient_name: 'Борис',
  delivery_address: 'Сатпаева, 1',
  weight_kg: 10,
  courier: 'Айдос',
})

test('orders sort by field in both directions', () =>
  effectScope().run(async () => {
    const data = ref([b, c, a])
    const table = useOrderTable(data)
    const ids = () => table.getRowModel().rows.map((r) => r.original.number)
    const click = (id: OrderColumnId) => {
      table.getColumn(id)!.toggleSorting()
      return ids()
    }

    assert.deepEqual(click('number'), [999, 1000, 1001])
    assert.deepEqual(click('number'), [1001, 1000, 999])
    assert.deepEqual(click('number'), [1000, 1001, 999], 'third click restores the loaded order')
    assert.deepEqual(click('date'), [1001, 1000, 999], 'date, then slot')
    assert.deepEqual(click('slot'), [1000, 999, 1001])
    assert.deepEqual(click('delivery'), [1000, 999, 1001], 'house 9 before house 10')
    assert.deepEqual(click('recipient'), [1000, 1001, 999], 'Ә before Б')
    assert.deepEqual(click('weight'), [1000, 999, 1001])
    assert.deepEqual(click('status'), [1000, 1001, 999], 'workflow order')
    assert.deepEqual(click('courier'), [1001, 999, 1000])
    assert.deepEqual(click('courier'), [999, 1001, 1000], 'no courier stays last')
    data.value = [a, b]
    await nextTick()
    assert.deepEqual(ids(), [999, 1000], 'sorting survives a refresh')
  }))

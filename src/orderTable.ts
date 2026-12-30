import type { Ref } from 'vue'
import type { Column, ColumnDef, SortFn } from '@tanstack/vue-table'
import { createSortedRowModel, rowSortingFeature, tableFeatures, useTable } from '@tanstack/vue-table'
import type { Order, OrderStatus } from './types/database.ts'

/** `courier` is the courier's name, undefined until one is assigned. */
export type OrderRow = Order & { courier: string | undefined }

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel() })
type Sort = SortFn<typeof features, OrderRow>

// The Kazakh alphabet contains the Russian one, so this order suits both languages.
const { compare } = new Intl.Collator(['kk', 'ru'], { numeric: true })
const text: Sort = (a, b, id) => compare(a.getValue<string>(id), b.getValue<string>(id))
const number: Sort = (a, b, id) => a.getValue<number>(id) - b.getValue<number>(id)
// Statuses go in workflow order, the alphabet would mix finished and waiting orders.
const FLOW: OrderStatus[] = ['new', 'assigned', 'in_transit', 'failed', 'delivered', 'returned', 'cancelled']

const columns = [
  { id: 'number', accessorKey: 'number', sortFn: number },
  { id: 'date', accessorFn: (o) => `${o.delivery_date} ${o.slot}`, sortFn: text },
  { id: 'slot', accessorKey: 'slot', sortFn: text },
  { id: 'pickup', accessorKey: 'pickup_address', sortFn: text },
  { id: 'delivery', accessorKey: 'delivery_address', sortFn: text },
  { id: 'recipient', accessorKey: 'recipient_name', sortFn: text },
  { id: 'courier', accessorKey: 'courier', sortFn: text, sortUndefined: 'last' },
  { id: 'description', accessorKey: 'description', sortFn: text },
  { id: 'weight', accessorKey: 'weight_kg', sortFn: number },
  { id: 'status', accessorFn: (o) => FLOW.indexOf(o.status), sortFn: number },
] as const satisfies ColumnDef<typeof features, OrderRow>[]

/** Column ids match the `f.*` locale keys. */
export type OrderColumnId = (typeof columns)[number]['id']
export type OrderColumn = Column<typeof features, OrderRow>

export const useOrderTable = (data: Ref<OrderRow[]>) =>
  useTable({ features, columns, data, getRowId: (o: OrderRow) => o.id, sortDescFirst: false })

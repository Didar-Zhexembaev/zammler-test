<script setup lang="ts">
import { computed, ref } from 'vue'
import { ACTIVE, CLOSED, fetchOrders, me, run, supabase, usePolling } from '../supabase.ts'
import { fmtDay, t } from '../i18n.ts'
import { ArrowDown, ArrowUp, Plus, Search } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import ErrorAlert from '../components/ErrorAlert.vue'
import ListSkeleton from '../components/ListSkeleton.vue'
import { statusIcons } from '../statusIcons.ts'
import StatusBadge from '../components/StatusBadge.vue'
import RouteLine from '../components/RouteLine.vue'
import SortButton from '../components/SortButton.vue'
import { useOrderTable, type OrderColumnId } from '../orderTable.ts'
import type { Order, OrderStatus } from '../types/database.ts'

type Tab = 'attention' | 'active' | 'closed'
const TILES: OrderStatus[] = ['new', 'failed', 'assigned', 'in_transit']

const isDispatcher = me.value?.role === 'dispatcher'
const isCourier = me.value?.role === 'courier'
const tabs: Partial<Record<Tab, readonly OrderStatus[]>> = {
  ...(isDispatcher && { attention: ['new', 'failed'] }),
  // A failed order waits for the dispatcher, so the courier has nothing left to do with it.
  active: isCourier ? ['assigned', 'in_transit'] : ACTIVE,
  closed: isCourier ? [...CLOSED, 'failed'] : CLOSED,
}
const tab = ref<Tab>(isDispatcher ? 'attention' : 'active')
const only = ref<OrderStatus | null>(null) // one status picked with a tile, overrides the tab
const search = ref('')
const orders = ref<Order[] | null>(null)
const names = ref<Record<string, string>>({})
const error = ref<unknown>(null)

usePolling(async () => {
  try {
    const [list, people] = await Promise.all([fetchOrders(), run(supabase.from('profiles').select('*'))])
    orders.value = list
    names.value = Object.fromEntries(people.map((p) => [p.id, p.full_name]))
    error.value = null
  } catch (e) {
    error.value = e
  }
})

const countStatus = (s: OrderStatus) => orders.value?.filter((o) => o.status === s).length ?? 0
const count = (key: Tab) => orders.value?.filter((o) => tabs[key]?.includes(o.status)).length ?? 0
const shown = computed(() => {
  const q = search.value.trim().toLowerCase()
  return (
    orders.value
      ?.filter(
        (o) =>
          (only.value ? o.status === only.value : tabs[tab.value]?.includes(o.status)) &&
          `${o.number} ${o.recipient_name} ${o.recipient_phone} ${o.pickup_address} ${o.delivery_address}`
            .toLowerCase()
            .includes(q),
      )
      .map((o) => ({ ...o, courier: names.value[o.courier_id ?? ''] })) ?? []
  )
})

const table = useOrderTable(shown)
// Header cells follow the row layout: a cell that shows two fields has two sort buttons.
const cells: OrderColumnId[][] = [
  ['number'],
  ['date', 'slot'],
  ['pickup', 'delivery'],
  isCourier ? ['recipient', 'description', 'weight'] : ['recipient', 'courier'],
  ['status'],
]
const column = (id: OrderColumnId) => table.getColumn(id)!
const sortedBy = computed(() => cells.flat().find((id) => column(id).getIsSorted()))
const direction = computed(() => (sortedBy.value ? column(sortedBy.value).getIsSorted() : false))
const sortBy = (id: OrderColumnId | '') => (id ? column(id).toggleSorting(false) : table.resetSorting(true))
</script>

<template>
  <div class="mb-5 flex items-center justify-between gap-4">
    <h1>{{ isCourier ? t('nav.tasks') : t('nav.orders') }}</h1>
    <Button v-if="me?.role === 'client'" as-child size="lg"
      ><RouterLink to="/new"><Plus />{{ t('list.new') }}</RouterLink></Button
    >
  </div>
  <div v-if="isDispatcher" class="tiles mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
    <button
      v-for="s in TILES"
      :key="s"
      type="button"
      :aria-pressed="only === s"
      class="flex items-center gap-2.5 rounded-xl border bg-card p-3 text-left shadow-sm transition-colors outline-none hover:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary md:gap-3 md:p-4"
      @click="only = only === s ? null : s"
    >
      <span
        class="grid size-9 shrink-0 place-items-center rounded-lg md:size-10"
        :class="s === 'new' ? 'bg-jet text-jet-foreground' : s === 'failed' ? 'bg-red-600 text-white' : 'bg-secondary'"
        ><component :is="statusIcons[s]" class="size-5" aria-hidden="true"
      /></span>
      <span class="grid min-w-0"
        ><span class="text-2xl leading-tight font-semibold tabular-nums">{{ countStatus(s) }}</span
        ><span class="text-xs text-muted-foreground md:text-sm">{{ t(`status.${s}`) }}</span></span
      >
    </button>
  </div>
  <div class="mb-4 flex flex-col gap-3 md:flex-row md:flex-wrap md:justify-between">
    <Tabs v-model="tab" @update:model-value="only = null">
      <TabsList class="h-11 w-full md:w-fit">
        <TabsTrigger v-for="(_, key) in tabs" :key="key" :value="key" class="gap-1 px-1 max-md:text-[13px] md:px-4">
          {{ t(`list.${key}`) }} <span class="text-muted-foreground tabular-nums">{{ count(key) }}</span>
        </TabsTrigger>
      </TabsList>
    </Tabs>
    <div v-if="!isCourier" class="relative md:w-80">
      <Search class="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        v-model="search"
        type="search"
        maxlength="100"
        class="h-11 bg-card pl-9"
        :placeholder="t('list.search')"
        :aria-label="t('list.search')"
      />
    </div>
    <div class="flex gap-2 xl:hidden">
      <NativeSelect
        class="h-11 bg-card"
        :model-value="sortedBy ?? ''"
        :aria-label="t('sort.by')"
        @update:model-value="sortBy"
      >
        <NativeSelectOption value="">{{ t('sort.none') }}</NativeSelectOption>
        <NativeSelectOption v-for="id in cells.flat()" :key="id" :value="id"
          >{{ t('sort.by') }}: {{ t(`f.${id}`) }}</NativeSelectOption
        >
      </NativeSelect>
      <Button
        v-if="sortedBy && direction"
        variant="outline"
        class="size-11 bg-card"
        :aria-label="t(`sort.${direction}`)"
        @click="column(sortedBy).toggleSorting(direction === 'asc')"
      >
        <component :is="direction === 'asc' ? ArrowUp : ArrowDown" aria-hidden="true" />
      </Button>
    </div>
  </div>
  <ErrorAlert :error="error" class="mb-4" />
  <ListSkeleton v-if="!orders && !error" />
  <ul
    v-else-if="shown.length"
    class="orders grid gap-3 xl:gap-0 xl:overflow-hidden xl:rounded-xl xl:border xl:bg-card xl:shadow-sm"
  >
    <li
      class="hidden grid-cols-[4.5rem_7rem_minmax(0,1fr)_11rem_9rem] gap-5 border-b bg-muted/50 px-5 py-2.5 text-xs font-medium text-muted-foreground xl:grid"
    >
      <span v-for="ids in cells" :key="ids[0]" class="flex flex-col items-start last:items-end"
        ><SortButton v-for="id in ids" :key="id" :column="column(id)"
      /></span>
    </li>
    <li
      v-for="{ original: o } in table.getRowModel().rows"
      :key="o.id"
      class="rounded-xl border bg-card shadow-sm xl:rounded-none xl:border-0 xl:shadow-none xl:not-last:border-b"
    >
      <RouterLink
        :to="`/order/${o.id}`"
        class="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-[inherit] p-4 text-sm transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset xl:grid-cols-[4.5rem_7rem_minmax(0,1fr)_11rem_9rem] xl:gap-5 xl:px-5"
      >
        <span class="text-base font-semibold tabular-nums">{{ o.number }}</span>
        <span class="flex flex-wrap gap-x-2 text-muted-foreground tabular-nums xl:grid"
          ><span class="font-medium text-foreground">{{ fmtDay(o.delivery_date) }}</span
          ><span class="whitespace-nowrap">{{ o.slot }}</span></span
        >
        <RouteLine
          :from="o.pickup_address"
          :to="o.delivery_address"
          class="order-1 col-span-full xl:order-none xl:col-span-1"
        />
        <span class="order-1 col-span-full grid text-muted-foreground xl:order-none xl:col-span-1">
          <span class="font-medium text-foreground">{{ o.recipient_name }}</span>
          <template v-if="isCourier">{{ o.description }}, {{ o.weight_kg }} {{ t('f.kg') }}</template>
          <template v-else>{{ o.courier_id ? o.courier : t('list.noCourier') }}</template>
        </span>
        <StatusBadge :status="o.status" class="justify-self-end" />
      </RouterLink>
    </li>
  </ul>
  <p v-else-if="orders" class="rounded-xl border border-dashed py-16 text-center text-muted-foreground">
    {{ isCourier && tab === 'active' ? t('list.emptyCourier') : t('list.empty') }}
  </p>
</template>

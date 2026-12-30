<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue'
import { run, supabase } from '../supabase.ts'
import { addDays, t, today, type MessageKey } from '../i18n.ts'
import { CircleCheck, Clock, Package, Target } from '@lucide/vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import ErrorAlert from '../components/ErrorAlert.vue'
import ListSkeleton from '../components/ListSkeleton.vue'
import FormField from '../components/FormField.vue'
import type { OrderStatus, Report } from '../types/database.ts'

const from = ref(addDays(today(), -30))
const to = ref(today())
const r = ref<Report | null>(null)
const fromError = computed<MessageKey | null>(() => (from.value ? null : 'v.required'))
const toError = computed<MessageKey | null>(() =>
  !to.value ? 'v.required' : to.value < from.value ? 'v.dateRange' : null,
)
const error = ref<unknown>(null)

watch(
  [from, to],
  async ([a, b]) => {
    if (fromError.value || toError.value) return
    try {
      const data = await run(supabase.rpc('report', { p_from: a, p_to: b }))
      if (a !== from.value || b !== to.value) return
      r.value = data
      error.value = null
    } catch (e) {
      error.value = e
    }
  },
  { immediate: true },
)

const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '–')
const s = (k: OrderStatus) => r.value?.by_status[k] ?? 0
const STATUSES: OrderStatus[] = ['new', 'assigned', 'in_transit', 'delivered', 'failed', 'returned', 'cancelled']
const statuses = computed(() => STATUSES.map((k) => ({ label: t(`status.${k}`), n: s(k) })))
const kpi = computed<[MessageKey, number | string, Component][]>(() => [
  ['r.total', r.value?.total ?? 0, Package],
  ['r.inWork', s('new') + s('assigned') + s('in_transit') + s('failed'), Clock],
  ['r.delivered', s('delivered'), CircleCheck],
  ['r.first', pct(r.value?.first_attempt ?? 0, s('delivered')), Target],
])
const reasons = computed(() => (r.value?.reasons ?? []).map((x) => ({ label: t(`reason.${x.reason}`), n: x.n })))
const charts = computed<[MessageKey, { label: string; n: number }[]][]>(() => [
  ['r.byStatus', statuses.value],
  ['r.reasons', reasons.value],
])
</script>

<template>
  <div class="mb-5 flex flex-wrap items-start justify-between gap-4">
    <div>
      <h1>{{ t('nav.report') }}</h1>
      <p class="text-sm text-muted-foreground">{{ t('r.period') }}</p>
    </div>
    <div class="flex gap-3">
      <FormField v-slot="a" :label="t('r.from')" :error="fromError"
        ><Input v-model="from" v-bind="a" type="date" :max="to" class="bg-card"
      /></FormField>
      <FormField v-slot="a" :label="t('r.to')" :error="toError"
        ><Input v-model="to" v-bind="a" type="date" :min="from" class="bg-card"
      /></FormField>
    </div>
  </div>
  <ErrorAlert :error="error" class="mb-4" />
  <p v-if="r && !r.total" class="rounded-xl border border-dashed py-16 text-center text-muted-foreground">
    {{ t('r.empty') }}
  </p>
  <ListSkeleton v-else-if="!r && !error" />
  <div v-else-if="r" class="grid gap-4 *:min-w-0">
    <dl class="kpi grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Card v-for="[key, value, icon] in kpi" :key="key" class="py-5">
        <CardContent class="flex h-full flex-col justify-between gap-3 px-5">
          <dt class="flex justify-between gap-2 text-sm text-muted-foreground">
            {{ t(key) }}<component :is="icon" class="size-4 shrink-0" />
          </dt>
          <dd class="text-4xl font-semibold tracking-tight tabular-nums">{{ value }}</dd>
        </CardContent>
      </Card>
    </dl>
    <div class="grid items-start gap-4 md:grid-cols-2">
      <Card v-for="[title, rows] in charts" :key="title">
        <CardHeader
          ><CardTitle
            ><h2>{{ t(title) }}</h2></CardTitle
          ></CardHeader
        >
        <CardContent>
          <ul v-if="rows.length" class="grid gap-3 text-sm">
            <li v-for="x in rows" :key="x.label" class="grid grid-cols-[8.5rem_1fr_1.5rem] items-center gap-3">
              <span>{{ x.label }}</span>
              <span class="h-2.5 overflow-hidden rounded-full bg-secondary"
                ><span
                  class="block h-full rounded-full bg-primary"
                  :style="{ width: `${(x.n / Math.max(...rows.map((y) => y.n))) * 100}%` }"
              /></span>
              <span class="text-right font-medium tabular-nums">{{ x.n }}</span>
            </li>
          </ul>
          <p v-else class="text-sm text-muted-foreground">{{ t('r.empty') }}</p>
        </CardContent>
      </Card>
    </div>
    <Card>
      <CardHeader
        ><CardTitle
          ><h2>{{ t('r.couriers') }}</h2></CardTitle
        ></CardHeader
      >
      <CardContent>
        <Table class="tabular-nums">
          <TableHeader
            ><TableRow
              ><TableHead>{{ t('f.courier') }}</TableHead
              ><TableHead class="text-right">{{ t('r.delivered') }}</TableHead
              ><TableHead class="text-right">{{ t('r.failed') }}</TableHead
              ><TableHead class="text-right">{{ t('r.share') }}</TableHead></TableRow
            ></TableHeader
          >
          <TableBody
            ><TableRow v-for="c in r.couriers" :key="c.id"
              ><TableCell class="font-medium">{{ c.full_name }}</TableCell
              ><TableCell class="text-right">{{ c.delivered }}</TableCell
              ><TableCell class="text-right">{{ c.failed }}</TableCell
              ><TableCell class="text-right">{{ pct(c.delivered, c.delivered + c.failed) }}</TableCell></TableRow
            ></TableBody
          >
        </Table>
      </CardContent>
    </Card>
  </div>
</template>

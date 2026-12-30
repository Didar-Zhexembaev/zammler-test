<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { run, supabase, usePolling } from '../supabase.ts'
import { fmtDay, t } from '../i18n.ts'
import { Card, CardContent } from '@/components/ui/card'
import ErrorAlert from '../components/ErrorAlert.vue'
import OrderProgress from '../components/OrderProgress.vue'
import ListSkeleton from '../components/ListSkeleton.vue'
import StatusBadge from '../components/StatusBadge.vue'
import OrderTimeline from '../components/OrderTimeline.vue'
import type { TrackedOrder } from '../types/database.ts'

const token = String(useRoute().params.token)
const d = ref<TrackedOrder | null>()
const error = ref<unknown>(null)

usePolling(async () => {
  try {
    d.value = await run(supabase.rpc('track_order', { p_token: token }))
    error.value = null
  } catch (e) {
    // 22P02: the token in the link is not a valid UUID
    if ((e as { code?: string }).code === '22P02') d.value = null
    else error.value = e
  }
})
</script>

<template>
  <div class="mx-auto max-w-md">
    <ErrorAlert :error="error" class="mb-4" />
    <p v-if="d === null" class="rounded-xl border border-dashed px-4 py-16 text-center text-muted-foreground">
      {{ t('t.notFound') }}
    </p>
    <ListSkeleton v-else-if="d === undefined && !error" />
    <Card v-else-if="d">
      <CardContent class="grid gap-6">
        <div class="status grid justify-items-start gap-2">
          <StatusBadge :status="d.status" />
          <h1>{{ t('t.title') }}</h1>
          <p class="text-muted-foreground">{{ t('t.hello') }}, {{ d.recipient_name }}!</p>
        </div>
        <OrderProgress :status="d.status" />
        <div v-if="d.code" class="ticket grid gap-1 rounded-xl bg-jet p-5 text-center text-jet-foreground">
          <span class="text-sm font-medium">{{ t('o.code') }}</span>
          <b class="-mr-[.18em] text-6xl font-semibold tracking-[.18em] tabular-nums">{{ d.code }}</b>
          <span class="text-sm">{{ t('t.codeHint') }}</span>
        </div>
        <dl
          class="grid grid-cols-[minmax(6.5rem,auto)_1fr] gap-x-4 gap-y-2.5 text-sm [&_dd]:[overflow-wrap:anywhere] [&_dt]:text-muted-foreground"
        >
          <dt>{{ t('o.order') }}</dt>
          <dd class="tabular-nums">{{ d.number }}</dd>
          <dt>{{ t('f.date') }}</dt>
          <dd class="tabular-nums">{{ fmtDay(d.delivery_date) }}, {{ d.slot }}</dd>
          <dt>{{ t('f.delivery') }}</dt>
          <dd>{{ d.delivery_address }}</dd>
          <template v-if="d.courier_name && d.courier_phone"
            ><dt>{{ t('f.courier') }}</dt>
            <dd>
              {{ d.courier_name }},
              <a
                :href="`tel:${d.courier_phone.replace(/[^+\d]/g, '')}`"
                class="font-medium whitespace-nowrap underline underline-offset-4"
                >{{ d.courier_phone }}</a
              >
            </dd></template
          >
        </dl>
        <div class="grid gap-4 border-t pt-6">
          <h2>{{ t('o.history') }}</h2>
          <OrderTimeline :events="d.events" />
        </div>
      </CardContent>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { fmtTime, t } from '../i18n.ts'
import type { OrderEvent, OrderStatus } from '../types/database.ts'

type TimelineEvent = Pick<OrderEvent, 'id' | 'status' | 'reason' | 'created_at'> & { note?: string }
defineProps<{ events: TimelineEvent[] }>()
const dot: Partial<Record<OrderStatus, string>> = {
  delivered: 'bg-emerald-600',
  failed: 'bg-red-600',
  returned: 'bg-red-600',
}
</script>

<template>
  <ol class="text-sm">
    <li v-for="(e, i) in events" :key="e.id" class="relative pb-5 pl-6 last:pb-0">
      <span class="absolute top-1.5 left-0 size-2.5 rounded-full" :class="dot[e.status] ?? 'bg-foreground'" />
      <span v-if="i < events.length - 1" class="absolute top-5 bottom-0 left-1 w-0.5 bg-border" />
      <div class="flex justify-between gap-4">
        <span class="font-medium">{{ t(`status.${e.status}`) }}</span>
        <time :datetime="e.created_at" class="text-muted-foreground tabular-nums">{{ fmtTime(e.created_at) }}</time>
      </div>
      <p v-if="e.reason || e.note" class="text-muted-foreground">
        {{ [e.reason && t(`reason.${e.reason}`), e.note].filter(Boolean).join('. ') }}
      </p>
    </li>
  </ol>
</template>

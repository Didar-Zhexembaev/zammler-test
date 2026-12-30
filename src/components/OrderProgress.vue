<script setup lang="ts">
import { computed } from 'vue'
import { statusIcons } from '../statusIcons.ts'
import { t } from '../i18n.ts'
import type { OrderStatus } from '../types/database.ts'

const props = defineProps<{ status: OrderStatus }>()
const steps = computed<OrderStatus[]>(() => [
  'new',
  'assigned',
  'in_transit',
  ['failed', 'returned'].includes(props.status) ? props.status : 'delivered',
])
const current = computed(() => steps.value.indexOf(props.status))
const look = (i: number) =>
  i > current.value
    ? 'bg-secondary text-muted-foreground'
    : i < current.value
      ? 'bg-foreground text-background'
      : i === 3 && props.status !== 'delivered'
        ? 'bg-red-600 text-white'
        : 'bg-jet text-jet-foreground'
</script>

<template>
  <ol v-if="status !== 'cancelled'" class="progress grid grid-cols-4 text-center text-xs sm:text-sm">
    <li
      v-for="(s, i) in steps"
      :key="s"
      class="relative grid justify-items-center gap-2"
      :aria-current="i === current ? 'step' : undefined"
    >
      <span
        v-if="i"
        class="absolute top-5 right-1/2 h-0.5 w-full"
        :class="i <= current ? 'bg-foreground' : 'bg-border'"
      />
      <span class="z-1 grid size-10 place-items-center rounded-full ring-4 ring-card" :class="look(i)"
        ><component :is="statusIcons[s]" class="size-5" aria-hidden="true"
      /></span>
      <span :class="i > current ? 'text-muted-foreground' : 'font-medium'">{{ t(`status.${s}`) }}</span>
    </li>
  </ol>
</template>

<script setup lang="ts">
import { Badge } from '@/components/ui/badge'
import { statusIcons } from '../statusIcons.ts'
import { t } from '../i18n.ts'
import type { OrderStatus } from '../types/database.ts'

defineProps<{ status: OrderStatus }>()
const colors: Record<OrderStatus, string> = {
  new: 'bg-jet text-jet-foreground',
  assigned: 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300',
  in_transit: 'bg-blue-600 text-white',
  delivered: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  failed: 'bg-red-600 text-white',
  returned: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300',
  cancelled: 'bg-secondary text-muted-foreground',
}
</script>

<template>
  <Badge class="gap-1.5 border-transparent px-2.5 py-1 [&>svg]:size-3.5" :class="colors[status]">
    <component :is="statusIcons[status]" aria-hidden="true" />{{ t(`status.${status}`) }}
  </Badge>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, ArrowUp, ChevronsUpDown } from '@lucide/vue'
import { t } from '../i18n.ts'
import type { OrderColumn, OrderColumnId } from '../orderTable.ts'

const props = defineProps<{ column: OrderColumn }>()
const id = computed(() => props.column.id as OrderColumnId)
const sorted = computed(() => props.column.getIsSorted())
</script>

<template>
  <button
    type="button"
    :data-sort="column.id"
    class="inline-flex min-h-6 items-center gap-1 rounded-sm text-left transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    :class="sorted && 'font-semibold text-foreground'"
    @click="column.toggleSorting()"
  >
    {{ t(`f.${id}`) }}
    <component
      :is="sorted ? { asc: ArrowUp, desc: ArrowDown }[sorted] : ChevronsUpDown"
      class="size-3.5 shrink-0"
      :class="!sorted && 'opacity-50'"
      aria-hidden="true"
    />
    <span v-if="sorted" class="sr-only">{{ t(`sort.${sorted}`) }}</span>
  </button>
</template>

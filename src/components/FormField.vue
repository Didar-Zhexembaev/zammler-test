<script setup lang="ts">
import { useId } from 'vue'
import { CircleAlert } from '@lucide/vue'
import { t, type MessageKey } from '../i18n.ts'

defineProps<{ label: string; hint?: string; error?: MessageKey | null; optional?: boolean }>()
const id = useId()
</script>

<template>
  <div class="grid content-start gap-2 text-sm">
    <div class="flex items-baseline justify-between gap-2">
      <label :for="id" class="font-medium">{{ label }}</label>
      <span v-if="optional" class="text-xs text-muted-foreground">{{ t('f.optional') }}</span>
    </div>
    <slot :id="id" :aria-invalid="Boolean(error)" :aria-describedby="error || hint ? `${id}-note` : undefined" />
    <p v-if="error" :id="`${id}-note`" class="flex items-start gap-1.5 text-destructive">
      <CircleAlert class="mt-0.5 size-4 shrink-0" />{{ t(error) }}
    </p>
    <p v-else-if="hint" :id="`${id}-note`" class="text-muted-foreground">{{ hint }}</p>
  </div>
</template>

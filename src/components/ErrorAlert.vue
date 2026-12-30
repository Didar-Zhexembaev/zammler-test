<script setup lang="ts">
import { CircleAlert } from '@lucide/vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { errorText } from '../i18n.ts'

defineProps<{ error: unknown }>()
</script>

<template>
  <Alert v-if="error" variant="destructive"
    ><CircleAlert /><AlertDescription>{{ errorText(error) }}</AlertDescription></Alert
  >
</template>

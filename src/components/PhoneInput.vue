<script setup lang="ts">
import { Input } from '@/components/ui/input'
import { formatPhone, PHONE_MASK } from '../phone.ts'

defineOptions({ inheritAttrs: false })
const phone = defineModel<string>({ default: '' })

const digitsIn = (s: string) => s.replace(/\D/g, '').length
// Runs in the capture phase, so the inner v-model already reads the formatted value.
function format(event: Event) {
  const el = event.target as HTMLInputElement
  const digitsAfterCaret = digitsIn(el.value.slice(el.selectionStart ?? 0))
  el.value = formatPhone(el.value, (event as InputEvent).inputType === 'insertFromPaste')
  let caret = el.value.length
  while (caret > 3 && digitsIn(el.value.slice(caret)) < digitsAfterCaret) caret--
  el.setSelectionRange(caret, caret)
}
// The prefix is ready while the field is focused, and does not count as an answer after that.
const setIfEmpty = (value: string) => {
  if (!phone.value || phone.value.trim() === '+7') phone.value = value
}
</script>

<template>
  <div class="relative" @input.capture="format">
    <Input
      v-model="phone"
      v-bind="$attrs"
      type="tel"
      autocomplete="tel"
      :placeholder="PHONE_MASK"
      class="h-11 tabular-nums"
      @focus="setIfEmpty('+7 ')"
      @blur="setIfEmpty('')"
    />
    <div
      v-if="phone"
      class="pointer-events-none absolute inset-0 flex items-center border border-transparent px-3 text-base whitespace-pre tabular-nums md:text-sm"
      aria-hidden="true"
    >
      <span class="invisible">{{ phone }}</span><span class="text-muted-foreground/75">{{
        PHONE_MASK.slice(phone.length)
      }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { run, SLOTS, supabase } from '../supabase.ts'
import { addDays, t, today } from '../i18n.ts'
import { ArrowLeft, CalendarClock, Package, Route, UserRound } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import ErrorAlert from '../components/ErrorAlert.vue'
import { rules, useValidation } from '../validation.ts'
import PhoneInput from '../components/PhoneInput.vue'
import FormField from '../components/FormField.vue'
import type { Database } from '../types/database.ts'

const router = useRouter()
type Form = Omit<Database['public']['Functions']['create_order']['Args'], 'p_weight_kg'>
// The number input gives an empty string until a number is typed.
const f = reactive<Form & { p_weight_kg: number | '' }>({
  p_pickup_address: '',
  p_delivery_address: '',
  p_recipient_name: '',
  p_recipient_phone: '',
  p_description: '',
  p_weight_kg: '',
  p_comment: '',
  p_delivery_date: addDays(today(), 1),
  p_slot: SLOTS[0],
})
const { errors, touch, validate } = useValidation(f, {
  p_pickup_address: rules.address,
  p_delivery_address: (v) =>
    rules.address(v) ?? (v.toLowerCase() === f.p_pickup_address.toLowerCase() ? 'v.sameAddress' : null),
  p_recipient_name: rules.name,
  p_recipient_phone: rules.phone,
  p_description: rules.description,
  p_weight_kg: rules.weight,
  p_comment: rules.note,
  p_delivery_date: rules.dateFrom(today),
  p_slot: rules.choose,
})
const error = ref<unknown>(null)
const busy = ref(false)

async function submit(event: Event) {
  if (!validate(event)) return
  busy.value = true
  error.value = null
  try {
    const id = await run(supabase.rpc('create_order', { ...f, p_weight_kg: Number(f.p_weight_kg) }))
    await router.replace(`/order/${id}`)
  } catch (e) {
    error.value = e
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Button as-child variant="ghost" class="mb-2 -ml-3 text-muted-foreground"
    ><RouterLink to="/"><ArrowLeft />{{ t('o.back') }}</RouterLink></Button
  >
  <h1 class="mb-5">{{ t('list.new') }}</h1>
  <form class="overflow-hidden rounded-2xl border bg-card shadow-sm" novalidate @submit.prevent="submit">
    <fieldset class="grid gap-5 border-b p-5 md:grid-cols-[13rem_1fr] md:p-6">
      <legend class="contents">
        <span class="flex items-center gap-3 font-semibold md:self-start"
          ><span class="grid size-9 place-items-center rounded-lg bg-secondary"><Route class="size-4.5" /></span
          >{{ t('new.route') }}</span
        >
      </legend>
      <div class="grid gap-5 md:grid-cols-2">
        <FormField
          v-slot="a"
          :label="t('f.pickup')"
          :error="errors.p_pickup_address"
          class="md:col-span-2"
          @focusout="touch('p_pickup_address')"
          ><Input
            v-model.trim="f.p_pickup_address"
            v-bind="a"
            class="h-11"
            maxlength="300"
            :placeholder="t('ph.pickup')"
        /></FormField>
        <FormField
          v-slot="a"
          :label="t('f.delivery')"
          :error="errors.p_delivery_address"
          class="md:col-span-2"
          @focusout="touch('p_delivery_address')"
          ><Input
            v-model.trim="f.p_delivery_address"
            v-bind="a"
            class="h-11"
            maxlength="300"
            :placeholder="t('ph.delivery')"
        /></FormField>
      </div>
    </fieldset>
    <fieldset class="grid gap-5 border-b p-5 md:grid-cols-[13rem_1fr] md:p-6">
      <legend class="contents">
        <span class="flex items-center gap-3 font-semibold md:self-start"
          ><span class="grid size-9 place-items-center rounded-lg bg-secondary"><UserRound class="size-4.5" /></span
          >{{ t('new.recipient') }}</span
        >
      </legend>
      <div class="grid gap-5 md:grid-cols-2">
        <FormField
          v-slot="a"
          :label="t('f.recipient')"
          :error="errors.p_recipient_name"
          @focusout="touch('p_recipient_name')"
          ><Input
            v-model.trim="f.p_recipient_name"
            v-bind="a"
            class="h-11"
            maxlength="120"
            :placeholder="t('ph.recipient')"
        /></FormField>
        <FormField
          v-slot="a"
          :label="t('f.recipientPhone')"
          :error="errors.p_recipient_phone"
          @focusout="touch('p_recipient_phone')"
          ><PhoneInput v-model="f.p_recipient_phone" v-bind="a"
        /></FormField>
      </div>
    </fieldset>
    <fieldset class="grid gap-5 border-b p-5 md:grid-cols-[13rem_1fr] md:p-6">
      <legend class="contents">
        <span class="flex items-center gap-3 font-semibold md:self-start"
          ><span class="grid size-9 place-items-center rounded-lg bg-secondary"><Package class="size-4.5" /></span
          >{{ t('new.cargo') }}</span
        >
      </legend>
      <div class="grid gap-5 md:grid-cols-2">
        <FormField
          v-slot="a"
          :label="t('f.description')"
          :error="errors.p_description"
          @focusout="touch('p_description')"
          ><Input
            v-model.trim="f.p_description"
            v-bind="a"
            class="h-11"
            maxlength="300"
            :placeholder="t('ph.description')"
        /></FormField>
        <FormField v-slot="a" :label="t('f.weight')" :error="errors.p_weight_kg" @focusout="touch('p_weight_kg')"
          ><Input
            v-model="f.p_weight_kg"
            v-bind="a"
            class="h-11"
            type="number"
            min="0.01"
            max="1000"
            step="0.01"
            inputmode="decimal"
            :placeholder="t('ph.weight')"
        /></FormField>
        <FormField
          v-slot="a"
          :label="t('f.comment')"
          :error="errors.p_comment"
          optional
          class="md:col-span-2"
          @focusout="touch('p_comment')"
          ><Textarea v-model.trim="f.p_comment" v-bind="a" rows="2" maxlength="500" :placeholder="t('ph.comment')"
        /></FormField>
      </div>
    </fieldset>
    <fieldset class="grid gap-5 border-b p-5 md:grid-cols-[13rem_1fr] md:p-6">
      <legend class="contents">
        <span class="flex items-center gap-3 font-semibold md:self-start"
          ><span class="grid size-9 place-items-center rounded-lg bg-secondary"><CalendarClock class="size-4.5" /></span
          >{{ t('new.time') }}</span
        >
      </legend>
      <div class="grid gap-5 md:grid-cols-2">
        <FormField v-slot="a" :label="t('f.date')" :error="errors.p_delivery_date" @focusout="touch('p_delivery_date')"
          ><Input v-model="f.p_delivery_date" v-bind="a" class="h-11" type="date" :min="today()"
        /></FormField>
        <FormField v-slot="a" :label="t('f.slot')" :error="errors.p_slot" @focusout="touch('p_slot')"
          ><NativeSelect v-model="f.p_slot" v-bind="a" class="h-11"
            ><option v-for="s in SLOTS" :key="s">{{ s }}</option></NativeSelect
          ></FormField
        >
      </div>
    </fieldset>
    <div class="grid gap-4 p-5 md:flex md:items-center md:justify-end md:p-6">
      <ErrorAlert :error="error" class="md:mr-auto md:w-auto" />
      <Button class="h-11 px-6" :disabled="busy">{{ t('f.create') }}</Button>
    </div>
  </form>
</template>

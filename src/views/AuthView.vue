<script setup lang="ts">
import { reactive, ref } from 'vue'
import { MailCheck } from '@lucide/vue'
import { useRouter } from 'vue-router'
import { loadMe, run, supabase } from '../supabase.ts'
import { t } from '../i18n.ts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import ErrorAlert from '../components/ErrorAlert.vue'
import { rules, useValidation, type Rule } from '../validation.ts'
import CityScene from '../components/CityScene.vue'
import PhoneInput from '../components/PhoneInput.vue'
import FormField from '../components/FormField.vue'

const router = useRouter()
const signup = ref(false)
const f = reactive({ email: '', password: '', full_name: '', phone: '' })
const whenSignup =
  (rule: Rule): Rule =>
  (v) =>
    signup.value ? rule(v) : null
const { errors, touch, reset, validate } = useValidation(f, {
  full_name: whenSignup(rules.name),
  phone: whenSignup(rules.phone),
  email: rules.email,
  password: (v) => (signup.value ? rules.password(v) : rules.required(v)),
})
const error = ref<unknown>(null)
const sent = ref(false)
const busy = ref(false)

function toggle() {
  signup.value = !signup.value
  error.value = null
  reset()
}

async function submit(event: Event) {
  if (!validate(event)) return
  busy.value = true
  error.value = null
  try {
    const { email, password, full_name, phone } = f
    const { session } = signup.value
      ? await run(supabase.auth.signUp({ email, password, options: { data: { full_name, phone } } }))
      : await run(supabase.auth.signInWithPassword({ email, password }))
    if (session) {
      await loadMe()
      await router.push('/')
    } else {
      sent.value = true
      toggle()
    }
  } catch (e) {
    error.value = e
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="grid min-h-[calc(100dvh-4.1rem)] lg:grid-cols-2">
    <section class="relative hidden overflow-hidden bg-[#dfe7ee] lg:block dark:bg-[#121216]">
      <CityScene class="absolute inset-0" :signup="signup" :busy="busy" :failed="Boolean(error)" />
      <div
        class="absolute inset-x-0 bottom-0 bg-linear-to-t from-[#dfe7ee] via-[#dfe7ee]/85 to-transparent p-12 pt-32 dark:from-[#121216] dark:via-[#121216]/85"
      >
        <h2 class="mb-3 max-w-md text-4xl leading-tight font-semibold tracking-tight text-balance">
          {{ t('hero.title') }}
        </h2>
        <p class="max-w-md text-lg text-zinc-700 dark:text-zinc-300">{{ t('hero.text') }}</p>
      </div>
    </section>
    <section class="grid place-items-center px-4 py-10">
      <div class="w-full max-w-sm">
        <h1 class="mb-1 text-3xl">{{ signup ? t('auth.register') : t('auth.login') }}</h1>
        <p class="mb-8 text-muted-foreground">{{ t('tagline') }}</p>
        <form class="grid gap-5" novalidate @submit.prevent="submit">
          <Alert v-if="sent" role="status"
            ><MailCheck /><AlertDescription>{{ t('auth.confirm') }}</AlertDescription></Alert
          >
          <template v-if="signup">
            <FormField v-slot="a" :label="t('auth.name')" :error="errors.full_name" @focusout="touch('full_name')"
              ><Input
                v-model.trim="f.full_name"
                v-bind="a"
                class="h-11"
                maxlength="120"
                :placeholder="t('ph.name')"
                autocomplete="name"
            /></FormField>
            <FormField v-slot="a" :label="t('auth.phone')" :error="errors.phone" @focusout="touch('phone')"
              ><PhoneInput v-model="f.phone" v-bind="a"
            /></FormField>
          </template>
          <FormField v-slot="a" :label="t('auth.email')" :error="errors.email" @focusout="touch('email')"
            ><Input
              v-model.trim="f.email"
              v-bind="a"
              class="h-11"
              type="email"
              :placeholder="t('ph.email')"
              autocomplete="username"
          /></FormField>
          <FormField
            v-slot="a"
            :label="t('auth.password')"
            :error="errors.password"
            :hint="signup ? t('auth.passwordHint') : ''"
            @focusout="touch('password')"
            ><Input
              v-model="f.password"
              v-bind="a"
              class="h-11"
              type="password"
              :placeholder="signup ? t('ph.newPassword') : t('ph.password')"
              :autocomplete="signup ? 'new-password' : 'current-password'"
          /></FormField>
          <ErrorAlert :error="error" />
          <Button class="h-11" :disabled="busy">{{ signup ? t('auth.register') : t('auth.login') }}</Button>
          <Button type="button" variant="link" class="whitespace-normal text-foreground" @click="toggle">{{
            signup ? t('auth.toLogin') : t('auth.toRegister')
          }}</Button>
        </form>
      </div>
    </section>
  </div>
</template>

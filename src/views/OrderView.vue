<script setup lang="ts">
import { computed, reactive, ref, type Component } from 'vue'
import { useRoute } from 'vue-router'
import { CLOSED, me, REASONS, run, SLOTS, supabase, usePolling } from '../supabase.ts'
import { fmtDay, t, today, type MessageKey } from '../i18n.ts'
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  Map,
  MessageSquareText,
  Package,
  PackageCheck,
  Phone,
  Store,
  Truck,
  UserRound,
} from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { NativeSelect } from '@/components/ui/native-select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import ConfirmButton from '../components/ConfirmButton.vue'
import ErrorAlert from '../components/ErrorAlert.vue'
import { rules, useValidation } from '../validation.ts'
import OrderProgress from '../components/OrderProgress.vue'
import ListSkeleton from '../components/ListSkeleton.vue'
import FormField from '../components/FormField.vue'
import StatusBadge from '../components/StatusBadge.vue'
import OrderTimeline from '../components/OrderTimeline.vue'
import RouteLine from '../components/RouteLine.vue'
import type { FailReason, Order, OrderEvent, OrderSecret, Profile, Slot } from '../types/database.ts'

type OrderData = { order?: Order; events: OrderEvent[]; secret?: OrderSecret; people: Profile[]; work: Order[] }
type Contact = [title: MessageKey, person: Profile, icon: Component]

const id = String(useRoute().params.id)
const role = me.value?.role
const data = ref<OrderData | null>(null)
const error = ref<unknown>(null)
const busy = ref(false)
const wrongCode = ref(false)
const failing = ref(false)
const delivery = reactive({ code: '' })
const fail = reactive<{ reason: FailReason | ''; note: string }>({ reason: '', note: '' })
const assign = reactive<{ courier: string; date: string; slot: Slot | '' }>({ courier: '', date: '', slot: '' })
const deliveryCheck = useValidation(delivery, { code: rules.code })
const failCheck = useValidation(fail, { reason: rules.choose, note: rules.note })
const assignCheck = useValidation(assign, { courier: rules.choose, date: rules.dateFrom(today), slot: rules.choose })
// Destructured refs unwrap in the template, nested ones do not.
const { errors: codeErrors } = deliveryCheck
const { errors: failErrors } = failCheck
const { errors: assignErrors } = assignCheck

async function load() {
  try {
    const [[order], events, [secret], people, work] = await Promise.all([
      run(supabase.from('orders').select('*').eq('id', id)),
      run(supabase.from('order_events').select('*').eq('order_id', id).order('id')),
      run(supabase.from('order_secrets').select('*').eq('order_id', id)),
      run(supabase.from('profiles').select('*').order('full_name')),
      role === 'dispatcher' ? run(supabase.from('orders').select('*').in('status', ['assigned', 'in_transit'])) : [],
    ])
    if (order && !assign.slot) {
      assign.courier = order.courier_id ?? ''
      assign.date = order.delivery_date < today() ? today() : order.delivery_date
      assign.slot = order.slot
    }
    data.value = { order, events, secret, people, work }
  } catch (e) {
    error.value = e
  }
}
usePolling(load)

const o = computed(() => data.value?.order)
const person = (pid: string | null) => data.value?.people.find((p) => p.id === pid)
const couriers = computed(() =>
  (data.value?.people ?? [])
    .filter((p) => p.role === 'courier')
    .map((p) => ({ ...p, load: data.value?.work.filter((w) => w.courier_id === p.id).length ?? 0 })),
)
const canAssign = computed(() => role === 'dispatcher' && ['new', 'assigned', 'failed'].includes(o.value?.status ?? ''))
const canCancel = computed(() =>
  o.value?.status === 'new' ? role !== 'courier' : role === 'dispatcher' && o.value?.status === 'assigned',
)
const trackUrl = computed(() => `${location.href.split('#')[0]}#/track/${data.value?.secret?.track_token}`)
const contacts = computed(() => {
  const list: Contact[] = []
  const sender = person(o.value?.client_id ?? null)
  const courier = person(o.value?.courier_id ?? null)
  if (role !== 'client' && sender) list.push(['f.sender', sender, Store])
  if (role !== 'courier' && courier) list.push(['f.courier', courier, Truck])
  return list
})
const tel = (phone: string) => `tel:${phone.replace(/[^+\d]/g, '')}`
// On the way to the sender until pickup, to the recipient after it.
const stopOf = (order: Order) =>
  order.status === 'assigned'
    ? { address: order.pickup_address, phone: person(order.client_id)?.phone }
    : { address: order.delivery_address, phone: order.recipient_phone }
const assignTitle = (order: Order) =>
  t(order.status === 'assigned' ? 'o.reassign' : order.status === 'failed' ? 'o.retry' : 'o.assign')

/** Runs a database function on the order, then reloads the page data. A query starts only when awaited. */
async function act<T>(query: PromiseLike<{ data: T; error: null } | { data: null; error: Error }>) {
  busy.value = true
  error.value = null
  try {
    const result = await run(query)
    if (result !== false) toast.success(t('o.saved'))
    return result
  } catch (e) {
    error.value = e
  } finally {
    await load()
    busy.value = false
  }
}
async function deliver(event: Event) {
  wrongCode.value = false
  if (!deliveryCheck.validate(event)) return
  wrongCode.value = (await act(supabase.rpc('deliver_order', { p_order: id, p_code: delivery.code }))) === false
  delivery.code = ''
  deliveryCheck.reset()
}
async function saveFail(event: Event) {
  if (!failCheck.validate(event) || !fail.reason) return
  await act(supabase.rpc('fail_order', { p_order: id, p_reason: fail.reason, p_note: fail.note }))
}
async function saveAssign(event: Event) {
  if (!assignCheck.validate(event) || !assign.slot) return
  await act(
    supabase.rpc('assign_courier', {
      p_order: id,
      p_courier: assign.courier,
      p_delivery_date: assign.date,
      p_slot: assign.slot,
    }),
  )
}
async function copy() {
  try {
    await navigator.clipboard.writeText(trackUrl.value)
    toast.success(t('o.copied'))
  } catch {
    prompt(t('o.copy'), trackUrl.value)
  }
}
</script>

<template>
  <Button as-child variant="ghost" class="mb-2 -ml-3 text-muted-foreground"
    ><RouterLink to="/"><ArrowLeft />{{ t('o.back') }}</RouterLink></Button
  >
  <ErrorAlert :error="error" class="mb-4" />
  <p v-if="data && !o" class="rounded-xl border border-dashed py-16 text-center text-muted-foreground">
    {{ t('o.notFound') }}
  </p>
  <ListSkeleton v-else-if="!data" />
  <template v-else-if="o">
    <div class="mb-5 flex items-center gap-3">
      <h1>
        {{ t('o.order') }} <span class="tabular-nums">{{ o.number }}</span>
      </h1>
      <StatusBadge :status="o.status" />
    </div>
    <div class="grid items-start gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div class="grid gap-4 max-md:contents">
        <Card>
          <CardContent class="grid gap-6">
            <OrderProgress :status="o.status" class="border-b pb-6" />
            <RouteLine :from="o.pickup_address" :to="o.delivery_address" class="gap-3 text-lg" />
            <dl class="grid gap-x-6 gap-y-5 text-sm sm:grid-cols-2">
              <div class="flex gap-3">
                <CalendarClock class="mt-0.5 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div class="min-w-0 [overflow-wrap:anywhere]">
                  <dt class="text-muted-foreground">{{ t('f.date') }}</dt>
                  <dd class="font-medium">{{ fmtDay(o.delivery_date) }}, {{ o.slot }}</dd>
                </div>
              </div>
              <div class="flex gap-3">
                <UserRound class="mt-0.5 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div class="min-w-0 [overflow-wrap:anywhere]">
                  <dt class="text-muted-foreground">{{ t('f.recipient') }}</dt>
                  <dd class="font-medium">
                    {{ o.recipient_name }}<br /><a
                      :href="tel(o.recipient_phone)"
                      class="font-medium whitespace-nowrap underline underline-offset-4"
                      >{{ o.recipient_phone }}</a
                    >
                  </dd>
                </div>
              </div>
              <div class="flex gap-3">
                <Package class="mt-0.5 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div class="min-w-0 [overflow-wrap:anywhere]">
                  <dt class="text-muted-foreground">{{ t('f.description') }}</dt>
                  <dd class="font-medium">{{ o.description }}, {{ o.weight_kg }} {{ t('f.kg') }}</dd>
                </div>
              </div>
              <div v-for="[key, p, icon] in contacts" :key="key" class="flex gap-3">
                <component :is="icon" class="mt-0.5 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div class="min-w-0 [overflow-wrap:anywhere]">
                  <dt class="text-muted-foreground">{{ t(key) }}</dt>
                  <dd class="font-medium">
                    {{ p.full_name }}<br /><a
                      :href="tel(p.phone)"
                      class="font-medium whitespace-nowrap underline underline-offset-4"
                      >{{ p.phone }}</a
                    >
                  </dd>
                </div>
              </div>
              <div v-if="o.comment" class="flex gap-3">
                <MessageSquareText class="mt-0.5 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div class="min-w-0 [overflow-wrap:anywhere]">
                  <dt class="text-muted-foreground">{{ t('f.comment') }}</dt>
                  <dd class="font-medium">{{ o.comment }}</dd>
                </div>
              </div>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader
            ><CardTitle
              ><h2>{{ t('o.history') }}</h2></CardTitle
            ></CardHeader
          >
          <CardContent class="grid gap-4">
            <OrderTimeline :events="data.events" />
            <ConfirmButton
              v-if="canCancel"
              :label="t('o.cancel')"
              :disabled="busy"
              @confirm="act(supabase.rpc('cancel_order', { p_order: id }))"
            />
          </CardContent>
        </Card>
      </div>

      <div class="grid gap-4 max-md:-order-1">
        <Card v-if="role === 'courier' && ['assigned', 'in_transit'].includes(o.status)">
          <CardContent class="grid gap-5">
            <div class="grid grid-cols-2 gap-3">
              <Button v-if="stopOf(o).phone" as-child variant="outline" size="lg" class="px-2"
                ><a :href="tel(stopOf(o).phone ?? '')"><Phone />{{ t('o.call') }}</a></Button
              >
              <Button as-child variant="outline" size="lg" class="px-2"
                ><a
                  :href="`https://2gis.kz/search/${encodeURIComponent(stopOf(o).address)}`"
                  target="_blank"
                  rel="noopener noreferrer"
                  ><Map />{{ t('o.map') }}</a
                ></Button
              >
            </div>
            <Button
              v-if="o.status === 'assigned'"
              class="h-14 bg-jet text-base text-jet-foreground hover:bg-jet/85"
              :disabled="busy"
              @click="act(supabase.rpc('pick_up_order', { p_order: id }))"
              ><PackageCheck />{{ t('o.pickUp') }}</Button
            >
            <template v-else>
              <form v-if="!failing" class="grid gap-4" novalidate @submit.prevent="deliver">
                <div class="grid justify-items-center gap-3">
                  <span id="code-label" class="text-sm font-medium">{{ t('o.codeAsk') }}</span>
                  <InputOTP
                    v-slot="{ slots }"
                    v-model="delivery.code"
                    :maxlength="4"
                    inputmode="numeric"
                    pattern="^[0-9]*$"
                    aria-labelledby="code-label"
                    :aria-invalid="Boolean(codeErrors.code)"
                  >
                    <InputOTPGroup
                      ><InputOTPSlot v-for="(_, i) in slots" :key="i" :index="i" class="size-14 text-2xl font-semibold"
                    /></InputOTPGroup>
                  </InputOTP>
                </div>
                <p v-if="wrongCode || codeErrors.code" class="text-center text-sm text-destructive" role="alert">
                  {{ t(codeErrors.code ?? 'o.wrongCode') }}
                </p>
                <Button class="h-14 bg-jet text-base text-jet-foreground hover:bg-jet/85" :disabled="busy"
                  ><Check />{{ t('o.deliver') }}</Button
                >
              </form>
              <form v-else class="grid gap-4" novalidate @submit.prevent="saveFail">
                <RadioGroup v-model="fail.reason" :aria-label="t('o.reason')" class="gap-0">
                  <label v-for="r in REASONS" :key="r" class="flex min-h-12 items-center gap-3 border-b text-base"
                    ><RadioGroupItem :value="r" class="size-5" />{{ t(`reason.${r}`) }}</label
                  >
                </RadioGroup>
                <p v-if="failErrors.reason" class="text-sm text-destructive" role="alert">{{ t(failErrors.reason) }}</p>
                <FormField v-slot="a" :label="t('o.note')" optional :error="failErrors.note"
                  ><Input v-model.trim="fail.note" v-bind="a" maxlength="500" :placeholder="t('ph.note')"
                /></FormField>
                <Button variant="destructive" class="h-14 text-base" :disabled="busy">{{ t('o.failSave') }}</Button>
              </form>
              <Button type="button" variant="ghost" @click="failing = !failing">{{
                failing ? t('o.deliver') : t('o.fail')
              }}</Button>
            </template>
          </CardContent>
        </Card>

        <Card v-if="canAssign">
          <CardHeader
            ><CardTitle
              ><h2>{{ assignTitle(o) }}</h2></CardTitle
            ></CardHeader
          >
          <CardContent class="grid gap-3">
            <form class="grid gap-4" novalidate @submit.prevent="saveAssign">
              <FormField v-slot="a" :label="t('f.courier')" :error="assignErrors.courier">
                <NativeSelect v-model="assign.courier" v-bind="a">
                  <option value="" disabled>{{ t('o.choose') }}</option>
                  <option v-for="c in couriers" :key="c.id" :value="c.id">
                    {{ c.full_name }} ({{ t('o.inWork') }}: {{ c.load }})
                  </option>
                </NativeSelect>
              </FormField>
              <div class="grid grid-cols-2 gap-3">
                <FormField v-slot="a" :label="t('f.date')" :error="assignErrors.date"
                  ><Input v-model="assign.date" v-bind="a" type="date" :min="today()"
                /></FormField>
                <FormField v-slot="a" :label="t('f.slot')" :error="assignErrors.slot"
                  ><NativeSelect v-model="assign.slot" v-bind="a"
                    ><option v-for="s in SLOTS" :key="s">{{ s }}</option></NativeSelect
                  ></FormField
                >
              </div>
              <Button size="lg" :disabled="busy">{{ t(o.status === 'assigned' ? 'o.reassign' : 'o.assign') }}</Button>
            </form>
            <ConfirmButton
              v-if="o.status === 'failed'"
              :label="t('o.return')"
              :disabled="busy"
              @confirm="act(supabase.rpc('return_order', { p_order: id }))"
            />
          </CardContent>
        </Card>

        <Card v-if="data.secret && !CLOSED.includes(o.status)">
          <CardHeader
            ><CardTitle
              ><h2>{{ t('o.share') }}</h2></CardTitle
            ></CardHeader
          >
          <CardContent class="grid gap-4 text-sm">
            <p class="text-muted-foreground">{{ t('o.shareHint') }}</p>
            <div class="flex items-center justify-between rounded-lg bg-secondary px-4 py-3">
              {{ t('o.code') }}
              <b class="code-inline text-xl font-semibold tracking-widest tabular-nums">{{ data.secret.code }}</b>
            </div>
            <div class="grid grid-cols-[1fr_auto] gap-3">
              <Button type="button" variant="outline" class="h-auto min-h-9 whitespace-normal" @click="copy"
                ><Copy />{{ t('o.copy') }}</Button
              >
              <Button as-child variant="outline"
                ><a :href="trackUrl" target="_blank" rel="noopener"><ExternalLink />{{ t('o.open') }}</a></Button
              >
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  </template>
</template>

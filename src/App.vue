<script setup lang="ts">
import { computed, type Component } from 'vue'
import { ChartColumn, ClipboardList, Truck, Users } from '@lucide/vue'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Toaster } from '@/components/ui/sonner'
import AppControls from './components/AppControls.vue'
import { configured, me } from './supabase.ts'
import { t, type MessageKey } from './i18n.ts'
import { dark } from './theme.ts'
import type { UserRole } from './types/database.ts'

type Link = [path: string, title: MessageKey, icon: Component]
const LINKS: Record<UserRole, Link[]> = {
  client: [['/', 'nav.orders', ClipboardList]],
  courier: [['/', 'nav.tasks', Truck]],
  dispatcher: [
    ['/', 'nav.orders', ClipboardList],
    ['/report', 'nav.report', ChartColumn],
    ['/users', 'nav.users', Users],
  ],
}
const links = computed(() => (me.value ? LINKS[me.value.role] : []))
const initials = computed(() =>
  (me.value?.full_name.match(/[\p{L}\d]+/gu) ?? [])
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join(''),
)
// An order page belongs to the orders section.
const active = (to: string, path: string) => (to === '/' ? !['/report', '/users'].includes(path) : path === to)
</script>

<template>
  <div class="min-h-dvh" :class="{ 'lg:pl-64': me && !$route.meta.public }">
    <aside
      v-if="me && !$route.meta.public"
      class="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r bg-sidebar p-4 lg:flex"
    >
      <RouterLink to="/" class="mb-6 flex items-center gap-3 px-2 py-1 text-lg font-semibold tracking-tight"
        ><img src="/icon.svg" alt="" class="size-9" />QalaJet</RouterLink
      >
      <nav class="grid gap-1">
        <RouterLink
          v-for="[to, key, icon] in links"
          :key="to"
          :to="to"
          :aria-current="active(to, $route.path) ? 'page' : undefined"
          class="flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          ><component :is="icon" class="size-4.5" />{{ t(key) }}</RouterLink
        >
      </nav>
      <div class="mt-auto grid gap-3">
        <div class="flex items-center gap-3 rounded-xl border bg-card p-3 text-sm leading-tight">
          <span
            class="grid size-9 shrink-0 place-items-center rounded-full bg-jet font-semibold text-jet-foreground"
            aria-hidden="true"
            >{{ initials }}</span
          >
          <div class="min-w-0">
            <div class="font-medium">{{ me.full_name }}</div>
            <div class="text-muted-foreground">{{ t(`role.${me.role}`) }}</div>
          </div>
        </div>
        <AppControls />
      </div>
    </aside>

    <header
      class="sticky top-0 z-20 border-b bg-background/85 backdrop-blur"
      :class="{ 'lg:hidden': me && !$route.meta.public }"
    >
      <div class="flex h-16 items-center justify-between gap-4 px-4 md:px-6">
        <RouterLink to="/" class="flex items-center gap-2.5 text-lg font-semibold tracking-tight"
          ><img src="/icon.svg" alt="" class="size-8" />QalaJet</RouterLink
        >
        <AppControls />
      </div>
    </header>

    <main
      :class="
        $route.path === '/login' && configured
          ? ''
          : ['mx-auto max-w-6xl px-4 py-6 md:px-6 lg:py-8', links.length > 1 && 'max-lg:pb-28']
      "
    >
      <RouterView v-if="configured" />
      <Card v-else class="mx-auto mt-8 max-w-md">
        <CardHeader>
          <CardTitle
            ><h1>{{ t('config.title') }}</h1></CardTitle
          >
          <CardDescription>{{ t('config.text') }}</CardDescription>
        </CardHeader>
      </Card>
    </main>

    <nav
      v-if="links.length > 1 && !$route.meta.public"
      class="fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <RouterLink
        v-for="[to, key, icon] in links"
        :key="to"
        :to="to"
        :aria-current="active(to, $route.path) ? 'page' : undefined"
        class="group grid justify-items-center gap-1 pt-2 pb-2.5 text-xs font-medium text-muted-foreground aria-[current=page]:text-foreground"
        ><span
          class="rounded-full px-4 py-1 group-aria-[current=page]:bg-primary group-aria-[current=page]:text-primary-foreground"
          ><component :is="icon" class="size-5" /></span
        >{{ t(key) }}</RouterLink
      >
    </nav>
  </div>
  <Toaster position="top-center" :theme="dark ? 'dark' : 'light'" />
</template>

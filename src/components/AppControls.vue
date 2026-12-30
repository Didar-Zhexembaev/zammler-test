<script setup lang="ts">
import { LogOut, Moon, Sun } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { me, supabase } from '../supabase.ts'
import { lang, t, type Lang } from '../i18n.ts'
import { dark, toggleTheme } from '../theme.ts'

const languages: [Lang, string][] = [
  ['kk', 'Қаз'],
  ['ru', 'Рус'],
]
</script>

<template>
  <div class="flex items-center gap-1">
    <div class="mr-auto flex rounded-lg bg-secondary p-1" role="group" aria-label="Тіл / Язык">
      <button
        v-for="[code, name] in languages"
        :key="code"
        type="button"
        :lang="code"
        :aria-pressed="lang === code"
        class="min-h-8 rounded-md px-2.5 text-sm font-medium text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs"
        @click="lang = code"
      >
        {{ name }}
      </button>
    </div>
    <Button variant="ghost" size="icon" :aria-label="t('nav.theme')" :title="t('nav.theme')" @click="toggleTheme"
      ><Sun v-if="dark" /><Moon v-else
    /></Button>
    <Button
      v-if="me && !$route.meta.public"
      variant="ghost"
      size="icon"
      :aria-label="t('nav.logout')"
      :title="t('nav.logout')"
      @click="supabase.auth.signOut({ scope: 'local' })"
      ><LogOut
    /></Button>
  </div>
</template>

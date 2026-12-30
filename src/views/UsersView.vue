<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { me, run, supabase } from '../supabase.ts'
import { t } from '../i18n.ts'
import { toast } from 'vue-sonner'
import { Card, CardContent } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import ErrorAlert from '../components/ErrorAlert.vue'
import type { Profile, UserRole } from '../types/database.ts'

const ROLES: UserRole[] = ['client', 'courier', 'dispatcher']

const users = ref<Profile[]>([])
const error = ref<unknown>(null)

async function load() {
  users.value = await run(supabase.from('profiles').select('*').order('role').order('full_name'))
}
onMounted(() =>
  load().catch((e: unknown) => {
    error.value = e
  }),
)

async function setRole(user: Profile, role: UserRole) {
  const before = user.role
  error.value = null
  user.role = role
  try {
    await run(supabase.rpc('set_role', { p_user: user.id, p_role: role }))
    toast.success(t('u.saved'))
  } catch (e) {
    user.role = before
    error.value = e
  }
}
</script>

<template>
  <h1>{{ t('nav.users') }}</h1>
  <p class="mb-5 text-sm text-muted-foreground">{{ t('u.hint') }}</p>
  <ErrorAlert :error="error" class="mb-4" />
  <Card>
    <CardContent>
      <Table>
        <TableHeader
          ><TableRow
            ><TableHead>{{ t('u.name') }}</TableHead
            ><TableHead>{{ t('auth.phone') }}</TableHead
            ><TableHead>{{ t('u.role') }}</TableHead></TableRow
          ></TableHeader
        >
        <TableBody>
          <TableRow v-for="u in users" :key="u.id">
            <TableCell class="font-medium">{{ u.full_name }}</TableCell>
            <TableCell class="tabular-nums">{{ u.phone }}</TableCell>
            <TableCell class="h-14">
              <template v-if="u.id === me?.id">{{ t(`role.${u.role}`) }} ({{ t('u.you') }})</template>
              <NativeSelect
                v-else
                :model-value="u.role"
                :aria-label="`${t('u.role')}: ${u.full_name}`"
                @update:model-value="setRole(u, $event)"
              >
                <option v-for="r in ROLES" :key="r" :value="r">{{ t(`role.${r}`) }}</option>
              </NativeSelect>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </CardContent>
  </Card>
</template>

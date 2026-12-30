import { ref, watchEffect } from 'vue'
import ru from './locales/ru.ts'
import kk from './locales/kk.ts'

/** Every text on screen has one. A missing translation does not compile. */
export type MessageKey = keyof typeof ru
export type Lang = 'ru' | 'kk'

const messages: Record<Lang, Record<MessageKey, string>> = { ru, kk }
const saved = localStorage.getItem('lang')
export const lang = ref<Lang>(
  saved === 'ru' || saved === 'kk' ? saved : navigator.language.startsWith('kk') ? 'kk' : 'ru',
)

watchEffect(() => {
  localStorage.setItem('lang', lang.value)
  document.documentElement.lang = lang.value
})

export const t = (key: MessageKey) => messages[lang.value][key]

const TZ = 'Asia/Almaty'
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())
export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10)
// Digits only, so both languages share one format and no browser needs Kazakh locale data.
export const fmtDay = (day: string) => day.split('-').reverse().join('.')
export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', {
    timeZone: TZ,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

const known = [
  'bad_status',
  'forbidden',
  'date_in_past',
  'not_a_courier',
  'code_locked',
  'own_role',
  'has_active_orders',
  'invalid_credentials',
  'user_already_exists',
  'email_not_confirmed',
  'weak_password',
] as const
export function errorText(e: unknown) {
  const { code: errorCode, message } = e as { code?: string; message?: string }
  const code = known.find((k) => k === errorCode || k === message)
  if (code) return t(`err.${code}`)
  if (errorCode === '23514') return t('err.invalid_data')
  console.error(e)
  return t('err.unknown')
}

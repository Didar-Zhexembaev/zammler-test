import { computed, nextTick, shallowReactive } from 'vue'
import type { MessageKey } from './i18n.ts'

export type Rule<T = string> = (value: T) => MessageKey | null

// Every rule returns a locale key, or null when the value is fine. The limits match the checks in the database.
const text =
  (min: number, max: number, key: MessageKey): Rule =>
  (v) => {
    const n = v.trim().length
    return !n ? 'v.required' : n < min ? key : n > max ? 'v.tooLong' : null
  }
export const rules = {
  required: (v: string) => (v.trim() ? null : 'v.required'),
  choose: (v: string) => (v ? null : 'v.choose'),
  name: text(2, 120, 'v.name'),
  address: text(5, 300, 'v.address'),
  description: text(2, 300, 'v.name'),
  note: (v: string) => (v.length > 500 ? 'v.tooLong' : null),
  email: (v: string) => (!v ? 'v.required' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : 'v.email'),
  password: (v: string) => (!v ? 'v.required' : v.length < 8 ? 'v.password' : null),
  phone: (v: string) =>
    !v
      ? 'v.required'
      : /^\+?[0-9 ()-]+$/.test(v) && /^[78]\d{10}$/.test(v.replace(/\D/g, '')) && v.length <= 20
        ? null
        : 'v.phone',
  weight: (v: string | number) =>
    v === '' ? 'v.required' : Number(v) >= 0.01 && Number(v) <= 1000 ? null : 'v.weight',
  dateFrom: (min: () => string) => (v: string) => (!v ? 'v.required' : v < min() ? 'v.datePast' : null),
  code: (v: string) => (/^\d{4}$/.test(v) ? null : 'v.code'),
} satisfies Record<string, Rule<never> | ((min: () => string) => Rule)>

/** Errors appear after a field is left filled in wrong, or for all fields once validate() runs. */
export function useValidation<F extends object>(form: F, formRules: { [K in keyof F]?: Rule<F[K]> }) {
  type Field = keyof F
  type Errors = Partial<Record<Field, MessageKey | null>>
  const fields = Object.keys(formRules) as Field[]
  const touched = shallowReactive(new Set<Field>())
  const check = (field: Field) => formRules[field]?.(form[field]) ?? null
  const errors = computed(() => {
    const shown: Errors = {}
    for (const field of fields) shown[field] = touched.has(field) ? check(field) : null
    return shown
  })
  return {
    errors,
    touch: (field: Field) => {
      if (form[field]) touched.add(field)
    },
    reset: () => touched.clear(),
    /** Call from a submit handler. Focuses the first wrong field. */
    validate: (event: Event) => {
      for (const field of fields) touched.add(field)
      if (!fields.some(check)) return true
      const formElement = event.target as HTMLFormElement
      void nextTick(() => formElement.querySelector<HTMLElement>('[aria-invalid=true]')?.focus())
      return false
    },
  }
}

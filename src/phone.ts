export const PHONE_MASK = '+7 ___ ___ __ __'

/** Formats whatever is in the field as +7 701 123 45 67, as far as it has been typed. */
export function formatPhone(raw: string, pasted = false) {
  if (!raw) return ''
  const prefix = /^\+?7(?=\s|$)|^\+7/
  let digits = raw.replace(prefix, '').replace(/\D/g, '')
  // A whole number pasted or typed after the ready "+7" brings its own country code: +7 or 8.
  if (digits.length > 10 && (pasted || !prefix.test(raw) || digits[0] === '8')) digits = digits.slice(-10)
  digits = digits.slice(0, 10)
  return `+7 ${[digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 8), digits.slice(8)].filter(Boolean).join(' ')}`
}

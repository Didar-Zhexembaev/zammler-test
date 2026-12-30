import { ref } from 'vue'

// index.html has already applied the saved or system theme.
export const dark = ref(document.documentElement.classList.contains('dark'))

export function toggleTheme() {
  dark.value = !dark.value
  document.documentElement.classList.toggle('dark', dark.value)
  localStorage.setItem('theme', dark.value ? 'dark' : 'light')
}

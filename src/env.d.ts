import 'vue-router'
import type { UserRole } from './types/database.ts'

declare global {
  interface ImportMetaEnv {
    readonly VITE_SUPABASE_URL?: string
    readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
  }
}
declare module 'vue-router' {
  interface RouteMeta {
    role?: UserRole
    public?: boolean
  }
}

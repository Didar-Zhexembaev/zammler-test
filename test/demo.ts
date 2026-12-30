// npm run demo: the app plus the in-memory test database, no Supabase project needed. Data resets on restart.
import { createServer } from 'vite'
import { startLocalSupabase } from './local-supabase.ts'

const local = await startLocalSupabase()
process.env.VITE_SUPABASE_URL = local.url
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'local-demo-key'
const vite = await createServer({ server: { port: 5173 } })
await vite.listen()
vite.printUrls()

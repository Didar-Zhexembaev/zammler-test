// Test stand-in for Supabase: real Postgres (PGlite, in memory) with our migration and seed.sql,
// behind the few Auth and PostgREST endpoints this app calls. Not for production.
import { createServer, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

// The parts of a hosted project that the migration relies on, including its broad default grants.
const bootstrap = `
  create role anon; create role authenticated;
  create schema extensions; create schema auth;
  grant usage on schema public, auth, extensions to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  create table auth.users (
    instance_id uuid, id uuid primary key, aud text, role text, email text unique,
    encrypted_password text, email_confirmed_at timestamptz, raw_app_meta_data jsonb,
    raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz,
    confirmation_token text, recovery_token text, email_change text, email_change_token_new text);
  create table auth.identities (
    id uuid primary key, provider_id text, user_id uuid references auth.users, identity_data jsonb,
    provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`

type Json = Record<string, any>
type User = { id: string; email: string; raw_user_meta_data: Json }
type Reply = [status: number, data: unknown]

const b64 = (o: Json) => Buffer.from(JSON.stringify(o)).toString('base64url')
const ident = (s: string) => {
  if (!/^[a-z_]+$/.test(s)) throw new Error(`bad identifier ${s}`)
  return `"${s}"`
}

export async function startLocalSupabase(port = 0) {
  const db = await PGlite.create({ extensions: { pgcrypto } })
  await db.exec(bootstrap)
  for (const f of ['migrations/20261230000000_init', 'seed']) {
    await db.exec(await readFile(new URL(`../supabase/${f}.sql`, import.meta.url), 'utf8'))
  }
  const sessions = new Map<string, string>() // access or refresh token -> user id

  async function session(id: string) {
    const {
      rows: [u],
    } = await db.query<User>('select * from auth.users where id = $1', [id])
    const now = Math.floor(Date.now() / 1000)
    const access_token = `${b64({ alg: 'none' })}.${b64({ sub: id, exp: now + 3600, jti: randomUUID() })}.x`
    const refresh_token = randomUUID()
    sessions.set(access_token, id).set(refresh_token, id)
    const user = { id, aud: 'authenticated', email: u!.email, user_metadata: u!.raw_user_meta_data, app_metadata: {} }
    return { access_token, refresh_token, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, user }
  }

  async function auth(path: string, url: URL, body: Json): Promise<Reply> {
    if (path === 'token' && url.searchParams.get('grant_type') === 'refresh_token') {
      const id = sessions.get(body.refresh_token)
      return id
        ? [200, await session(id)]
        : [400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }]
    }
    if (path === 'token') {
      const {
        rows: [u],
      } = await db.query<User>(
        'select id from auth.users where email = $1 and encrypted_password = extensions.crypt($2, encrypted_password)',
        [body.email, body.password],
      )
      return u
        ? [200, await session(u.id)]
        : [400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }]
    }
    if (path === 'signup') {
      const id = randomUUID()
      try {
        await db.query(
          `insert into auth.users (id, email, encrypted_password, raw_user_meta_data)
          values ($1, $2, extensions.crypt($3, extensions.gen_salt('bf')), $4)`,
          [id, body.email, body.password, JSON.stringify(body.data ?? {})],
        )
      } catch {
        return [422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' }]
      }
      return [200, await session(id)]
    }
    if (path === 'logout') return [204, null]
    return [404, { msg: `not emulated: auth/${path}` }]
  }

  function rest(req: IncomingMessage, url: URL, name: string, isRpc: boolean, body: Json) {
    const uid = sessions.get((req.headers.authorization ?? '').replace('Bearer ', ''))
    return db.transaction(async (tx) => {
      await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`)
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ''])
      if (isRpc) {
        const keys = Object.keys(body)
        const args = keys.map((k, i) => `${ident(k)} => $${i + 1}`).join(', ')
        const { rows } = await tx.query<{ r: any }>(
          `select to_json(public.${ident(name)}(${args})) as r`,
          Object.values(body),
        )
        return rows[0]!.r
      }
      const where: string[] = []
      const params: unknown[] = []
      let tail = ''
      for (const [k, v] of url.searchParams) {
        if (k === 'select') continue
        if (k === 'order')
          tail =
            ` order by ${v
              .split(',')
              .map((p) => `${ident(p.split('.')[0]!)} ${p.includes('.desc') ? 'desc' : 'asc'}`)
              .join(', ')}` + tail
        else if (k === 'limit') tail += ` limit ${Number(v)}`
        else if (v.startsWith('eq.')) where.push(`${ident(k)}::text = $${params.push(v.slice(3))}`)
        else if (v.startsWith('in.('))
          where.push(`${ident(k)}::text = any($${params.push(v.slice(4, -1).split(','))}::text[])`)
        else throw new Error(`filter not emulated: ${k}=${v}`)
      }
      const cond = where.length ? ` where ${where.join(' and ')}` : ''
      const { rows } = await tx.query<{ r: any }>(
        `select coalesce(json_agg(t), '[]') as r from (select * from public.${ident(name)}${cond}${tail}) t`,
        params,
      )
      return rows[0]!.r
    })
  }

  const server = createServer(async (req, res) => {
    const send = (code: number, data: unknown) => {
      res.writeHead(code, {
        'content-type': 'application/json',
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*, authorization',
        'access-control-allow-methods': '*',
      })
      res.end(data === null && code === 204 ? undefined : JSON.stringify(data))
    }
    if (req.method === 'OPTIONS') return send(200, {})
    try {
      let raw = ''
      for await (const chunk of req) raw += chunk
      const body = raw ? JSON.parse(raw) : {}
      const url = new URL(req.url ?? '/', 'http://localhost')
      const [, api, , path = '', fn] = url.pathname.split('/')
      if (api === 'auth') return send(...(await auth(path, url, body)))
      if (api === 'rest' && (path === 'rpc' || req.method === 'GET')) {
        const data = await rest(req, url, fn ?? path, path === 'rpc', body)
        // .single() asks for one object instead of a list
        if (!req.headers.accept?.includes('pgrst.object')) return send(200, data)
        return data.length === 1 ? send(200, data[0]) : send(406, { code: 'PGRST116', message: 'not a single row' })
      }
      // Direct writes: run for real so that tests prove Postgres itself refuses them.
      if (api === 'rest') {
        const uid = sessions.get((req.headers.authorization ?? '').replace('Bearer ', ''))
        await db.transaction(async (tx) => {
          await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`)
          const cols = Object.keys(body)
          await tx.query(
            `update public.${ident(path)} set ${cols.map((c, i) => `${ident(c)} = $${i + 1}`).join(', ')}`,
            Object.values(body),
          )
        })
        return send(200, [])
      }
      send(404, { message: 'not emulated' })
    } catch (error) {
      const e = error as Error & { code?: string }
      send(e.code === '42501' ? 403 : 400, { code: e.code, message: e.message, details: null, hint: null })
    }
  })
  await new Promise<void>((ok) => server.listen(port, '127.0.0.1', ok))
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    async stop() {
      server.closeAllConnections()
      server.close()
      await db.close()
    },
  }
}

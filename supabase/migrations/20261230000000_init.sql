-- QalaJet TMS schema. Run once in a clean Supabase project (SQL Editor or supabase db push), then run seed.sql.
-- All business rules live here: the browser can only read (RLS) and call the functions below.

create extension if not exists pgcrypto with schema extensions;

create type public.user_role as enum ('client', 'dispatcher', 'courier');
create type public.order_status as enum
  ('new', 'assigned', 'in_transit', 'delivered', 'failed', 'returned', 'cancelled');

-- ---------- tables ----------

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null,
  phone text not null default '',
  role public.user_role not null default 'client',
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  client_id uuid not null references public.profiles,
  courier_id uuid references public.profiles,
  status public.order_status not null default 'new',
  pickup_address text not null check (length(trim(pickup_address)) between 5 and 300),
  delivery_address text not null check (length(trim(delivery_address)) between 5 and 300),
  recipient_name text not null check (length(trim(recipient_name)) between 2 and 120),
  recipient_phone text not null check (recipient_phone ~ '^\+?[0-9 ()-]{10,20}$'),
  description text not null check (length(trim(description)) between 2 and 300),
  weight_kg numeric(6, 2) not null check (weight_kg > 0 and weight_kg <= 1000),
  comment text not null default '' check (length(comment) <= 500),
  delivery_date date not null,
  slot text not null check (slot in ('09-12', '12-15', '15-18', '18-21')),
  created_at timestamptz not null default now()
);
create index on public.orders (client_id);
create index on public.orders (courier_id);
create index on public.orders (status, delivery_date);

-- Kept apart from orders so that RLS can hide the code from the courier.
create table public.order_secrets (
  order_id uuid primary key references public.orders on delete cascade,
  track_token uuid not null unique default gen_random_uuid(),
  code text not null default lpad(floor(random() * 10000)::int::text, 4, '0'),
  code_tries int not null default 0
);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders on delete cascade,
  status public.order_status not null,
  actor_id uuid references public.profiles,
  reason text check (reason in ('no_answer', 'refused', 'wrong_address', 'reschedule', 'damaged')),
  note text not null default '' check (length(note) <= 500),
  created_at timestamptz not null default now()
);
create index on public.order_events (order_id);

-- ---------- helpers ----------

create function public.my_role() returns public.user_role
language sql stable security definer set search_path = '' as
$$ select role from public.profiles where id = auth.uid() $$;

create function public.local_today() returns date
language sql stable set search_path = '' as
$$ select (now() at time zone 'Asia/Almaty')::date $$;

-- Everyone who signs up is a client. The role is never taken from user-supplied metadata.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone) values (
    new.id,
    coalesce(nullif(left(trim(new.raw_user_meta_data ->> 'full_name'), 120), ''), new.email),
    coalesce(left(new.raw_user_meta_data ->> 'phone', 20), '')
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.lock_order(p_order uuid) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'not_found'; end if;
  return o;
end $$;

create function public.move_order(
  p_order uuid, p_status public.order_status, p_reason text default null, p_note text default ''
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.orders set status = p_status where id = p_order;
  insert into public.order_events (order_id, status, actor_id, reason, note)
  values (p_order, p_status, auth.uid(), p_reason, coalesce(p_note, ''));
end $$;

-- ---------- actions ----------

create function public.create_order(
  p_pickup_address text, p_delivery_address text, p_recipient_name text, p_recipient_phone text,
  p_description text, p_weight_kg numeric, p_comment text, p_delivery_date date, p_slot text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if public.my_role() is distinct from 'client' then raise exception 'forbidden'; end if;
  if p_delivery_date < public.local_today() then raise exception 'date_in_past'; end if;
  insert into public.orders (client_id, pickup_address, delivery_address, recipient_name,
    recipient_phone, description, weight_kg, comment, delivery_date, slot)
  values (auth.uid(), p_pickup_address, p_delivery_address, p_recipient_name,
    p_recipient_phone, p_description, p_weight_kg, coalesce(p_comment, ''), p_delivery_date, p_slot)
  returning id into v_id;
  insert into public.order_secrets (order_id) values (v_id);
  perform public.move_order(v_id, 'new');
  return v_id;
end $$;

-- Also used to reassign and to schedule a new attempt after a failed one.
create function public.assign_courier(p_order uuid, p_courier uuid, p_delivery_date date, p_slot text)
returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if public.my_role() is distinct from 'dispatcher' then raise exception 'forbidden'; end if;
  o := public.lock_order(p_order);
  if o.status not in ('new', 'assigned', 'failed') then raise exception 'bad_status'; end if;
  if p_delivery_date < public.local_today() then raise exception 'date_in_past'; end if;
  perform 1 from public.profiles where id = p_courier and role = 'courier' for share;
  if not found then raise exception 'not_a_courier'; end if;
  update public.orders set courier_id = p_courier, delivery_date = p_delivery_date, slot = p_slot
    where id = p_order;
  update public.order_secrets set code_tries = 0 where order_id = p_order;
  perform public.move_order(p_order, 'assigned');
end $$;

create function public.pick_up_order(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders := public.lock_order(p_order);
begin
  if o.courier_id is distinct from auth.uid() then raise exception 'forbidden'; end if;
  if o.status <> 'assigned' then raise exception 'bad_status'; end if;
  perform public.move_order(p_order, 'in_transit');
end $$;

-- Returns false on a wrong code: raising would roll back the attempt counter.
create function public.deliver_order(p_order uuid, p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders := public.lock_order(p_order);
  s public.order_secrets;
begin
  if o.courier_id is distinct from auth.uid() then raise exception 'forbidden'; end if;
  if o.status <> 'in_transit' then raise exception 'bad_status'; end if;
  select * into s from public.order_secrets where order_id = p_order;
  if s.code_tries >= 5 then raise exception 'code_locked'; end if;
  if s.code is distinct from p_code then
    update public.order_secrets set code_tries = code_tries + 1 where order_id = p_order;
    return false;
  end if;
  perform public.move_order(p_order, 'delivered');
  return true;
end $$;

create function public.fail_order(p_order uuid, p_reason text, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders := public.lock_order(p_order);
begin
  if o.courier_id is distinct from auth.uid() then raise exception 'forbidden'; end if;
  if o.status <> 'in_transit' then raise exception 'bad_status'; end if;
  if p_reason is null then raise exception 'reason_required'; end if;
  perform public.move_order(p_order, 'failed', p_reason, p_note);
end $$;

create function public.return_order(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if public.my_role() is distinct from 'dispatcher' then raise exception 'forbidden'; end if;
  o := public.lock_order(p_order);
  if o.status <> 'failed' then raise exception 'bad_status'; end if;
  perform public.move_order(p_order, 'returned');
end $$;

create function public.cancel_order(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders := public.lock_order(p_order);
  is_dispatcher boolean := public.my_role() is not distinct from 'dispatcher';
begin
  if not is_dispatcher and o.client_id is distinct from auth.uid() then raise exception 'forbidden'; end if;
  if not (o.status = 'new' or (is_dispatcher and o.status = 'assigned')) then
    raise exception 'bad_status';
  end if;
  perform public.move_order(p_order, 'cancelled');
end $$;

create function public.set_role(p_user uuid, p_role public.user_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'dispatcher' then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'own_role'; end if;
  perform 1 from public.profiles where id = p_user for update;
  if exists (select 1 from public.orders
             where courier_id = p_user and status in ('assigned', 'in_transit')) then
    raise exception 'has_active_orders';
  end if;
  update public.profiles set role = p_role where id = p_user;
end $$;

-- Public tracking page: whoever holds the link sees one order and nothing else.
create function public.track_order(p_token uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'number', o.number, 'status', o.status, 'recipient_name', o.recipient_name,
    'delivery_address', o.delivery_address, 'delivery_date', o.delivery_date, 'slot', o.slot,
    'code', case when o.status in ('assigned', 'in_transit') then s.code end,
    'courier_name', case when o.status = 'in_transit' then c.full_name end,
    'courier_phone', case when o.status = 'in_transit' then c.phone end,
    'events', (select json_agg(json_build_object(
                 'id', e.id, 'status', e.status, 'reason', e.reason, 'created_at', e.created_at) order by e.id)
               from public.order_events e where e.order_id = o.id))
  from public.order_secrets s
  join public.orders o on o.id = s.order_id
  left join public.profiles c on c.id = o.courier_id
  where s.track_token = p_token
$$;

create function public.report(p_from date, p_to date) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'dispatcher' then raise exception 'forbidden'; end if;
  return (
    with o as (select * from public.orders where delivery_date between p_from and p_to),
         e as (select ev.* from public.order_events ev join o on o.id = ev.order_id)
    select json_build_object(
      'total', (select count(*) from o),
      'by_status', (select coalesce(json_object_agg(status, n), '{}')
                    from (select status, count(*) n from o group by status) x),
      'first_attempt', (select count(*) from o where status = 'delivered'
                        and not exists (select 1 from e where e.order_id = o.id and e.status = 'failed')),
      'reasons', (select coalesce(json_agg(x order by x.n desc), '[]')
                  from (select reason, count(*) n from e where status = 'failed' group by reason) x),
      'couriers', (select coalesce(json_agg(x order by x.delivered desc, x.full_name), '[]') from (
                     select p.id, p.full_name,
                       count(*) filter (where e.status = 'delivered') delivered,
                       count(*) filter (where e.status = 'failed') failed
                     from e join public.profiles p on p.id = e.actor_id
                     where e.status in ('delivered', 'failed')
                     group by p.id) x)));
end $$;

-- ---------- access ----------

alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_secrets enable row level security;
alter table public.order_events enable row level security;

create policy "own, dispatcher, or the other side of a shared order" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or (select public.my_role()) = 'dispatcher'
    or exists (select 1 from public.orders o
               where (o.client_id = (select auth.uid()) and o.courier_id = profiles.id)
                  or (o.courier_id = (select auth.uid()) and o.client_id = profiles.id)));

create policy "participants and dispatcher" on public.orders
  for select to authenticated using (
    client_id = (select auth.uid())
    or courier_id = (select auth.uid())
    or (select public.my_role()) = 'dispatcher');

create policy "same as order" on public.order_events
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id));

create policy "client and dispatcher, never the courier" on public.order_secrets
  for select to authenticated using (
    (select public.my_role()) = 'dispatcher'
    or exists (select 1 from public.orders o
               where o.id = order_id and o.client_id = (select auth.uid())
                 and o.courier_id is distinct from (select auth.uid())));

-- Supabase grants broad defaults to API roles, so start from zero.
revoke all on public.profiles, public.orders, public.order_secrets, public.order_events
  from anon, authenticated;
grant select on public.profiles, public.orders, public.order_secrets, public.order_events
  to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.my_role(), public.create_order, public.assign_courier,
  public.pick_up_order, public.deliver_order, public.fail_order, public.return_order,
  public.cancel_order, public.set_role, public.report, public.track_order to authenticated;
grant execute on function public.track_order to anon;

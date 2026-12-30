-- Demo data. Run after the migration. Do NOT run in production: the password below is public.
-- Password of every demo account: Demo2026!

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email,
  extensions.crypt('Demo2026!', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}',
  json_build_object('full_name', u.name, 'phone', u.phone)::jsonb, now(), now(), '', '', '', ''
from (values
  ('a0000000-0000-4000-8000-000000000001', 'dispatcher@example.com', 'Айгерім Сапарова', '+7 700 000 00 01'),
  ('a0000000-0000-4000-8000-000000000002', 'courier1@example.com', 'Ерлан Жумабеков', '+7 700 000 00 02'),
  ('a0000000-0000-4000-8000-000000000003', 'courier2@example.com', 'Марина Ким', '+7 700 000 00 03'),
  ('a0000000-0000-4000-8000-000000000004', 'client1@example.com', 'Интернет-магазин «Алма»', '+7 700 000 00 04'),
  ('a0000000-0000-4000-8000-000000000005', 'client2@example.com', 'ТОО «Дала Сервис»', '+7 700 000 00 05')
) u(id, email, name, phone);

insert into auth.identities (id, provider_id, user_id, identity_data, provider,
  last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id::text, id,
  json_build_object('sub', id::text, 'email', email, 'email_verified', true)::jsonb,
  'email', now(), now(), now()
from auth.users where email like '%@example.com';

update public.profiles set role = 'dispatcher' where id = 'a0000000-0000-4000-8000-000000000001';
update public.profiles set role = 'courier' where id in
  ('a0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003');

-- c: client 4/5, k: courier 2/3, d: delivery date relative to today, r: reason of a failed attempt
with src(c, k, status, d, slot, pickup, delivery, name, phone, descr, kg, comment, r) as (values
  (4, 2, 'delivered', -6, '09-12', 'пр. Райымбека, 212', 'ул. Жандосова, 58, кв. 14', 'Динара Оспанова', '+7 700 100 00 01', 'Кофемашина', 6.5, '', null),
  (4, 3, 'delivered', -5, '12-15', 'пр. Райымбека, 212', 'мкр. Самал-2, 33, кв. 80', 'Олег Петров', '+7 700 100 00 02', 'Книги, 2 коробки', 11, 'Домофон 80', null),
  (5, 2, 'delivered', -5, '15-18', 'ул. Толе би, 286', 'пр. Абая, 150, офис 4', 'Асель Нурланова', '+7 700 100 00 03', 'Документы', 0.5, '', null),
  (4, 3, 'returned', -4, '18-21', 'пр. Райымбека, 212', 'ул. Сатпаева, 90, кв. 7', 'Тимур Ахметов', '+7 700 100 00 04', 'Наушники', 0.4, '', 'refused'),
  (5, 2, 'delivered', -3, '09-12', 'ул. Толе би, 286', 'ул. Розыбакиева, 247', 'Гульнара Садыкова', '+7 700 100 00 05', 'Запчасти', 18, 'Склад во дворе', 'no_answer'),
  (4, 2, 'cancelled', -2, '12-15', 'пр. Райымбека, 212', 'мкр. Аксай-4, 17, кв. 22', 'Сергей Ли', '+7 700 100 00 06', 'Чайник', 1.8, '', null),
  (4, 3, 'delivered', -1, '15-18', 'пр. Райымбека, 212', 'ул. Кабанбай батыра, 85', 'Жанна Абдрахманова', '+7 700 100 00 07', 'Платье', 0.7, '', null),
  (4, 2, 'failed', 0, '09-12', 'пр. Райымбека, 212', 'мкр. Орбита-3, 5, кв. 41', 'Нурлан Касымов', '+7 700 100 00 08', 'Монитор 27″', 7.2, 'Хрупкое', 'no_answer'),
  (5, 2, 'in_transit', 0, '12-15', 'ул. Толе би, 286', 'пр. Достык, 97, офис 310', 'Мадина Ибраева', '+7 700 100 00 09', 'Образцы продукции', 3, 'Пропуск на ресепшен', null),
  (4, 2, 'assigned', 0, '15-18', 'пр. Райымбека, 212', 'ул. Навои, 208, кв. 63', 'Алексей Цой', '+7 700 100 00 10', 'Робот-пылесос', 5.4, '', null),
  (4, 3, 'assigned', 0, '18-21', 'пр. Райымбека, 212', 'ул. Тимирязева, 42, кв. 3', 'Сауле Бекова', '+7 700 100 00 11', 'Детский конструктор', 1.2, 'Позвонить за час', null),
  (4, null, 'new', 1, '09-12', 'пр. Райымбека, 212', 'мкр. Мамыр-1, 29, кв. 11', 'Ирина Волкова', '+7 700 100 00 12', 'Фен', 0.9, '', null),
  (5, null, 'new', 1, '12-15', 'ул. Толе би, 286', 'ул. Гоголя, 111', 'Бауыржан Тлеуов', '+7 700 100 00 13', 'Канцтовары, 3 коробки', 14, 'Вход со двора', null)
)
insert into public.orders (client_id, courier_id, status, pickup_address, delivery_address,
  recipient_name, recipient_phone, description, weight_kg, comment, delivery_date, slot, created_at)
select ('a0000000-0000-4000-8000-00000000000' || c)::uuid, ('a0000000-0000-4000-8000-00000000000' || k)::uuid,
  status::public.order_status, 'г. Алматы, ' || pickup, 'г. Алматы, ' || delivery, name, phone, descr, kg,
  -- the reason is parked in comment until the events below are built
  comment || coalesce('#' || r, ''), public.local_today() + d, slot, now() + (d - 2) * interval '1 day'
from src;

insert into public.order_secrets (order_id) select id from public.orders;

-- History that leads to the current status of every order
insert into public.order_events (order_id, status, actor_id, reason, created_at)
select o.id, s.status::public.order_status,
  case s.who when 'c' then o.client_id when 'k' then o.courier_id else 'a0000000-0000-4000-8000-000000000001' end,
  case when s.status = 'failed' then split_part(o.comment, '#', 2) end,
  o.created_at + s.step * interval '3 hours'
from public.orders o
cross join lateral (select o.comment like '%#%' as had_fail, o.status::text as st) f
join lateral (values
  (0, 'new', 'c', true),
  (1, 'cancelled', 'c', f.st = 'cancelled'),
  (1, 'assigned', 'd', f.st not in ('new', 'cancelled')),
  (2, 'in_transit', 'k', f.st not in ('new', 'cancelled', 'assigned')),
  (3, 'failed', 'k', f.had_fail),
  (4, 'returned', 'd', f.st = 'returned'),
  (4, 'assigned', 'd', f.had_fail and f.st = 'delivered'),
  (5, 'in_transit', 'k', f.had_fail and f.st = 'delivered'),
  (6, 'delivered', 'k', f.st = 'delivered')
) s(step, status, who, applies) on s.applies
order by o.number, s.step;

update public.orders set comment = split_part(comment, '#', 1) where comment like '%#%';
update public.orders set courier_id = null where status = 'cancelled';

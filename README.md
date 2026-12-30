# QalaJet: сервис адресной доставки по городу

[Қазақша](README.kk.md)

Веб-сервис ведёт доставку от заявки клиента до вручения получателю. Интерфейс на русском и казахском.
Vue 3, shadcn-vue и Tailwind, база и вход в Supabase, своего сервера нет.

- [Требования и решения](docs/requirements.ru.md)
- [Как шла работа с AI](docs/ai-workflow.ru.md)
- Презентация: откройте `presentation/index.html` в браузере (интернет не нужен). Казахская версия: кнопка «Қаз».

## Быстрый просмотр без Supabase

Нужен [Node.js](https://nodejs.org) 22.18 или новее.

```
npm ci
npm run demo
```

Откройте http://localhost:5173. Команда поднимает PostgreSQL в памяти с той же схемой и тестовыми данными.
После перезапуска данные возвращаются к исходным. Для рабочей эксплуатации этот режим не подходит.

## Локальный Supabase в Podman или Docker

Нужен запущенный Podman (`podman machine start`) или Docker.

```
npx supabase@3.8.0 start -x studio,imgproxy,vector,logflare,realtime,storage-api,edge-runtime,postgres-meta,supavisor
```

Команда сама применит схему и тестовые данные и выведет `API_URL` и `PUBLISHABLE_KEY`. Запишите их в `.env` и выполните `npm run dev`.
Письма приходят в http://127.0.0.1:54324. Сбросить данные: `npx supabase@3.8.0 db reset`. Остановить: `npx supabase@3.8.0 stop`.

## Запуск с облачным Supabase

1. Создайте пустой проект на https://supabase.com.
2. В SQL Editor выполните `supabase/migrations/20261230000000_init.sql`, затем `supabase/seed.sql`. Каждый файл запускается один раз.
   `seed.sql` создаёт учётные записи с общеизвестным паролем, поэтому в рабочем проекте его выполнять нельзя.
3. Скопируйте `.env.example` в `.env`. Укажите адрес проекта и публичный ключ (publishable или anon).
   Секретный ключ (secret, service_role) во фронтенд не вставляйте.
4. Запустите `npm ci`, затем `npm run dev`.

По умолчанию Supabase просит подтвердить почту при регистрации. Для проверки это можно отключить:
Authentication → Sign In / Providers → Email → Confirm email. Если оставить, укажите адрес сервиса в Authentication → URL Configuration.

Без `seed.sql` первого диспетчера назначают вручную: человек регистрируется, затем в SQL Editor выполните
`update public.profiles set role = 'dispatcher' where id = (select id from auth.users where email = 'адрес');`.
Остальные роли диспетчер раздаёт на экране «Пользователи».

## Публикация

`npm run build` собирает папку `dist`. Её можно выложить на любой статический хостинг, настройка переадресаций не нужна.
Переменные из `.env` подставляются во время сборки.

### GitHub Pages

Каждый push в `main` проверяет код и публикует сервис: https://didar-zhexembaev.github.io/zammler-test/, презентация в папке `presentation/` [презентация](https://didar-zhexembaev.github.io/zammler-test/presentation/index.html). Один раз настройте:

1. GitHub: Settings → Pages → Source → GitHub Actions.
2. GitHub: Settings → Environments → github-pages → Environment secrets, секреты `SUPABASE_URL` и `SUPABASE_ANON_KEY` (публичный ключ).
3. Supabase: Authentication → URL Configuration → Site URL, адрес сервиса. Иначе ссылка из письма откроет не тот сайт.

## Учётные записи

Пароль у всех: `Demo2026!`

| Роль | Почта |
|---|---|
| Диспетчер | dispatcher@example.com |
| Курьер | courier1@example.com, courier2@example.com |
| Клиент | client1@example.com, client2@example.com |
| Получатель | вход не нужен, ссылка есть в карточке заявки |

В тестовых данных 13 заявок во всех семи статусах. Телефоны и имена вымышлены.

## Сценарий для проверки

1. Войдите как `client1`, создайте заявку на сегодня. Скопируйте ссылку для получателя.
2. В другом браузере или окне инкогнито войдите как `dispatcher`, откройте заявку и назначьте Ерлана Жумабекова.
3. В третьем окне войдите как `courier1`, нажмите «Забрал груз».
4. Откройте ссылку получателя, посмотрите код. Введите его у курьера и нажмите «Вручить».

Экраны обновляются сами каждые 15 секунд.

## Тесты

`npm run check` запускает всё сразу: Prettier, ESLint, проверку типов и тесты. Правила для кода: [docs/conventions.ru.md](docs/conventions.ru.md).

`npm test` проверяет бизнес-правила и права доступа на настоящем PostgreSQL, а также проверку полей и полноту переводов.

Те же проверки на запущенном локальном Supabase (меняют данные, после них выполните `db reset`):

```
TEST_SUPABASE_URL=http://127.0.0.1:54321 TEST_SUPABASE_KEY=ключ node --test test/flow.test.ts
```

В PowerShell сначала задайте `$env:TEST_SUPABASE_URL` и `$env:TEST_SUPABASE_KEY`, затем запустите `node --test test/flow.test.ts`.

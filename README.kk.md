# QalaJet: қала ішінде мекенжайға жеткізу сервисі

[Русский](README.md)

Веб-сервис жеткізуді клиент өтінімінен алушыға тапсыруға дейін жүргізеді. Интерфейс қазақ және орыс тілдерінде.
Vue 3, shadcn-vue және Tailwind, дерекқор мен кіру Supabase-те, жеке сервер жоқ.

- [Талаптар мен шешімдер](docs/requirements.kk.md)
- [AI-мен жұмыс қалай жүрді](docs/ai-workflow.kk.md)
- Таныстырылым: `presentation/index.html` файлын браузерде ашып, «Қаз» түймесін басыңыз (интернет қажет емес).

## Supabase-сіз жылдам қарау

[Node.js](https://nodejs.org) 22.18 немесе одан жаңа нұсқасы керек.

```
npm ci
npm run demo
```

http://localhost:5173 мекенжайын ашыңыз. Команда дәл сол схемасы және тест деректері бар PostgreSQL-ді жадта іске қосады.
Қайта іске қосқанда деректер бастапқы күйіне оралады. Бұл режим нақты жұмысқа арналмаған.

## Podman немесе Docker ішіндегі жергілікті Supabase

Іске қосылған Podman (`podman machine start`) немесе Docker керек.

```
npx supabase@3.8.0 start -x studio,imgproxy,vector,logflare,realtime,storage-api,edge-runtime,postgres-meta,supavisor
```

Команда схема мен тест деректерін өзі қолданып, `API_URL` және `PUBLISHABLE_KEY` мәндерін шығарады. Оларды `.env` файлына жазып, `npm run dev` орындаңыз.
Хаттар http://127.0.0.1:54324 мекенжайына келеді. Деректерді қалпына келтіру: `npx supabase@3.8.0 db reset`. Тоқтату: `npx supabase@3.8.0 stop`.

## Бұлттағы Supabase-пен іске қосу

1. https://supabase.com сайтында бос жоба жасаңыз.
2. SQL Editor-де алдымен `supabase/migrations/20261230000000_init.sql`, содан кейін `supabase/seed.sql` файлын орындаңыз. Әр файл бір рет қана орындалады.
   `seed.sql` құпиясөзі жалпыға белгілі есептік жазбалар жасайды, сондықтан оны нақты жобада орындауға болмайды.
3. `.env.example` файлын `.env` деп көшіріңіз. Жоба мекенжайы мен ашық кілтті (publishable немесе anon) жазыңыз.
   Құпия кілтті (secret, service_role) фронтендке қоймаңыз.
4. `npm ci`, содан кейін `npm run dev` командасын орындаңыз.

Әдепкіде Supabase тіркелу кезінде поштаны растауды сұрайды. Тексеру үшін оны өшіруге болады:
Authentication → Sign In / Providers → Email → Confirm email. Қосулы қалдырсаңыз, сервис мекенжайын Authentication → URL Configuration бөлімінде көрсетіңіз.

`seed.sql` қолданылмаса, бірінші диспетчер қолмен тағайындалады: адам тіркеледі, содан кейін SQL Editor-де мынаны орындаңыз:
`update public.profiles set role = 'dispatcher' where id = (select id from auth.users where email = 'мекенжай');`.
Қалған рөлдерді диспетчер «Пайдаланушылар» экранында береді.

## Жариялау

`npm run build` командасы `dist` қалтасын жинайды. Оны кез келген статикалық хостингке салуға болады, қайта бағыттауды баптау қажет емес.
`.env` айнымалылары жинау кезінде қойылады.

### GitHub Pages

`main` тармағына әр push кодты тексеріп, сервисті жариялайды: https://didar-zhexembaev.github.io/zammler-test/, таныстырылым `presentation/` қалтасында. Бір рет баптаңыз:

1. GitHub: Settings → Pages → Source → GitHub Actions.
2. GitHub: Settings → Environments → github-pages → Environment secrets, `SUPABASE_URL` және `SUPABASE_ANON_KEY` құпиялары (ашық кілт).
3. Supabase: Authentication → URL Configuration → Site URL, сервистің мекенжайы. Әйтпесе хаттағы сілтеме басқа сайтты ашады.

## Есептік жазбалар

Барлығының құпиясөзі: `Demo2026!`

| Рөл | Пошта |
|---|---|
| Диспетчер | dispatcher@example.com |
| Курьер | courier1@example.com, courier2@example.com |
| Клиент | client1@example.com, client2@example.com |
| Алушы | кіру қажет емес, сілтеме өтінім бетінде |

Тест деректерінде барлық жеті мәртебедегі 13 өтінім бар. Телефондар мен есімдер ойдан алынған.

## Тексеру сценарийі

1. `client1` ретінде кіріп, бүгінгі күнге өтінім жасаңыз. Алушыға арналған сілтемені көшіріңіз.
2. Басқа браузерде немесе инкогнито терезеде `dispatcher` ретінде кіріп, өтінімді ашыңыз да, Ерлан Жумабековты тағайындаңыз.
3. Үшінші терезеде `courier1` ретінде кіріп, «Жүкті алдым» түймесін басыңыз.
4. Алушының сілтемесін ашып, кодты қараңыз. Оны курьер экранында енгізіп, «Тапсыру» түймесін басыңыз.

Экрандар әр 15 секунд сайын өзі жаңарады.

## Тесттер

`npm run check` бәрін бірден іске қосады: Prettier, ESLint, типтерді тексеру және тесттер. Код ережелері: [docs/conventions.kk.md](docs/conventions.kk.md).

`npm test` бизнес-ережелер мен қолжетімділік құқықтарын нағыз PostgreSQL-де, сондай-ақ өрістерді тексеру мен аудармалардың толықтығын тексереді.

Дәл сол тексерулерді іске қосылған жергілікті Supabase-те орындау (деректерді өзгертеді, кейін `db reset` орындаңыз):

```
TEST_SUPABASE_URL=http://127.0.0.1:54321 TEST_SUPABASE_KEY=кілт node --test test/flow.test.ts
```

PowerShell-де алдымен `$env:TEST_SUPABASE_URL` және `$env:TEST_SUPABASE_KEY` мәндерін беріп, содан кейін `node --test test/flow.test.ts` орындаңыз.

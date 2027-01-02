# DECISIONS.md — jesan-web

প্রতিটা সিদ্ধান্ত এক লাইনে বা ছোট অনুচ্ছেদে। নতুনটা নিচে যোগ হবে।

## ২০২৬-১১-১৬ — শুরুর কাঠামো

### রানটাইম

- **Node 22 LTS** (`.nvmrc` = `22`, `engines.node` = `>=22.12`)। প্রপোজালে Node 26 LTS ছিল, কিন্তু ডেভেলপারের Mac macOS 12.7.6-এ আটকে (আপডেট সম্ভব নয়), তাই Node 22 নেওয়া হয়েছে। নিচের সব প্যাকেজের `engines` Node 22 অনুমোদন করে। হোস্টিং/macOS বাধা উঠলে 26-এ যাওয়া হবে।
- যাচাইয়ের পরিবেশ: ডেভেলপারের Mac — Node 22.23.5, npm 10.9.9, git 2.37.1; ক্লাউড সেশন — Node 22.23.4, npm 10.9.9, git 2.43.0।

### ভার্সন তালিকা (`npm view`, ১৬ নভেম্বর ২০২৬; সব exact pin)

| প্যাকেজ                             | ভার্সন      | নোট                                   |
| ---------------------------------- | ---------- | ------------------------------------- |
| next                               | 16.4.6     | `latest`; engines `>=20.9.0`          |
| react / react-dom                  | 19.3.1     | একই ভার্সন                             |
| tailwindcss / @tailwindcss/postcss | 4.3.5      | CSS-first কনফিগ                       |
| typescript                         | **6.0.3**  | `latest` 7.0.2 নয় — নিচে কারণ         |
| eslint                             | **9.39.5** | `latest` 10.15.0 নয় — নিচে কারণ       |
| eslint-config-next                 | 16.4.6     | flat config                           |
| eslint-config-prettier             | 10.1.8     |                                       |
| prettier                           | 3.10.1     |                                       |
| prettier-plugin-tailwindcss        | 0.8.1      |                                       |
| @types/node                        | 22.20.5    | রানটাইম Node 22-এর সাথে মিল (26.x নয়) |
| @types/react / @types/react-dom    | 19.3.0     |                                       |

### সর্বশেষ থেকে সরে আসা (peer dependency)

- **TypeScript 6.0.3, 7 নয়:** `typescript-eslint@8.72.2` ও `@typescript-eslint/parser@8.72.2`-এর peer `typescript >=4.8.4 <6.1.0`, আর `eslint-config-next@16.4.6` এর উপর নির্ভর করে। তাই 6.x-এর সর্বশেষ। typescript-eslint TS 7 সমর্থন করলে আপগ্রেড।
- **ESLint 9.39.5, 10 নয়:** `eslint-config-next`-এর ভেতরের `eslint-plugin-react@7.37.5`, `eslint-plugin-jsx-a11y@6.10.2`, `eslint-plugin-import@2.32.0`-এর peer সর্বোচ্চ `eslint ^9`। এরা 10 সমর্থন করলে আপগ্রেড।
- কোথাও `--force`/`--legacy-peer-deps` ব্যবহার হয়নি।

### টুলিং ও কাঠামো

- **Tailwind v4 CSS-first:** `src/app/globals.css`-এ `@import 'tailwindcss'` ও `@theme`; `tailwind.config.js` নেই।
- **ESLint flat config** (`eslint.config.mjs`): next core-web-vitals + typescript + prettier। `src/core` থেকে `@/modules/*` import ESLint error (সেকশন ৩-এর dependency নিয়ম)।
- **TypeScript strict** + `noUncheckedIndexedAccess`, `noImplicitOverride`।
- **Backend health:** সাধারণ `fetch` (Server Component, `cache: 'no-store'`, ৩ সেকেন্ড timeout), পেজ `force-dynamic` যাতে প্রতি রিকোয়েস্টে যাচাই হয়। TanStack Query পরে আসবে।
- হোম পেজের লেখা ("Backend: চলছে/বন্ধ") এখন সরাসরি কোডে; next-intl যোগ হলে translation ফাইলে যাবে (সেকশন ২.৫)।

### npm audit

- 8টা moderate: সবই dev-only lint টুলচেইনে (`typescript-eslint` → `minimatch` ReDoS, GHSA-g3hv-75wg-m249)। npm-এর একমাত্র সমাধান `audit fix --force`, যা eslint-config-next-কে 15-এ নামাবে; তাই করা হয়নি। production bundle-এ যায় না। typescript-eslint নতুন রিলিজ এলে আবার দেখা।

### লোকালে যাচাই (macOS 12.7.6) — সম্পন্ন

ডেভেলপারের Mac-এ (macOS 12.7.6, Node 22.23.5) যাচাই করা হয়েছে:

- [x] Next.js 16.4.6-এর SWC নেটিভ বাইনারি macOS 12-এ চলে (`npm run dev` সফল)।
- [x] Tailwind 4.3.5-এর `@tailwindcss/oxide` নেটিভ বাইনারি macOS 12-এ চলে।
- [x] `npm ci` macOS-এ পরিষ্কারভাবে ইনস্টল হয় (Linux-এ তৈরি lockfile দিয়ে)।
- [x] লোকাল jesan-api-এর সাথে হোম পেজে "Backend: চলছে" দেখায়।

## ২০২৬-১১-১৬ — CI ও কাজের ধরন

- GitHub Actions `ci.yml`: PR ও `main`-এ push-এ `npm ci` → format:check → lint → type-check → build; Node ভার্সন `.nvmrc` থেকে।
- Action ভার্সন: `actions/checkout@v7.0.1`, `actions/setup-node@v7.1.0` (git tag থেকে যাচাই করা সর্বশেষ)। exact tag-এ pin।
- `permissions: contents: read` (ন্যূনতম), একই ref-এর পুরনো রান `concurrency` দিয়ে বাতিল, `NEXT_TELEMETRY_DISABLED=1`।
- কাজের ধরন CLAUDE.md-তে: প্ল্যান অনুমোদনের পর PR, CI সবুজ হলে `main`-এ squash merge।

## ২০২৬-১১-১৬ — hydration warning (ব্রাউজার এক্সটেনশন)

- `src/app/layout.tsx`-এর `<body>`-এ `suppressHydrationWarning`। কারণ: Grammarly-র মতো ব্রাউজার এক্সটেনশন React hydrate করার আগে `<body>`-তে `data-gr-ext-installed`, `data-new-gr-c-s-check-loaded` ইত্যাদি attribute বসায়, ফলে সার্ভার ও ক্লায়েন্টের HTML মেলে না। এটা আমাদের কোডের ভুল নয়।
- এই prop শুধু ওই একটা এলিমেন্টের নিজের attribute-এর অমিল চুপ করায়; children-এর বা অন্য কোনো এলিমেন্টের আসল hydration ভুল আগের মতোই warning দেবে। অন্য কোথাও এটা ব্যবহার নিষেধ।

## ২০২৬-১১-১৬ — Git branch নিয়ম

- প্রতি কাজে `main` থেকে নতুন `claude/<কাজের-নাম>` branch; পুরনো branch পুনরায় ব্যবহার নয়, force push ও `main`-এ সরাসরি push নিষেধ। কারণ: PR #2-তে পুরনো branch পুনরায় ব্যবহার করতে গিয়ে force push লেগেছিল; নতুন branch নিলে সেটা কখনো লাগে না।

## ২০২৬-১১-১৬ — Step 3b-১: frontend-এর ভিত্তি

### নতুন প্যাকেজ (`npm view`, exact pin, সব `latest` stable; কোনো peer সতর্কতা নেই)

| প্যাকেজ                                               | ভার্সন                             | নোট                                    |
| ---------------------------------------------------- | --------------------------------- | -------------------------------------- |
| next-intl                                            | 4.15.1                            | peer: next ^16, react ^19              |
| @tanstack/react-query                                | 5.107.1                           |                                        |
| lucide-react                                         | 1.73.0                            | আইকন একটা একটা করে import (tree-shake) |
| clsx                                                 | 2.1.1                             |                                        |
| vitest                                               | 5.1.0                             | engines `^22.12`                       |
| vite / @vitejs/plugin-react                          | 8.3.8 / 6.3.0                     | vitest-এর জন্য                          |
| jsdom                                                | 31.0.1                            | engines `^22.22.2`                     |
| @testing-library/react / dom / user-event / jest-dom | 16.3.3 / 10.4.2 / 14.6.12 / 7.0.1 |                                        |
| axe-core                                             | 4.14.1                            | অ্যাক্সেসিবিলিটি টেস্ট                    |

- `engines.node` `>=22.12` থেকে `>=22.22.2`: jsdom 31-এর প্রয়োজন। ডেভেলপারের Mac-এ 22.23.5, CI-তে সর্বশেষ 22।
- TanStack devtools ও কোনো UI লাইব্রেরি নেওয়া হয়নি (bundle ছোট রাখতে, উপাদান নিজে বানানো)।

### ভাষা (next-intl)

- **URL-এ ভাষার প্রিফিক্স নেই।** ভাষা `NEXT_LOCALE` cookie-তে, সার্ভার পড়ে প্রথম HTML-এই সঠিক ভাষা। কারণ: পুরো অ্যাপ লগইনের পেছনে (SEO বা ভাষাভিত্তিক লিংক লাগে না), `/b/[slug]` route পরিষ্কার থাকে, middleware/proxy লাগে না।
- ক্রম: cookie → `Accept-Language` → ডিফল্ট **বাংলা**।
- অনুবাদ `messages/en.json` ও `messages/bn.json`, namespace অনুযায়ী (`common`, `nav`, `shell`, …; পরে প্রতি module-এর নিজস্ব)। ভুল key TypeScript error (`src/global.d.ts`); দুই ফাইলে একই key টেস্টে যাচাই; JSX-এ সরাসরি লেখা ESLint `react/jsx-no-literals` দিয়ে নিষেধ।
- ব্রাউজারে শুধু client component-এর namespace পাঠানো হয় (`src/core/i18n/client-messages.ts`), বাকিটা সার্ভারেই থাকে।
- সময় অঞ্চল সবসময় `Asia/Dhaka`।

### সংখ্যা, টাকা ও তারিখ (`src/core/i18n/format.ts`)

- বাংলা `bn-BD` (বাংলা অঙ্ক, লাখ-কোটি গ্রুপিং `১২,৩৪,৫৬৭`), ইংরেজি `en-IN` (`12,34,567`)।
- টাকা: Intl-এর নিজস্ব currency ফরম্যাট বাংলায় ৳ পরে বসায় ও ইংরেজিতে "BDT" লেখে, তাই ৳ নিজে সামনে বসানো হয়: `৳১২,৩৪,৫৬৭.৫০`, `-৳৫৭০.০০`।
- API থেকে Decimal string এলে Intl সরাসরি string ফরম্যাট করে (float-এ রূপান্তর নেই, তাই নির্ভুল)। হিসাব কখনো ব্রাউজারে নয়।

### থিম ও design token

- `light` / `dark` / `system` (ডিফল্ট `system`), `theme` cookie-তে। root layout সার্ভারে `<html data-theme>` বসায়, তাই পেজ লোডে ঝলকানি নেই। `system` হলে CSS `prefers-color-scheme` দিয়েই ঠিক হয়, JS লাগে না।
- টোকেন `src/core/theme/tokens.css`-এ, `globals.css`-এর `@theme inline` সেগুলোকে Tailwind ক্লাস বানায় (`bg-surface`, `text-fg-muted`, `shadow-card`, `rounded-card`, `text-page-title`)। উপাদান `dark:` variant ব্যবহার করে না, টোকেন বদলায়।
- রঙ সাদা-কালো (প্রপোজাল), অবস্থার জন্য success/warning/danger। প্রতিটা লেখা-পটভূমি জোড়া WCAG AA (৪.৫:১) টেস্টে যাচাই; এতে light থিমের warning `#a16207` থেকে `#854d0e` করা হয়েছে (আগে ৪.৪৮:১ ছিল)।
- **blur শুধু Card, Sidebar ও Modal-এ** (`glass` utility)। Topbar-এ blur নেই (প্রপোজালে ছিল, মালিকের তালিকায় নেই)। মোবাইল ড্রয়ার নিরেট surface: স্বচ্ছ ড্রয়ারের নিচে পেজের লেখা পড়া কঠিন হচ্ছিল।
- সাইডবার ছোট/বড় অবস্থা `sidebar` cookie-তে।

### ফন্ট

- `next/font/google`: Inter (`latin`) ও Noto Sans Bengali (`bengali`), দুটোই variable, শুধু নিজের script-এর subset। বাংলায় Noto আগে, ইংরেজিতে Inter আগে (`html[lang]` অনুযায়ী)। ফন্ট build-এর সময় নামানো হয়ে নিজের সার্ভার থেকে যায়, তাই প্রথম build/dev-এ ইন্টারনেট লাগে।

### অ্যাপের কাঠামো

- `src/app/(app)/layout.tsx` = AppShell (Sidebar, Topbar, মোবাইল ড্রয়ার)। মেনু `NavItem[]` তালিকা থেকে (পরে module manifest)। আইকন নাম হিসেবে যায় (সার্ভার→client সীমানায় component পাঠানো যায় না)।
- Modal ও ড্রয়ার নেটিভ `<dialog>` (focus trap, Esc, পেছনের অংশ inert), আলাদা লাইব্রেরি নয়।
- Pagination: প্রতি পাতায় ১০, পাতা URL-এর `?page=`-এ (সার্ভার শুধু ওই পাতা আনবে), লিংক prefetch করে না।
- ডেমো পেজ `/dev/ui` ফাইল `page.dev.tsx`: `next.config.ts`-এর `pageExtensions` production-এ `dev.tsx` বাদ দেয়, তাই production-এ সত্যিকারের 404 এবং কোড bundle-এ যায় না। (`notFound()` দিলে `loading.tsx`-এর streaming-এর কারণে HTTP 200 আসছিল।)
- `AGENTS.md` `next dev` নিজে তৈরি করে ও মুছলে আবার বানায়; তাই commit করা হয়েছে।

### API ক্লায়েন্ট ও ডেটা আনা

- `apiFetch`: `credentials: 'include'`, ৩ সেকেন্ড timeout, সব ত্রুটি `ApiError { kind, status, code, message, details }` (`{ error: {...} }` ও NestJS ডিফল্ট দুই রূপই বোঝে)। caller-এর cancel (AbortError) অপরিবর্তিত যায়।
- 401 হলে একবার `POST /auth/refresh` (একসাথে অনেক 401 হলেও refresh একটাই), তারপর একবার আবার চেষ্টা; তাতেও 401 হলে `setAuthFailureHandler`-এর handler (লগইনের ধাপে redirect বসবে)। `/auth/*` নিজে কখনো refresh করে না। refresh পথ jesan-api তৈরি হলে মিলিয়ে নিতে হবে।
- TanStack Query: `staleTime` ৩০ সেকেন্ড, window focus-এ refetch নয়, retry একবার কিন্তু 4xx-এ নয়।
- Query key: `createModuleKeys(module)` → `[module, businessId, entity, 'list'|'detail', …]`। mutation-এর পর শুধু সরাসরি প্রভাবিত key invalidate; filter ছাড়া `invalidateQueries()`/`refetchQueries()`/`resetQueries()` ESLint error।
- সাইডবার লিংকে prefetch ডিফল্ট বন্ধ; হালকা পেজে `prefetch: 'hover'` (মাউস বা কীবোর্ড ফোকাসে)। সাইডবার নিজে ডেটা আনে না।

### টেস্ট

- Vitest + Testing Library + jsdom + axe-core (রঙের কনট্রাস্ট jsdom মাপতে পারে না, তাই টোকেনের উপর আলাদা টেস্ট)। CI-তে `npm test` যোগ: format → lint → type-check → test → build।

### macOS 12.7.6-এ যাচাই (নতুন নেটিভ বাইনারি) — সম্পন্ন

ডেভেলপারের Mac-এ (macOS 12.7.6, Node 22) `npm ci`, `npm test` ও `npm run dev` সফল:

- [x] next-intl 4.15.1-এর সাথে আসা `@swc/core` 1.16.x ও `@parcel/watcher` ইনস্টল হয় ও চলে।
- [x] Vitest/Vite 8-এর `rolldown` ও `lightningcss` darwin বাইনারি চলে (`npm test` সফল)।
- [x] প্রথম `npm run dev`-এ Google Fonts থেকে Inter ও Noto Sans Bengali নামে।
- [x] থিম ও ভাষা বদল এবং `/dev/ui` ঠিকমতো কাজ করে।

## ২০২৬-১১-১৭ — Step 3b-২: লগইন, সেশন, Enterprise Dashboard, ব্যবসার কাঠামো

নতুন কোনো প্যাকেজ নেই, তাই নতুন নেটিভ বাইনারিও নেই (macOS 12.7.6-এ নতুন যাচাই লাগে না)।

### সেশন ও same-site proxy (মালিকের অনুমোদিত)

- **Next.js proxy (`rewrites`)**: ব্রাউজার শুধু এই সাইটের `/api/v1/*` ডাকে; `next.config.ts` সেটা `API_INTERNAL_URL`-এ পাঠায় এবং API-র `Set-Cookie` ফেরত দেয়। তাই `jesan_at` (Path `/`) ও `jesan_rt` (Path `/api/v1/auth`) web সাইটের নামে বসে; সার্ভার পেজ-অনুরোধে `jesan_at` পায়। লোকাল ও ডিপ্লয়ে একই নিয়ম, CORS লাগে না, আলাদা domain-এও চলে। (সরাসরি `api.` সাবডোমেইনে cookie `api.` host-এ থাকত, Next সার্ভার দেখত না।)
- **`NEXT_PUBLIC_API_URL` বাদ**: ব্রাউজারের পথ সবসময় `/api/v1`; সার্ভারের পথ `API_INTERNAL_URL` (শুধু সার্ভার env)। `docs/API.md`-র উদাহরণ কোডে `NEXT_PUBLIC_API_URL` আছে; ওটা backend-এর ডকুমেন্ট, frontend এটা ব্যবহার করে না।
- **ডিপ্লয়ের শর্ত**: (১) `API_INTERNAL_URL` `next build`-এর আগে দিতে হবে (rewrites build-এ তৈরি হয়); (২) jesan-api-র `CORS_ORIGIN`-এ web সাইটের origin (হুবহু) থাকতে হবে, নইলে POST-এ 403 `Origin not allowed`; (৩) proxy-র পেছনে `APP_ORIGIN` দেওয়া ভালো।
- **সুরক্ষিত পেজ**: `src/proxy.ts` (Next 16-এ middleware-এর নতুন নাম) শুধু `jesan_at` আছে কি না দেখে, API ডাকে না; না থাকলে `/api/v1/auth/resume?next=…`। লেআউট সার্ভারে `GET /auth/me` ডাকে (React `cache`-এ প্রতি অনুরোধে একবার; অনুরোধের বাইরে cache নেই, যাতে অনুমতি বদল সঙ্গে সঙ্গে কার্যকর)। 401 → resume; API বন্ধ → লগআউট নয়, "সার্ভার বন্ধ" পেজ।
- **Resume route** (`src/app/api/v1/auth/resume/route.ts`): এই পথ `/api/v1/auth`-এর নিচে, তাই `jesan_rt` এখানে আসে। সার্ভার থেকে `POST /auth/refresh` ডাকে **স্পষ্ট `Origin` header দিয়ে** (`APP_ORIGIN`, না থাকলে `x-forwarded-host/proto` বা `Host` থেকে), কারণ সার্ভার-সাইড fetch নিজে Origin পাঠায় না আর API-র CSRF চেক তা চায়। API-র `Set-Cookie` **হুবহু** ফেরত দেয় (`relaySetCookies`; `response.cookies.set` ব্যবহার করা হয়নি কারণ সেটা সব Set-Cookie নতুন করে লিখত)। সফল → `next`, ব্যর্থ → `/login?next=…`। লুপ ঠেকাতে ১৫ সেকেন্ডের `jesan_resumed` cookie। Next-এ আসল route ফাইল rewrite-এর আগে মেলে, তাই এই পথ API-তে যায় না।
- **ব্রাউজারে 401** (`apiFetch`, docs/API.md §3): একসাথে একটাই refresh; তারপর মূল অনুরোধ একবার আবার — **refresh ব্যর্থ হলেও**, কারণ অন্য ট্যাব হয়তো ১০ সেকেন্ডের মধ্যে refresh করে নতুন cookie এনেছে। তাতেও 401 → `/login?next=বর্তমান পেজ`। শুধু `login`/`refresh`/`logout`-এ refresh নয় (আগে সব `/auth/*` বাদ ছিল, যা `/auth/me` ও `change-password`-এর জন্য ভুল ছিল; ঠিক করা হয়েছে)।
- **`next` পথ** শুধু এই সাইটের (`safeNextPath`): বাইরের সাইট, `//`, `/\`, scheme, `/login`, `/api` → `/`।
- লগইন, লগআউট ও সেশন শেষে পুরো পেজ লোড (`navigateTo`), যাতে সার্ভার নতুন cookie দেখে আর query cache মুছে যায়।

### লগইন

- ভুল তথ্য, অজানা ইউজার, নিষ্ক্রিয় ও **লক** — API সবগুলোতে একই 401 দেয়, তাই একটাই বার্তা ("…ভুল, অথবা অ্যাকাউন্ট সাময়িকভাবে বন্ধ")। লকের আলাদা বার্তা দেওয়া সম্ভব নয়।
- 429 → আলাদা বার্তা, `Retry-After`-এর সেকেন্ডসহ। নেটওয়ার্ক/timeout ও 5xx → "সার্ভার বন্ধ" (API বন্ধ থাকলে Next proxy 500 দেয়)।
- দুবার জমা ঠেকাতে ref (state-এর আগেই কাজ করে) + নিষ্ক্রিয় বাটন। ভুল হলে পাসওয়ার্ড মুছে সেখানে ফোকাস।
- লগইন পেজে backend `/health`-এর অবস্থা (আগের হোম পেজের "Backend: চলছে/বন্ধ" এখানে সরানো হয়েছে)।

### ড্যাশবোর্ড ও ব্যবসা

- Enterprise Dashboard-এর কার্ড সার্ভারে `me` থেকে (অনুরোধে আগেই আনা, বাড়তি API ডাক নেই)। কার্ড hover/focus-এ prefetch।
- `/b/[slug]`: platform owner-এর অচেনা slug → **404**; অন্যদের অচেনা বা অ্যাক্সেস নেই → একই **403** পেজ (API-র মতো, ব্যবসা আছে কি না ফাঁস হয় না)। Next-এর `forbidden()` এখনো experimental, তাই 403 পেজ নিজে render (HTTP 200)। অনুমতি ছাড়া ফিচার URL সরাসরি খুললেও 403।
- মেনু module manifest থেকে (`src/modules/dealership/manifest.ts`), অনুমতি অনুযায়ী ছাঁকা; core কোনো module import করে না, `src/modules/registry.ts` (app স্তর) ধরন → manifest মেলায়। core-এর ফোল্ডারের নাম `module-system` (ESLint-এর `**/modules/*` নিয়ম যাতে core-এর নিজের ফোল্ডারে ভুল করে না লাগে)।
- কমিশন মেনুতে `commission.view` (owner-only), রিপোর্টে `reports.finance.view` লাগে; তাই ম্যানেজার এগুলো দেখে না।
- `loading.tsx` পেজ স্তরে (লেআউট স্তরে নয়), যাতে লেআউটের 404 আসল HTTP 404 থাকে।

### অনুমতি সহায়ক

- `can`, `useCan`, `<Can>` **শুধু দেখানোর সুবিধা, সুরক্ষা নয়**। আসল যাচাই jesan-api-তে: অনুমতি না থাকলে 403, আর টাকার সংবেদনশীল ফিল্ড (কমিশন, লাভ, কেনা-দাম) response-এ পাঠায়ই না।

### UI

- ভাষা ও থিমের সুইচ টপবার থেকে ব্যবহারকারী মেনুতে; লগইন পেজে আলাদা করে আছে।
- Dropdown (ব্যবহারকারী মেনু, ব্যবসা বদল) disclosure ধাঁচে: বাটনে `aria-expanded`, ভেতরে সাধারণ লিংক-বাটন, Esc ও বাইরে ক্লিকে বন্ধ। নিরেট surface, blur নয়।
- পাসওয়ার্ড বদল: নিয়ম (১০–১২৮ অক্ষর, নিজের email/phone নয়, দুবার একই) পাঠানোর আগে যাচাই; তাই API-র 400 মানে "বর্তমান পাসওয়ার্ড ভুল"।

### যাচাই

- ইউনিট টেস্ট ১৫২টা। এছাড়া docs/API.md অনুযায়ী একটা নকল API বানিয়ে production build-এ Playwright দিয়ে পুরো প্রবাহ চালানো হয়েছে: cookie-র সব বৈশিষ্ট্য (`jesan_rt` Path `/api/v1/auth`, HttpOnly, SameSite=Lax), resume-এ `Origin: http://localhost:3000`, 401 → একটা refresh → retry, ম্যানেজারে কমিশন/রিপোর্ট নেই, 403/404, open redirect বন্ধ, API বন্ধে সঠিক বার্তা।
- `docs/API.md` `.prettierignore`-এ: এটা jesan-api-র চুক্তির হুবহু কপি, তাই frontend-এর Prettier এটা নতুন করে সাজাবে না (না হলে `format:check` ব্যর্থ হতো)।

## ২০২৬-১১-১৭ — Step 3b-৩: Settings, রোল-অনুমতির ছক, ইউজার ব্যবস্থাপনা

নতুন প্যাকেজ নেই, তাই নতুন নেটিভ বাইনারিও নেই (macOS 12.7.6-এ নতুন যাচাই লাগে না)।

### মালিকের সিদ্ধান্ত

- **ছক শুধু `roles.manage`-এর (platform owner) জন্য**, ইচ্ছাকৃত। ম্যানেজার বা অন্য কেউ (শুধু `settings.view`) ছক দেখে না, শুধু-দেখার ছকও নয়; সরাসরি `/settings/roles` খুললে 403 পেজ।
- **রোল বাছাইয়ে `owner` দেখায় না** (নতুন ইউজার ও রোল বদল): API স্পষ্টভাবে owner রোল দেওয়া অনুমোদন না করা পর্যন্ত। তালিকা `ASSIGNABLE_ROLE_KEYS` (`src/core/settings/types.ts`)।
- **"শেষ লগইন" কলাম** শুধু তখনই, যখন `GET users`-এর উত্তরে `lastLoginAt` ফিল্ড সত্যিই থাকে (`'lastLoginAt' in item`); না থাকলে কলাম নিজে থেকে বাদ যায়। docs/API.md §8-এ ফিল্ডটা আছে, তাই এখন দেখায়; আসল backend-এ না এলে সেটা ঘাটতি হিসেবে জানাতে হবে।
- **ছকে আংশিক ব্যর্থতা**: প্রতিটা বদলানো রোলের জন্য আলাদা PUT, এক এক করে। সফল রোল ও ব্যর্থ রোল (কারণসহ) আলাদা দেখায়; ব্যর্থদের বদল অসংরক্ষিত থাকে; "আবার চেষ্টা" শুধু ব্যর্থ রোলগুলো পাঠায়।
- **ব্রাউজারের Back বাটনের সীমাবদ্ধতা**: না-সংরক্ষিত বদলের সতর্কতা কাজ করে ট্যাব বন্ধ/রিলোডে (`beforeunload`) ও অ্যাপের ভেতরের লিংকে (নিজের dialog)। Next.js App Router-এ ব্রাউজারের Back/Forward আটকানোর নির্ভরযোগ্য উপায় নেই, তাই Back চাপলে বদল সতর্কতা ছাড়াই হারাতে পারে।

### API-র ঘাটতি (backend-এ আলাদা PR; frontend-এ বদলানোর জায়গা)

- **(বন্ধ, Step 4e) ঘাটতি ১ — `GET users` item-এ `isPlatformOwner` নেই।** এখন: নিজের সারি (`me.user.id`) আগেই আটকানো (কাজের মেনু নেই); অন্য platform owner-এর সারিতে কাজ দেখায়, সার্ভার 400 দিলে dialog-এ বার্তা। ঠিক হলে: `SettingsUser`-এ `isPlatformOwner` যোগ (`src/core/settings/types.ts`), আর `users-section.tsx`-এ `isSelf`-এর মতো ওই সারিতেও `RowActions` লুকানো।
- **(বন্ধ, Step 4e) ঘাটতি ৩ — 409-এ বিদ্যমান ইউজারের id নেই, খোঁজার endpoint নেই।** এখন: শুধু বার্তা ("এখানে এখনো নেই")। ঠিক হলে: `CreateUserDialog`-এর 409 শাখায় (`user-dialogs.tsx`) "এই ব্যবসায় যোগ করুন" বাটন, যেটা `POST users/:userId/access` ডাকবে (`api.ts`-এ নতুন `useGrantAccess`), আর `settings.users.error.duplicate` লেখা বদলাতে হবে।
- **TODO ঘাটতি ৪ (খোলা; Step 4e-তে মালিকের সিদ্ধান্ত: এখনো যোগ নয়; doc এখন বলে platform owner `owner` রোল দিতে পারেন) — owner রোল দেওয়া যায় কি না, আর platform owner রা `GET users`-এ আসেন কি না, স্পষ্ট নয়।** এখন: owner রোল বাছাইয়ে নেই। অনুমোদন এলে: `ASSIGNABLE_ROLE_KEYS`-এ `'owner'` যোগ। platform owner তালিকায় না এলে কিছু বদলাতে হবে না।
- (ঘাটতি ২ ইচ্ছাকৃত, উপরে।) ম্যানেজার রোলের তালিকার endpoint ডাকতে পারে না বলে রোলের নাম অনুবাদ ফাইল থেকে (`settings.roleNames`, চারটা স্থির key); অজানা key এলে key-টাই দেখায়।

### কাঠামো

- Settings core-এর অংশ (প্রপোজাল ৩): `src/core/settings/`; route `src/app/(app)/b/[slug]/settings/{users,roles}` (catch-all ফিচার পেজের আগে মেলে)।
- দেখার নিয়ম (`settingsSections`, শুধু UI): Settings = `settings.view` (না থাকলে 403); ইউজার = `users.view` (তালিকা), `users.manage` থাকলে বাটন; ছক = `roles.manage`। শুধু `settings.view` (যেমন হিসাবরক্ষক) → "এখানে কিছু নেই" ফাঁকা অবস্থা। আসল সুরক্ষা API-তে।
- এই প্রথম TanStack Query: query key `['settings', businessId, 'roles']` ও `['settings', businessId, 'users', 'list', { page }]`। ছক সেভের পর শুধু `roles`, ইউজারের বদলের পর শুধু ওই ব্যবসার `users` invalidate; রিসেটে কিছুই না (তালিকা বদলায় না)। ইউজার 404 পেলে তালিকা রিফ্রেশ।
- ত্রুটির বার্তা status দেখে (`settingsErrorKind`), API-র ইংরেজি `message` দেখে নয়: 409 → ডুপ্লিকেট, 400 → সার্ভার গ্রহণ করেনি, 403 → অনুমতি নেই, 404 → পাওয়া যায়নি, 5xx/নেটওয়ার্ক → সার্ভার বন্ধ।

### ছকের UI

- ডেস্কটপ (≥768px): পুরো টেবিল, module → বিষয় (key-র প্রথম অংশ) অনুযায়ী `rowgroup`, sticky প্রথম কলাম; blur নেই। ফোন: উপরে রোল বাছাই, নিচে ওই রোলের গ্রুপ করা তালিকা (একই state)। সার্ভার ও টেস্টে ডিফল্ট ডেস্কটপ (`matchMedia` না থাকলে)।
- লেবেল `permissions.items/subjects/modules`-এ (দুই ভাষা); API-তে নতুন অচেনা key এলে key-টাই দেখায় (`useDynamicT`)। docs-এর ৩২টা অনুমতির লেবেল আছে কি না টেস্ট যাচাই করে।
- owner কলাম ও owner-only সারি নিষ্ক্রিয়; কারণ `title`-এ ও `aria-describedby`-তে।
- কীবোর্ড: সব আসল checkbox (Tab/Space), সাথে তীর দিয়ে ঘর থেকে ঘরে (নিষ্ক্রিয় ঘর বাদ দিয়ে)।
- সেভ: আগে সারাংশ (রোল অনুযায়ী যোগ/বাদ), তারপর PUT-এ সম্পূর্ণ তালিকা (API যোগ-বিয়োগ নয়, পুরো তালিকা নেয়)।

### ইউজার ও পাসওয়ার্ড

- পাসওয়ার্ডের নিয়ম এক জায়গায় (`src/core/auth/password-rules.ts`): ১০–১২৮ অক্ষর, যার পাসওয়ার্ড তার ইমেইল/ফোন নয় (রিসেট ও নতুন ইউজারে লক্ষ্য ইউজারের সাথে মেলানো)। নিজের পাসওয়ার্ড বদলের ফর্মও এটাই ব্যবহার করে।
- পাসওয়ার্ড শুধু dialog-এর সাময়িক state-এ; কখনো URL, log, query cache বা storage-এ নয়; সফল বা ব্যর্থ পাঠানোর পর ও dialog বন্ধে মুছে যায়; `autoComplete="new-password"`।
- নতুন ইউজারে শুধু পূরণ করা ফিল্ড যায় (খালি ইমেইল/ফোন নয়; API অঘোষিত ফিল্ডে 400 দেয়)। ফোন `01…`/`8801…`/`+8801…` তিন রূপই গ্রহণ (API normalize করে)।
- ঝুঁকির কাজে (অ্যাক্সেস সরানো, নিষ্ক্রিয়, রিসেট) নিশ্চিতকরণ dialog; নিষ্ক্রিয় করলে **সব ব্যবসা** থেকে লগআউট হয়, সেটা লেখা থাকে। নিষ্ক্রিয়কে আবার সক্রিয় করা যায়।
- দুবার জমা: ref-guard + নিষ্ক্রিয় বাটন।

### যাচাই

- নতুন টেস্ট ৩০টা (মোট ১৮২)। docs/API.md §8 অনুযায়ী নকল API-তে production build-এ Playwright: ছকে ম্যানেজারের অনুমতি বদল ও সেভ, কমিশন (owner-only) নিষ্ক্রিয়, না-সংরক্ষিত সতর্কতা, তীর-কী, ইউজার তৈরি (409 সহ), রোল বদল, রিসেট (নিজের ইমেইল পাসওয়ার্ড হিসেবে আটকানো), নিষ্ক্রিয়/সক্রিয়, নতুন ইউজারের লগইন, ম্যানেজারের শুধু-দেখা অবস্থা ও `/roles`-এ 403, মোবাইল ছক, আংশিক ব্যর্থতায় শুধু ব্যর্থ রোল আবার পাঠানো।

## ২০২৬-১১-১৭ — Step 4c: মাস্টার ডেটা (ক্যাটাগরি, পণ্য, গ্রাহক, সরবরাহকারী)

### API চুক্তি

- এই repo-র `docs/API.md` পুরনো ছিল (মাস্টার ডেটা ছিল না)। backend `himel2535/jesan_api` main (`61bf8ed`) থেকে **হুবহু কপি** করা হয়েছে। CLAUDE.md-তে নিয়ম: প্রতিটা কাজের আগে মিলিয়ে নেওয়া।
- বাধ্যতামূলক ঘর ও সীমা backend-এর DTO (`src/modules/dealership/master-data/dto/requests.ts`) ও Prisma schema থেকে নেওয়া: নাম ১–১২০; ক্যাটাগরি ও পণ্যে `nameEn` + `nameBn` বাধ্যতামূলক, গ্রাহকে `nameBn` ঐচ্ছিক; ফোন বাধ্যতামূলক ≤২০; ঠিকানা ≤২৫৫; এলাকা ≤৮০; ক্রম ০–১০০০০; কারণ ৩–৫০০; টাকা `^\d{1,12}(\.\d{1,2})?$` (বাকিতে ঋণাত্মক চলে) = `Decimal(14,2)`। ফোনের নিয়ম backend-এর `normalizePhone` হুবহু (`src/core/lib/phone.ts`)।
- নতুন ৪টা অনুমতি (`product.price.edit`, `product.deactivate`, `customer.balance.edit`, `customer.deactivate`) — Settings-এর ছকে দুই ভাষার লেবেল যোগ।

### সিদ্ধান্ত

- পাতাগুলো ডিলারশিপ module-এ (`src/modules/dealership/master-data/`); app-এর route ফাইল পাতলা। ব্যবসার ধরন dealership না হলে 404, অনুমতি না থাকলে 403 পেজ (`dealershipPage` guard)।
- **টাকা সবসময় স্ট্রিং**: দেখানো `formatMoney(string)`; "অগ্রিম" ঠিক হয় `-` চিহ্ন দেখে; PATCH-এ "570" আর "570.00" একই কিনা স্ট্রিং তুলনায় (`sameMoney`), Number-এ রূপান্তর নেই। ইনপুটে বাংলা অঙ্ক ও কমা গ্রহণ করে স্ট্রিং হিসেবেই পাঠানো হয়।
- কেনা-দাম ও বাকি/সীমা: অনুমতি থাকলে **এবং** API ফিল্ড পাঠালে তবেই কলাম/ঘর থাকে; না হলে কলাম, header, বিস্তারিতের সারি — কিছুই নয়।
- সংবেদনশীল সংশোধন (দাম, শুরুর বাকি, ক্রেডিট সীমা) সম্পাদনা পাতার আলাদা "মালিক-স্তরের সংশোধন" অংশে: অনুমতি থাকলে বদলানো যায় এবং বদলালে কারণ বাধ্যতামূলক; না থাকলে শুধু-পড়ার। "সংশোধনের অনুরোধ"-এর জন্য `SensitiveSection`-এর `requestSlot` রাখা, এখন কিছু render হয় না (মৃত বাটন নেই)। নিষ্ক্রিয়/সক্রিয় বিস্তারিত পাতায় (ক্যাটাগরিতে তালিকায়), কারণসহ।
- তালিকার অনুসন্ধান ৩০০ms debounce, অবস্থা ও ফিল্টার URL-এ; ফিল্টার বদলালে পাতা ১। সরবরাহকারীর API-তে `search` নেই, তাই সেখানে শুধু অবস্থার ফিল্টার।
- ফোনে টেবিলের বদলে কার্ড (`useMediaQuery`; সার্ভার ও টেস্টে ডিফল্ট ডেস্কটপ)।
- query key `['dealership', businessId, entity, …]`; পণ্য বদলে শুধু `products`, ক্যাটাগরি বদলে `categories` + `products` (পণ্যের সারিতে ক্যাটাগরির নাম), গ্রাহক বদলে শুধু `customers`।
- `dealership` namespace এখন ব্রাউজারেও পাঠানো হয় (module-এর client পাতার জন্য)।

### Playwright (মালিকের সিদ্ধান্ত)

- `@playwright/test` **1.65.1** (exact), `e2e/` ফোল্ডারে; `e2e/mock-api.mjs` docs/API.md মেনে নকল API (শুধু টেস্টের অ্যাকাউন্ট ও পাসওয়ার্ড)। `npm run test:e2e` production build-এর উপর চলে (আগে `npm run build`)। CI-তে `npx playwright install --with-deps chromium` তারপর `npm run test:e2e`।
- **CI-ই মূল জায়গা; Mac-এ e2e ঐচ্ছিক।** macOS 12.7.6-এ Playwright-এর Chromium চলবে কি না যাচাই বাকি (নতুন Chrome পুরনো macOS বাদ দিচ্ছে)।
- আগে থেকে ব্রাউজার থাকা মেশিনে `PW_CHROMIUM_PATH` দিয়ে সেটা ব্যবহার করা যায় (যেমন এই ক্লাউড পরিবেশ)।

### API-র ঘাটতি (backend-এ আলাদা PR)

- **(বন্ধ, Step 4e) ঘাটতি — 400-এর উত্তরে মেশিন-পড়ার মতো `code`/`field` নেই।** এখন: সব 400 → একটাই সাধারণ বার্তা (`dealership.common.error.refused`); ক্লায়েন্ট আগেই DTO-র নিয়ম যাচাই করে, তাই সাধারণত 400 আসে না। 409 প্রতিটা ফর্মে একটাই কারণ (পণ্য/ক্যাটাগরি = নাম, গ্রাহক = ফোন), তাই ঘরে দেখানো যায়। ঠিক হলে বদলাতে হবে: `src/core/api/error-kind.ts` (field/code পড়া), আর ফর্মগুলোর catch শাখা — `products/product-form.tsx`, `customers/customer-form.tsx`, `categories/category-dialog.tsx`, `shared/deactivate-dialog.tsx` — যাতে `Category not found or inactive`, `Unknown unit`, `Phone number is not valid`, `A reason is required` নিজ নিজ ঘরে দেখায়।
- (আগের) Settings-এর `isPlatformOwner` ও `users/lookup` backend-এ এসে গেছে; frontend-এ বসানো আলাদা ছোট PR-এ হবে (এই PR-এ নয়)।
- ক্যাটাগরির `GET :id` নেই; সম্পাদনায় তালিকার ডেটা ব্যবহার — ঠিক আছে (মালিকের সিদ্ধান্ত)।

## ২০২৬-১১-১৮ — Step 4c-২: মাস্টার ডেটা সহজ ব্যবহার

### API চুক্তি

- `docs/API.md` jesan_api `main` (`5196473`, Step 4b) থেকে হুবহু কপি: §10 সংশোধনের অনুরোধ, নতুন ৪টা অনুমতি `change.request`, `change.view.own`, `change.view.all`, `change.approve`। এগুলোর লেবেল দুই ভাষায় (`permissions.items.change_*`, বিষয় `change`); টেস্টের অনুমতি-তালিকা ৪০টা। অনুরোধের UI (Step 4d) এই ধাপে নয়।

### বিস্তারিত ও কাজ মেনু

- পণ্য, গ্রাহক, ক্যাটাগরি, সরবরাহকারীর প্রতিটা সারি ও ফোনের কার্ডে দৃশ্যমান **"বিস্তারিত"** লিংক (`shared/row-actions.tsx` `DetailsLink`; screen reader-এ "‹নাম›-এর বিস্তারিত")। নামেও ক্লিক করা যায়।
- **"কাজ"** মেনু (`RowActions`, core-এর `Dropdown`): সম্পাদনা (`product.manage` / `customer.manage`), নিষ্ক্রিয়/সক্রিয় (`*.deactivate`, কারণ বাধ্যতামূলক, `DeactivateDialog`)। অনুমতি না থাকলে আইটেম থাকে না; কোনো আইটেম না থাকলে মেনুই নেই। সরবরাহকারীর সম্পাদনার API নেই, তাই শুধু বিস্তারিত।
- **মুছে ফেলার বাটন নেই (ইচ্ছাকৃত):** পণ্য/গ্রাহক/ক্যাটাগরি পুরনো বিক্রি, ক্রয়, খতিয়ান ও audit-এ যুক্ত থাকে; মুছলে হিসাব ও ইতিহাস ভাঙে। তাই শুধু নিষ্ক্রিয় করা যায় (নতুন কাজে আসে না, ইতিহাস অক্ষত)। API-তেও DELETE নেই।
- সংশোধনের অনুরোধের বাটন এখন নয় (Step 4d); `SensitiveSection`-এর `requestSlot` সেই জায়গা।
- ক্যাটাগরির নতুন বিস্তারিত পাতা `/b/[slug]/products/categories/[id]` (মালিকের সিদ্ধান্ত): ছোট তালিকা, তাই `active=all` তালিকার cache থেকে পড়ে (আলাদা `GET :id` নেই); "এই ক্যাটাগরির পণ্য" → `/products?category=<id>`; সম্পাদনা ও নিষ্ক্রিয় সেখানেও।
- পণ্যের ফর্মে ক্যাটাগরির পাশে **"নতুন ক্যাটাগরি"** (`product.manage`): ডায়ালগে তৈরি হলে সাথে সাথে বাছাই হয়, তালিকায় দেখায় (নতুন তালিকা আসার আগেও); `categories` (+ `products`) key refresh। ডায়ালগ `<form>`-এর বাইরে রাখা (form-এর ভেতর form বৈধ HTML নয়)। `CategoryDialog`-এর `onSaved` এখন তৈরি/সম্পাদিত ক্যাটাগরিও দেয়।

### বিক্রয়মূল্য

- (বন্ধ, Step 4e) backend থেকে `defaultSalePrice` সরেছে; frontend থেকেও সরানো হয়েছে।

### ভবিষ্যতের গ্রাহক ও পণ্যের প্রোফাইল (খসড়া নকশা, এখন কোড নয়)

ব্যবসার প্রবাহ: গ্রাহক আগে অর্ডার দেয় → দাম অর্ডারে ঠিক হয় → ডেলিভারি এক বা একাধিক কিস্তিতে → টাকা আগাম, বা ডেলিভারির পরে আংশিক/পুরো → বাকি থাকতে পারে। **বাকি = ডেলিভারি হওয়া মালের দাম − পাওয়া টাকা** (অর্ডার হলেই বাকি নয়; আগাম টাকা ঋণাত্মক বাকি অর্থাৎ অগ্রিম)। সব হিসাব backend-এ; UI শুধু দেখায় (টাকা স্ট্রিং, `format.ts`)।

**গ্রাহকের প্রোফাইল — ট্যাব:**

- **সারসংক্ষেপ:** যোগাযোগ, এলাকা, অবস্থা; বর্তমান বাকি/অগ্রিম, ঋণসীমা ও কতটা বাকি আছে (`customer.due.view` ও response-এ থাকলে); অপেক্ষমাণ অর্ডারের সংখ্যা ও মূল্য; শেষ ডেলিভারি ও শেষ আদায়ের তারিখ।
- **লেনদেন:** খতিয়ান (তারিখ, বিবরণ — ডেলিভারি/আদায়/সমন্বয়, ডেবিট, ক্রেডিট, চলমান বাকি), তারিখ-ফিল্টার, সার্ভার-সাইড ১০ সারি।
- **বাকি-আদায়:** আদায়ের তালিকা (তারিখ, পরিমাণ, মাধ্যম, কে নিল), "আদায় নিন" বাটন (`collection.create`), বয়স অনুযায়ী বাকি (০–৩০, ৩১–৬০, ৬০+ দিন)।
- **অর্ডার ও ডেলিভারি:** অর্ডারের তালিকা (নম্বর, তারিখ, মোট, ডেলিভারি হয়েছে/বাকি পরিমাণ, অবস্থা: অপেক্ষমাণ/আংশিক/সম্পূর্ণ/বাতিল); অর্ডার খুললে কিস্তিভিত্তিক ডেলিভারির তালিকা।
- গ্রাহক তালিকায় নতুন কলাম **"অপেক্ষমাণ অর্ডার"** (সংখ্যা, ক্লিকে ওই ট্যাব)।

**পণ্যের প্রোফাইল — ট্যাব:**

- **সারসংক্ষেপ:** কোড, ক্যাটাগরি, একক, ক্রয়মূল্য (`product.cost.view` ও response-এ থাকলে), বর্তমান স্টক, অপেক্ষমাণ অর্ডারে আটকানো পরিমাণ, পাওয়া যাবে এমন স্টক।
- **লেনদেন:** স্টকের চলাচল (ক্রয়, ডেলিভারি, সমন্বয়) ও চলমান স্টক।
- **বাকি-আদায়:** এই পণ্যের অর্ডারে মোট বাকি (শুধু সারাংশ; আদায় গ্রাহকভিত্তিক)।
- **অর্ডার ও ডেলিভারি:** এই পণ্যের অপেক্ষমাণ ও আংশিক ডেলিভারির অর্ডার।

**লাগবে এমন API (backend-এ আগে):** `GET /customers/:id/summary` (বাকি, অপেক্ষমাণ অর্ডার, শেষ তারিখ), `GET /customers/:id/ledger?from&to&page`, `GET /customers/:id/collections?page`, `GET /orders?customerId|productId&status&page` ও `GET /orders/:id` (ডেলিভারির কিস্তিসহ), `GET /products/:id/summary` (স্টক, আটকানো, পাওয়া যাবে), `GET /products/:id/stock-movements?page`; তালিকায় `pendingOrderCount` ঘর। সবই পাতাভিত্তিক ও অনুমতি অনুযায়ী লুকানো ঘর।

### যাচাই

- Vitest: বিস্তারিত লিংক, অনুমতি অনুযায়ী কাজ মেনু (salesman/manager/owner), মেনু থেকে নিষ্ক্রিয়ে কারণ বাধ্যতামূলক, কীবোর্ড (Enter/Esc, ফোকাস ফেরে), ইনলাইন ক্যাটাগরি ও স্বয়ংক্রিয় বাছাই, ক্যাটাগরির বিস্তারিত পাতা, দুই ভাষা, axe।
- Playwright: তালিকা → বিস্তারিত, কাজ মেনু থেকে কারণসহ নিষ্ক্রিয়।

## ২০২৬-১১-১৮ — Step 4e: backend-এর ত্রুটি-code, বিক্রয়মূল্য সরানো, Settings-এর বাকি TODO

### API চুক্তি

- `docs/API.md` jesan_api `main` (`881d4a9`) থেকে হুবহু কপি।
- **backend-এ ঠিক করতে হবে (মালিক জানাচ্ছেন):** অংশ ১০-এর "ত্রুটি" টেবিলের পরে পুরনো টেবিলের ৯টা সারি ভুল করে রয়ে গেছে। শুরু `---|---|---|` (হেডার ছাড়া বিভাজক), তারপর `400 | validation তালিকা, Nothing to change, …`, `403 | Access denied`, `403 | You cannot decide your own change request`, `404 | Change request not found, Record not found`, `409 | This record already has a pending change request`, `409 | This change request is already approved …`, `409 | This kind of record can no longer be changed here`, `409 | The record changed after this request was made …`। নতুন code-ভিত্তিক টেবিলই ঠিক; এই সারিগুলো মুছতে হবে। নিয়ম অনুযায়ী এখানে হুবহু কপি রাখা হয়েছে।

### বিক্রয়মূল্য

- পণ্যের তালিকা (কলাম ও ফোনের কার্ড), ফর্ম, বিস্তারিত, মালিক-স্তরের অংশ, নকল API ও টেস্ট থেকে সরানো; অনুবাদের `products.salePrice*` key মুছে ফেলা। মালিক-স্তরের অংশে এখন শুধু ক্রয়মূল্য; ক্রয়মূল্য দেখার অনুমতি (বা response-এ ঘর) না থাকলে অংশটাই নেই। নতুন পণ্য তৈরিতে শুধু ক্যাটাগরি, দুই নাম, একক, (অনুমতি থাকলে) ক্রয়মূল্য।

### ত্রুটি-code (docs/API.md §11)

- `ApiError.fieldErrors` পড়ে API-র `errors[]` (না থাকলে `field` + `code`)। `fieldErrorsOf(error)` → `{ ঘর: code }`; `useErrorMessage()` (`src/core/api/field-errors.ts`) দেয় `message(error)` আর `split(error, ঘরের তালিকা)` → ঘরের নিচের বার্তা + form-এর উপরের বার্তা।
- বার্তা বাছাই শুধু `code` দেখে, API-র ইংরেজি `message` কখনো দেখানো হয় না: (১) code-এর নিজস্ব বার্তা `apiErrors.codes.<CODE>`, (২) form-এর কাঠামোর code (`<ঘর>_<সমস্যা>`) হলে সমস্যার সাধারণ বার্তা `apiErrors.problems.<সমস্যা>`, (৩) অচেনা code হলে status অনুযায়ী `apiErrors.status.<kind>`। 429-এ অপেক্ষার বার্তা।
- code-এর তালিকা `src/core/api/error-codes.ts`-এ (§11-এর টেবিল + কয়েকটা কাঠামোর code); টেস্ট যাচাই করে প্রতিটার দুই ভাষার বার্তা আছে এবং অনুবাদে তালিকার বাইরের কিছু নেই। নতুন code এলে আগে তালিকায়, তারপর দুই অনুবাদ ফাইলে।
- নামস্থান `apiErrors` (পুরনো `errors` নামস্থান পেজের ত্রুটির জন্য, তাই আলাদা)।
- সংযোগ: গ্রাহক ফর্ম (ফোনের ডুপ্লিকেট ও অবৈধ, এবং প্রতিটা ঘর), পণ্য ফর্ম (নামের ডুপ্লিকেট, ক্যাটাগরি নেই/নিষ্ক্রিয়, অচেনা একক — এককের ঘরেও এখন বার্তা), ক্যাটাগরি ফর্ম, নিষ্ক্রিয়ের কারণের ঘর, Settings-এর নতুন ইউজার (`EMAIL_OR_PHONE_REQUIRED` ইমেইল/ফোনের দলের নিচে), রোল বদল, রিসেট (`newPassword`), ঝুঁকির কাজ, নিজের পাসওয়ার্ড বদল (`CURRENT_PASSWORD_INCORRECT`)।
- তালিকা লোডের ত্রুটি (`LoadError`) আগের মতো status দেখে (ঘর নেই, "আবার চেষ্টা" status-এর উপর নির্ভর করে)।

### Settings

- `GET users`-এর `isPlatformOwner: true` সারিতে কাজের মেনু নেই, ছোট নোট থাকে (নিজের সারির মতো)। doc অনুযায়ী এমন সারি কার্যত আসে না; তবু সুরক্ষা।
- **"বিদ্যমান ইউজার যোগ করুন"** (`users.manage`): ইমেইল/ফোন → `POST users/lookup` (body-তে) → নাম ও অবস্থা → রোল বাছাই → `POST users/:id/access`। আগে থেকে সদস্য হলে বর্তমান রোলসহ বার্তা, platform owner হলে বার্তা; দুটোতেই যোগের বাটন নেই। 404 → ঘরের নিচে "পাওয়া যায়নি"; 429 → কত সেকেন্ড পরে।
- খোঁজার ইমেইল/ফোন URL, query বা mutation cache-এ যায় না: lookup সাধারণ `apiFetch` কল (TanStack mutation নয়, কারণ mutation cache variables রেখে দেয়), dialog বন্ধে মুছে যায়। সফল যোগে শুধু ওই ব্যবসার `users` key রিফ্রেশ।
- নতুন ইউজার তৈরিতে 409 `USER_ALREADY_EXISTS` → বার্তার সাথে "বরং বিদ্যমান ইউজারকে যোগ করুন" বাটন; একই ইমেইল/ফোন দিয়ে খোঁজার dialog খোলে। native dialog-এর দেরিতে আসা `close` event যেন নতুন dialog বন্ধ না করে, তাই তৈরির dialog শুধু নিজেকে বন্ধ করে।
- রোল বাছাইয়ে `owner` এখনো নেই (মালিকের সিদ্ধান্ত, TODO ৪ খোলা)।
- "শেষ লগইন" কলাম আগে থেকেই আছে (`lastLoginAt` এলে); বদল লাগেনি।

### যাচাই

- Vitest: প্রতিটা code-এর দুই ভাষার বার্তা, `fieldErrorsOf`, অচেনা code-এ status-এর বার্তা, ঘরে/উপরে ভাগ, পণ্য (ক্যাটাগরি নিষ্ক্রিয়, অচেনা একক, বাংলায়), গ্রাহক (সার্ভারের অবৈধ ফোন), কারণের ঘর, পাসওয়ার্ড, Settings (platform owner-এর সারি, খোঁজার সব শাখা, 409 থেকে খোঁজায় যাওয়া, axe)।
- Playwright: বিক্রয়মূল্য ছাড়া নতুন পণ্য (ডুপ্লিকেট নাম ঘরের নিচে), platform owner বিদ্যমান ইউজার খুঁজে যোগ করেন। নকল API-র সব ত্রুটি এখন §11-এর রূপে।

## ২০২৬-১১-১৮ — Step 4d: অনুমোদন ইনবক্স ও সংশোধনের অনুরোধ

### স্থাপত্য

- ইনবক্স core-এ (`src/core/approvals/`), কোনো ব্যবসার নাম নেই। কোন `entityType`-এর পাতা কোথায় আর অনুমোদনের পর কোন entity key রিফ্রেশ, তা module manifest-এর `changeEntities`-এ (কেবল ডেটা, function নয়, তাই server থেকে client-এ যায়): `product` → `products/:id`, `['products']`; `customer` → `customers/:id`, `['customers']`; `product_category` → `products/categories/:id`, `['categories','products']`। layout `ChangeEntitiesProvider` দিয়ে দেয়; core কখনো module import করে না।
- query key: `[type, businessId, 'change-requests', 'list'|'detail', …]`, ব্যাজ `[…, 'change-requests', 'count']`।
- **রিফ্রেশ:** নতুন অনুরোধ, প্রত্যাখ্যান বা তুলে নেওয়ার পর শুধু `change-requests` (তালিকা, বিস্তারিত, ব্যাজ একসাথে)। অনুমোদনের পর তার সাথে manifest-এ বলা entity (রেকর্ড শুধু অনুমোদনেই বদলায়)। 409/404 এলে `change-requests` রিফ্রেশ, যাতে stale বা আগেই সিদ্ধান্ত হওয়া অবস্থা দেখায়।

### সাইডবারের ব্যাজ: "সাইডবার নিজে ডেটা আনবে না" নিয়মের সচেতন ব্যতিক্রম

- "অনুমোদন" লিংক core-এর (`withApprovalsEntry`), Settings-এর আগে; দেখায় `change.view.own` বা `change.view.all` থাকলে।
- সংখ্যা শুধু `change.view.all`-এ (`GET pending-count`): ৬০ সেকেন্ড পর পর, ট্যাব লুকানো থাকলে বন্ধ (`refetchIntervalInBackground: false`), ট্যাব আবার দেখা গেলে সঙ্গে সঙ্গে একবার (`refetchOnWindowFocus: 'always'`, `staleTime: 0`), আর প্রতিটা সিদ্ধান্ত বা নতুন অনুরোধের পরে (key invalidate)।
- কারণ: মালিকের কাছে অপেক্ষমাণ অনুরোধ চোখে পড়া জরুরি; উত্তর একটা ছোট সংখ্যা, শুধু অনুমতিধারীর জন্য, লুকানো ট্যাবে কোনো অনুরোধ নেই। অন্য কোনো সাইডবার লিংক ডেটা আনে না।

### পাতা ও আচরণ

- Route: `/approvals` (অনুমতি অনুযায়ী `all` বা `mine`-এ), `/approvals/mine` (`change.view.own`, শুধু অবস্থার ফিল্টার), `/approvals/all` (`change.view.all`, অবস্থা ও ধরন; `entityId` শুধু লিংক থেকে, চিপে দেখায় ও মোছা যায়), `/approvals/[id]`। অনুমতি ছাড়া 403 পেজ।
- তালিকা: ১০টা, মান URL-এ; সারিতে রেকর্ড + API-র `summary`, কে, কবে, অবস্থা, বিস্তারিত। কারণ শুধু বিস্তারিতে। `summary` API যেমন পাঠায় (ইংরেজি) তেমনই দেখায়: এতে দর্শকের অনুমতি অনুযায়ী মান লুকানো থাকে, UI নিজে বানালে সেই সুরক্ষা হারাত।
- বিস্তারিত: আগের ও প্রস্তাবিত মান (শুধু API যা পাঠায়; ক্রয়মূল্য বা বাকি দেখার অনুমতি না থাকলে ঘর, মান ও প্রভাবের লাইন UI-তেও নেই), কারণ, প্রভাব (`impact[]`, লেবেল `approvals.impact.<key>` অনুবাদ থেকে, অচেনা key-তে API-র লেবেল; নিষ্ক্রিয়ের নোটও অনুবাদ), সিদ্ধান্তের নোট। প্রস্তাবিত মান শুধু পড়া যায়।
- অনুমোদন: `change.approve` + অন্যের + pending + stale নয়; নোট ঐচ্ছিক (≤৫০০)। প্রত্যাখ্যান: নোট ৩–৫০০ বাধ্যতামূলক। তুলে নেওয়া: শুধু নিজের pending। নিজের অনুরোধে অনুমোদন/প্রত্যাখ্যানের বাটনই নেই (মালিক হলেও)। সব কাজে নিশ্চিতকরণ dialog ও ref-guard।
- stale (`isStale` বা 409 `STALE_REQUEST`): স্পষ্ট বার্তা ও রেকর্ডের পাতায় "নতুন করে অনুরোধ করুন" লিংক; অনুমোদন বাটন থাকে না।

### "সংশোধনের অনুরোধ"

- বাটন শুধু যার `change.request` আছে অথচ সরাসরি অনুমতি নেই (`product.price.edit`, `product.deactivate`, `customer.balance.edit`, `customer.deactivate`): মালিক কখনো দেখেন না। ঘর দেওয়া হয় শুধু যা API পাঠিয়েছে এবং ইউজার দেখতে পারেন (ক্রয়মূল্য `product.cost.view`, বাকি/সীমা `customer.due.view`)। কোথায়: পণ্য ও গ্রাহকের বিস্তারিত ও সম্পাদনার পাতার মালিক-স্তরের অংশ (`requestSlot`), ক্যাটাগরির "কাজ" মেনু ও বিস্তারিত পাতা। (`src/modules/dealership/master-data/shared/correction.tsx`)
- dialog (core, `request-dialog.tsx`): কোন ঘর বদলাবে বাছাই করে নতুন মান, বা নিষ্ক্রিয়/সক্রিয়ের অনুরোধ, আর কারণ (৩–৫০০)। "পর্যালোচনা" → `POST preview`-এর প্রভাব; মান বদলালে আবার পর্যালোচনা লাগে; তারপর "পাঠান"। টাকা স্ট্রিং।
- Idempotency-Key dialog খোলার সময় একবার (`crypto.randomUUID()`), প্রতিটা চেষ্টায় সেটাই; সাথে ref-guard। ব্যর্থ হলে লেখা মান ও কারণ থাকে।
- dialog `createPortal`-এ document.body-তে, আর submit-এ `stopPropagation`: সম্পাদনার ফর্মের ভেতরে বাটন থাকলেও form-এর ভেতর form হয় না, আর অনুরোধ পাঠাতে গিয়ে পণ্য/গ্রাহক সেভ হয় না।
- **(বন্ধ, Step 4f) TODO (backend):** 409 `CHANGE_REQUEST_PENDING_EXISTS`-এ অপেক্ষমাণ অনুরোধের id নেই। এখন: `change.view.all` থাকলে `/approvals/all?entityId=…&status=pending` লিংক; না থাকলে নিজের `mine?status=pending` প্রথম পাতা থেকে মিলিয়ে সেই অনুরোধের লিংক; তাও না মিললে শুধু বার্তা। backend id দিলে `request-dialog.tsx`-এর `findPendingLink` বাদ দিয়ে সরাসরি `/approvals/<id>`।

### যাচাই

- Vitest: অনুমতিভেদে বাটন (মালিক/ম্যানেজার/বিক্রয়কর্মী), নিজের অনুরোধে অনুমোদন নেই, stale (আগে ও 409-এ), প্রত্যাখ্যানে নোট বাধ্যতামূলক, Idempotency-Key ও দুবার জমা না হওয়া, ব্যর্থতায় মান থাকা, 409 pending-exists-এর দুই লিংক, ব্যাজ (৬০ সেকেন্ড, লুকানো ট্যাবে বন্ধ, দেখা গেলে সঙ্গে সঙ্গে), ঠিক key-ই invalidate, লুকানো ঘর, ফাঁকা বনাম কিছু মেলেনি, 403/404, দুই ভাষা, axe, কীবোর্ড।
- Playwright (দুটো আলাদা browser context): ম্যানেজার নিষ্ক্রিয়ের অনুরোধ পাঠান → মালিক ব্যাজে ১ দেখে অনুমোদন → পণ্য নিষ্ক্রিয়, ম্যানেজারের তালিকায় "অনুমোদিত"; প্রত্যাখ্যানে নোট; মালিক সরাসরি বদলালে অনুরোধ stale। নকল API-তে change-requests (preview, idempotency, mine/all/count, approve/reject/cancel, stale, নিজের সিদ্ধান্ত নিষেধ, লুকানো ঘর)।

## ২০২৬-১১-১৮ — Step 4f: শুধু-পড়া শেষ কেনা-দাম (প্ল্যান: `docs/plans/step-4f.md`)

- `docs/API.md` jesan_api `main` (`347f37b`, #12) থেকে হুবহু কপি।
- **পণ্যে হাতে বসানো কেনা-দাম নেই।** `purchasePrice` সরানো; বদলে শুধু-পড়া `lastPurchasePrice` ও `lastPurchasedAt`। এগুলো কেনা (Step 5a) থেকে আসে, UI-তে কোনো হিসাব হয় না।
  - তালিকা ও ফোনের কার্ড: কলাম "শেষ কেনা-দাম", `null` হলে "—"।
  - বিস্তারিত: দাম ও তারিখ, `null` হলে "এখনো কেনা হয়নি"।
  - শর্ত `product.cost.view` **এবং** response-এ ঘর থাকা; না হলে জায়গাও নেই।
- পণ্যের তৈরি ও সম্পাদনায় কোনো দামের ঘর নেই; সম্পাদনায় শুধু নাম, ক্যাটাগরি, একক। সক্রিয়/নিষ্ক্রিয় আগের মতো বিস্তারিত পাতা ও "কাজ" মেনুতে।
- `product.price.edit` অনুমতি নেই (মোট ৩৯টা; লেবেল ও টেস্ট-তালিকা থেকে সরানো)। পণ্যের সংশোধনের অনুরোধে এখন শুধু নিষ্ক্রিয়/সক্রিয়।
- নতুন ত্রুটি-code `PURCHASE_PRICE_NOT_ALLOWED`, `LAST_PURCHASE_PRICE_NOT_ALLOWED` (দুই ভাষা); `PURCHASE_PRICE_INVALID` তালিকা থেকে বাদ (আর আসে না)।
- 409 `CHANGE_REQUEST_PENDING_EXISTS`-এ `changeRequestId` এলে সরাসরি `/approvals/<id>` লিংক। না এলে আগের মতো: `change.view.all` থাকলে ফিল্টার করা তালিকা, নইলে নিজের অপেক্ষমাণ অনুরোধ মিলিয়ে, তাও না মিললে শুধু বার্তা।
  - id পড়তে `ApiError.body` যোগ হয়েছে, এতে পার্স করা error body থাকে।
- অনুমোদনের core টেস্টগুলোর উদাহরণ এখন গ্রাহকের ঋণসীমা (API doc-এর মতো)।

## ২০২৬-১১-১৯ — Step 5a-c: কেনা ও স্টকের পাতা (প্ল্যান: `docs/plans/step-5a-c.md`)

মালিক অনুপস্থিত থাকায় স্বয়ংক্রিয় মোডে করা। পর্যালোচনার সিদ্ধান্তগুলো প্ল্যান ফাইলের "স্বয়ংক্রিয় সিদ্ধান্ত: পর্যালোচনা দরকার" অংশে।

- `docs/API.md` jesan_api `main` (`e8cd126`) থেকে হুবহু কপি। অংশ ১০ এখন কেনা ও স্টক, ১১ অনুরোধ, ১২ ত্রুটি, ১৩ রোল।
- অনুমতি ৪১টা (`purchase.edit`, `stock.adjust.large`)। নতুন ১৫টা ত্রুটি-code দুই ভাষায়।
- অনুরোধে লেখা `ADJUSTMENT_NEEDS_APPROVAL` docs-এ নেই; docs-এর `ADJUSTMENT_APPROVAL_REQUIRED` (403, `details.limit`, `usedToday`) ধরা হয়েছে।
- **কেনা** (`src/modules/dealership/purchases/`):
  - তালিকা: ফিল্টার URL-এ; মোট টাকা উত্তরে থাকলে তবেই।
  - নতুন কেনা: `purchase.create` + `product.cost.view`; সরবরাহকারী ডিফল্ট প্রিন্সিপাল, ডেটা থেকে; পণ্য খুঁজে লাইন যোগ; ১–৫০ লাইন; Idempotency-Key + ref-guard; ব্যর্থ হলে মান থাকে।
  - বিস্তারিত: দাম ও লাইন-মোটের কলাম শুধু উত্তরে থাকলে।
- **লাইন-মোট ও মোট** ফর্মে শুধু দেখানোর জন্য: `multiplyMoney`/`sumMoney` (`core/lib/money.ts`), BigInt-এ দশমিক-স্ট্রিং, half up দুই দশমিক। Number-এ কোনো হিসাব নয়; সেভের পর সার্ভারের মানই দেখায়। পরিমাণ `core/lib/quantity.ts` (এককের `decimals`)।
- **বাতিল ও সংশোধন:**
  - সরাসরি: বাতিল `purchase.void`; তারিখ ও বস্তা `purchase.edit`; দাম `purchase.edit` + `product.cost.view`; নোট ও কাগজের নম্বর `purchase.create`।
  - অনুরোধ: যা সরাসরি করা যায় না তা একটা "সংশোধনের অনুরোধ" বাটনে (বাতিল = `kind: void`; লাইন = `items.<id>.quantity` / `unitPrice`)।
  - `STOCK_INSUFFICIENT`-এ `details.available` থেকে "আছে মাত্র …"।
- **core request dialog বাড়ানো:** ঘরের ধরন `quantity`, `signedQuantity`, `date`, `text`; ঘরের `label`; `voidable` (বাতিলের অনুরোধ); `initial` (আগে বসানো মান ও কারণ)। সাধারণ, কোনো ব্যবসার নাম নেই।
- **স্টক** (`src/modules/dealership/stock/`):
  - তালিকায় পরিমাণ সবাই দেখেন; শেষ কেনা-দাম ও তারিখ শুধু উত্তরে থাকলে।
  - ইতিহাসে চিহ্নসহ পরিবর্তন, পরের স্টক, উৎস (কেনার লিংক), কারণ।
  - সমন্বয় dialog: সীমা পার হলে একই মান ও কারণে `product_stock` অনুরোধ (`adjustBy`)। সমন্বয়ের পর শুধু `stock` রিফ্রেশ; কেনা বদলালে `purchases`, `stock`, `products`।
- **পণ্যের পাতায় স্টক:**
  - তালিকায় `GET stock` একই ফিল্টারে (backend-এ একই ক্রম ও খোঁজা, id দিয়ে মেলানো), শুধু `stock.view`-এ। **TODO (backend):** `GET products`-এ `currentStock` দিলে বাড়তি অনুরোধ বাদ দিয়ে `products-list.tsx`-এর `useStock` সরানো।
  - বিস্তারিতে movements-এর প্রথম পাতা থেকে বর্তমান স্টক, সাথে ইতিহাসের লিংক।
- **ইনবক্স:**
  - `changeEntities`-এ `purchase` (`purchases/:id`; `purchases`, `stock`, `products`) ও `product_stock` (`stock/:id`; `stock`)।
  - মানের ধরন ঘরের নাম থেকে (`kindOfField`, `kindOfImpact`): বস্তা পরিমাণ হিসেবে, তারিখ তারিখ হিসেবে, টাকা টাকা হিসেবে।
  - id-যুক্ত প্রভাবের key (`stock.<id>`, `lastPurchasePrice.<id>`, `purchaseCounter.<মাস>`) prefix দিয়ে অনুবাদ, পরিচয় API-র লেবেলের শেষ শব্দ থেকে।
  - `items.<id>.*` ঘর "লাইনের পরিমাণ · …শেষ ৪ অক্ষর"। API লাইনের পণ্যের নাম দেয় না; প্রভাবের স্টক-লাইনে পণ্যের কোড থাকে।
- কমিশন ও কেনার কাউন্টার (`purchase-counters`) এই ধাপে নয় (Step 7c)।

## ২০২৬-১১-১৯ — Mac dev-এর Turbopack ক্যাশ (`docs/plans/mac-dev-cache.md`)

- **কারণ:** dev-এর স্থায়ী Turbopack ক্যাশ (`.next/dev/cache/turbopack`) `npm ci`, Next বা Node বদলের পর পুরনো module-পথ ধরে রাখে, তাই `Cannot find module 'tapable'` (Tailwind PostCSS-এর transitive dependency) বা `@vercel/turbopack/postcss`।
- **সমাধান:**
  - `predev` (`scripts/dev-cache-guard.mjs`): lockfile, Next, Node, OS বা CPU বদলালে শুধু `.next/dev` মোছে।
  - `dev:clean`: জোর করে মুছে চালায়।
  - `dev:webpack`: শেষ উপায়।
- build, CI, Vercel ও `next.config.ts` অপরিবর্তিত। dev ডিফল্ট Turbopack-ই থাকল, যাতে dev ও production একই bundler-এ চলে।

## ২০২৬-১১-১৯ — Step 5b-c: অর্ডার, ডেলিভারি, আদায় ও গ্রাহকের খাতা (প্ল্যান: `docs/plans/step-5b-c.md`)

মালিক অনুপস্থিত থাকায় স্বয়ংক্রিয় মোডে করা। পর্যালোচনার সিদ্ধান্তগুলো প্ল্যান ফাইলের "স্বয়ংক্রিয় সিদ্ধান্ত" অংশে।

- `docs/API.md` jesan_api `main` (`feec536`) থেকে হুবহু কপি। অংশ ১১ = অর্ডার, ডেলিভারি ও আদায়; ১২ = অনুরোধ; ১৩ = ত্রুটি; ১৪ = রোল।
- অনুমতি ৪১ → ৫০ (`sale.edit`, `delivery.view/create/edit/void`, `delivery.credit.override`, `collection.view/edit/void`)। নতুন ২৯টা ত্রুটি-code দুই ভাষায়।
- **নতুন পাতা** (`src/modules/dealership/sales/`): অর্ডার (`/sales`), ডেলিভারি (`/deliveries`), আদায় (`/collections`), গ্রাহকের খাতা ও ইতিহাস (`/customers/[id]/ledger`, `/activity`)। manifest-এ দুটো নতুন মেনু (`deliveries`, `collections`) আর তিনটা `changeEntities` (`sales_order`, `delivery`, `collection`)।
- **অর্ডার:** দাম প্রতি লাইনে; কেনা-দামের সঙ্গে কোনো তুলনা বা সতর্কতা নয়। অগ্রিম একই ফর্মে, কিন্তু **দুই কলে** (API-তে একসাথে পাঠানোর পথ নেই): আদায় ব্যর্থ হলে অর্ডার টেকে আর বিস্তারিত পাতায় কারণসহ "আদায় নিন" লিংক দেখায় — টাকা দুবার বসার চেয়ে নিরাপদ।
- **ডেলিভারি:** আংশিক চলে (ফাঁকা লাইন বাদ); `details` থাকা তিন ত্রুটি আসল সংখ্যাসহ লাইনের নিচে — `DELIVERY_QUANTITY_TOO_LARGE` (`remaining`), `STOCK_INSUFFICIENT` (`available`), `CREDIT_LIMIT_EXCEEDED` (`creditLimit`, `balanceAfter`)। `creditLimitExceeded` সতর্কবার্তা শুধু উত্তরে ফিল্ডটা থাকলে।
- **আদায়:** পদ্ধতি `GET collection-methods` থেকে; কোডে কোনো পদ্ধতির নাম নেই, অনুবাদ না থাকলে key নিজেই দেখায় (`useMethodLabel` + `useDynamicT`)। অর্ডার শুধু রেফারেন্স, বরাদ্দ নয়। নিষ্ক্রিয় গ্রাহকও আদায় ও ডেলিভারি পান (`active: 'all'`), নতুন অর্ডার নয়।
- **খাতা:** সারিতে "চলমান ব্যালেন্স" কলাম **নেই** — backend-এ `balance_after` নেই (step-5b সিদ্ধান্ত ২), শুরুর বাকি সংশোধনে পুরনো সংখ্যা ভুল হতো। সারাংশে এখনকার ব্যালেন্স; ঋণাত্মক মানে "অগ্রিম" ব্যাজ। frontend কোনো হিসাব করে না।
- **invalidate:** অর্ডার তৈরি → `orders`, `customers`; অর্ডার সংশোধন/বাতিল → `orders`, `deliveries`, `customers`, `ledger`; ডেলিভারি → `deliveries`, `orders`, `stock`, `customers`, `ledger`; আদায় → `collections`, `customers`, `ledger`। `products` কখনো নয়।
- **গতি:** প্রতিটা পাতায় একটাই পাতার আকারের skeleton (`sales/skeletons.tsx`); তালিকায় `keepPreviousData`; সারিতে hover/focus-এ `router.prefetch`; অর্ডারের তালিকা idle-এ `sales/new` prefetch করে; ডাবল-সাবমিট `inFlight` ref + `disabled`-এ বন্ধ।
- **একক:** এককের নাম সবসময় `GET product-units` থেকে, অনুবাদে `{unit}` প্যারামিটার। পুরনো যেসব বার্তায় "বস্তা" হার্ডকোড ছিল (`QUANTITY_INVALID`, `ADJUST_BY_INVALID`, কেনার বাতিল ও সংশোধন, স্টক সমন্বয়, `purchase.edit`-এর লেবেল, `purchaseCounter`) সেগুলো একক-নিরপেক্ষ করা হয়েছে।
- **পরিমাণের তুলনা** (`moreThan`, `delivery-form.tsx`) দশমিক-স্ট্রিং-এ অঙ্ক ধরে; Number-এ কোনো হিসাব নয়।
- **টেস্ট:** ৪৮টা নতুন unit টেস্ট; প্রতিটা ফর্ম দুটো একক-fixture-এ চলে — `bag` (decimals 0) আর শুধু-টেস্টের `tonne` (decimals 3)। নতুন e2e `e2e/sales.spec.ts` (৬টা প্রবাহ) আর mock-API-তে অর্ডার, ডেলিভারি, আদায়, খাতা ও তিনটা নতুন অনুরোধ-ধরন।
- mock-API-র `currentBalance` এখন সবসময় `openingBalance + delivered − collected`; তাই পুরনো e2e-র বেমানান ১২,৫০,০০০ ধরে নেওয়া বাদ।
- `docs/adding-a-business.md` রেপোতে ছিল না; এই PR-এ frontend অনুচ্ছেদ দিয়ে তৈরি।
- দৈনিক সারাংশ, Accounts, কমিশন, রিপোর্ট ও ছাপার কাগজ এই ধাপে নয়।

## ২০২৬-১১-২০ — লোডিং: একটাই skeleton, ঝিলিক নেই (প্ল্যান: docs/plans/loading-fix.md)

- Branch `claude/loving-gauss-htrtz5` (এই পরিবেশে push শুধু এখানেই অনুমোদিত, তাই CLAUDE.md-র "প্রতিটা কাজে নতুন নামের branch" এবার মানা যায়নি)।
- **route-এর `loading.tsx` পুরোপুরি বাদ** (দুটোই: `(enterprise)` ও `b/[slug]`), `null` দিয়ে নয়। কারণ: `loading.tsx` একটা Suspense সীমানা, তাই নিচের পাতাটা unmount হয় — `?page=`/ফিল্টার বদলালে তালিকার সারি মুছে যেত আর ব্যবহারকারী একই ক্লিকে দুইবার আকার বদল দেখত (fallback, তারপর পাতার নিজের skeleton)। সীমানা না থাকলে পরের পাতা তৈরি হওয়া পর্যন্ত আগের পাতাই থাকে, প্রতিটা পাতায় ঠিক একটা skeleton, আর `keepPreviousData` পুরনো সারি মুছে না ফেলে শুধু আবছা করে। `src/core/ui/loading-shape.test.tsx` পাহারা দেয় যে `src/app/**/loading.tsx` আর ফিরে না আসে।
- ক্লিকের উত্তর এখন `<RouteProgress>` — `useLinkStatus()`-চালিত ২px CSS বার, `<Link>`-এর ভেতরে (সাইডবারের লিংক ও `<Pagination>`-এ)। কোনো লাইব্রেরি নয়, blur নয়, `prefers-reduced-motion`-এ animation বন্ধ।
- `ListSkeleton` (টুলবার + ১০ সারি), `DetailSkeleton`, `FormSkeleton` এখন core-এ এক জায়গায় (`src/core/ui/skeleton.tsx`); `master-data/shared/states.tsx`-এর দ্বিতীয় ৫-সারির সংজ্ঞা বাদ, `sales/skeletons.tsx` শুধু re-export। বিস্তারিত পাতা `DetailSkeleton`, ফর্ম `FormSkeleton`, তালিকা ১০ সারি। Settings-এর ইউজার তালিকা ও Approvals-এর ইনবক্স হাতে লেখা skeleton ছেড়ে `ListSkeleton`-এ; Approvals-এর বিস্তারিত পাতায় server-rendered হেডার নেই, তাই `DetailSkeleton`।
- গ্রাহকের "ইতিহাস" পাতায় দুটো অংশের দুটো skeleton ছিল → পাতার জন্য একটাই (`loading` ফ্ল্যাগ)।
- `DEFAULT_TIMEOUT_MS` ৩০০০ → ১০০০০। ঘুম-ভাঙা Render ৩ সেকেন্ডে কখনো উত্তর দেয় না, তাই retry-ও বৃথা হতো; সুস্থ সার্ভারে কিছু বদলায় না (উত্তর মিলিসেকেন্ডে)।
- retry-নীতি: non-`ApiError` (অর্থাৎ বাতিল করা অনুরোধ) কখনো নয়; 4xx কখনো নয়; network/timeout/502/503/504 সর্বোচ্চ ৩ বার, বিরতি ১s → ২s → ৪s (সর্বোচ্চ ৮s); অন্য 5xx আগের মতো ১ বার।
- "সার্ভার জাগছে" বার্তা একটাই জায়গায়: `src/core/ui/waking-notice.tsx` query cache-এ subscribe করে (`fetchFailureCount > 0` অবস্থায় fetch চলছে কি না) আর `AppShell`-এ `<main>`-এর উপরে বসে, তাই কোনো পাতায় আলাদা কোড নেই। দুই ভাষায় একটাই নতুন key: `common.serverWaking`।
- Login-এ শুধু `unavailable` ত্রুটিতে পাসওয়ার্ড মুছে যায় না আর alert-এ "আবার চেষ্টা করুন" বাটন (একই মান আবার পাঠায়); বাকি সব ত্রুটিতে আগের মতোই পাসওয়ার্ড মুছে যায়।
- সাইডবারে hover/focus-এ রুট + ওই পাতার প্রথম তালিকা-query prefetch। "সাইডবার নিজে ডেটা আনে না" নিয়মের সীমিত ব্যতিক্রম: শুধু hover/focus-এ, শুধু হালকা তালিকা-পাতায় (products, customers, suppliers, purchases, sales, deliveries, collections, stock), একটা request। manifest-এ শুধু ডেটা (`listPrefetch: { entity, path, params }`), কারণ server layout client-এ ফাংশন পাঠাতে পারে না; core তাই ব্যবসা-নিরপেক্ষ থাকে। `nav-prefetch.test.ts` প্রতিটা entry-র key পাতার hook-এর key-র সঙ্গে মিলিয়ে দেখে — নইলে prefetch অন্য key-তে পড়ত আর দুইবার fetch হতো।
- `useCategories`-এ `staleTime: 5 * 60_000` (units ও collection-methods-এর মতো): products-list, stock-list, categories-panel ও product-form একই ডেটা চায়।
- ফর্ম-পাতার picker-এর তালিকা এখন পাতার প্রথম ঢেউয়েই যায় (`useWarmCustomerPicker`, `useWarmProductPicker`, আর `product-edit`-এ `useCategories`+`useUnits`)। আগে skeleton-গেট খোলার পরে picker mount হয়ে দ্বিতীয় round trip লাগত; request সংখ্যা একই, শুধু একটা RTT কম।
- টাকা/স্টক/ব্যালেন্সের invalidate সেট ও staleTime অপরিবর্তিত; default staleTime আগের মতোই ৩০ সেকেন্ড, `refetchOnWindowFocus` আগের মতোই বন্ধ।
- mock-API-তে টেস্ট-only বিলম্ব: `POST /__test/delay { ms, paths }`। cookie দিয়ে হয়নি, কারণ পাতার server অংশ (`serverApiGet`) শুধু access cookie পাঠায়, তাই `GET /auth/me` ধীর করা যেত না — অথচ route fallback ঠিক ওটারই অপেক্ষা করে।
- **backend লাগবে (এখন করা হয়নি):**
  - products-list এখনো একই ফিল্টারে আলাদা `GET stock` ডাকে শুধু স্টকের কলামের জন্য (৪ → ৩ হতো, যদি `GET products` উত্তরে স্টক থাকত)।
  - `/sales/new`-এ units + collection-methods + customers + products — চারটা; একটা সংমিশ্রিত endpoint হলে ১-২ হতো।
  - units + categories + collection-methods একবারে দেওয়ার মতো `GET /b/:slug/bootstrap` ধরনের endpoint হলে প্রায় সব পাতা এক request কমত।
  - সাইডবারের অপেক্ষমাণ-সংখ্যার ব্যাজ প্রতিটা পাতায় একটা request যোগ করে (ঘোষিত ব্যতিক্রম); `/auth/me`-র উত্তরে সংখ্যাটা থাকলে ওটা বাদ যেত।

## ২০২৬-১১-২০ — Step 6-c1: খরচ ও ক্যাশ বই (প্ল্যান: `docs/plans/step-6-c1.md`)

- `docs/API.md` backend main (`db763ee`) থেকে হুবহু sync করা হয়েছে (নতুন অধ্যায় ১৩, ত্রুটি ও রোলের অধ্যায় ১৪→১৩, ১৫→১৪ থেকে পুনর্বিন্যাস)। এই ধাপে শুধু খরচ ও ক্যাশ বই বানানো হয়েছে; রিপোর্ট ও দৈনিক সারাংশ (একই অধ্যায়ের বাকি অংশ) পরের ধাপে।
- **Manifest nav**: নতুন `expenses` (`expense.view`) ও `cashbook` (`cashbook.view`) আইটেম `stock`-এর পরে, বিদ্যমান `accounts` placeholder-এর আগে বসানো হয়েছে। `accounts` (permission `ledger.view`) touch করা হয়নি — প্রপোজাল §৭.৮-এর ভবিষ্যতের সম্মিলিত হিসাব পাতার জন্য সংরক্ষিত, এই ধাপের `expense.*`/`cashbook.view`-এর থেকে আলাদা অনুমতি ও সুযোগ।
- `cashbook` nav আইটেমে `listPrefetch` নেই: ক্যাশ বইয়ের ডিফল্ট তারিখ-সীমা ("এই মাস") সার্ভারের হিসাব, hover-এ সঠিক key মেলানো যায় না বলে prefetch বাদ (গ্রাহকের খাতা পাতার মতোই)।
- `test/fixtures/me.ts`: manager পান `expense.view/create/category.manage`, `cashbook.view`; owner সব পাঁচটা নতুন অনুমতি পান (`expense.edit`/`expense.void` manager পান না — backend-এ ডিফল্ট owner-level)। `test/settings-utils.tsx`-এর accountant fixture-এ `expense.view`, `cashbook.view` যোগ হয়েছে।
- **সংশোধনের অনুরোধে `categoryId` বাদ**: backend `change-requests`-এ `entityType: "expense"`-এর `categoryId` ফিল্ড অনুমতি দেয়, কিন্তু কোর request-dialog-এ কোনো "ক্যাটাগরি বাছাই" input-টাইপ নেই (শুধু money/quantity/date/text), আর raw id টাইপ করানো খারাপ UX। তাই request-এ `expenseDate`, `method`, `amount`, `note`, `proofNote` — পাঁচটা ফিল্ড; `categoryId` বদলাতে `expense.edit` থাকা কাউকে বলতে হবে (সরাসরি PATCH)। (`src/modules/dealership/expenses/correction.tsx`)
- Query-key entity নাম: `expenses`, `expenseCategories`, `expenseMethods`, `cashBook` (camelCase, বিদ্যমান `collections`/`stock` প্যাটার্নের সাথে সামঞ্জস্যপূর্ণ, কোনো হাইফেন নয়)। `changeEntities`: `expense → invalidate ['expenses','cashBook']`, `expense_category → invalidate ['expenseCategories','expenses']`।
- খরচের ধরন ব্যবস্থাপনা পুরোপুরি `master-data/categories`-এর প্যাটার্ন থেকে পোর্ট করা (তালিকা পাতাভাগ ছাড়া, dialog দিয়ে তৈরি/বদল, `RowActions`-এ deactivate+reason, কোনো hard delete নেই) — নতুন কোনো UI primitive লাগেনি।
- e2e mock-এ ক্যাশ বই সার্ভার-পাশে গণনা করা (কোনো টেবিল নয়; active আদায়/খরচ/কেনা থেকে সরাসরি, backend-এর বর্ণনার মতোই); কেনা সবসময় নগদ ধরা হয়েছে (মক-এ `paymentMethod` আগে থেকেই সবসময় `'cash'`)।
- পারফরম্যান্স (রিপোর্ট): খরচের তালিকা পাতা খোলায় ১টা list GET + (অনুমতি থাকলে) ১টা categories GET + ১টা methods GET = সর্বোচ্চ ৩টা; নতুন খরচের ফর্মে categories+methods = ২টা; বিস্তারিত পাতায় ১টা; ক্যাশ বইয়ে ১টা; খরচের ধরন ব্যবস্থাপনায় ১টা।

## ২০২৬-১১-২০ — Step 6-c2: রিপোর্ট ও দৈনিক সারাংশ (প্ল্যান: `docs/plans/step-6-c2.md`)

- `docs/API.md` backend main (`himel2535/jesan_api@db763ee`) থেকে `diff` করে হুবহু মিলেছে — কোনো sync লাগেনি।
- **`report.view` vs `reports.finance.view`**: রিপোর্টের ৭টা endpoint-ই (sales/collections/dues/stock/stock-movements/expenses/daily-summary) `report.view` চায় (docs/API.md §১৩, ৮ — manager ও accountant পান, salesman নয়)। Manifest-এর বিদ্যমান `reports` nav entry (`reports.finance.view`, owner-only ভবিষ্যতের লাভ/কমিশন পাতার জন্য সংরক্ষিত) touch করা হয়নি, task-এর নির্দেশমতো। ফল: manager/accountant সাইডবারে "Reports" দেখেন না কিন্তু `/reports/*` URL সরাসরি খুললে ঠিকই খোলে (route guard আসল `report.view` দেখে) — এটা জানা nav-visibility ফাঁক, এই ধাপে ঠিক করা হয়নি।
- `test/fixtures/me.ts` (OWNER/MANAGER_PERMISSIONS), `test/settings-utils.tsx` (`ALL`), `e2e/mock-api.mjs` (`MANAGER`)-এ `report.view` যোগ হয়েছে; accountant-এর ইনলাইন অনুমতি-তালিকা (যেটায় আগে থেকেই `cashbook.view`/`expense.view`-ও নেই) touch করা হয়নি — Step 6-c1-এর বিদ্যমান ফাঁক, এই ধাপের scope-এর বাইরে।
- **backend DTO যাচাই** (`jesan-api/src/modules/dealership/reports/dto/{requests,responses}.ts` পড়ে, কারণ docs/API.md §১৩-র টেবিল সংক্ষিপ্ত): `stock-movements`-এর row-এ `id` নয়, `productId` (আর `unitKey` আছে, যা brief-এ ছিল না); `stock`-এর row-এ `isActive` আছে (backend `where: {isActive: true}` দিয়ে ফিল্টার করে বলে সবসময় `true` — তাই UI-তে আলাদা কলাম দেখানো হয়নি, শুধু type-এ রাখা হয়েছে সত্যনিষ্ঠার জন্য)।
- **groupBy-ভিত্তিক label** (backend service পড়ে): `date` গ্রুপে `key`/`label` কাঁচা `YYYY-MM-DD`, তাই `useBusinessDay()` দিয়ে localize করা হয়; customer/product/category/month গ্রুপে `label` backend-এর বানানো ইংরেজি-শুধু স্ট্রিং (`"CODE NameEn"` বা শুধু `nameEn`/`"YYYY-MM"`) — সরাসরি দেখানো হয়, বাড়তি lookup বা client-side localization নয় (তাতে request-বাজেট ভাঙত)। `collections`-এর `method` গ্রুপে label-ই নেই, `key`-কে `useMethodLabel()` (sales/shared, `dealership.sales.collections.methodNames.*`) দিয়ে লেবেল করা হয় — expenses/shared-এর আলাদা `useMethodLabel` (cash-book-এর) থেকে ভিন্ন, এখানে ব্যবহার করা হয়নি।
- `stock-movements`-এর `kind` (Prisma schema comment: `purchase/purchase_edit/purchase_void/adjustment/delivery/delivery_edit/delivery_void`) ব্যবসার কনফিগারযোগ্য ডেটা নয়, backend-এর বদ্ধ তালিকা — তাই সব কটার real অনুবাদ যোগ হয়েছে (`dealership.reports.stockMovements.kind.*`), `useDynamicT` fallback-সহ (ভবিষ্যতে backend নতুন kind যোগ করলে পাতা ভাঙবে না)।
- **Dashboard**: `src/app/(app)/b/[slug]/page.tsx` এখনো generic/সব-ব্যবসার-ধরনের server page (dealership-only নয়), তাই `dealershipPage()` ব্যবহার না করে সরাসরি `can(permissions,'report.view') && business.type === dealershipManifest.type` চেক করে `DashboardView` বা বিদ্যমান `EmptyState` দেখানো হয়। নগদের ৩টা কার্ড `cashbook.view` অনুমতি আলাদা করে চেক না করে শুধু response-এ `cash` ফিল্ড আছে কিনা দেখে (API নিজেই বাদ দেয়; master-data-র "অনুমতি + ফিল্ড দুটোই থাকলে তবেই" নিয়মের মতোই)।
- Query-key entity নাম: `reportsSales`, `reportsCollections`, `reportsDues`, `reportsStock`, `reportsStockMovements`, `reportsExpenses`, `dailySummary` — `dealershipKeys` পুনর্ব্যবহার করা হয়েছে (`createModuleKeys` নতুন করে ডাকা হয়নি)।
- রিপোর্ট ও দৈনিক সারাংশ শুধু-পড়া বলে কোনো `changeEntities` entry লাগেনি; মিউটেশন/invalidation নেই।
- `reports/shared.tsx` নতুন কোড লেখেনি যেখানে `expenses/shared.tsx`-এরটাই যথেষ্ট ছিল — `dateParam`/`useBusinessDay`/`useSetFilters` re-export করা হয়েছে (cash-book-এর মতোই), শুধু `groupByParam` আর `useKindLabel` নতুন।
- সব ৬টা রিপোর্ট পাতা cash-book-view-এর প্যাটার্ন অনুসরণ করে (শুধু `overflow-x-auto` টেবিল, desktop/mobile card split নয়) — কারণ এগুলো শুধু-পড়া, expenses-list-এর মতো action-ভারী তালিকা নয়।
- e2e mock-এ dues-এর aging FIFO না করে পুরো বাকিটা `d0To7`-এ বসানো হয়েছে (সরলীকৃত আনুমানিক হিসাব, শুধু UI smoke-test-এর জন্য; আসল aging গাণিতিক নিয়ম unit test-এর fixtures-এ যাচাই করা হয়)।
- পারফরম্যান্স: প্রতিটা রিপোর্ট পাতা খোলায় ১টা request; dashboard-এ ১টা (`daily-summary`, cash embedded); `keepPreviousData` সব ফিল্টার-চালিত রিপোর্ট query-তে; কোনো `listPrefetch` নেই (রিপোর্ট ডিফল্ট "এই মাস" সার্ভারের হিসাব, hover-এ key মেলানো যায় না — cashbook-এর মতোই)।

## ২০২৬-১১-২০ — Step 7-frontend: কমিশন মডিউল (Akij Cement, owner-only)

- `docs/API.md` backend main (`himel2535/jesan_api`) থেকে `diff` করে দেখা গেছে এখানকার কপিতে পুরো কমিশন সেকশনই (scheme/entries/receipts/summary) অনুপস্থিত ছিল — শুধু `commission.view`/`commission.manage` অনুমতি-ঘোষণা আর অসম্পর্কিত `purchase-counters` endpoint ছিল। backend-এর `docs/API.md` হুবহু কপি করে বসানো হয়েছে (নিজে সম্পাদনা নয়)।
- **quantity ৩ দশমিক পর্যন্ত**: ফ্রন্টএন্ড prompt-এ "বস্তা" দেখে পূর্ণসংখ্যা মনে হলেও, backend DTO/Prisma schema (`CommissionEntry.quantity Decimal(14,3)`) পরীক্ষা করে দেখা গেছে কমিশন entry কোনো নির্দিষ্ট পণ্য/এককের সাথে যুক্ত নয়, তাই product unit-এর `decimals` (বস্তার জন্য ০) প্রযোজ্য নয়। `isPositiveQuantity(value, 3)` ব্যবহার করা হয়েছে, পণ্যের একক থেকে আসা `decimals` নয়। Scheme-এর `targetQty`-ও একই প্যাটার্নে (৩ দশমিক)।
- এককের নাম: কমিশন কোনো নির্দিষ্ট পণ্যের সাথে যুক্ত নয়, তাই প্রতিটা বার্তায় ব্যবসার **default unit** (`GET product-units`-এর `defaultUnitKey`) ব্যবহার করা হয়েছে (`commission/shared.tsx`-এর `useDefaultUnit`), sales module-এর `useUnitInfo`-র প্যাটার্নে — কিন্তু পণ্য-ভিত্তিক নয়, ব্যবসা-ভিত্তিক একটা মাত্র একক।
- Receipt-এর `amount` server-এ শুধু non-negative (০ গ্রহণযোগ্য, কোনো `>0` চেক নেই — docs/API.md ত্রুটি-তালিকায় amount-এর জন্য কোনো code নেই), কিন্তু UI-তে spec অনুযায়ী `>0` client-side যাচাই রাখা হয়েছে (শুধু ব্যবহারকারীর সুবিধার্থে, server-কে block করে না)।
- Query key entity: `commissionScheme`, `commissionEntries`, `commissionEntry`, `commissionSuggestion`, `commissionSummary` — `dealershipKeys` পুনর্ব্যবহার করা হয়েছে (নতুন `createModuleKeys` ডাকা হয়নি)। **[বাতিল ২০২৬-১১-২৭: scheme, হিসাব, রসিদ-ফর্ম ও target progress আর নেই; নিচের "কমিশন সরল" দেখো।]**
- কমিশন সম্পূর্ণ owner-only (`commission.view`/`commission.manage` দুটোই `ownerOnly: true`), তাই `change.request`/`changeEntities` ছোঁয়া হয়নি — manager/salesman-এর জন্য "অনুরোধ করুন" বাটনের প্রশ্নই আসে না।
- Manifest-এর `commission` nav entry (permission, path, icon) আগে থেকেই ছিল — কোনো পরিবর্তন লাগেনি।
- Scheme/entry/receipt ফর্ম `Modal` দিয়ে (category-dialog/adjust-dialog-এর প্যাটার্নে), পূর্ণ পাতা নয় (purchase-form-এর মতো) — কারণ ক্ষেত্রসংখ্যা কম এবং তালিকা পাতা থেকেই দ্রুত সেট/তৈরি করা উদ্দেশ্য। **[বাতিল ২০২৬-১১-২৭: scheme, হিসাব, রসিদ-ফর্ম ও target progress আর নেই; নিচের "কমিশন সরল" দেখো।]**
- Entry preview-এর bonus-পরিমাণ হিসাবের জন্য `quantity − targetQty` এর একটা local, preview-only BigInt subtract লেখা হয়েছে (`entry-form.tsx`-এর `extraOverTarget`) — `src/core/lib/quantity.ts`-এ generic subtract নেই এবং এটা শুধু display-এর জন্য (আসল `calculatedAmount` সবসময় server-এর)। **[বাতিল ২০২৬-১১-২৭: scheme, হিসাব, রসিদ-ফর্ম ও target progress আর নেই; নিচের "কমিশন সরল" দেখো।]**
- e2e mock-এ (`e2e/mock-api.mjs`) কমিশন scheme/entries/receipts/summary in-memory state ও route যোগ হয়েছে, আর `e2e/commission.spec.ts`-এ একটা smoke flow (scheme সেট → entry তৈরি → receipt যোগ → yearly summary) — stock module-এর মতো প্রতিটা dealership sub-module-এর নিজের spec নেই, তবে এটা নতুন একটা পুরো ব্যবসায়িক প্রবাহ বলে একটা minimal spec রাখা হয়েছে। **[বাতিল ২০২৬-১১-২৭: scheme, হিসাব, রসিদ-ফর্ম ও target progress আর নেই; নিচের "কমিশন সরল" দেখো।]**

## ২০২৬-১১-২০ — Collections due, Customers list ও Customer detail থেকে আদায়

- **"collection invalidate হচ্ছে না" — বাগ পাওয়া যায়নি**: `src/modules/dealership/sales/api.ts`-এর `COLLECTION_REFRESH = ['collections', 'customers', 'ledger']` ইতিমধ্যেই `useCreateCollection`, `useCorrectCollection`, `useVoidCollection` তিনটাতেই ব্যবহার হচ্ছিল (CLAUDE.md-এর নিয়ম অনুযায়ী); বিদ্যমান টেস্টও এই তিনটা key-ই যাচাই করে। কোনো কোড বদলানো হয়নি।
- **Collections list-এর "Current Due" কলাম**: একটা collection-এ customer শুধু ref (`id`/`code`/`nameEn`/`nameBn`) — `currentBalance` থাকে না (docs/API.md ও backend DTO দুটোতেই যাচাই করা হয়েছে, দুই রেপোর `docs/API.md` হুবহু মিল)। তাই প্রতিটা সারিতে আলাদা `useCustomer(slug, businessId, customerId)` কল করে বর্তমান বাকি আনা হয়েছে — পাতায় সর্বোচ্চ ১০টা সারি, একই গ্রাহক একাধিকবার থাকলে TanStack Query cache dedupe করে। এটা সচরাচর N+1-ধাঁচের প্যাটার্ন যা পারফরম্যান্স চেকলিস্ট সাধারণত এড়াতে বলে, কিন্তু এখানে bounded (১০ সারি, pagination আছে) বলে গ্রহণযোগ্য ধরা হয়েছে।
- **অনুমতির নাম সংশোধন**: টাস্কে লেখা `collection.manage` কোনো অনুমতি হিসেবে এই কোডবেসে নেই — আদায় তৈরির আসল অনুমতি সবসময় `collection.create` (Collections list-এর নিজের "Take a collection" বাটন, `order-form.tsx`, `/collections/new` পেজ — সবগুলোতেই এটাই ব্যবহৃত)। Customer detail-এর নতুন বাটনেও তাই `collection.create` ব্যবহার করা হয়েছে।
- `deliveredAmount`/`collectedAmount` আগে থেকেই `Customer` type-এ ছিল (backend `@VisibleWith('customer.due.view')` দিয়ে পাঠায়, docs/API.md-তেও আছে) — শুধু Customers **list** পাতায় দেখানো হচ্ছিল না (Detail পাতায় আগে থেকেই ছিল); তাই নতুন টাইপ বা DECISIONS নোট লাগেনি, শুধু list-এ কলাম/লাইন যোগ।
- **Bold নিয়ম**: `currentBalance` সবসময় bold (list + detail + collections-list-এর per-row due), `collectedAmount` bold, `deliveredAmount` bold নয় — এজন্য `Balance` কম্পোনেন্টে (`master-data/shared/display.tsx`) `className` প্রপ যোগ করা হয়েছে (`Money`-তে আগে থেকেই ছিল)। বিদ্যমান সব `<Balance value=.../>` কলে `className` আগে পাঠানো হতো না, তাই এই পরিবর্তন backward-compatible।
- **Customer detail → Collection**: `CollectionForm`-এ `customerId`ও `onSaved` prop যোগ হয়েছে — `customerId` দিলে picker/"change customer" লুকানো থাকে (গ্রাহক লক করা), আর `onSaved` দিলে নতুন কালেকশনের detail পাতায় না গিয়ে ডায়ালগ বন্ধ করে notice দেখায়। Dialog conditionally **mount** করা হয়েছে (`{showCollection ? <Modal>...</Modal> : null}`), শুধু `open` টগল করা নয় — কারণ `Modal` native `<dialog>` টগল করে, children কখনো unmount করে না; সবসময় mount থাকলে প্রতিটা customer detail পেজ-ভিউতে অকারণে `useCollectionMethods`/`useWarmCustomerPicker`/ইত্যাদি কল হতো।

## ২০২৬-১১-২১ — PR #22 (Accounts module) রিভিউ ও ফিক্স

- PR #22 "merge হয়ে গেছে কিন্তু page.tsx তৈরি হয়নি" ধরে কাজ শুরুর অনুরোধ এসেছিল, কিন্তু PR #22 আসলে তখনও **open** ছিল (merge হয়নি), CI সবুজ, এবং এতে ঠিক এই accounts page/module/i18n/manifest/test ইতিমধ্যে ছিল। তাই নতুন করে না বানিয়ে owner-কে জানিয়ে PR #22 রিভিউ করে ফিক্সসহ squash merge করা হয়েছে (owner-এর অনুমোদনে)।
- High-effort code review (৮টা finder angle + verify) চালিয়ে ৯টা finding পাওয়া গেছে; ৩টা গুরুত্বপূর্ণ bug সরাসরি কোড পড়ে ও e2e স্ক্রিনশট দিয়ে নিশ্চিত করে ফিক্স করা হয়েছে: (১) dialog validation-এ literal `"<label> ✗"` এর বদলে আসল i18n বার্তা (`amountInvalid`/`methodRequired`/`required`), (২) `LedgerTable`-এ `RANGE_TOO_LARGE` ছাড়া বাকি সব error (৫০০, network) "কোনো এন্ট্রি নেই" হিসেবে দেখানো বন্ধ করে `LoadError`+retry বসানো হয়েছে, (৩) `AccountsView`-এ entry/payment সেভের পর কোনো সফলতার বার্তা দেখানো হতো না (`onDone` আর্গুমেন্ট ফেলে দিত) — ঠিক করা হয়েছে, এবং পাশাপাশি দেখা গেছে দুই dialog-ই ভুলভাবে `t('title')` (ডায়ালগের শিরোনাম) পাঠাচ্ছিল সফলতার বার্তা হিসেবে, আসল `t('done')`-এর বদলে — সেটাও ঠিক করা হয়েছে।
- `accounts/shared.tsx`-এর `useBusinessDay`/`dateParam`/`useSetFilters` `expenses/shared.tsx`-এর হুবহু কপি ছিল; `reports/shared.tsx`-এর প্যাটার্নে re-export করে dedupe করা হয়েছে।
- এই রেপোর `docs/API.md`-তে অংশ ১৪ (হিসাব/Accounts) পুরোপুরি অনুপস্থিত ছিল যদিও backend (`himel2535/jesan_api` main)-এর `docs/API.md`-তে আগে থেকেই ছিল এবং implementation তার সাথে মিলে যায় (সরাসরি backend service/DTO পড়ে যাচাই করা হয়েছে) — backend-এর `docs/API.md` হুবহু কপি করে sync করা হয়েছে।
- দুটো nit-level finding **ইচ্ছাকৃতভাবে ফিক্স করা হয়নি** (ঝুঁকি/scope বিবেচনায়): `dealership.accounts.methodNames` i18n block `sales.collections.methodNames`/`expenses.methodNames`-এর ডুপ্লিকেট (dedupe করতে sales/expenses module-ও ছুঁতে হতো); `ManualEntryDialog`/`SupplierPaymentDialog` প্রায় ৮৫% কপি-পেস্ট (shared hook-এ refactor করা এই bugfix pass-এর স্কোপের বাইরে ধরা হয়েছে)।
- `manifest.ts`-এর `accounts` nav entry-র পুরনো comment ("Future step (proposal §7.8)... left untouched") সরানো হয়েছে, কারণ পেজ এখন বানানো হয়ে গেছে।
- Customer detail-এ "Ledger" লিংক (`customer.due.view`) বিদ্যমান `dealership.sales.ledger.tabLedger` key পুনর্ব্যবহার করে — নতুন কোনো translation key লাগেনি কোথাও এই কাজে (সব জায়গায় বিদ্যমান key মিলে গেছে: `customers.currentBalance` = "Current due", `sales.collections.new`/`newTitle` = "Take a collection", `sales.collections.form.created` = success notice)।

## ২০২৬-১১-২১ — Accounts summary: Net-এর sign ও advance collection-এর পর stale KPI

- **Net-এ মাইনাস sign না দেখানো (bug)**: `summary-cards.tsx`-এ Net KPI `<Balance>` দিয়ে দেখানো হতো — এই কম্পোনেন্টটা গ্রাহকের balance-এর জন্য (ঋণাত্মক মানে "advance", পরম মান + ব্যাজ দেখায়, sign-ই মুছে দেয়), কিন্তু Net (income − expense) গ্রাহক-ব্যালেন্স না — ঋণাত্মক হলে লোকসান, মাইনাস sign-সহ দেখা উচিত। `<Money>`-তে বদলানো হয়েছে (`formatMoney`/`useFormat().money` ইতিমধ্যেই ঋণাত্মক স্ট্রিং-এ `-৳...` ঠিকভাবে দেখায়, নতুন formatting কোড লাগেনি), সাথে sign অনুযায়ী `text-danger`/`text-success` রং। পুরনো টেস্ট ("shows negative net with Balance (advance badge)") আসলে বাগটাই assert করছিল — ঠিক আচরণ অনুযায়ী বদলানো হয়েছে।
- **Advance collection নেওয়ার পর Total Advance/Total Due KPI রিফ্রেশ না হওয়া (bug)**: `GET accounts/summary` backend-এ সবসময় লাইভ DB query (`accounts.service.ts`-এ cache নেই, `docs/API.md`-ও একই কথা বলে) — ডেটা সবসময় সঠিক। আসল কারণ frontend invalidation: `sales/api.ts`-এর `COLLECTION_REFRESH = ['collections', 'customers', 'ledger']`-এ `accountsSummary`/`accountsLedger` key ছিল না, তাই আদায় নেওয়ার পর Accounts পেজ `staleTime` (৬০ সেকেন্ড) পার না হওয়া পর্যন্ত পুরনো cached সংখ্যা দেখাত। `COLLECTION_REFRESH`-এ `accountsSummary`+`accountsLedger` (collection ledger-এ entry লেখে) যোগ করা হয়েছে; একই কারণে `currentBalance` বদলায় এমন `DELIVERY_REFRESH` ও `ORDER_REFRESH`-এও `accountsSummary` যোগ করা হয়েছে (delivery/order-correction ledger entry লেখে না, তাই `accountsLedger` নয়)।
- **স্কোপ সীমিত রাখা হয়েছে (ইচ্ছাকৃত)**: একই প্যাটার্নের ফাঁক `purchases/api.ts`-এর `PURCHASE_REFRESH`, `expenses/api.ts`-এর `EXPENSE_REFRESH`, `commission/api.ts`-এর `COMMISSION_RECEIPT_REFRESH` এবং master-data-এর customer opening-balance বদলেও আছে (এগুলোও ledger entry লেখে/`currentBalance` বদলায়, তাই Accounts পেজের `totalIn`/`totalOut`/`net`/`totalDue` stale থাকতে পারে) — কিন্তু owner-এর রিপোর্ট করা উপসর্গ শুধু advance collection-কেন্দ্রিক ছিল এবং এই চারটা আলাদা module ছোঁয়া এই bugfix-এর স্কোপের বাইরে ধরা হয়েছে। পরে আলাদা কাজ হিসেবে ঠিক করা দরকার।

## ২০২৬-১১-২১ — Accounts পেজ থেকে "Manual Entry" ও "Supplier Payment" সরানো

- মালিকের অনুরোধে Accounts পেজ থেকে "+ Manual Entry" ও "+ Supplier Payment" বাটন এবং দুটো dialog সম্পূর্ণ সরিয়ে দেওয়া হয়েছে — পেজে এখন শুধু date filter, summary cards, আর ledger table থাকবে।
- সাথে সরানো হয়েছে: `manual-entry-dialog.tsx`, `supplier-payment-dialog.tsx`, `api.ts`-এর `useCreateManualEntry`/`useCreateSupplierPayment`/`useCollectionMethods` (দুই dialog-ই শুধু এগুলো ব্যবহার করত, অন্য কোথাও নয় — `sales/api.ts`-এর নিজের `useCollectionMethods` কপি অক্ষত আছে), `types.ts`-এর `ManualEntryInput`/`SupplierPaymentInput`/`ACCOUNTS_LIMITS`, এবং `en.json`/`bn.json`-এর `accounts.page.addEntry`/`addPayment` + পুরো `accounts.entry`/`accounts.payment` namespace। `POST /accounts/entries` ও `/accounts/payments` এখন frontend থেকে কখনো ডাকা হয় না।
- **ইচ্ছাকৃতভাবে রাখা হয়েছে**: `LedgerEntryType`-এ `manual`/`supplier_payment` এবং `ledger.types.manual`/`supplier_payment` অনুবাদ — আগে তৈরি হওয়া এই ধরনের ledger entry (ও backend-এর ভবিষ্যৎ এন্ট্রি, যদি থাকে) ledger table ও type filter-এ ঠিকভাবে দেখানোর জন্য প্রয়োজন।

## ২০২৬-১১-২১ — Expenses পেজ: "Partial Expenses" নাম ও ৪টা KPI কার্ড

- **নাম বদল**: sidebar-এর `dealership.nav.expenses` ও পেজ শিরোনাম `dealership.expenses.title` — দুটোই "Expenses" থেকে "Partial Expenses" (বাংলা: "আংশিক খরচ") করা হয়েছে, শুধু দুই i18n key বদলে। অন্য namespace-এ যেখানেই "Expenses"/"খরচ" শব্দ আছে (cash book, reports, permissions, accounts, change-requests) — সেগুলো আলাদা ফিচার, স্কোপের বাইরে রাখা হয়েছে (owner-এর সাথে নিশ্চিত করে)।
- **KPI-র ডেটা উৎস (owner-এর সিদ্ধান্ত)**: `GET expenses` list শুধু পাতাভাগ করা সারি + row-count ফেরত দেয় (টাকার যোগফল নেই); সত্যিকারের `totalAmount` আছে শুধু `GET reports/expenses?from=&to=` (`report.view`)-এ। তাই ৪টা কার্ড এই report endpoint থেকেই আনা হয়েছে (বিদ্যমান `useExpensesReport` পুনর্ব্যবহার করে, `reports/api.ts`), `expense.view` থেকে ভিন্ন permission লাগে জেনে। Expenses পেজ নিজে `expense.view`-এ গেটেড; `report.view` না থাকলে চারটা query-ই 403 দেয় আর কার্ডগুলো নীরবে (কোনো error ছাড়া) লুকিয়ে যায় — dashboard-এর cash stats (`cashbook.view`, `report.view`-র বাইরের permission) যেভাবে optional field না থাকলে লুকায়, সেই একই কনভেনশন।
- **"Total Partial Expenses"-এর মানে (owner-এর সিদ্ধান্ত)**: `reports/expenses` এক রেঞ্জে সর্বোচ্চ ৪০০ দিন (`RANGE_TOO_LARGE`), তাই প্রকৃত all-time যোগফল সম্ভব না। "Total" মানে ঠিক করা হয়েছে শেষ ৩৯৯ দিন (ব্যবসার আজকের তারিখ থেকে পেছনে, `+06:00`)—কার্ডের নিচে "Last 400 days." নোট দেখানো হয়। বাকি তিনটা কার্ড: আজ, চলতি মাস (১ তারিখ থেকে আজ), আগের পুরো ক্যালেন্ডার মাস।
- এই নতুন `reports/expenses` query invalidate হয় না কিনা তা `DECISIONS.md`-এর আগের এন্ট্রির (Accounts summary stale KPI) মতো bug এড়াতে `expenses/api.ts`-এর `EXPENSE_REFRESH`/`EXPENSE_CATEGORY_REFRESH`-এ `reportsExpenses` entity যোগ করা হয়েছে, যাতে খরচ তৈরি/সংশোধন/বাতিলের পর কার্ডগুলো stale না থাকে।

## ২০২৬-১১-২১ — Expenses KPI কার্ড: শুধু 403-এ নীরব, বাকি সব error দৃশ্যমান (fix)

- **বাগ**: `ExpensesSummaryCards`-এ আগে চারটা report query-র যেকোনো `isError` (status নির্বিশেষে) হলেই কার্ড নীরবে `null` রিটার্ন করত। মালিকের local-এ ("localhost-এও দেখা যাচ্ছে না") KPI কার্ড অদৃশ্য থাকার রিপোর্ট পেয়ে root cause খুঁজতে গিয়ে এটা ধরা পড়ে: ডিজাইন ইচ্ছাকৃতভাবে শুধু `report.view` না থাকার (403) জন্য নীরব থাকার কথা ছিল, কিন্তু কোড ভুলে **সব** error (network, 500, ভুল permission string, ইত্যাদি) একইভাবে লুকিয়ে ফেলত — তাই আসল সমস্যা থাকলেও মালিক কিছুই দেখতেন না, কোনো সূত্র ছাড়াই।
- **যাচাই**: `jesan_api` (backend, `main`) পড়ে নিশ্চিত হওয়া গেছে `GET reports/expenses` ঠিক আছে, `report.view` দিয়েই গেটেড, এবং owner role ডিফল্টভাবে (`ownerOnly` ছাড়া) সব permission পায় (`access-resolver.service.ts`)। e2e mock backend (production build ও `next dev` দুই মোডেই) দিয়ে পুরো ফ্লো যাচাই করে KPI কার্ড, ৪টা API কল আর সঠিক সংখ্যা — সবই ঠিকভাবে কাজ করতে দেখা গেছে। তাই কোডের মূল লজিক ভুল ছিল না; শুধু error-হ্যান্ডলিং যেকোনো ব্যর্থতা থেকে একই "নীরব" আচরণ দেখাত।
- **ফিক্স**: `summary-cards.tsx`-এ শুধু `isForbidden` (status 403) হলে `null`; অন্য যেকোনো real error হলে এখন `LoadError` + retry বাটন দেখায় (অন্য সব module-এর কনভেনশন অনুযায়ী) — retry চারটা query-ই আবার চালায়। নতুন টেস্ট যোগ হয়েছে: `report.view` না থাকলে (403) নীরব, কিন্তু অন্য ব্যর্থতায় (500) এখন "The server is not reachable..." বার্তা দেখায়।
- **মালিকের জন্য নোট**: কার্ড এখনো না দেখা গেলে এখন browser-এ একটা দৃশ্যমান error-বক্স আসবে (যদি real error থাকে); যদি কিছুই না আসে আর কার্ডও না দেখা যায়, তাহলে সেটা মানে লগইন করা ইউজারের ওই ব্যবসায় `report.view` নেই (Settings → Roles-এ দেখুন)।

## ২০২৬-১১-২১ — Sales পেজে ৭টা KPI কার্ড + প্রতিটা অর্ডারের "Due" (মালিকের অনুরোধে)

- **KPI কার্ড ও ডেটা উৎস**: Today's/This Month's/Total Sales Amount `GET reports/sales` (`report.view`, delivery-ভিত্তিক) থেকে; Total/This Month's Orders `GET orders` (`sale.view.all`/`own`, পেজ নিজেই এই অনুমতিতে গেটেড, তাই কখনো 403 দেয় না)-এর `.total` (row count, no date-range cap) থেকে; Total/This Month's Deliveries একইভাবে `GET deliveries` (`delivery.view`)-এর `.total` থেকে। তিনটা group-এর অনুমতি আলাদা, তাই প্রতিটা group স্বাধীনভাবে নিজের 403-এ নীরব হয় (Expenses-এর কনভেনশন অনুসরণ করে) — salesman-এর `report.view`/`delivery.view` না থাকলে শুধু Order-count কার্ড দুটো দেখা যায়।
- **"Total Sales" = শেষ ৩৯৯ দিন**: `reports/sales` এক রেঞ্জে সর্বোচ্চ ৪০০ দিন (`RANGE_TOO_LARGE`), তাই Expenses-এর precedent অনুসরণ করে "Total Sales" মানে প্রকৃত all-time নয়, শেষ ৩৯৯ দিন — কার্ডের নিচে "Last 400 days." নোট। বিপরীতে Total Orders/Deliveries সত্যিকারের all-time (`GET orders`/`GET deliveries`-এ কোনো রেঞ্জ-cap নেই)।
- **প্রতিটা অর্ডারের "Due" (owner-এর সিদ্ধান্ত)**: API-তে order-এর নিজস্ব due/balance ফিল্ড নেই, এবং `collection.orderId` শুধু reference, allocation নয় (docs/API.md §11)। তাই order detail পেজে "Due for this order" = সেই অর্ডারের active deliveries-এর totalAmount যোগফল − সেই অর্ডারকে reference করা active collections-এর amount যোগফল — **client-side display-only যোগফল** (`sumMoney`, BigInt, নতুন কোনো ব্যবসার নিয়ম না), approximate (সত্যিকারের allocation নয়)। `collection.view` না থাকলে বা কোনো active delivery-র totalAmount অনুপস্থিত থাকলে (price permission নেই) পুরো row-ই বাদ।
- **সীমাবদ্ধতা**: Order detail-এর collections query শুধু প্রথম পাতা (১০টা পর্যন্ত) আনে; ১০-এর বেশি collection reference করা order-এ due হিসাব আন্ডারকাউন্ট হতে পারে (display-এও একই সীমাবদ্ধতা আগে থেকেই ছিল)।

## ২০২৬-১১-২২ — "Last 400 days" সরিয়ে lifetime total (মালিকের অনুরোধে; jesan_api PR #22-এর সাথে)

- **backend-এর cap সরানো**: `jesan_api`-তে `reports/*`, `accounts/summary`, `accounts/ledger`, `cash-book`-এর ৪০০ দিনের `RANGE_TOO_LARGE` cap সম্পূর্ণ সরানো হয়েছে (`resolveDateRange`)। এখন যেকোনো প্রস্থের `from`/`to` চাওয়া যায়, lifetime পর্যন্ত।
- **Sales/Collections/Expenses "Total" KPI কার্ড**: `sales/shared.tsx` ও `expenses/shared.tsx`-এ `MAX_REPORT_RANGE_DAYS = 399` সরিয়ে একটা স্থির `LIFETIME_FROM = '2000-01-01'` anchor বসানো হয়েছে (`ranges.total.from`) — এখন থেকে এই কার্ডগুলো সত্যিকারের lifetime total দেখায়, ৩৯৯-দিনের approximation নয়। "Last 400 days."/"শেষ ৪০০ দিন।" নোট (তিন জায়গায়) আর দেখানো হচ্ছে না — এগুলো আর সত্যি নয় বলে বাদ দেওয়া হয়েছে, বদলানো হয়নি।
- **Accounts Ledger ও Cash Book**: ইউজার-নির্বাচিত `from`/`to`-তে আর `RANGE_TOO_LARGE` আসে না (ব্যাকএন্ড cap সরানোয়), তাই ledger-table.tsx-এর সেই dead error branch আর `rangeError` অনুবাদ-key সরানো হয়েছে। দুই পেজেই (`accounts-view.tsx`, `cash-book-view.tsx`) একটা নতুন "All time" shortcut বাটন যোগ হয়েছে, যা `from`-কে একই `LIFETIME_FROM` আর `to`-কে আজকের তারিখে সেট করে — নইলে lifetime দেখতে ইউজারকে হাতে ২৫+ বছরের পুরনো তারিখ বসাতে হতো।
- **`RANGE_TOO_LARGE` dead code**: `src/core/api/error-codes.ts` আর দুই অনুবাদ ফাইলের `apiErrors.RANGE_TOO_LARGE` entry সরানো হয়েছে — backend আর কখনো এই code পাঠাবে না।
- এই দুই সিদ্ধান্ত (৩৯৯-দিনের approximation, ও `RANGE_TOO_LARGE` cap) আগের এন্ট্রিতে (২০২৬-১১-২১, Sales KPI) নথিভুক্ত ছিল — এটা সেই সিদ্ধান্তগুলো বাতিল করে।
- `sales/api.ts`-এর `ORDER_REFRESH`/`DELIVERY_REFRESH`-এ `reportsSales` entity যোগ করা হয়েছে (Expenses-এর `reportsExpenses` ফিক্সের precedent), যাতে ডেলিভারি/অর্ডার create-correct-void-এর পর "Sales" কার্ডগুলো stale না থাকে।

## ২০২৬-১১-২২ — Sales পেজের ৭টা KPI কার্ড দুই সারিতে সাজানো + Customer বাটন New order-এর পাশে (মালিকের অনুরোধে)

- **KPI কার্ড লেআউট**: `SalesSummaryCards`-এর আগের একক `sm:grid-cols-2 lg:grid-cols-4` grid-টা দুইটা আলাদা সারিতে ভাগ করা হয়েছে: উপরে Today's/This Month's/Total Sales (৩-কলাম, মাঝেরটা স্বাভাবিকভাবেই মাঝে বসে), নিচে Total/This Month's Orders ও Total/This Month's Deliveries (৪-কলাম)। প্রতিটা group-এর আলাদা permission-gating (403-এ লুকানো, অন্য error-এ `LoadError`) আগের মতোই আছে, শুধু JSX দুই সারিতে ভাগ হয়েছে। `SalesSummaryCardsSkeleton`-ও মিলিয়ে ৩+৪ সারিতে ভাগ করা হয়েছে।
- **Customer বাটন**: Orders পেজে (`orders-list.tsx`) আগে পুরো-প্রস্থের আলাদা সারিতে ছিল (`CustomerFilter`); এখন Collections পেজের (`collections-list.tsx`) প্যাটার্ন অনুসরণ করে `CustomerFilterTrigger`/`CustomerFilterPanel` আলাদা করে filter-এর সারিতে বসানো হয়েছে — তাই এখন date/status filter আর "New order" বাটনের সাথে একই লাইনে থাকে, প্যানেল আগের জায়গাতেই নিচে খোলে।
- **"Last 400 days" টেক্সট**: কোডে আর নেই (আগের এন্ট্রি, commit cad847e/PR #31-এ আগেই সরানো হয়েছে) — মালিক কনফার্ম করেছেন এটা আর কোথাও দেখা যাচ্ছে না।

## ২০২৬-১১-২২ — Sales KPI কার্ড center-align + Deliveries পেজেও Customer বাটন filter-এর সারিতে (মালিকের অনুরোধে, PR #32-এর follow-up)

- **KPI কার্ড center-align**: `summary-cards.tsx`-এর local `Card` component-এর wrapping `<div>`-এ `text-center` যোগ করা হয়েছে, যাতে label ও value প্রতিটা কলামের মাঝে বসে (আগে বাম দিকে align ছিল)। **স্কোপ ইচ্ছাকৃতভাবে শুধু Sales KPI কার্ডে সীমাবদ্ধ** — একই dt/dd প্যাটার্ন Collections/Expenses/Accounts/Customer ledger/Commission-এও আছে (কোনো shared component নেই, প্রতিটা আলাদা আলাদা inline markup), কিন্তু মালিক নিশ্চিত করেছেন এই রাউন্ডে শুধু Sales-এই লাগবে।
- **Deliveries পেজেও Customer বাটন filter-এর সারিতে**: `deliveries-list.tsx`-ই ছিল শেষ পেজ যেটা পুরোনো একক `CustomerFilter` কম্পোনেন্ট (পুরো-প্রস্থের আলাদা সারি) ব্যবহার করছিল। এখন Orders/Collections-এর মতোই `CustomerFilterTrigger`/`CustomerFilterPanel` আলাদা করে from/to/status filter-এর সারিতে বসানো হয়েছে। যেহেতু আর কোনো consumer নেই, পুরোনো `CustomerFilter` কম্পোনেন্ট `shared.tsx` থেকে সম্পূর্ণ সরিয়ে ফেলা হয়েছে (dead code)।
- **Customer dropdown ১০০+ গ্রাহকে কী হবে (মালিকের প্রশ্ন, কোনো কোড বদল লাগেনি)**: `useCustomers` আগে থেকেই server-paginated (`GET /customers` একটা `Page<Customer>` দেয়), আর `CustomerPicker`-এ ৩০০ms debounce করা search box + `max-h-64 overflow-y-auto` scrollable list আছে — তাই গ্রাহক ১০০/২০০+ হলেও dropdown একসাথে সব দেখায় না, প্রতিবার শুধু এক পাতা (search-filtered) আনে। এটা ইতিমধ্যে ঠিক ছিল, নতুন কিছু বানাতে হয়নি।

## ২০২৬-১১-২২ — Purchases KPI কার্ড (৫টা) + Product ফিল্টার বাটন filter-এর সারিতে

- **ব্যাকএন্ড গ্যাপ পাওয়া গিয়েছিল**: `GET purchases` শুধু পাতাভাগ করা তালিকা আর row-সংখ্যা (`total`) দেয়, যোগফল নয়। `jesan_api`-তে `GET b/:businessSlug/purchases/summary?from=&to=` যোগ করা হয়েছে (PR #23)। `reports/*`-এ নয় — `reports/*`-এর কোনো endpoint কখনো কেনা-দাম বহন করে না (ডকুমেন্টেড invariant), তাই `purchases` controller-এ নিজের অনুমতি-মডেল পুনর্ব্যবহার করা হয়েছে: `purchase.view` দিয়ে endpoint, `totalAmount` `product.cost.view`-এ field-gated।
- **৫টা KPI কার্ড** (Total Purchase Amount, Total Quantity, Today's/This Month's/This Year's Purchases) `purchases/summary-cards.tsx`-এ, `ExpensesSummaryCards`-এর প্যাটার্নে (চারটা ফিক্সড তারিখ-রেঞ্জ, এখানে পাঁচ নম্বর `thisYear` নতুন)। পার্থক্য: Expenses-এ পুরো কার্ড 403-এ লুকায়, কিন্তু এখানে amount নিজেই আলাদাভাবে gated (`product.cost.view`) — তাই শুধু সেই একটা সংখ্যা অনুপস্থিত থাকে, পুরো কার্ড নয় (quantity/count সবসময় দেখা যায়)।
- **Product ফিল্টার বাটন** আগে আলাদা সারিতে ছিল, এখন From/To/Supplier/Status-এর সাথে একই `flex` সারিতে, লেবেলসহ (অন্য ফিল্টারগুলোর মতোই `items-end` সারিবদ্ধ)।
- মোট ৪টা আলাদা `purchases/summary` query (total/today/thisMonth/thisYear) — কেনা তৈরি/সংশোধন/বাতিলের পর `purchasesSummary` entity-ও `PURCHASE_REFRESH`-এ যোগ করা হয়েছে যাতে কার্ড রিফ্রেশ হয়।

## ২০২৬-১১-২২ — KPI কার্ডের গ্রুপিং hook-গুলো `useQueries`-এ, 60s staleTime

- **`useQueries`-এ রূপান্তর**: `usePurchasesSummary`, `useSalesSummaryAmounts`, `useOrderCounts`, `useDeliveryCounts`, `useCollectionsSummaryAmounts`, `useExpensesSummary` — প্রতিটা আগে N-টা সাইবলিং `useQuery` কল করত (React নিজেই parallel fire করে), এখন একটা `useQueries({ queries: [...] })` কলে একত্র। মালিকের সরাসরি অনুরোধ অনুযায়ী `useQueries` ব্যবহার করা হয়েছে, যদিও network-এ এটা literal waterfall ছিল না। Return shape (named object: `{ total, today, ... }`) অপরিবর্তিত রাখা হয়েছে যাতে component-গুলো বদলাতে না হয়।
- **`queryKey` অপরিবর্তিত**: প্রতিটা entry-র `queryKey` আগের মতোই (`dealershipKeys.list(businessId, '<entity>', query)`), কারণ `*_REFRESH` constant-গুলো এটার সাথে মিলিয়ে invalidate করে।
- **নতুন factory function**: `reports/api.ts`-এ `salesReportQuery`/`collectionsReportQuery`/`expensesReportQuery` (এক্সপোর্টেড), `sales/api.ts`-এ local `ordersQuery`/`deliveriesQuery` — আগের single-window hook (`useSalesReport` ইত্যাদি) আর `useQueries`-এর ভেতরের entry দুটোই একই query-options object পুনর্ব্যবহার করে।
- **staleTime 60s**: শুধু KPI-card-facing query-গুলোতে (`reports/sales`, `reports/collections`, `reports/expenses`, `purchases/summary`, `reports/daily-summary`, আর `useOrderCounts`/`useDeliveryCounts`-এর `orders`/`deliveries` entry — এগুলোর জন্য আলাদা local factory, কারণ `useOrders`/`useDeliveries` list page-এও ব্যবহার হয়, সেখানে default 30s-ই রাখা হয়েছে)। `useDailySummary`-তে আগে `staleTime`/`placeholderData` কোনোটাই ছিল না, এখন দুটোই যোগ হয়েছে (`accounts/api.ts`-এর `useAccountsSummary`-র মতোই)।

## ২০২৬-১১-২৩ — Dashboard redesign: ৮টা KPI section, বিদ্যমান summary-cards পুনর্ব্যবহার করে (নতুন backend endpoint লাগেনি)

- **কোনো নতুন backend endpoint লাগেনি**: প্ল্যান-পর্বে ধরে নেওয়া হয়েছিল Accounts-এ আলাদা "Total Income"/"Total Expense" ফিল্ড লাগবে, কিন্তু `accounts/summary`-র আসল schema-তে (`accounts/types.ts`) শুধু `totalIn`/`totalOut`/`net`/`totalDue`/`totalAdvance` আছে — আর বিদ্যমান i18n key (`accounts.summary.totalIn` = "Total income", `totalOut` = "Total expense") নিশ্চিত করে এগুলো একই জিনিস, আলাদা ফিল্ড নয়। তাই মালিকের চাওয়া ৭টার বদলে ৫টা মেট্রিক দেখানো হয়েছে।
- **`totalDue`/`totalAdvance` per-period দেখানো হয়নি**: docs/API.md স্পষ্ট করে বলে এই দুটো date-range independent (সারাক্ষণিক), তাই Accounts section-এ Total/Today/This Month প্রতিটার জন্য আলাদা না দেখিয়ে একবারই দেখানো হয়েছে — নকল/বিভ্রান্তিকর সংখ্যা এড়াতে।
- **Sales, Purchases, Collections, Expenses section বিদ্যমান `*SummaryCards` কম্পোনেন্ট পুনর্ব্যবহার করে** (`sales/summary-cards.tsx`, `purchases/summary-cards.tsx`, `expenses/summary-cards.tsx`, `sales/collections/collection-summary-cards.tsx`) — নতুন কার্ড markup লেখা হয়নি, permission/403/skeleton/error হ্যান্ডলিং সেই এক জায়গাতেই থাকে। Dashboard-এর wrapper section নিজেও একই cached query আবার call করে (React Query dedupe করে, নতুন network call হয় না) যাতে 403-এ শুধু ভেতরের কার্ড না, section heading-টাও লুকায়।
- **Pending delivery amount বাদ দেওয়া হয়েছে**: "pending delivery count ও amount" চাওয়া হয়েছিল, কিন্তু backend-এ কোনো aggregate endpoint নেই। Count ঠিকভাবে পাওয়া যায় (`GET orders?status=open`-এর `Page.total`), কিন্তু amount client-side pagination দিয়ে যোগ করলে ১০-এর বেশি pending order থাকলে ভুল হবে — তাই amount বাদ দেওয়া হয়েছে, ভুল সংখ্যা দেখানোর চেয়ে। Backend-এ aggregate যোগ হলে এখানে যোগ করা হবে।
- **Commission section `useCan('commission.view')` দিয়ে gated** (মালিকের সরাসরি নির্দেশ অনুযায়ী), বাকি সব section API response-এর 403 দিয়ে gated — কারণ `commission.view` ইতিমধ্যে owner-only (`permissions.ts`/docs/API.md), তাই এটাই আসল owner-gate।
- **Net** owner-only করা হয়নি: `accounts/summary`-তে `net` আর `totalIn`/`totalOut`-এর মতোই `ledger.view`-এ পাওয়া যায় (কোনো `profit.view` gating নেই ডকুমেন্টে) — তাই Net manager-ও দেখেন, শুধু owner না। `profit.view` পারমিশন ডকুমেন্টে আছে কিন্তু কোনো endpoint এখনো সেটা ব্যবহার করে না।
- **Customers/Stock section** বিদ্যমান `useCustomers`/`useProducts` (page=1) দিয়ে, `.total` থেকে সংখ্যা — আলাদা "count" endpoint বা wrapper hook লাগেনি, একই query key ব্যবহারের ফলে cache invalidation স্বয়ংক্রিয়ভাবে ঠিক থাকে।

## ২০২৬-১১-২৩ — Dashboard v2: horizontal KPI card, নতুন রঙ শুধু dashboard-scoped token (মালিকের ৩য় round নির্দেশ অনুযায়ী)

আগের dashboard redesign (৮টা section) মালিকের পছন্দ হয়নি — নতুন reference screenshot অনুযায়ী ৩২টা horizontal KPI card (icon বাঁয়ে, label/amount/trend ডানে), Revenue Overview chart, Top 5 Customers, Sales Summary donut বানানো হচ্ছে। সাথে আগের সংস্করণের একটা আসল বাগও ঠিক হচ্ছে: Total Income, Total Partial Expenses, This Month's Collection, Total Customers ইত্যাদি কোডে সরাসরি `'N/A'` হার্ডকোড ছিল যদিও backend-এ ডেটা ছিল।

- **নতুন রঙ-প্যালেট `src/core/theme/tokens.css`-এর `:root`/`[data-theme]`-এ নয়, `.dash-scope` ক্লাস-এ স্কোপ করা হয়েছে** (dashboard page-এর wrapper div-এ বসবে) — মালিক স্পষ্ট বলেছেন reference-এর 'Main' palette (page bg #F5F7FF, primary text #101B46 ইত্যাদি) পুরো অ্যাপে (products/customers/settings) প্রয়োগ হবে না, শুধু dashboard-এ। এভাবে বিদ্যমান `--bg`/`--fg`/`--fg-muted`/`--focus`/`--success`/`--danger`/`--border` অপরিবর্তিত থাকে, বাকি সব পেজ আগের মতোই দেখায়।
- নতুন CSS ফাইল/import mechanism তৈরি না করে বিদ্যমান `tokens.css`-এই যোগ হয়েছে (ইতিমধ্যে `globals.css`-এ `@import` করা আছে), যাতে module-level CSS import-এর নতুন প্যাটার্ন (এই কোডবেসে এখনো নেই) চালু করতে না হয়।
- **Dark-mode variant মালিক দেননি** (reference শুধু light-mode screenshot) — প্রতিটা hue-র dark সংস্করণ নিজে বানানো হয়েছে: blue/green icon ও primary/success অ্যাক্সেন্ট বিদ্যমান `--focus`/`--success` dark মানের (#60a5fa/#4ade80) সাথে মিলিয়ে পুনর্ব্যবহার করা হয়েছে (consistency), বাকি hue (purple/orange/pink/aqua)-র জন্য সমতুল্য উজ্জ্বল শেড এবং প্রতিটা card-এর গাঢ়, hue-টিন্টেড dark ব্যাকগ্রাউন্ড ও বর্ডার বানানো হয়েছে। `contrast.test.ts` শুধু `:root`/`[data-theme]` পার্স করে, তাই `.dash-scope` কভার করে না — contrast নিজে হাতে formula দিয়ে যাচাই করা হয়েছে: light/dark দুই মোডেই primary ও muted টেক্সট সব pastel card-এ ≥ 12.7:1 (৪.৫:১ অনেক বেশি), icon badge-এর white glyph সব hue-তে ≥ 3.3:1 (non-text ৩:১ threshold) **শুধু orange বাদে** (২.১৫:১, fail) — তাই orange icon badge-এ সাদার বদলে dark navy (`--dash-fg`) glyph ব্যবহার করা হয়েছে (৭.৭২:১), বাকি ৫টায় সাদা।
- Icon badge সবসময় solid hue ব্যাকগ্রাউন্ড + সাদা (বা orange-এ navy) glyph — card-এর pastel ব্যাকগ্রাউন্ড থেকে আলাদা টোকেন (`--dash-{hue}-icon-bg` বনাম `--dash-{hue}-card-bg`), বিদ্যমান সাইটের "solid bg + contrasting fg" icon-container কনভেনশন (যেমন `business-card.tsx`) অনুসরণ করে।

## ২০২৬-১১-২৩ — Revenue Overview chart: daily view সর্বোচ্চ ১০টা সাম্প্রতিক সক্রিয় দিন, বছরের view মাসভিত্তিক

`reports/sales`/`reports/collections`-এর `groupBy=date` server-side ১০ সারি/পাতায় paginate করে (`PAGE_SIZE=10`, `jesan_api`-এর ধ্রুবক)। This Month/Last Month view-এ তাই চার্টে শুধু সেই মাসের সাম্প্রতিক সর্বোচ্চ ১০টা _সক্রিয়_ দিন দেখানো হয় (একাধিক পাতা টেনে আনা হয়নি — performance checklist-এর "লুপে query নয়" নীতির বিপরীত হতো, আর ৩১ দিনের প্রতিটার জন্য আলাদা call করাও অতিরিক্ত); উপরের KPI card-এর "This Month's Sales" সবসময় সম্পূর্ণ মাসের আসল যোগফল (`totalAmount`, pagination-নিরপেক্ষ), চার্ট শুধু ভিজ্যুয়াল ট্রেন্ডের sample। This Year view দৈনিক নয়, **প্রতি মাসের জন্য একটা করে data point** — জানুয়ারি থেকে চলতি মাস পর্যন্ত প্রতিটা মাসের জন্য আলাদা `from`/`to` দিয়ে (groupBy ছাড়াই, তাই `totalAmount` সম্পূর্ণ মাসের আসল যোগফল) সমান্তরাল (`useQueries`) call — সর্বোচ্চ ১২টা call/metric, bounded ও সঠিক, কোনো সিকোয়েন্সিয়াল await নেই।

## ২০২৬-১১-২৩ — Dashboard v3: ৩২টা KPI card থেকে ৭টায় সংক্ষিপ্ত, heading সরানো (মালিকের নির্দেশ অনুযায়ী)

মালিক একটা চূড়ান্ত reference screenshot দিয়ে dashboard আরো সংক্ষিপ্ত করতে বলেছেন: ঠিক ৮টা (পরে ৭টায় নেমে আসা, নিচে দেখুন) মূল KPI card, 4-per-row, top nav-এর ঠিক পরেই শুরু — কোনো বড় "Dashboard"/ব্যবসার নাম heading ছাড়া।

- **Target Achievement card বাদ দেওয়া হয়েছে** (মালিকের অনুমোদনক্রমে): backend-এ কোনো সামগ্রিক sales-target concept নেই (শুধু commission scheme-এর bonus threshold `targetQty` আছে, যা সম্পূর্ণ আলাদা জিনিস)। তাই চূড়ান্ত card সংখ্যা ৮ নয়, **৭**। ভবিষ্যতে owner যদি মাসিক sales target সেট করার সুবিধা চান, backend-এ নতুন concept/endpoint লাগবে।
- **"Net Profit" card Accounts-এর বিদ্যমান `net` ফিল্ড (income − expense, cash-basis) পুনর্ব্যবহার করে**, নতুন নামে (মালিকের অনুমোদনক্রমে) — এটা প্রকৃত cost-based লাভ (COGS বাদ দেওয়া) নয়; docs/API.md অনুযায়ী `reports.finance.view`/`summary.finance.view` লাভের ভবিষ্যৎ ধাপের জন্য আগে থেকে ঘোষিত, কিন্তু এখনো কোনো endpoint নেই।
- **"Cash & Bank" card শুধু cash-book-এর closing balance দেখায়** (মালিকের অনুমোদনক্রমে) — সিস্টেমে আলাদা ব্যাংক-অ্যাকাউন্ট ব্যালেন্স ট্র্যাক করার কোনো ব্যবস্থা নেই, তাই লেবেল "Cash & Bank" হলেও ডেটা শুধু নগদ।
- **"Commission" card-এর headline মান `totalCalculated`** (Calculated/Received/Pending তিনটার বদলে একটা, মালিকের অনুমোদনক্রমে) — reference design-এর ভূমিকার সাথে মিলিয়ে।
- **`/b/[slug]` dashboard route থেকে `<PageHeader title={business name} />` সরানো হয়েছে** যখন `report.view` থাকে (dashboard আসলে দেখানো হয়) — dashboard content সরাসরি KPI grid দিয়ে শুরু হয়; `report.view` না থাকলে (EmptyState fallback) PageHeader আগের মতোই থাকে, কারণ সেটা dashboard নয়।
- **Purchases দাশবোর্ড card-এর জন্য `usePurchasesSummary` (৪টা query: total/today/thisMonth/thisYear) বাদ দিয়ে সরাসরি `purchaseTotalsQuery`-এর একটা `total` query ব্যবহার করা হয়েছে** — শুধু একটা মোট সংখ্যা লাগে বলে বাকি ৩টা অপ্রয়োজনীয় network call বাদ দেওয়া হয়েছে (performance checklist অনুযায়ী)।
- বাকি সব বাদ পড়া card-এর (opening balance, net cash, today/this-month income-expense-net-sales-purchase-collection, total advance, partial expenses, commission received/pending) data/hook/translation key মুছে ফেলা হয়েছে — অব্যবহৃত কোড/key না রাখতে।

## ২০২৬-১১-২৩ — Dashboard v4: ৮ম KPI card, Target & Commission Progress, Stock/Sales&Delivery/Recent Transactions panel

মালিক নতুন একটা reference screenshot দিয়েছেন যাতে ৮টা KPI card (৭টার জায়গায়), একটা "Target Achievement" card, এবং নিচে Target & Commission Progress, Stock Overview, Sales & Delivery Overview, Recent Transactions — এই ৪টা অপারেশনাল panel আছে। আগের round-এ (v3) ঠিক এই "Target Achievement" card-টাই বাদ দেওয়া হয়েছিল কারণ backend-এ কোনো sales-target concept নেই। এই round-এ মালিকের সাথে প্রশ্ন করে নিশ্চিত করা হয়েছে:

- **"Target Achievement" পুনরায় যোগ হয়নি হুবহু — এর বদলে "Commission Target Progress" নামে, purchase-ভিত্তিক** (sales-ভিত্তিক নয়): commission scheme-এর `targetQty` আসলে Akij থেকে কেনা বস্তার bonus threshold, গ্রাহকের কাছে বিক্রির সাথে সম্পর্কহীন। এই card/panel তাই `commission.view` (owner-only, Commission card-এর মতোই) দিয়ে gated, এবং চলতি মাসের কেনা বস্তা (`GET purchase-counters`) বনাম `commission-scheme.targetQty` দেখায় — `commission-entries/suggestion` ব্যবহার করা হয়নি কারণ সেটা `commission.manage` লাগে, যা `commission.view`-এর চেয়ে কড়া অনুমতি, আর এই panel শুধু `commission.view`-এ gated। সূত্র docs/API.md-এর কমিশন entry হিসাবের সাথে হুবহু মিলিয়ে: `baseAmount = achievedQty × rateBase`; `bonusAmount = max(0, achievedQty − targetQty) × bonusRate`। scheme না থাকলে "Target not configured" EmptyState, শূন্য নয়। **[বাতিল ২০২৬-১১-২৭: scheme, হিসাব, রসিদ-ফর্ম ও target progress আর নেই; নিচের "কমিশন সরল" দেখো।]**
- **নতুন `indigo` hue token** (`--dash-indigo-card-bg/-card-border/-icon-bg`, light + dark + system-dark) ৮ম card-এর জন্য যোগ হয়েছে — বিদ্যমান ৬টা hue (blue/green/purple/orange/pink/aqua) ইতিমধ্যে reference-এর repeated রঙের (green ২বার, purple/blue ২বার) সাথে মোটামুটি মেলে, কিন্তু Commission Target card-টা Total Collection (purple)-এর থেকে আলাদা দেখানোর জন্য নতুন একটা hue যথেষ্ট মনে হয়েছে, দুটো নয়।
- **Stock Overview**: কোনো per-category aggregate endpoint নেই, তাই `product-categories` থেকে OPC/PCC category খুঁজে, প্রতিটার `stock?categoryId=` সমান্তরাল (`useQueries`) call করে `currentStock` client-side যোগ করা হয়েছে — পাতা একাধিক হলে বাকি পাতাও সমান্তরাল call-এ (loop-এ sequential await নয়)। `stock/api.ts`-এ `stockQuery` factory বের করা হয়েছে (আগে শুধু `useStock`-এর ভেতরে ছিল) `useQueries`-এ পুনর্ব্যবহারের জন্য, বিদ্যমান `salesReportQuery`/`purchaseTotalsQuery` প্যাটার্নের মতোই।
- **Sales & Delivery Overview**: "Pending Deliveries" আলাদা stat হিসেবে দেখানো হয়নি — delivery row সবসময় সম্পন্ন ডেলিভারির ঘটনা বোঝায়, তাই এটা আসলে "Pending Orders"-এরই পুনরাবৃত্তি হতো (DECISIONS.md-এর ২০২৬-১১-২৩-এর "pending delivery amount বাদ" entry-র মতোই একই ধরনের ফাঁক)। "Completed Deliveries" এই মাসের মধ্যে সীমিত (lifetime নয়), dashboard-এর বাকি সব metric-এর "এই মাস" কনভেনশনের সাথে মিলিয়ে। "Today's Deliveries" dashboard-ব্যাপী ইতিমধ্যে আনা `daily-summary` থেকে নেওয়া হয়েছে (আলাদা network call বাড়েনি)।
- **Recent Transactions**: কোনো একক backend feed নেই যা sales+collections+purchases+expenses একসাথে দেয় — `accounts/ledger` (collection/expense/purchase/commission_receipt/manual/supplier_payment) আর `orders` (sale) দুটোর page ১ client-side merge করে তারিখ অনুযায়ী descending sort করে top ৫ দেখানো হয়েছে। এটা audit-grade ledger নয়, শুধু "সাম্প্রতিক কার্যক্রম" আন্দাজ — যদি কোনো একদিনে ১০-এর বেশি ledger entry বা order থাকে তাহলে প্রকৃত সাম্প্রতিক ৫টা page ১-এর বাইরে চলে যেতে পারে, যা গ্রহণযোগ্য সীমাবদ্ধতা হিসেবে এখানে নথিভুক্ত করা হলো। ধারাবাহিকতার জন্য `useAccountsLedger`-এ `enabled` প্যারামিটার যোগ করা হয়েছে (অন্য সব list hook-এর মতো) যাতে `ledger.view` না থাকলে client-side gate কাজ করে, শুধু 403-নির্ভর না থেকে (test-ability ও বাকি panel-গুলোর সাথে ধারাবাহিকতার জন্য)।
- **Header (search/date-filter/notification bell)** এই round-এও যোগ হয়নি — কোনো search/notification backend নেই, আর non-functional UI বসালে "mock data না দেখানো" নীতির বিপরীত হতো। মালিক আলাদাভাবে অনুমোদন না করলে ভবিষ্যতেও এড়িয়ে যাওয়া উচিত।
- **`.dash-scope` wrapper** dashboard-view.tsx-এ ভিজ্যুয়াল container (`rounded-card bg-[var(--dash-bg)] p-4 sm:p-6`) থেকে শুধু CSS-ভ্যারিয়েবল scope (`dash-scope space-y-6`)-এ বদলানো হয়েছে, যাতে dashboard content app-এর স্বাভাবিক background-এর উপর সরাসরি বসে (reference image-এর চাওয়া অনুযায়ী); `AppShell`-এর বিদ্যমান `p-4 md:p-6` padding-ই যথেষ্ট, তাই দ্বিগুণ padding হয়নি। `--dash-bg`/`--dash-surface` token মুছে ফেলা হয়নি (ভবিষ্যতে দরকার হতে পারে ভেবে), যদিও এখন পেজ-background হিসেবে আর ব্যবহৃত হয় না।
- Query key entity নতুন: `purchaseCounters`, `accountsLedger` — দুটোই `dealershipKeys` পুনর্ব্যবহার করে (নতুন `createModuleKeys` ডাকা হয়নি), বিদ্যমান প্যাটার্নের সাথে মিলিয়ে।

## ২০২৬-১১-২৩ — Dashboard v5: কম্প্যাক্ট লেআউট, Stock Overview-এর আসল bug fix, Commission ১০০%-এর বেশি

মালিক একটা স্ক্রিনশট দিয়ে জানিয়েছেন নিচের ৪টা panel (Target & Commission, Stock Overview, Sales & Delivery, Recent Transactions) অনেক বেশি উঁচু আর ফাঁকা দেখাচ্ছে, Stock Overview-এ আসলে কেনা ২০,০০৫ বস্তা OPC দেখাচ্ছে না (শুধু "—"), আর Commission Target ১০০%-এর বেশি দেখাতে পারছে না।

- **নিচের ৪টা panel ফাঁকা দেখানোর কারণ**: bottom-row grid-এর ডিফল্ট `align-items: stretch` প্রতিটা card-কে row-এর সবচেয়ে লম্বা card-এর সমান উঁচু করে দিচ্ছিল, আর ৩টা panel (Target & Commission, Stock, Sales & Delivery) ভেতরে `flex-1 justify-between` দিয়ে সেই উঁচু জায়গার ভেতর সারি ছড়িয়ে দিচ্ছিল। **ঠিক করা হয়েছে**: bottom-row grid-এ `items-start` যোগ করে + প্রতিটা panel থেকে `h-full`/`flex-1 justify-between` সরিয়ে — এখন প্রতিটা card তার নিজের কন্টেন্টের উচ্চতায় বসে, কোনো ডেটা হাইড বা ক্লিপ না করেই। পরিণতি: একই row-এর card-গুলোর নিচের প্রান্ত কিছুটা আলাদা হতে পারে — এটা মেনে নেওয়া হয়েছে ফাঁকা জায়গার বদলে।
- **Spacing প্রায় ৫০% কমানো হয়েছে**: page-root `space-y-6`→`space-y-3`, গ্রিড `gap-4`→`gap-2`, panel `p-4`→`p-3`, heading `mb-4`→`mb-2`, KPI card `min-h-[112px]`→`min-h-[88px]` + `p-4`→`p-3` + `gap-4`→`gap-3`, Recent Transactions row `py-2.5`→`py-1.5`। Font-size কোথাও ছোট করা হয়নি।
- **Stock Overview-এ OPC ২০,০০৫ বস্তা না দেখানোর আসল কারণ**: পুরনো কোড `category.nameEn.trim().toUpperCase() === 'OPC'` দিয়ে হুবহু মিলিয়ে category খুঁজত; মালিকের আসল OPC category-র নাম `"OPC / CEM-I"`, যা হুবহু "OPC"-র সাথে মেলে না, তাই lookup `undefined` হয়ে পুরো OPC stock-total query skip হয়ে যেত — এটা caching/invalidation-এর সমস্যা ছিল না (purchase mutation ঠিকই `stock` query-key invalidate করে)। **ঠিক করা হয়েছে**: এখন কোনো category-নাম hardcode নেই — `GET stock?active=true`-এর সব পাতা (সমান্তরাল `useQueries`-এ) টেনে প্রতিটা সক্রিয় পণ্যকে `unitKey` অনুযায়ী group করে প্রতি-group subtotal + সার্বিক total দেখানো হয়; ভিন্ন unit কখনো একসাথে যোগ হয় না। পণ্যসংখ্যা ৮-এর বেশি হলে `currentStock`-এর ক্রমানুসারে প্রথম ৮টা + "সব দেখুন" লিংক (স্টক পেজে) দেখানো হয় — ভেতরে আলাদা scroll bar যোগ করা হয়নি, কারণ সেটা compact-layout লক্ষ্যের বিরুদ্ধে যেত।
- **Commission Target Achievement ১০০%-এর বেশি দেখাতে পারে না সমস্যার আসল কারণ**: `commissionProgress()`-এর `achievementPct` গণনাতেই `Math.min(100, ...)` cap বসানো ছিল, শুধু progress-bar-এ না। **ঠিক করা হয়েছে**: আসল মান এখন কখনো cap হয় না (১১০%, ২৭৫% ইত্যাদি সত্যি দেখায়); progress-bar-এর **width**-এ আলাদাভাবে `Math.min(pct, 100)` বসানো হয়েছে যাতে bar overflow না করে, আর ১০০%-এর বেশি হলে একটা "লক্ষ্যমাত্রা অতিক্রান্ত" badge দেখানো হয়। `remainingQty = Math.max(target - achieved, 0)` আগে থেকেই সঠিক ছিল, বদলানো হয়নি।
- **ছোট sub-1% প্রদর্শন সিদ্ধান্ত**: `achievementPct` ০-এর বেশি কিন্তু ১%-এর কম হলে এক দশমিক ঘর দেখানো হয় (যেমন ০.২৭৫% → "0.3%"), যাতে প্রকৃত অর্জন থাকলেও "0%" দেখে ভুল বোঝার সুযোগ না থাকে; ১% বা তার বেশি হলে আগের মতোই পূর্ণসংখ্যা। KPI card আর detail panel দুটোই একই নতুন `formatAchievementPct()` হেল্পার (shared.tsx) ব্যবহার করে, কোনো আলাদা গণনা হয়নি।
- **Recent Transactions-এ Reference/Party/Date/Status কলাম বাদ**, শুধু Type + Amount রাখা হয়েছে (মালিকের নির্দেশ অনুযায়ী) — প্রতিটা ধরনের জন্য আইকন + সার্থক রঙ (sale: primary, collection/commission_receipt: সবুজ, expense: লাল, purchase/manual/supplier_payment: নিরপেক্ষ)। `docs/API.md`-এর ledger `type` enum (collection/expense/purchase/commission_receipt/manual/supplier_payment) ইতিমধ্যেই এই ধরনগুলো আলাদাভাবে দেয় — backend-এ কোনো ঘাটতি পাওয়া যায়নি।
- **Estimated Commission** (সবুজ, `--dash-success`), **Stock Overview-এর Total/Subtotal** (নীল, `--dash-primary`), **Today's Sold Bags** (সবুজ, `--dash-success`, বাকি ৩টা Sales & Delivery stat-এর থেকে আলাদা) — বিদ্যমান token, নতুন কিছু যোগ হয়নি।
- **Sales Summary donut-এর কেন্দ্রের টাকার অঙ্ক** আগে fixed `text-base` ছিল, বড় অঙ্কে (যেমন "৳১৫,৫০,০০০.০০") ring-এর বাইরে চলে যেতে পারত। ঠিক করা হয়েছে formatted string-এর length অনুযায়ী ৩-স্তরের font-size (`text-sm`/`text-xs`/`text-[10px]`) + `leading-tight` + `px-2` দিয়ে — donut-এর রঙ/radius/data অপরিবর্তিত।

## ২০২৬-১১-২৬ — Dashboard redesign (plan rev 2): রেফারেন্স ছবি মেলানো, আসল হিসাব, লেআউট

- **লাভ (Net Profit) এখনো সংখ্যা নয়**: রেফারেন্সের ৳60,450 তার নিজের সারিগুলো থেকে মেলে না (৳3,15,950 হওয়ার কথা) এবং বিক্রিত পণ্যের খরচ (COGS) সিস্টেমে নেই। প্রতি বিক্রিত বস্তার খরচের পদ্ধতি (weighted average, মালিক অনুমোদিত) ও খোলা মজুদের মূল্যায়ন অনুমোদনের অপেক্ষায়। তাই Net Profit ও Gross Profit কার্ডে "অনুমোদনের অপেক্ষায়" দেখানো হয়, কোনো আন্দাজী সংখ্যা নয়।
- **কমিশন আয়, খরচ নয়**: `commission_receipt` খাতায় "in"। Financial Summary-তে Supplier Commission Received লাভের দিকে (+), Commission Receivable আলাদা স্থিতিতে (লাভে যোগ হয় না)।
- **"এই মাস" বৃদ্ধি**: মাস-শুরু থেকে আজ বনাম গত মাসের একই সংখ্যক দিন (অসম্পূর্ণ মাস বনাম পূর্ণ মাস হলে বৃদ্ধি কম দেখাত)। "গত মাস" বনাম তার আগের পূর্ণ মাস। আজ বনাম গতকাল। "সব সময়" (All Time)-এ কোনো বৃদ্ধি দেখানো হয় না; ভিত্তি শূন্য হলে "—", কখনো 0% নয়।
- **KPI নেভিগেশন**: বিক্রয় (Total Sales) কার্ড `/sales`-এ যায়, যেখানে তালিকা অর্ডারের তারিখে সাজানো; কার্ডের মান ডেলিভারির তারিখে। দুটো একই সংখ্যা নাও হতে পারে — এই পার্থক্য খোলা রইল, মালিকের সিদ্ধান্ত চাই।
- **কমিশন চার্ট**: পাওয়া কমিশন এই বছর বনাম গত বছর (মাসভিত্তিক)। হিসাব হওয়া কমিশন শুধু বছরের মোটে; দুটো কখনো মেশানো হয় না।
- **নগদ অবস্থান খাতা থেকে**: নগদ = `cashMethodKeys`, বাকি সব পদ্ধতি = ব্যাংক; পদ্ধতিহীন সারি (যেমন কমিশন রসিদ) আলাদা, নগদ বা ব্যাংকে যোগ হয় না। `cash-book` endpoint অপরিবর্তিত।
- **টোকেন (রঙ)**: চারটা KPI পরিবার ব্রিফ অনুযায়ী। ব্যতিক্রম: কমলা accent `#C2410C` (ব্রিফের `#EA580C` আইকন ডিস্কে ২.৮৫:১, ৩:১ প্রয়োজন); সবুজ/লাল লেখা `#047857` / `#B91C1C` (ছোট লেখায় ৪.৫:১ নিশ্চিত করতে); ভরাট বাটনের জন্য আলাদা `--dash-primary-fill`। সব জোড়া `dash-contrast.test.ts`-এ যাচাই।
- **লেআউট**: ল্যাপটপ ও ডেস্কটপ (১০২৪×৭৬৮ থেকে ১৯২০×১০৮০, ১২৮০×৭২০ সহ) পেজ স্ক্রল করে না। সীমিত উচ্চতায় নিচের প্যানেলগুলো নিজের ভেতরে স্ক্রল করে (পড়ার যোগ্যতা রাখতে)। ট্যাবলেট ও মোবাইলে উল্লম্ব স্ক্রল, কোনো অনুভূমিক স্ক্রল নয়। সাইডবারের মেনু সীমিত উচ্চতায় নিজে স্ক্রল করে (শেয়ার্ড কম্পোনেন্ট, সব পেজে একই)।
- **পরীক্ষা**: স্থানীয় PostgreSQL 16 (CI-তে 18) দিয়ে backend e2e; Chromium দিয়ে Playwright e2e সব পাস।
- **নতুন backend endpoint (শুধু পড়া, স্কিমা অপরিবর্তিত)**: `GET dashboard/cashbook`, `GET dashboard/monthly-series`, `GET dashboard/commission-series`। বিদ্যমান অনুমতি ব্যবহার; কেনার টাকা `product.cost.view`-তে, কমিশন owner-only।
- **বাকি (অনুমোদনের পর)**: COGS/weighted average, খোলা মজুদের মূল্যায়ন (কোনো আসল রেকর্ড বদলানো হয়নি), purchase-related খরচের চিহ্ন, supplier/expense payable (সিস্টেমে নেই, "ট্র্যাক হয় না")।

## ২০২৬-১১-২৭ — ড্যাশবোর্ড রেফারেন্স ছবির সাথে মেলানো, আসল নিট লাভ

মালিক আগের রাউন্ড (rev 2) প্রত্যাখ্যান করেছিলেন: ডিজাইন রেফারেন্সের মতো নয়, Financial Summary অনেক জটিল, Net Profit অসম্পূর্ণ, KPI কার্ডের পিরিয়ড ড্রপডাউন এত বড় যে মান-ই দেখা যায় না। backend-এ moving weighted average cost engine বানানোর পর এবার ড্যাশবোর্ড পুরোপুরি পুনর্নির্মাণ।

- **KPI কার্ডের period selector**: dropdown-এর বদলে ছোট তিনটা pill (This Month / Last Month / All Time, বা Today / Yesterday / All Time) — রেফারেন্সের মতো ~২৬px উঁচু দেখায়, কিন্তু `before:-inset-y-2` দিয়ে ছদ্মাবরণ হিট-এরিয়া ৪০px রাখা হয়েছে (CLAUDE.md-এর বাটন-উচ্চতার নিয়ম মানতে)। প্রতিটা কার্ডের নিজের pill, সেকশন-ব্যাপী কোনো বাল্ক কন্ট্রোল নেই — সেটাই আগের রাউন্ডে কার্ডের মান ছোট করে দিচ্ছিল।
- **একই সাদা প্যানেলে This Month ও Today দুই সারি** — রেফারেন্সের লেআউট।
- **Key Information** (নতুন প্যানেল): মোট কমিশন (এই বছর), মাসিক কমিশন (এই মাস), মোট বাকি — কমিশন owner-only (`commission.view`), সেটা না থাকলে শুধু বাকি দেখায়।
- **Cash Flow Snapshot** (নতুন, `cashbook-panel.tsx`-এর জায়গায়): হাতে নগদ (ক্যাশ+ব্যাংক) আর গ্রাহকের বাকি — দুটোই আলাদা, কখনো যোগ করা হয় না।
- **Financial Summary পুনর্লিখন**: এখন ঠিক চারটা সারি যোগফলে যায় — Total Sales (+), Purchase Cost of Sales (−, নতুন backend endpoint-এর `cogs`), Partial Expense (−), Commission (+) — আর ডান পাশে সবুজ Net Profit কার্ড, backend-এর হিসাব করা আসল সংখ্যা (আর কোনো "অনুমোদনের অপেক্ষায়" নেই)। Collection ও Due নিচে আলাদা বিভাজকের পর, কোনো +/− চিহ্ন ছাড়া, যাতে ভুলেও সূত্রের অংশ মনে না হয়। `uncostedQuantityDelivered` শূন্যের বেশি হলে লাভের পাশে সতর্কতা।
- **Monthly / Daily Summary**: চলতি মাস আর আজ, দুটোই সবসময় দেখানো থাকে; pill শুধু কোনটা উপরে দেখাবে তা বাছে (রেফারেন্সের মতোই দুটোই থাকে)।
- **`formatMoneyRounded`**: হেডলাইন অঙ্কের জন্য নতুন ফরম্যাটার (দশমিক ছাড়া, যেমন ৳ ৩,২৫,৭৫০) — রেফারেন্স ছবির মতো। `formatMoney` (দুই দশমিক, হিসাবের জন্য) অন্য সব পাতায় অপরিবর্তিত।
- **নতুন টোকেন**: `--dash-danger-soft`, `--dash-warning` (হালকা ও গাঢ় দুই থিমে), `dash-contrast.test.ts`-এ নতুন জোড়া যাচাই।
- **সরানো হয়েছে**: `cashbook-panel.tsx`, `period-select.tsx` (dropdown), `period-sources.ts`, `summary-rows.tsx` — নতুন ডিজাইনে আর লাগে না।
- **ছোট বিচ্যুতি, কারণসহ**: রেফারেন্সের "pcs"-এর বদলে আসল একক (Bag/বস্তা) — CLAUDE.md হার্ডকোড এককের নাম নিষেধ করে। কমিশন চার্টের লেজেন্ড "This Year"/"Last Year", রেফারেন্সের "This Month"/"Last Month" নয় — বারো মাসের অক্ষে সেটা ভুল হতো। ড্যাশবোর্ডের হেডারে আলাদা ইউজার-চিপ নেই — টপবারেই একবার ইউজার দেখানো আছে, দুইবার দেখানো ভুল হতো।
- **যাচাই**: `format:check`, `lint`, `type-check`, `test` (৪৮২টা, নতুন ৪টা cost/profit-সংক্রান্ত সহ), `build`, `test:e2e` (৩২টা) — সব সবুজ। প্রোডাকশন বিল্ডে ১০২৪×৭৬৮ থেকে ১৯২০×১০৮০ পর্যন্ত কোনো page scroll বা অনুভূমিক scroll নেই; ট্যাবলেট ও মোবাইলে শুধু উল্লম্ব scroll।

## কমিশন সরল: "পাওয়া টাকা + কারণ" (২০২৬-১১-২৭, ক্লায়েন্টের চাওয়ায়)

- **বাতিল**: কমিশন scheme (rateBase/targetQty/bonusRate), target, সার্ভার-হিসাব, "হিসাব করা/বাকি", আলাদা receipts, রসিদ-ভাউচার, কেনার পরিমাণের পরামর্শ ও বিস্তারিত পাতা। আগের কমিশন-সংক্রান্ত লাইনগুলো (Step 7, dashboard v3/v4/v5) এই সিদ্ধান্তে বদলে গেছে।
- **এখন**: মালিক শুধু লেখেন কত টাকা পেলেন, কবে, কী কারণে (বাধ্যতামূলক মুক্ত লেখা, ≤৫০০ অক্ষর)। তালিকা `receivedDate` অনুযায়ী, ১০ সারি; বছরের "মোট প্রাপ্ত" ও সংখ্যা। কারণ নির্দিষ্ট তালিকা নয়, কারণ ক্লায়েন্ট নিজে ৪–৫টা কারণ লেখেন।
- **নিট মুনাফায় যোগ**: ব্রাউজারে কোনো হিসাব নেই; backend `finance-summary.commissionReceived` (`receivedDate`-এর মাসে) নিট মুনাফায় যোগ করে। সেভের পর `commissionEntries`, `commissionSummary`, `dashboardFinance`, `dashboardCommission` রিফ্রেশ।
- **ছোট সিদ্ধান্ত**: সারিতে `RowActions` মেনুর বদলে সরাসরি "সংশোধন" বাটন (মেনুর অন্য কাজ নেই: মোছা/নিষ্ক্রিয় নেই), অনুমতি না থাকলে বাটনই নেই; বিস্তারিত পাতা নেই কারণ সব ঘর তালিকাতেই দেখা যায়। `purchase-counters` frontend আর ডাকে না (backend-এ endpoint রয়ে গেছে)। `useDefaultUnit` dashboard ব্যবহার করে বলে `commission/shared.tsx`-এ রইল।
- **ত্রুটি**: `COMMISSION_SCHEME_NOT_SET`, `COMMISSION_RECEIPT_NOT_FOUND`, `COMMISSION_DATE_RANGE_INVALID`, `RATE_BASE_TOO_SMALL`, `TARGET_QTY_TOO_SMALL`-এর বার্তা সরানো হয়েছে।
- **কমিশন পাতার KPI কার্ড (২০২৬-১১-২৭)**: দুটো কার্ড: "বার্ষিক মোট কমিশন" (`commission-summary?year=`) ও "মাসিক মোট কমিশন" (`dashboard/commission-series?year=`-এর নির্বাচিত মাস; আলাদা month-filter API নেই, মাস না থাকলে ৳০)। প্রতিটায় নিজের dropdown (বছর `?year=`, মাস `?month=`, ডিফল্ট চলতি মাস; অন্য বছরে ডিসেম্বর)। রঙ dashboard-এর `.dash-scope` hue টোকেন (`HUE` ম্যাপ `kpi-tile.tsx` থেকে), নতুন টোকেন নেই। আগের ‹ › বছর-বাটন সরানো হয়েছে।
- ড্যাশবোর্ডের "This Month" সারির KPI কার্ডে This Month/Last Month বাটনের বদলে কমিশনের মতো মাস ও বছরের dropdown (উপরে ডানে), "All Time" নিচে ডানে; "Today" সারি অপরিবর্তিত। পরে dropdown দুটি ছোট pill হয়ে "All Time"-এর পাশে নিচে ডানে (উপরের শিরোনাম খালি)।
- KPI কার্ডের মাস/বছর dropdown তিনটিই "All Time"-এর অনির্বাচিত pill-এর হুবহু রঙে (glass blur নয়, CLAUDE.md অনুযায়ী); বছর দুই অঙ্কে (২৬); তিনটি মোবাইলেও এক লাইনে।
- ড্যাশবোর্ড: Welcome লেখা ও ইমোজি বাদ (স্ক্রিন-রিডারের জন্য লুকানো h1 "Dashboard"); সব ফিল্টার (KPI কার্ড, চার্ট, Financial/Monthly-Daily Summary) একই pastel pill/dropdown; মোবাইলে চার্টের উচ্চতা স্থির; চার্টে Collection/Sales/Purchase তিনটিই (`product.cost.view` থাকলে)।
- ড্যাশবোর্ডের গতি: KPI কার্ড এখন `GET dashboard/kpis` (এক সারি = ১ কল, আগে ১২টা রিপোর্ট কল); চার্ট দুটো `next/dynamic` (recharts পরে লোড); প্রথম পেইন্টের কোয়েরি সার্ভারে prefetch (সর্বোচ্চ ১ সেকেন্ড অপেক্ষা, না এলে ব্রাউজার আনে, ব্যর্থ হলে পেজ ভাঙে না); ডেলিভারি/আদায়/কেনা/খরচ সেভের পর ড্যাশবোর্ডের সংশ্লিষ্ট key invalidate। প্রথম লোডে ব্রাউজারের API কল ~২২ থেকে ২ (mock-এ মাপা)।
- Primary রঙ: দুই থিমেই pastel নীল-ধূসর (light `#dbe3f4`/লেখা `#101b46`, dark `#2b3556`/`#eef2ff`); glass-অনুভূতি gradient + পাতলা ring + inset highlight দিয়ে, backdrop blur ছাড়া (বাটন টেবিল/তালিকার উপর বসে, CLAUDE.md-র blur নিয়ম অক্ষুণ্ণ)।
- তারিখ-মাস pill ও অনুমোদনের ঘণ্টা (bell) ড্যাশবোর্ড হেডার থেকে সরে topbar-এ (তারিখ → bell → প্রোফাইল); bell ব্যবসার ভেতরে `usePendingCount` ব্যবহার করে (সাইডবার ব্যাজের মতোই CLAUDE.md-র নথিভুক্ত ব্যতিক্রম, ৬০ সেকেন্ড, লুকানো ট্যাবে বন্ধ)। `main`-এর padding অর্ধেক (`p-2 md:p-3`); ড্যাশবোর্ডের উচ্চতা `100dvh-5.5rem`।

## ২০২৬-১১-২৭ — ড্যাশবোর্ডের মাস/বছরের ড্রপডাউন ও খরচের সতর্কতা

- **ড্রপডাউন কাজ করছিল না, কারণ প্রমাণিত:** `PillSelect`-এর `<label>`-এর `::before` (৪০px ছোঁয়ার জায়গা) positioned, আর ভেতরের `<select>` ছিল না; ফলে overlay `select`-এর উপর আঁকা হয়ে ক্লিক গিলে ফেলত (label-ক্লিক শুধু focus দেয়, picker খোলে না)। সমাধান: `select`-এ `relative` এবং label-এ guarded `showPicker?.()` (try/catch; অসমর্থিত ব্রাউজারে আগের আচরণ)। পুরনো টেস্ট `selectOption` দিয়ে পরীক্ষা করত, যা hit-test এড়িয়ে যায়; তাই নতুন Playwright টেস্ট (`e2e/dashboard-dropdowns.spec.ts`) আসল পয়েন্টার-ক্লিক ও `elementFromPoint` দিয়ে যাচাই করে (en/bn × light/dark), আর পুরনো কোডে ৪টাই ব্যর্থ হয় বলে দেখা হয়েছে।
- **COGS-এর পাশে সতর্কতা:** API-র `uncostedQuantityDelivered`/`uncostedDeliveryLines` শূন্যের বেশি হলে বা বিক্রয় আছে অথচ `cogs` শূন্য হলে ক্রয়মূল্যের সারির নিচে নোট; খালি ৳0 আর যাচাই-করা ফল হিসেবে দেখানো হয় না। ব্রাউজারে কোনো টাকার হিসাব নয় (শুধু `sameMoney` তুলনা)।
- **API চুক্তি হালনাগাদ (backend-এর FIFO ব্যাচ-খরচ, `docs/API.md` হুবহু কপি):** `finance-summary`-তে নতুন ঘর (`grossProfit`, `costComplete`, `productsWithUnknownCostStock`, `purchaseQuantity`, শুরু/শেষ স্টকের পরিমাণ ও মূল্য) ও নতুন owner-only `GET inventory/batches`। ব্যাচ-রিপোর্টের UI এখন বানানো হয়নি (মালিকের নির্দেশ: আগে ব্যাকএন্ডের ডেটা ও API)। `costComplete: false` বা অজানা-খরচের লাইন থাকলে Financial Summary-র ক্রয়মূল্যের সারির নিচে সতর্কতা; ব্রাউজারে কোনো টাকার হিসাব নয়।
- **ড্যাশবোর্ডের ফিল্টার এখন নেটিভ `<select>` নয়, নিজস্ব listbox (`PillSelect`):** নেটিভ popup ব্রাউজার আঁকে, প্ল্যাটফর্মভেদে আলাদা, টেস্টে দেখা যায় না, আর পুরো-কার্ড-লিংকের ভেতর খুলতে ব্যর্থ হচ্ছিল (আগের overlay ঠিক করার পরেও মালিক "কিছু আসে না" বললেন)। এখন বাটন + portal-এ fixed-position তালিকা (`overflow` কাটতে পারে না), Esc/বাইরে ক্লিক/কীবোর্ড, প্রতিটা option ≥৪০px, solid surface (blur নয়)। Playwright আসল ক্লিকে তালিকা খোলা, option বাছা ও সঠিক `from/to`-র request দেখে (en/bn × light/dark)।
- **KPI কার্ড থেকে "গত মাস/গতকালের সঙ্গে তুলনা" বাদ (মালিকের নির্দেশ):** `dashboard/kpis` এখন শুধু নির্বাচিত সময়ের এক উইন্ডো চায় (`prevFrom/prevTo` কখনো যায় না), কার্ডে ▲▼% নেই, prefetch-ও তুলনার উইন্ডো আনে না। Financial Summary-র Net Profit-এর "vs Last Month" ও তার আলাদা request আগের মতোই থাকল (মালিক শুধু KPI কার্ড বলেছেন)। **ডিপ্লয়ের ক্রম: আগে web, পরে API** — API এখন `prevFrom` পেলে 400 `NOT_ALLOWED` দেয়।
- **Financial Summary-র খরচ-সতর্কতা বাদ (মালিকের নির্দেশ, ২০২৬-১১-২৭), আগের "COGS-এর পাশে সতর্কতা" সিদ্ধান্ত বাতিল:** ক্রয়মূল্যের সারির নিচের নোট ও Net Profit-এর নিচের "বস্তার ক্রয়মূল্য জানা নেই" লেখা আর দেখানো হয় না। API এখনো `costComplete`/`uncosted*` পাঠায় (backend অপরিবর্তিত), frontend শুধু দেখায় না।
- **KPI কার্ডের বিন্যাস:** শিরোনাম ও অঙ্ক কার্ডের ঠিক মাঝখানে (দুই পাশে সমান-চওড়া ঘর, তাই শিরোনাম সত্যিই মাঝে; মোবাইলে শিরোনাম ২ লাইন পর্যন্ত ভাঙে), নিচের ফিল্টার সারি `sm` থেকে উপরে কার্ডের পুরো চওড়ায় (মাঝে ফাঁক ≤৬px), মোবাইলে আগের ছোট সারি। ফিল্টার বাটন ও তালিকা `rounded-full` থেকে `rounded-md`। Playwright আসল মাপ মেপে এটা পরীক্ষা করে (`e2e/dashboard-kpi-layout.spec.ts`)।
- **সারাংশ কার্ডগুলো ড্যাশবোর্ডের KPI ডিজাইনে (মালিকের নির্দেশ, ২০২৬-১১-২৭):** ড্যাশবোর্ডের KPI সারি মোবাইলে ১ কার্ড/লাইন (`grid-cols-1 sm:grid-cols-2 xl:grid-cols-4`)। সব পেজের সারাংশ কার্ড (Sales, Collections, Purchases, Expenses, Accounts, Cash Book, Customer Ledger) সাদা `<dl>` থেকে রঙিন `SummaryTile`-এ (`dash-scope` টোকেন, আইকন ডিস্ক, hue রঙ)। নতুন শেয়ার্ড কম্পোনেন্ট: `dashboard/summary-tile.tsx` (`SummaryTile` + `SummaryTileGrid`)।

## ২০২৬-১১-৩০ — শুরুর হিসাব (Opening balances) পেজ

- **Settings-এ dealership-এর ট্যাব manifest-driven:** Settings core-এ (`src/core/settings/`), আর `opening.balance.*` dealership-এর অনুমতি — core কখনো module import করতে পারে না (ESLint)। তাই `ModuleManifest`-এ generic `settingsSections` (`key`, `path`, `permission`, `labelKey`) যোগ হলো; core শুধু `moduleSettingsTabs()` দিয়ে ছাঁকে, UI পুরোটা `src/modules/dealership/opening-balances/`-এ। ভবিষ্যতে অন্য module-ও নিজের settings ট্যাব এভাবেই দিতে পারবে।
- **Settings-এর গেট বদল:** sidebar-এর ও layout-এর "Settings" এখন `settings.view` **অথবা** `opening.balance.view`/`opening.balance.manage` যেকোনো একটায় দেখা যায় — যার শুধু শুরুর হিসাবের অনুমতি আছে, settings.view নেই, সে-ও Settings খুলে সরাসরি Opening Balance ট্যাবে (index page redirect ক্রম: Users → Roles → module ট্যাব) পৌঁছাবে।
- **Idempotency-Key নেই:** jesan-api-র `CreateOpeningBalanceDto`/`UpdateOpeningBalanceDto`-তে কোনো idempotency চুক্তি নেই (accounts/purchases-এর মতো নয়), তাই শুধু `inFlight` ref guard দিয়ে ডাবল-সাবমিট আটকানো হয়েছে।
- **লুকানো ঘর:** `purchaseAmount` শুধু `product.cost.view`, `commissionAmount` শুধু `commission.view` থাকলে এবং response-এ ঘরটা সত্যিই থাকলে (`'field' in row`) তবেই কলাম/ইনপুট — না থাকলে জায়গাও রাখা হয়নি (master-data-এর belt-and-braces প্যাটার্ন অনুসরণ করে)।
- **ফিসক্যাল ইয়ার ড্রপডাউন:** চলতি অর্থবছর (জুলাই–জুন, `fiscalYearOf()`) ডিফল্ট, তার আগের ৫টা বছর (মোট ৬টা অপশন) — API কোনো তালিকা দেয় না, frontend-এ বানানো। `fiscal-period.ts` jesan-api-র একই নামের ফাইলের হুবহু frontend জোড়া (display-only, কোনো হিসাব ব্রাউজারে নয়)।
- **স্কোপের বাইরে রাখা হয়েছে:** ড্যাশবোর্ডের মাসভিত্তিক চার্ট ও কমিশনের বার্ষিক/মাসিক KPI (`dashboard/monthly-series`, `dashboard/commission-series`, `commission/summary` — সবই `?year=`) এখনো ক্যালেন্ডার বছর ধরে চলে; এগুলো জুলাই–জুন করতে হলে আগে backend-এর ওই endpoint-গুলোয় fiscal-year সমর্থন লাগবে (মালিকের নির্দেশ, আলাদা কাজ — ব্রাউজারে দুই বছরের সিরিজ যোগ করে অর্থবছর বানানো টাকার হিসাব ব্রাউজারে করা হয়ে যাবে, যা CLAUDE.md-এ নিষেধ)।
- **যাচাই:** `format:check`, `lint`, `type-check`, `test` (৫২৯টা), `build`, `test:e2e` (৪১টা) সব সবুজ।

## ২০২৬-১১-৩০ — Opening balances এখন Accounts/Cashbook/Dashboard/Reports-এর totals ছুঁয়ে যায়

- jesan_api-তে `opening_balances`-এ নতুন `dueAmount` ঘর যুক্ত হয়েছে (মালিকের নির্দেশে, কারণ `DECISIONS.md` ওই repo-তে দ্রষ্টব্য); এখানে ফর্ম (`entry-dialog.tsx`), তালিকার কলাম (`opening-balances-section.tsx`, `customer.due.view` থাকলে ও response-এ ঘর থাকলে তবেই), `types.ts`, `fixtures.ts`, `messages/{en,bn}.json`, `e2e/mock-api.mjs` ও `opening-balance.spec.ts` — সব জায়গায় অন্য পাঁচটা ঘরের প্যাটার্নেই যুক্ত হয়েছে।
- **নতুন `OPENING_BALANCE_REFRESH`** (`opening-balances/api.ts`): একটা opening-balance তৈরি/সংশোধনের পর এখন শুধু `openingBalances` নয়, `accountsSummary`, `cashBook`, `dashboardCashbook`, `dashboardKpis`, `dashboardMonthly`, `dashboardCommission`, `dashboardFinance`, `reportsSales`, `reportsDues`, `reportsExpenses`, `purchasesSummary`, `commissionSummary` — সব invalidate হয়, কারণ backend-এর totals এখন এই সংখ্যাগুলোর উপর নির্ভর করে। `reportsCollections` ইচ্ছাকৃতভাবে বাদ (backend-এ যুক্ত হয়নি, কারণ উপরে)।

## ২০২৬-১২-০১ — শুরুর হিসাব মেলানো: আদায়ের ঘর, অর্থবছরের window, বার্ষিক হালনাগাদ রিপোর্ট

- **কারণ:** মালিক জুলাই–নভেম্বরের হিসাব টাইপ করে ডিসেম্বর থেকে সফটওয়্যার চালাবেন; জুলাই ২০২৭-এ অর্থবছরের হিসাব খাতার সঙ্গে মিলতে হবে। backend-এর নতুন নিয়ম (jesan_api #34, DECISIONS.md ২০২৬-১২-০১): নগদ in = আদায় + কমিশন (বিক্রি নয়), `dueAmount` কখনো যোগ হয় না (মাস-শেষের স্ন্যাপশট), মাস window-তে গোনা হয় শুধু ১ তারিখ ভেতরে পড়লে। `docs/API.md` হুবহু কপি।
- **Opening Balance ফর্ম/তালিকায় নতুন "আদায়" ঘর** (`collectionAmount`, কোনো অনুমতি-গেট নেই, বিক্রির বস্তার পরে); "গ্রাহকের বাকি"-র লেবেল "মাস শেষে গ্রাহকের মোট বাকি" ও পাতার বর্ণনা নতুন নিয়ম বলে। `OPENING_BALANCE_REFRESH`-এ `reportsCollections` ও `reportsFiscalYear` যোগ।
- **"এই অর্থবছর" window:** Accounts ও Cash book-এ "সব সময়"-এর পাশে নতুন বাটন (`currentFiscalYearRange`: ১ জুলাই থেকে আজ); Dashboard-এর Financial Summary-র ফিল্টারে "This FY" পিল। **KPI কার্ডে যোগ করা হয়নি:** তাদের এক-লাইনের পিল-সারিতে তৃতীয় নিয়ন্ত্রণের জায়গা নেই (e2e লেআউট-টেস্ট ও পিল ওভারল্যাপ ভাঙত); KPI কার্ডে মাস/বছর/"All Time" আগের মতোই, "All Time" এখন টাইপ করা মাসও ধরে।
- **নতুন পাতা `/b/[slug]/reports/fiscal-year` ("বার্ষিক হালনাগাদ")**: ১২ মাসের টেবিল (ছোট পর্দায় কার্ড), উৎস-ব্যাজ, মাস-শেষের বাকি, মিল-যাচাই, নিচে বছরের মোট; `goLiveCheck`-এ ব্যবধান থাকলে উপরে সতর্কবার্তা। সব সংখ্যা API-র, ব্রাউজারে কোনো যোগ-হিসাব নেই। গোপন ঘরের কলাম (কেনা-টাকা, কেনা-বস্তা, কমিশন, বাকি/যাচাই) তখনই যখন API ঘরটা পাঠায়; না পাঠালে জায়গাও নেই। **পাতাভাগ নেই:** সবসময় ঠিক ১২ সারি (CLAUDE.md-র "তালিকা ১০ সারি"-র ব্যতিক্রম, কারণ এটা একটা স্থির বার্ষিক ছক, বাড়তে থাকা তালিকা নয়)।
- **যাচাই:** `format:check`, `lint`, `type-check`, `test` (৫৪২টা), `build`, `test:e2e` (৪২টা) সব সবুজ।
- **Accounts, Cashbook ও Dashboard ডিফল্টে অর্থবছর (২০২৬-১২-০৮):** Accounts (সারসংক্ষেপ ও খাতা দুটোই) এবং Cash book এখন `?from=`/`?to=` ছাড়া খুললে চলতি অর্থবছরের সীমা (১ জুলাই → আজ) চায়, আগে ছিল চলতি মাস। কারণ: মালিকের টাইপ করা শুরুর হিসাবের মাসগুলো বছরের আগের দিকে থাকে, তাই চলতি মাসের window-এ প্রথম দেখাতেই সেগুলো অদৃশ্য ছিল। সীমা তারিখের ঘরে দেখা যায়, আর URL-এর `from`/`to` (যেমন ড্যাশবোর্ড কার্ডের লিংক) আগের মতোই প্রাধান্য পায়।
- **Dashboard-এ তৃতীয় KPI সারি "এই অর্থবছর" (২০২৬-১২-০৮):** "এই মাস" ও "আজ" অপরিবর্তিত; নতুন সারির window স্থির (১ জুলাই → আজ), তাই এতে কোনো pill নেই — একটাই বাড়তি `dashboard/kpis` কল। কার্ডের শিরোনাম আলাদা key-তে (`metric.fiscal*`), যাতে একই নাম দুবার না আসে (অ্যাক্সেসিবিলিটি ও e2e)।

## ২০২৬-১২-০৮ — সব জায়গায় "এই বছর" মানে অর্থবছর (১ জুলাই – ৩০ জুন)

- **অডিট:** প্রতিটা পাতা খুলে দেখা হয়েছে। ক্যালেন্ডার বছর চলছিল কেনার "এই বছরের কেনা" কার্ডে, Dashboard-এর প্রধান তথ্য, বিক্রয়-আদায় চার্ট আর কমিশন চার্টে, এবং কমিশন পাতায়। তালিকা, খাতা, স্টকের ইতিহাস আর মাস্টার ডেটায় বছরের হিসাব নেই, তাই সেগুলো বদলায়নি।
- **`fiscal-period.ts` সরেছে** `opening-balances/` থেকে `src/modules/dealership/`-এ। এখন অনেক অংশ এটা ব্যবহার করে। Dashboard-এর নকল `fiscalYearRange` বাদ গেছে; নতুন `fiscalMonthKeys`, `fiscalYearShortLabel` ("২০২৬–২৭")।
- **নতুন "এই অর্থবছর" কার্ড:** বিক্রয় (টাকা, অর্ডার, ডেলিভারি), আদায় আর খরচের পাতায় যোগ হয়েছে; কেনার "এই বছর" কার্ড এখন অর্থবছরের। "মোট" কার্ড আগের মতো আছে। window ১ জুলাই → আজ, তাই শুরুর হিসাবের মাসগুলো আপনা থেকেই ধরা পড়ে। সব টাকা আগের summary endpoint থেকে আসে, ব্রাউজারে যোগ নেই।
- **রিপোর্টের toggle (`reports/report-range.tsx`):** বিক্রয়, আদায়, খরচ আর স্টকের আনা-নেওয়া রিপোর্টে **আজ · এই মাস · এই অর্থবছর · নির্দিষ্ট তারিখ**। মালিকের নির্দেশে ডিফল্ট এই মাস, যা সার্ভারের ডিফল্টের সঙ্গেও মেলে। পছন্দ `?range=`-এ থাকে; ডিফল্ট হলে URL পরিষ্কার। প্রিসেটে API-তে সবসময় স্পষ্ট `from`/`to` যায়। শুধু `from`/`to` থাকা পুরনো লিংক (যেমন Dashboard কার্ড থেকে) "নির্দিষ্ট তারিখ" হিসেবে খোলে, তাই কোনো লিংক ভাঙে না। এটা রিপোর্টের নিজস্ব, তাই `reports/`-এ রাখা হয়েছে, core-এ নয়।
- **Dashboard:** `monthly-series` আর `commission-series` এখন `?fiscalYear=` দিয়ে ডাকা হয় (চলতি আর গত অর্থবছর)। গত ১২ মাস সবসময় এই দুইয়ের মধ্যে পড়ে, তাই কলের সংখ্যা আগের মতোই ২টা। চার্টের পছন্দ "গত ১২ মাস" আর "এই অর্থবছর (জুলাই–জুন)"। কমিশন চার্টে এই অর্থবছর বনাম গত অর্থবছর, জুলাই থেকে। মাস-বাছাইয়ের ছোট "বছর" pill মালিকের সিদ্ধান্তে ক্যালেন্ডার মাসই রইল, কারণ সেটা একটা নির্দিষ্ট মাস বাছে।
- **কমিশন পাতা:** `?fiscalYear=` আর `?month=`। মাসের তালিকা জুলাই→জুন, ভবিষ্যতের মাস বন্ধ। অতীতের অর্থবছর খুললে জুন দিয়ে শুরু হয়। পুরনো `?year=` উপেক্ষা হয়, পাতা চলতি অর্থবছরে খোলে।
- **নতুন ত্রুটি code `FISCAL_YEAR_NOT_ALLOWED`** (API #36): `year` আর `fiscalYear` একসাথে দিলে আসে। web কখনো দুটো একসাথে পাঠায় না, তবু বার্তা দুই ভাষায় রাখা হয়েছে।

## ২০২৬-১২-০৮ — ক্লিকযোগ্য সব উপাদানে hand cursor (একটাই global নিয়ম)

- **সমস্যা:** মালিক জানান অনেক জায়গায় mouse নিলে hand আসে না — যেমন navbar-এর প্রোফাইল মেনুর ভেতরের বাটনগুলোতে। কারণ: Tailwind v4-এর Preflight v3-এর `button, [role=button] { cursor: pointer }` নিয়মটা বাদ দিয়েছে, তাই ব্রাউজারের নিজের `cursor: default` চলত। পুরো `src/`-এ cursor-ক্লাস ছিল মাত্র ৫ লাইনে, pointer পেত মাত্র ২টা উপাদান; `<a>`/`<Link>` ঠিকই ছিল (ব্রাউজার নিজে pointer দেয়), তাই প্রোফাইল মেনুতে "পাসওয়ার্ড বদল" (Link) ঠিক আর "লগআউট" (button) ভুল দেখাত।
- **সিদ্ধান্ত:** প্রতি কম্পোনেন্টে `cursor-pointer` না লিখে `src/app/globals.css`-এর `@layer base`-এ **একটাই নিয়ম**: `button`, `[role=button]`, `summary`, `select`, checkbox ও radio — এবং এদের `<label>` — সবেতে `pointer`; `:disabled` ও `[aria-disabled='true']`-এ `not-allowed` (আগের per-component `disabled:cursor-not-allowed`-এর সঙ্গে মিলিয়ে)। **নতুন বাটনে আর cursor-ক্লাস লিখব না**, নিয়মেই ঢাকা পড়ে।
- **টেক্সট ঘর ছোঁয়া হয়নি:** `<input type=text|number|…>` ও `<textarea>`-এ I-beam cursor ঠিকই আছে। অ্যাপে file input নেই, তাই `::file-selector-button` নিয়মে রাখা হয়নি — অচেনা pseudo-element থাকলে গোটা selector list বাতিল হয়ে যেত।
- **`label:has(…)` আলাদা rule-এ:** `:has()` না বোঝা engine-এ তখন শুধু ওই দুটো নিয়ম বাদ পড়ে, উপরের বাটন/select-এর নিয়ম টেকে।
- **অতিরিক্ত ক্লাস সরানো** (এক সূত্র রাখতে): `core/ui/button.tsx`, `core/settings/roles-matrix.tsx`, `dashboard/pill-select.tsx` (২টা), `purchases/product-picker.tsx`।
- **যাচাই:** নতুন `src/core/theme/cursor.test.ts` (`contrast.test.ts`-এর ধাঁচে globals.css পড়ে নিয়মগুলো আছে কিনা দেখে) আর নতুন `e2e/cursor.spec.ts` — আসল ব্রাউজারে `getComputedStyle().cursor` দেখে: প্রোফাইল মেনুর trigger/ভাষা/থিম/লগআউট, সাইডবার toggle, তালিকার select ও "কাজ" মেনু, অর্ডার ফর্মের checkbox ও তার label, নিষ্ক্রিয় pagination তীর, নিষ্ক্রিয় select ও নিষ্ক্রিয় বাটন।

## ২০২৬-১২-০৮ — ডেলিভারির চালান ও আদায়ের টাকার রসিদ (প্রিন্ট)

- **কারণ:** মালিকের নির্দেশ — বিক্রি (ডেলিভারি) হওয়ার পর ছাপার মতো চালান লাগবে, তাতে ডেলিভারির সব তথ্য গোছানো থাকবে; আর প্রতিটা টাকা পাওয়ার (অগ্রিম, বিক্রির সময়ের, বা পরের আদায়) আলাদা রসিদ ছাপা যাবে। নকশা মালিকের দেওয়া চালানের ছবি অনুসারে (নীল ঢেউয়ের মাথা, INVOICE + নম্বর, Bill To / From, পণ্যের ছক, Sub Total, Note, Payment Information, "Thank You")।
- **নতুন পাতা:** `/b/[slug]/deliveries/[id]/invoice` (`delivery.view`) আর `/b/[slug]/collections/[id]/receipt` (`collection.view`)। দুটোরই লিংক রেকর্ডের বিস্তারিত পাতার উপরে এবং তালিকার প্রতিটা সারিতে ("বিস্তারিত"-এর পাশে আইকন-লিংক, aria-label-এ রেকর্ডের নম্বর)। কোনো নতুন API নেই — সব হুক আগেরগুলোই।
- **"From"-এ আপাতত শুধু নাম** ("জেসান গ্রুপ" + ব্যবসার নাম): API-তে ব্যবসার ঠিকানা, ফোন, লোগো বা ব্যাংক/বিকাশের অ্যাকাউন্ট নম্বর কোনোটাই নেই (প্রপোজাল §৭.১০-এর business profile এখনো বানানো হয়নি)। মালিকের সিদ্ধান্ত: পরে profile যোগ হলে তখন ঠিকানা/ফোন/অ্যাকাউন্ট বসবে।
- **টাকার তথ্য পদ্ধতি অনুযায়ী:** রসিদে পদ্ধতির নাম (নগদ/ব্যাংক/বিকাশ…) আর রেফারেন্সের লেবেলও পদ্ধতি দেখে (`print.referenceLabels`: বিকাশ/নগদ/রকেট = ট্রানজেকশন আইডি, চেক = চেক নম্বর, ব্যাংক = রেফারেন্স নম্বর; অচেনা পদ্ধতিতে সাধারণ "রেফারেন্স")। `collection-methods` ডাকা হয় না (তার অনুমতি `collection.create`, যা পড়ুয়ার নাও থাকতে পারে); নাম `useMethodLabel` থেকে।
- **চালানে টাকার তালিকা = অর্ডারের রেফারেন্স ধরা আদায়** (`GET collections?orderId=&status=active`, `collection.view` থাকলে): বরাদ্দ নয়, শুধু "এই অর্ডারের বিপরীতে যা এসেছে"। সার্ভার-সাইড ১০ সারি, বেশি থাকলে "আরও N টি আদায় আছে" লাইন — ব্রাউজারে কোনো যোগ নেই।
- **বাকি আজকের, কাগজের তারিখের নয়:** API-তে `balance_after` বা "সেদিনের ব্যালেন্স" নেই, তাই `GET customers/:id`-এর `currentBalance` ("…পর্যন্ত" তারিখসহ) দেখানো হয়, আর নিচে এক লাইনে তা স্পষ্ট বলা থাকে। ঋণাত্মক হলে "অগ্রিম"। অনুমতি/ঘর না থাকলে অংশটাই নেই।
- **গ্রাহকের ফোন ও ঠিকানা:** ডেলিভারি/আদায়ের উত্তরে থাকে না, তাই `customer.view` থাকলে আলাদা `GET customers/:id`; না থাকলে কাগজে শুধু নাম আর কোড। অর্ধেক-লোড কাগজ যাতে প্রিন্টারে না যায়, তাই সব অংশ আসার আগে skeleton দেখানো হয়।
- **`.doc-scope` টোকেন (`tokens.css`) দুই থিমেই হালকা:** কাগজ দুই ক্ষেত্রেই সাদা, তাই ছাপা অংশে অ্যাপের থিম-টোকেন ব্যবহার করা হয়নি (dark-এ সাদা কাগজে dark রঙ পড়া যেত না)। জোড়াগুলো `contrast.test.ts`-এ যাচাই হয়। `print-color-adjust: exact`, যাতে নীল মাথা ছাপায়ও থাকে।
- **পুরনো `.print-voucher` CSS বাদ:** বাতিল হওয়া কমিশন-ভাউচারের নিয়মটা `body > * { display: none }` করত, অর্থাৎ যেকোনো পাতা প্রিন্ট করলে সাদা কাগজ বেরোত। এখন `@page { size: A4; margin: 10mm }` আর শুধু chrome-এ (`AppShell`-এর sidebar, topbar, drawer, notice, skip link) `print:hidden` — কোনো পাতা selector দিয়ে লুকানো হয় না।
- **PDF লাইব্রেরি নেই:** ব্রাউজারের `window.print()` (সেখান থেকেই "Save as PDF")। নতুন প্যাকেজ নয়।
- **e2e mock-API-র পুরনো বাগ ঠিক:** `deliveryQty` reports-এর ভেতরে `const` ছিল অথচ `dashboard/kpis`-এ আগে ব্যবহার হতো; আগে কোনো delivery তৈরির আগেই dashboard-এর টেস্ট চলত বলে ধরা পড়েনি। নতুন `print.spec.ts` আগে ডেলিভারি বানায়, তাতে TDZ ত্রুটিতে mock সার্ভার মরে যেত। এখন module scope-এ।
- **`print.spec.ts` নিজের গ্রাহক বানায়** ("Invoice Print Shop"): seeded গ্রাহকের খাতা ও ব্যালেন্সে হাত পড়লে পরের spec-গুলোর হিসাব ভেঙে যেত।

## ২০২৬-১২-০৮ — সব বিস্তারিত পাতা এক ডিজাইনে (মালিকের reference ছবি, আরও কম রঙে)

- **শেয়ার্ড layout `src/core/ui/detail-page.tsx`:** উপরে breadcrumb, তারপর hero (আইকন, নাম, স্ট্যাটাস pill, একটা মূল বাটন আর "More" মেনু), মূল অঙ্কের কার্ড, label/value সেকশন, আর নিচে Created/Updated-এর পাতলা স্ট্রিপ। পুরনো `DetailList` বাদ গেছে। নিয়মটা customer, product, category, expense category, supplier, purchase, order, delivery, collection, expense, approval আর stock history পাতায় খাটে।
- **মিনিমাল রঙ:** ছবির ভরাট নীল প্রথম কার্ড, ঢেউ আর gradient বাদ। কার্ড সাদা বা নিরপেক্ষ। রঙ শুধু ছোট আইকন ডিস্কে, স্ট্যাটাস pill-এ আর hero-র হালকা নীল আভায়। মূল অঙ্কের কার্ডের বাঁয়ে একটা নীল রেখা। কোনো নতুন টোকেন বা hex নেই: সব `.dash-scope` টোকেন থেকে। নতুন জোড়াগুলো `dash-contrast.test.ts`-এ যাচাই হয়।
- **glass নয়:** detail কার্ডে solid surface, কারণ ভেতরে টেবিল থাকে।
- **"More" মেনু:** hero-তে একটাই মূল বাটন দেখা যায় (Edit / Correct / Deliver / Approve / Adjust)। বাকি কাজ (নিষ্ক্রিয়, সংশোধনের অনুরোধ, বাতিল, আদায় নেওয়া) "More"-এ। মেনুর ভেতরের আইটেম শুধু dialog খোলে। dialog থাকে মেনুর বাইরে, কারণ `Dropdown` বন্ধ হলে মেনুর ভেতরের সব মুছে যায়।
  - এজন্য `*Actions` কম্পোনেন্টগুলো `use*Actions` hook হয়েছে। hook ফেরত দেয় `{ correctItem, otherItems, dialogs }`।
  - নতুন `useRequestChange` (core/approvals) একই অনুরোধকে মেনু-আইটেম হিসেবে দেয়।
  - অনুমতি না থাকলে আইটেম নেই; কোনো আইটেম না থাকলে "More" বাটনও নেই।
- **প্রিন্ট বাটন:** ডেলিভারি ও আদায়ে প্রিন্ট সবসময় দেখা যায়, মূল বাটনের পাশে outline বাটন হিসেবে।
- **অনুমোদন পাতা:** Reject আর Withdraw দৃশ্যমান বাটনই রইল, More-এ যায়নি। সিদ্ধান্তের দুটো বাটনই চোখের সামনে থাকা দরকার (প্ল্যান থেকে ছোট বিচ্যুতি)।
- **Back লিংকের বদলে breadcrumb:** Home › তালিকা › রেকর্ড।
- **Customer-এর tabs:** সব customer পাতায় tabs এখন hero-র নিচে। Ledger আর Activity পাতায় একই customer hero বসে (`sales/customer/customer-header.tsx`, details পাতার একই cached query)। তাই এই দুই পাতার h1 এখন গ্রাহকের নাম; tab-এর নাম থাকে breadcrumb-এর শেষে।
- **Customer-এর KPI কার্ডের লিংক:**
  - Current due → ledger (`customer.due.view`)
  - Delivered → `deliveries?customerId=` (`delivery.view`)
  - Collected → `collections?customerId=` (`collection.view`)
  - Current due KPI কার্ডে দেখানো হয়, তাই "Account & status" সেকশনে আবার নেই।
  - Bold নিয়ম আগের মতো: বাকি ও আদায় bold, ডেলিভারি নয়।
- **Order পাতার গতি:** order-এর collections এখন অর্ডারের সঙ্গে একসাথে আনা হয়, অর্ডার আসার পরে নয়। এতে ক্রমিক অপেক্ষা (waterfall) বাদ গেছে।
- **টেস্ট:** বাটন More-এ যাওয়ায় unit ও e2e টেস্টে আগে মেনু খোলার ধাপ যোগ হয়েছে (`test/utils.tsx`-এর `clickMoreItem`/`openMore`, `e2e/more-menu.ts`)। কোনো টেস্ট skip করা হয়নি।
  - "কিছুই নেই" যাচাইয়ের টেস্টগুলো এখন আগে মেনু খোলে, তারপর দেখে।
  - Approvals-এর nav লিংক এখন `Main navigation`-এর ভেতরে খোঁজা হয়, কারণ breadcrumb-এও একই নামের লিংক আছে।

## ২০২৬-১২-০৮ — রিপোর্ট প্রিন্ট, যেকোনো দিন/মাস/অর্থবছর, কেনা/কমিশন/সম্মিলিত রিপোর্ট

- **প্রিন্ট পাতা `/reports/<x>/print`:** চালানের একই `PrintDocument` (নম্বর ছাড়া, নিচে "Thank You" নেই, তিনটা স্বাক্ষরের ঘর)। রিপোর্ট পাতার URL হুবহু নিয়ে যায়, শুধু `page` বাদ।
- **প্রিন্টে সব সারি API-র `all=true` দিয়ে, এক request-এ:** ব্রাউজারে পাতা ধরে ধরে লুপ নয়। ২০০০-এর বেশি সারি হলে `REPORT_TOO_LARGE` (`details.limit`, `details.total`); পাতায় সংখ্যাসহ "ছোট সময় বেছে নিন" বার্তা, অর্ধেক কাগজ ছাপা নয়।
- **সময়ের URL:** `?range=day&date=` · `?month=YYYY-MM` (range না থাকলে মাস; ডিফল্ট এই মাস) · `?range=fiscalYear&fy=2026` · `?range=custom&from&to`। পুরনো `?range=today` মানে আজ; শুধু `from/to`-র লিংক custom। চলতি মাস/অর্থবছর আজ পর্যন্ত, আগেরটা পুরো।
- **এক দিনের রিপোর্টে প্রতিটা লেনদেন আলাদা লাইনে** (`groupBy=transaction` ডিফল্ট); মাস → দিনে এক সারি, অর্থবছর → মাসে এক সারি (সম্মিলিত রিপোর্টে API ঠিক করে: ≤৭ দিন লেনদেন, ≤৯২ দিন দিন, বেশি হলে মাস)।
- **টেবিলের লেআউট response-এর `groupBy` দেখে, URL-এর নয়:** `keepPreviousData`-তে groupBy বদলানোর মুহূর্তে আগের response নতুন লেআউটে আঁকা হলে তারিখ ছাড়া সারিতে "Invalid time value" হতো।
- **কেনা ও কমিশন রিপোর্ট:** পাতা ও কার্ড শুধু `purchase.view` / `commission.view` থাকলে (API-ও দুটো অনুমতি চায়)। কেনার টাকার কলাম শুধু response-এ `totalAmount` থাকলে (`product.cost.view`)। সাইডবারের Reports লিংক আগের মতোই (মালিকের সিদ্ধান্ত)।
- **সম্মিলিত রিপোর্টের প্রতিটা অংশ (কেনা, কমিশন, বাকি, লাভ, নগদ) শুধু API পাঠালে:** কোনো যোগফল ব্রাউজারে নয়। পর্দা ও কাগজ একই `useCombinedParts` থেকে।
- **`useIssuerLines` সরানো হয়নি**, `sales/print/shared` থেকেই import (একই module-এর ভেতরে, ছোট পরিবর্তন)।
- **ছাপায় `thead` প্রতি পাতায় আবার আসে, `tfoot` আসে না:** প্রতি পাতার নিচে পুরো মোট দেখালে ভুল বোঝার ঝুঁকি।
- **এক টেবিলের রিপোর্টে আলাদা section-শিরোনাম নেই:** কাগজের মাথার শিরোনামই যথেষ্ট; সম্মিলিত রিপোর্টে প্রতিটা অংশের শিরোনাম থাকে।
- **mock-API:** `POST /__test/print-limit { limit }` দিয়ে e2e-তে `REPORT_TOO_LARGE` দেখা হয়, শেষে ২০০০-এ ফেরত।

## ২০২৬-১২-০৯ — রিপোর্ট v2: পূর্ণ টাকা, প্রিন্ট না কাটা, প্যাস্টেল মোট, নতুন KPI নকশা

- **পূর্ণ টাকা (মালিকের সিদ্ধান্ত):** পুরো সফটওয়্যারে টাকা পয়সা ছাড়া দেখানো ও লেখা। `formatMoney` ০ দশমিক (Intl স্ট্রিং থেকে নিখুঁত রাউন্ড); ইনপুটে `MONEY_PATTERN` শুধু পূর্ণ টাকা (`570` বা `570.00`), `inputMode="numeric"`। API-ও পয়সা ফেরায়; লাইন-মোট সার্ভারে পূর্ণ টাকায় half-up (jesan_api#38), ফর্মের প্রিভিউতে `multiplyMoney` একই নিয়মে।
- **পুরনো পয়সার রেকর্ড:** দেখানোয় রাউন্ড হয় (একটা কলামের রাউন্ড করা সারি যোগ করলে রাউন্ড করা মোটের সঙ্গে ৳১ ফারাক হতে পারে)। সংশোধনের dialog-এ না-বদলানো আগের মান গ্রহণযোগ্য (`acceptsMoney`), নইলে পুরনো রেকর্ড আর সেভ হতো না। approvals-এর প্রদর্শনে API-র মান চিনতে আলাদা `API_MONEY_PATTERN`।
- **"আগের সময়ের তুলনায়" শুধু রিপোর্টে:** ২০২৬-১১-২৭-এর "তুলনা নয়" নিয়ম রিপোর্টের জন্য মালিক বদলেছেন; ড্যাশবোর্ড আগের মতো। % ও আগের সময় API হিসাব করে (`comparison`, সম্মিলিতে `previous`/`change`, অর্থবছরে `previousTotals`/`change`); ব্রাউজার শুধু দেখায়। `null` (আগে শূন্য) হলে কোনো লাইন নেই, `0.0` হলে "আগের মতোই"। খরচ বাড়লে লাল (`rising="bad"`)।
- **trend লাইন হালকা SVG (`reports/ui/sparkline.tsx`), recharts নয়:** কার্ডে ছোট রেখার জন্য chart লাইব্রেরি লোড করা ভারী, SSR-এও চলে না। সংখ্যা শুধু আঁকার জন্য `Number()`, যোগ নয়। সম্মিলিত রিপোর্টের trend API-র `rows` থেকে (এক সপ্তাহের window-তেও দিনের সারি আসে, কিন্তু তখন টেবিল দেখানো হয় না); অর্থবছরে পার হওয়া মাসগুলো থেকে। অন্য রিপোর্টের তালিকা পাতা-ভাগ করা, তাই সেখানে trend নেই, শুধু %।
- **রিপোর্টের নকশা `reports/ui/report-ui.tsx`-এ (module-এ, core-এ নয়: ডিলারশিপের লেবেল আছে):** `ReportPage` (গোল আইকনসহ শিরোনাম, Print ডানে), `ReportToolbar`, `KpiCard`/`KpiGrid`, `ReportSection`, `ReportTable` (প্যাস্টেল মোটের সারি), `ReportResult`। route পাতা থেকে `PageHeader` সরানো, শিরোনাম component নিজে আঁকে।
- **ফাঁকা জায়গা নয়:** KPI ও রিপোর্ট-তালিকার কার্ড grid নয়, `flex-wrap` + `flex-grow`: শেষ সারির কার্ড বড় হয়ে সারি ভরায়। খালি অবস্থা এক লাইনের ছোট কার্ড (`ReportEmpty`)।
- **রঙ:** নতুন `--rpt-*` টোকেন `.dash-scope`-এ (light, dark, system-dark): কার্ড, প্যাস্টেল মোট, সবুজ "শেষে বাকি", লাল বাকি, ৭টা hue-র disc/ink। কনট্রাস্ট টেস্ট `reports/ui/report-contrast.test.ts`। প্রিন্টে `--doc-total` (doc-scope), জোড়া `contrast.test.ts`-এ।
- **প্রিন্ট না কাটা:** `PrintDocument`-এর article থেকে `overflow-hidden` সরানো (শুধু মাথার wave-এ)। ৬-এর বেশি কলামে টেবিল compact (`text-xs`, ছোট padding), টাকার ঘর `nowrap`, লেখা ভাঙে। বাকি, বার্ষিক ও সম্মিলিত রিপোর্ট `@page wide` = A4 landscape (Chromium-এ named page; অন্য ব্রাউজারে portrait + compact)।
- **প্রিন্টে KPI সারি (`SheetKpis`):** টেবিলের উপরে মূল মোট আর তার % বদল লেখায় (↑/↓, রঙ ছাড়াও পড়া যায়); সম্মিলিত রিপোর্টের সারাংশ টেবিলে "vs last period" কলাম।
- **KPI কার্ডের লেবেল `<p>`, heading নয়:** শিরোনামের ক্রম (h1 → h3) ভাঙত, আর "Collections" নামের section-heading-এর সঙ্গে গুলিয়ে যেত; `article`-এর নাম লেবেল থেকেই (`aria-labelledby`)।
- **পেমেন্ট পদ্ধতির আইকন key দেখে** (cash, bank, cheque, bkash/nagad/rocket → মোবাইল), অচেনা হলে কার্ড আইকন; শুধু দেখানোর সুবিধা।

## ২০২৬-১২-০৯ — রিপোর্ট: ডিফল্ট "প্রতিটা", "সব সময়", পণ্য-লাইনে একক দাম, বকেয়ায় ব্যালেন্স কলাম নেই (মালিকের অনুমোদিত প্ল্যান)

- **ডিফল্ট groupBy সবখানে `transaction`** (বিক্রি, কেনা, আদায়, খরচ, কমিশন; পাতা ও প্রিন্ট)। "প্রতিটা" বিকল্প তালিকায় প্রথমে। সময়কালের ডিফল্ট "এই মাস"-ই থাকল। `defaultGroupBy` সরানো হলো।
- **"সব সময়" (`?range=all`)**: dashboard-এর মতো `LIFETIME_FROM` (2000-01-01) থেকে আজ; API বদল লাগেনি, শুধু সম্মিলিত রিপোর্ট শুরুর ফাঁকা মাস বাদ দেয় (jesan-api #39)। "সব সময়"-এ আগের কিছু নেই, তাই hook-এর `select` তুলনা (`comparison`, সম্মিলিতে `previous`/`change`) ফেলে দেয় — পাতা ও প্রিন্ট দুটোতেই। অর্থবছর-রিপোর্ট (মাসভিত্তিক) আর বকেয়া/স্টক (এখনকার ছবি) এতে নেই।
- **বিক্রি ও কেনার "প্রতিটা" = প্রতি পণ্য-লাইন** (মালিক: একক দাম চাই, একাধিক পণ্যে আলাদা লাইন): পণ্য ও একক দাম কলাম; কেনায় একক দাম শুধু উত্তরে থাকলে (`product.cost.view`)। কেনার লাইনে সরবরাহকারীর কলাম বাদ (মালিকের নির্দেশ; সরবরাহকারী ধরে দেখতে "সরবরাহকারী" grouping আছে)।
- **প্রিন্টের কলাম API-র উত্তরের `groupBy` থেকে** (URL থেকে নয়), যাতে কলাম আর সারি কখনো না মেলে এমন না হয়।
- **বকেয়ায় ব্যালেন্স কলাম বাদ**: পাওনা ও অগ্রিম কলামই একই তথ্য দেয়। "মোট অগ্রিম ০" ছিল API-র নেট-করা মোটের বাগ, jesan-api #39-এ ঠিক।

## ২০২৬-১২-০৯ — খাতা ও রিপোর্টের অমিল সংশোধন: শুরুর হিসাবের সারি, অগ্রিম আলাদা, বিক্রির কার্ডের লিংক (মালিকের অনুমোদিত প্ল্যান; jesan-api #40)

- **ড্যাশবোর্ডের "বিক্রি" কার্ড এখন `reports/sales`-এ যায়** (আগে অর্ডারের তালিকা `/sales`)। কার্ডের সংখ্যা ডেলিভারির টাকা + শুরুর হিসাবের মাস, যা হুবহু বিক্রির রিপোর্টের `totalAmount`; অনুমতিও একই (`report.view`)। লেবেল বদলানোর চেয়ে লিংক ঠিক করাই অর্থবহ: অর্ডার টাকা বদলায় না।
- **"শুরুর হিসাব (Opening Balance)" সারি:** API-র `opening` (বিক্রি, আদায়, খরচ, কেনা, কমিশন), `openingRow` (সম্মিলিত, প্রতিটা টেবিলে নিজের অংশ) আর `openingFlows` (ক্যাশবুক) থাকলে টেবিলের প্রথম সারি, শুধু প্রথম পাতায় (প্রিন্টে সবসময়), যাতে সারি যোগ করলে মোট মেলে। সংখ্যার কলামে "—" (সংখ্যা শুধু সফটওয়্যারের রেকর্ড)। শুধু শুরুর মাস থাকলে "কিছু নেই" নয়, টেবিল দেখায়। ব্রাউজারে কিছু যোগ হয় না, সব সংখ্যা API-র।
- **সারির উপাদান `ReportTable`/`PrintTable`-এর `opening` prop + `openingCells()`** (`reports/ui/report-ui.tsx`), core-এ নয়: প্ল্যানে core বলা ছিল, কিন্তু দুটো টেবিলই রিপোর্ট module-এর, আর footer-এর মতো একই span নিয়ম মানে। ক্যাশবুকের কলাম (আদায়/খরচ/কেনা) `in/out`-এ ভাগ হয় না, তাই সেখানে এক সারিতে "জমা · খরচ · নিট"।
- **অগ্রিম বাকি থেকে আলাদা:** সম্মিলিত রিপোর্টে "শেষে গ্রাহকদের অগ্রিম" কার্ড (`advanceAtEnd`), অর্থবছরে "মাস শেষে অগ্রিম" কলাম (টাইপ করা মাসে "—") আর hand-over-এ "সফটওয়্যারের অগ্রিম"। একজনের অগ্রিম আরেকজনের বাকি কাটে না।
- **সরবরাহকারীর পেমেন্ট বন্ধ (API 403 `SUPPLIER_PAYMENT_NOT_ALLOWED`):** web-এ কোনো ফর্ম বা ডাক ছিল না (শুধু mock), তাই শুধু ত্রুটির বার্তা ও mock বদল। খাতার ধরন `supplier_payment` ফিল্টারে থাকল, পুরনো সারি পড়ার জন্য। `accounts/summary`-র `byType`-এ নতুন `opening_balance` লাইন টাইপে যোগ।

## ২০২৬-১২-০৯ — "নিট লাভ" আর "নিট" আলাদা করে দেখানো, ক্যাশ বইয়ে কমিশন (মালিকের অনুমোদিত প্ল্যান; jesan-api #41)

- **Accounts পাতার তিন টাইলের নাম বদল:** "মোট ঢুকেছে / মোট বেরিয়েছে / **নিট**" → "**মোট টাকা ঢুকেছে / মোট টাকা বেরিয়েছে / নিট নগদ প্রবাহ**", প্রতিটার নিচে এক লাইনে কী কী এর ভেতরে আর কী নেই। কারণ: সংখ্যাটা কখনোই লাভ ছিল না (নগদের গতি), কিন্তু নাম "নিট" হওয়ায় ড্যাশবোর্ডের "নিট লাভ"-এর সঙ্গে গুলিয়ে ৯.২৫ কোটির "গরমিল" মনে হচ্ছিল। সংখ্যা বা সূত্র বদলায়নি, শুধু নাম ও ব্যাখ্যা।
- **ড্যাশবোর্ডের আর্থিক সারসংক্ষেপে** "নিট লাভ" → "**নিট লাভ (হিসাবভিত্তিক)**" + নিচে পুরো সূত্র, আর তার পাশেই "**নিট নগদ প্রবাহ**" (`financeSummary.cashFlowNet`, Accounts-এর সংখ্যাটাই) লেখা সহ "এটা লাভ নয়"। দুটো পাশাপাশি থাকলে আর গুলিয়ে যাওয়ার সুযোগ নেই। "আংশিক খরচ" লেবেল → "খরচ"।
- **সম্মিলিত রিপোর্টে COGS-এর আলাদা টাইল বাদ** (মালিকের নির্দেশ), তার টাকা "মোট লাভ"-এর নিচের হিসাবে (`বিক্রি ৳x − বিক্রিত পণ্যের ক্রয়মূল্য ৳y`); জায়গায় "**নিট নগদ প্রবাহ**" টাইল, যাতে এক পাতায় লাভ ও নগদ পাশাপাশি মেলানো যায়।
- **নতুন "লাভ থেকে নগদ" অংশ** (পাতা ও প্রিন্ট দুটোতে): নিট লাভ → − বাকিতে বিক্রি → − গুদামে জমা মাল → − হাতে বসানো এন্ট্রি → = নিট নগদ প্রবাহ, প্রতিটা ঘরের নিচে এক লাইনে কেন। সব সংখ্যা API-র `bridge` থেকে, ব্রাউজারে কোনো হিসাব নয়।
- **ক্যাশ বইয়ের দিনের ছকে আলাদা কলাম** (আদায় · কমিশন · অন্য জমা · খরচ · কেনা · অন্য খরচ) আর টাইলে হিসাবের লাইন; `byMethod`-এ পদ্ধতিহীন টাকার সারির লেবেল "পদ্ধতি লেখা নেই"। "অন্য জমা/খরচ" দুই আলাদা কলাম (একটা নেট কলাম নয়), কারণ ব্রাউজারে টাকার হিসাব নিষেধ।
- **কেনা-দাম অসম্পূর্ণ হলে ড্যাশবোর্ডেও সতর্কতা ফিরল** — ২০২৬-১১-২৭-এর "শুধু রিপোর্টে" সিদ্ধান্ত উল্টে। কারণ: `costComplete: false` মানে লাভ বেশি দেখাচ্ছে, আর মালিক লাভের সংখ্যা ড্যাশবোর্ডেই দেখেন; সতর্কতা ছাড়া ওই সংখ্যাকে চূড়ান্ত ভাবার ঝুঁকি ছিল।

## ২০২৬-১২-১০ — Opening Balances-এর `dueAmount` ইনপুট বাদ, go-live checklist banner (মালিকের অনুমোদিত প্ল্যান; jesan-api একই সিদ্ধান্ত)

- **প্রশ্ন (মালিক):** মাসওয়ারি টাইপ করা `dueAmount` আর Customer তৈরির সময়ের `openingBalance` একসাথে যোগ হয়ে হিসাব দ্বিগুণ হয়ে যাবে কিনা। backend-এ অনুসন্ধানে পাওয়া গেছে structural double-count আগেই ঠিক হয়ে গিয়েছিল (কোনো live total কখনো টাইপ করা `dueAmount` যোগ করে না); বাকি ছিল দুটো: `dueAmount` ম্যানুয়াল টাইপ (সূত্রের সাথে না মিললেও ধরা পড়ত না) আর go-live reconciliation UI-তে না থাকা।
- **`dueAmount` আর ইনপুট ঘর নয়:** `OpeningBalanceInput`/`OpeningBalancePatch`-এ `dueAmount` বাদ (backend এখন unknown field হিসেবে 400 দেয়)। `entry-dialog.tsx`-এর `AMOUNT_FIELDS`-এ `dueAmount` আর নেই; create dialog-এ এই ঘরটা আর দেখায় না, edit dialog-এ `customer.due.view` থাকলে `fiscalYear`/`month`-এর মতো read-only ব্লকে `<Money>` দিয়ে দেখায় (`t('dueAmount')` লেবেল পুনর্ব্যবহার করে)।
- **নতুন go-live reconciliation banner** (`opening-balances-section.tsx`-এ `GoLiveBanner`): `opening.balance.manage` থাকা ইউজারদের জন্য, existing `reports/fiscal-year`-এর `goLiveCheck` পুনর্ব্যবহার করে (নতুন API নেই) — Reports পাতার banner-এর হুবহু visual/translation (`dealership.reports.fiscalYear.goLive.*`), নিচে "পুরো রিপোর্ট দেখুন" লিংক Reports পাতায়। `useFiscalYearReport`-এ `enabled` প্যারামিটার যোগ করা হলো (ডিফল্ট `true`, backward-compatible) যাতে `report.view` না থাকা ইউজারের জন্য অকারণ 403 ফেচ না হয়; banner তাই `opening.balance.manage` **এবং** `report.view` দুটোই থাকলে fetch করে।
- **বর্ণনার লেখা হালনাগাদ** (`messages/en.json`/`bn.json`): "কিছুই গণনা হয় না" আর সত্যি নয়, তাই দুই ভাষাতেই বদলে বলা হয়েছে `dueAmount` সার্ভারের হিসাব, কখনো টাইপ করা হয় না। নতুন key `goLiveLink` ("See full report"/"পুরো রিপোর্ট দেখুন")।
- **`e2e/mock-api.mjs`**: `dueAmount` আর body থেকে নেওয়া হয় না; নতুন `recomputeOpeningDue()` সব opening-balance সারি period-ক্রমে চেইন করে (আগের due + sales − collection) create/update-এর পরে, আসল backend-এর সূত্রের সাথে মিলিয়ে। `reports/fiscal-year`-এর `goLiveCheck.typedDue` এখন সবচেয়ে নতুন টাইপ করা মাসের আসল (গণনা করা) due থেকে, হার্ডকোড সংখ্যা থেকে নয়।
- **Customer তৈরির ফর্ম বা `Customer.openingBalance` বদলায়নি** — backend-এর সিদ্ধান্তের সাথে সামঞ্জস্যপূর্ণ, কারণ ওটা structurally আগে থেকেই ঠিক ছিল।

## ২০২৬-১২-১০ — ড্যাশবোর্ড: Cash Flow Snapshot থেকে Customer Due বাদ, Edit target শিরোনামে, Net profit/Net cash flow-র লেখা ছোট (মালিকের নির্দেশ)

- **Cash Flow Snapshot-এ "Customer Due" বাদ:** `customerDue` আগে থেকেই Key Information-এ ও Financial Summary-র নিচের অংশে (`summary.due`) আছে; Cash Flow Snapshot এখন শুধু "Cash in Hand" আর Monthly Purchase Target দেখায়। `cashFlow.customerDue` key দুই ফাইল থেকে বাদ।
- **Monthly Purchase Target-এর "Edit target" বাটন শিরোনামের ডান পাশে তুলে আনা** (আগে progress bar-এর নিচে ছিল, জায়গা খেত): target set থাকলে ও `dashboard.settings.manage` থাকলে শিরোনামের সারিতে। প্যানেলের কলাম সরু (lg:col-span-3) বলে লেখাসহ বাটনে "Monthly Purchase Target" শিরোনাম কাটা পড়ছিল (truncate); তাই বাটন আইকন-শুধু (pencil, `aria-label`/`title` দুটোই "Edit target") করা হলো, শিরোনাম পুরোটা দেখায়। "No target set yet"-এর সময়কার "Set target" বাটন জায়গায় থাকল (মালিক শুধু "edit target"-এর কথা বলেছেন)।
- **২০২৬-১২-০৯-এর "নিট লাভ (হিসাবভিত্তিক)" + সূত্র + "নিট নগদ প্রবাহ"-র নিচে "এটা লাভ নয়" লেখা উল্টে দেওয়া হলো (মালিকের নির্দেশ):** দুই বক্সের নিচের ব্যাখ্যা-লাইন বাদ ("Sales − cost of goods sold − expenses + commission" ও "Money in − money out. The figure on the Accounts page; this is not profit.")। "Net profit" লেবেল থেকে "(accrual)" বাদ। দুটো আর গুলিয়ে যাওয়া ঠেকানোর কাজ এখন লেখার বদলে রঙে: Net cash flow বক্স এখন Net profit-এর মতোই গোল আইকন ব্যাজ সহ একটা পাস্টেল রঙের কার্ড (নীল, `--dash-blue-card-bg`/`--dash-blue-icon-bg`/`--dash-blue-accent`, আগে থেকেই টোকেনে আছে) — আগে প্লেইন বর্ডার ছিল। `summary.netProfitFormula`, `summary.cashFlowNetNote` key দুই ফাইল থেকে বাদ।

- **Dashboard Key Information (২০২৬-১২-১২):** "Monthly Commission" সারি সরানো (Commission Overview ও commission পেজ অপরিবর্তিত)। তার জায়গায় "Total Credit" = API-র `customerCreditLimit` (active গ্রাহকের credit limit-এর যোগ, `customer.due.view` ছাড়া আসে না, তখন সারিই নেই)। Total Due > Total Credit হলে Total Due সারিতে শুধু লাল ডট (`compareMoney`, BigInt; লেখা নেই, `aria-label` আছে)। মোট-বনাম-মোট তুলনা মালিকের নির্দেশে; সীমাহীন (`null`) গ্রাহকের বাকি due-তে থাকে, credit-এ নয়।
- ২০২৬-১২-১২: ব্র্যান্ড নাম "Jesan Group" (appName, dashboard.title); ব্যবসার ধরনের লেবেল "Distributor"/"পরিবেশক"; ব্যবসার পূর্ণ নাম (Akij Cement Company Ltd.) কোডে নয়, API (backend seed) থেকে।
- ২০২৬-১২-১২: ব্যবসা-কার্ডে নাম `truncate`-এর বদলে সর্বোচ্চ দুই লাইনে (`line-clamp-2`), যাতে "Akij Cement Company Ltd."-এর মতো লম্বা নাম কেটে না যায়।
- ২০২৬-১২-১২: ড্যাশবোর্ড কার্ডের শিরোনাম মালিকের নির্দেশে স্থির ব্র্যান্ড লেখা "Jesan Enterprise" (`dashboard.cardHeading`, messages থেকে); তার নিচে ধরন (Distributor), তারপর ব্যবসার নিজের নাম API থেকে।
- ২০২৬-১২-১৩: ইনপুট ফর্ম পেজ (অর্ডার, কেনা, ডেলিভারি, আদায়, খরচ, গ্রাহক, পণ্য) পুরো প্রস্থের সমতল প্যানেলে (`FormCard`/`FormPanel`/`FormSection`/`FormActions`, `src/core/ui/form-layout.tsx`), `max-w-*` ছাড়া; Save/Cancel প্যানেলের নিচে। প্যানেলে blur নেই (glass শুধু Card/Sidebar/Modal; লম্বা ফর্মে ধীর), আইকন/ব্যানার নেই (মালিকের নির্দেশে minimal)। পাসওয়ার্ড বদলের ফর্ম অল্প ঘরের কারণে `max-w-xl`-এ সংকীর্ণ।
- ২০২৬-১২-১৩: নতুন অর্ডার ও নতুন কেনার ফর্ম ধাপ-নম্বরসহ (`FormStep`: ১ গ্রাহক/সরবরাহকারী → ২ পণ্য → ৩ তারিখ/ডেলিভারি → ৪ নোট/অগ্রিম), গুরুত্বপূর্ণ অংশে pastel টোকেন (`--tint-sky/mint/peach/lilac`, light ও dark, কনট্রাস্ট টেস্টে জোড়া), আইকন ছাড়া। গ্রাহক ও পণ্য বাছাই এখন dropdown (`SearchSelect`): ১০টা করে পাতা, তালিকার শেষে স্ক্রল করলে পরের ১০ (`useInfiniteQuery`), খোঁজ সার্ভারে; API-র ১০/পাতার নিয়ম অক্ষুণ্ণ।
- ২০২৬-১২-১৩: অর্ডারে "Urgency" ড্রপডাউন ও "Promised by" তারিখের বদলে "কত দিনের ভেতর" (০–৩৬৫, ডিফল্ট ২) + চিপ। API-তে `deliverBy = orderDate + দিন` (`addDays`, UTC) এবং `deliveryWindow` = ০→`today`, ১–২→`two_days`, ৩+→`one_week` (মালিকের নির্দেশ; backend বদল নেই)। অর্ডার সংশোধনের dialog (`order-actions.tsx`) আগের মতো window + তারিখ নেয়।
- ২০২৬-১২-১৩: অর্ডার ফর্মে তারিখ-সারি এক লাইনে তিন কলাম (অর্ডারের তারিখ | কত দিনের ভেতর + চিপ ইনপুটের ডানে | শুধু-পড়ার "Promised by" ঘর); "নতুন গ্রাহক" বাটন গ্রাহক-ঘরের সারিতে; অগ্রিম অংশে `legend`-এর ফাঁক বাদ (legend স্ক্রিনরিডারের জন্য `sr-only`, দেখার শিরোনাম আলাদা)।

- **ডেলিভারির সময় গাড়ি ভাড়া (২০২৬-১২-১৩):** মালিকের নির্দেশে ডেলিভারির ফর্মে "গাড়ি ভাড়া আদায়" ঘর ও পদ্ধতি (ডিফল্ট `cash`, তালিকা `GET collection-methods`); API আদায় বানায় (backend `docs/API.md` সিঙ্ক)। ঘর শুধু `collection.create` থাকলে, না থাকলে `collection-methods`-ও ডাকা হয় না। আদায়ের তালিকা/বিস্তারিতে `freightAmount` কলাম ও ডেলিভারির লিংক; সারাংশে ৪টা ভাড়ার কার্ড (`totalFreightAmount` থাকলে); ডেলিভারির তালিকা/বিস্তারিতে `freightCollected` (শুধু উত্তরে থাকলে)। ডেলিভারি তৈরির পর `COLLECTION_REFRESH`-ও রিফ্রেশ (বাতিল/সংশোধনে নয়)। "বাকি কত" ব্রাউজারে হিসাব নয়, সেভের পর API থেকে।
- KPI: মাসিক/অর্থবছরের সংখ্যা আলাদা কার্ড নয়, মোট কার্ডের note-এ (কেনা ও বিক্রির মাসিক পরিমাণ, অর্ডার/ডেলিভারি ২ কার্ড); নতুন API call নেই (২০২৬-১২-১৩)।
- **ইনপুট ঘরের রঙ (২০২৬-১২-১৩):** form-এর বাক্স ও ভেতরের ঘর দুটোই `surface` (সাদা) হওয়ায় ঘর আলাদা চেনা যেত না। নতুন টোকেন `--field` (ধূসর ভরাট) ও `--field-border` (৩:১-এর বেশি), শুধু `inputClass`-এ; সব form একসাথে ঠিক। কনট্রাস্ট টেস্টে জোড়া যোগ।

## ২০২৬-১২-১৩: Dashboard দ্রুত লোড (প্রথম পর্ব)

- **কারণ:** deploy করা সাইটে প্রতিটা API call ~৪৫০ms (দূরত্ব); dashboard পাতা `/auth/me` ও প্রথম ১২টা request-এর জন্য পরপর অপেক্ষা করে HTML পাঠাত, তাই সাদা পর্দা ২s+। অডিটে LCP উপাদান ছিল commission panel-এর পাদটীকা।
- **বদল:** পাতার ডেটা-অংশ `<Suspense>`-এ (`DashboardData`), fallback `DashboardSkeleton` (একই grid ও মাপ, কোনো লেখা নেই)। shell ও skeleton সেশন জানার সঙ্গে সঙ্গে যায়; অঙ্ক একই response-এ পরে আসে। route-স্তরের `loading.tsx` নয়, কারণ আগের সিদ্ধান্তে একাধিক shape বদলের সমস্যা ছিল।
- **prefetch বাড়ল:** fiscal-year `kpis` ও `finance-summary`, `dashboard/settings`, `product-units` (আগে এগুলো hydration-এর পরে ব্রাউজার ডাকত, waterfall)। `unitsQuery` factory `master-data/units-query.ts`-এ (`'use client'` ছাড়া, যাতে server ব্যবহার করতে পারে)।
- **যা করা হয়নি:** pending query dehydrate করে অপেক্ষাহীন stream পরীক্ষা করা হয়েছিল; hydration-এ HTML (skeleton) আর প্রথম client render (ডেটা) না মেলায় React #418 ও 4টা e2e ব্যর্থ, তাই বাদ।
- **মাপ (mock API, প্রতি call ১০০০ms):** document-এর প্রথম byte ~২০৩০ms → ~১০৩০ms; অঙ্ক সমেত LCP ~২.১–৩.৩s → ~২.৪s (স্থির); CLS ≤ ০.০৪।

## ২০২৬-১২-১৩: Vercel function region = Singapore (`vercel.json`)

- মালিক জানিয়েছেন Render ও Neon Singapore-এ। Vercel-এর ডিফল্ট region আমেরিকা (iad1), তাই server-এর `/auth/me` ও dashboard prefetch প্রতিটা মহাদেশ পার হচ্ছিল। `vercel.json`-এ `regions: ["sin1"]` দেওয়া হলো, তিনটাই এক জায়গায়।
- `e2e/dashboard-requests.spec.ts`: dashboard-এর কোনো নতুন query prefetch ছাড়া যোগ হলে (ব্রাউজারে ফের round trip) টেস্ট ব্যর্থ হয়।

## ২০২৬-১২-১৩ (২): Dashboard-এ আবার "ফ্রেম আগে, সংখ্যা পরে"; skeleton ও server prefetch বাদ

- **মালিকের মাপ ও মত (deploy করা সাইটে):** পর্ব ১-এর পর LCP ৪.১১s, কিন্তু CLS ০.৪৬ → ০.৫০ (খারাপ)। পুরো-পাতার ফাঁকা skeleton ইউজার-বান্ধব নয়; আগের আচরণ (কার্ড, লেবেল, বাক্স আগে, সংখ্যা পরে) ভালো ছিল। **আগের (২০২৬-১২-১৩) "Suspense + DashboardSkeleton" সিদ্ধান্ত বাতিল।**
- **server prefetch সরানো (`prefetch.ts` মোছা):** Network tab-এ দেখা গেল ১২টা request একসঙ্গে গেলে (pool ১০, প্রতিটা `finance-summary` ~১৪ query) ১s budget-এ শেষ হয় না: HTML ১s আটকে থাকত, তবু ব্রাউজার অর্ধেক আবার চাইত। এখন page `DashboardView` সরাসরি পাঠায়, API-র জন্য কোনো অপেক্ষা নেই।
- **LCP:** commission ও sales panel-এর ফ্রেম (শিরোনাম, legend, footer) এখন সরাসরি import; শুধু recharts-এর অংশ (`commission-lines.tsx`, `sales-bars.tsx`) `dynamic(ssr:false)`, ভেতরে একই মাপের placeholder। আগে পুরো panel recharts chunk-এর জন্য আটকে ছিল, আর footer-ই LCP element ছিল। mock-এ LCP ~৫০০ms (আগে ২–৩s+)।
- **CLS:** সারি/ব্লক এখন অনুমতি দেখে (ডেটা এলে নয়) জায়গা নেয়, মান আসা পর্যন্ত `—`: Key Information-এর খরচ (`product.cost.view` ও `profit.view`) ও credit (`customer.due.view`), Financial Summary-র নিট মুনাফা ও ক্যাশ-ফ্লো (`profit.view`), আগের মাসের তুলনার লাইন (অদৃশ্য কিন্তু উচ্চতা ধরা)। KPI placeholder-এর উচ্চতা আসল সংখ্যার সমান (`1.5625rem`)। ৪ viewport × ২ ভাষায় ধীর mock-এ CLS ≤ ০.০০১ (আগে ০.০২ পর্যন্ত; মালিকের ০.৫০ আমি পুনরুৎপাদন করতে পারিনি, deploy-এর পর মালিক মাপবেন)।
- `e2e/dashboard-requests.spec.ts`: dashboard-এর request সংখ্যার সীমা (এখন ১৫) ও "একই request দুবার নয়", নতুন query নীরবে যোগ হওয়া ঠেকাতে।

## ২০২৬-১২-১৩ (৩): Dashboard এক `overview` অনুরোধে, খুচরা query অপেক্ষায়

- **কারণ:** ১৫টা আলাদা অনুরোধ (API-র pool ১০, প্রতিটা ~৪০০ms)। API-তে `GET dashboard/overview` যোগ হয়েছে (docs/API.md)।
- **ব্যবহার:** `useDashboardOverview` (`overview.ts`) এক অনুরোধে সব আনে এবং `fileParts` প্রতিটা অংশ **ওই অংশের নিজের query-key-তে** (`dashboardKpisQuery(...).queryKey` ইত্যাদি, একই factory) বসিয়ে দেয়। তাই কার্ডের নিজস্ব hook ডেটা তৈরি পায়, আর কোনো কার্ড/টেস্ট বদলাতে হয়নি। window ব্রাউজার নিজে পাঠায় (key-র সঙ্গে হুবহু), সার্ভারে নতুন করে বানানো হয় না।
- **gate (`overview-gate.tsx`):** overview চলাকালীন (`isFetching`) dashboard-এর hook-গুলো `enabled: false`; শেষ হলে (সফল বা ব্যর্থ) ছাড়া পায়। ব্যর্থ হলে (`retry: false`, কোনো ত্রুটি দেখানো হয় না) কার্ডগুলো আগের মতো একটা একটা করে চায়, তাই পুরনো API-তেও পাতা চলে (deploy ক্রম নিরাপদ)। gate-এর বাইরে (অন্য পাতা) hook আগের মতো সঙ্গে সঙ্গে চলে।
- **থেকে যা বাকি:** `product-units` (এককের নাম) ও সাইডবারের অপেক্ষমাণ-সংখ্যা আলাদা অনুরোধ; অনুমতি না থাকা অংশ (যেমন ক্যাশ-বই) পুরনো নিয়মে নিজে চেয়ে 403 পায়।
- `e2e/dashboard-requests.spec.ts`-এর সীমা ১৫ → ৪, আর "কোনো অংশ আলাদা চায় না" যাচাই।
- **Dashboard-এর overview দুই ভাগে, সমান্তরালে (২০২৬-১২-১৩):** মাপে দেখা গেল ধীরতা একটা অনুরোধের ~১০৯ query-র সারিতে (pool ১০), আর ভারী `finance` হালকা সংখ্যা আটকে রাখছিল। তাই `part=core` ও `part=finance` একসঙ্গে শুরু; প্রতিটা কার্ড নিজের ভাগ এলেই ভরে (`OverviewGate` এখন `{core, finance}`)। কোনো ভাগ ব্যর্থ হলে সেই ভাগের কার্ড আগের মতো আলাদা call-এ ফেরে। **ডিপ্লয়ের ক্রম: আগে API (`part` না চিনলে 400), পরে web।**

## Security headers (২০২৬-১২-১৪, অডিটের পর)

- `next.config.ts` সব উত্তরে CSP (`frame-ancestors 'none'`, `object-src 'none'`, `connect-src 'self'`, `form-action 'self'`), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` দেয়। `script-src`-এ `'unsafe-inline'` রাখা হয়েছে: Next.js hydration-এর inline script লেখে, nonce নিলে প্রতিটা পেজ প্রতি অনুরোধে render করতে হবে (পারফরম্যান্স ও ক্যাশ নষ্ট)। ফন্ট `next/font` দিয়ে নিজের সাইট থেকেই আসে।
- `APP_ORIGIN` production-এ বাধ্যতামূলক করা হয়নি (চালু সাইট ভাঙতে পারে); README-তে "দিন" বলা আছে। `/auth/resume`-এ `Sec-Fetch-Site` বাধা দেওয়া হয়নি: বাইরের লিঙ্ক (WhatsApp) থেকে এসে access cookie-র মেয়াদ গেলে ব্যবহারকারী অকারণে লগইন পাতায় যেত; ঝুঁকি শুধু জোর করে refresh ঘোরানো (ক্ষতি নেই)।

## Enterprise Dashboard-এর কার্ডে ব্যবসাভেদে শিরোনাম (২০২৬-১২-১৪)

- `GET /auth/me`-এর প্রতিটা ব্যবসায় এখন `principalSupplier` ও `cardHeading` (`{nameEn, nameBn} | null`) আসে (jesan_api PR #59)। `MeBusiness`-এ দুটো যোগ হলো।
- `(enterprise)/page.tsx`: কার্ডের heading = `business.cardHeading` থাকলে তার নাম, না হলে আগের ডিফল্ট অনুবাদ (`dashboard.cardHeading`, "Jesan Enterprise") — অপরিবর্তিত থাকা ব্যবসার (Akij) জন্য হুবহু আগের মতোই দেখাবে। name = `business.principalSupplier` থাকলে তার নাম, না হলে ব্যবসার নিজের নাম (আগের আচরণ)।
- কোনো migration/schema বদল নেই (backend-এর `config` JSON-ভিত্তিক); frontend-এও শুধু optional field, তাই পুরনো `GET /auth/me` উত্তরেও (ফিল্ড অনুপস্থিত থাকলেও, যেহেতু `| null` টাইপ) ভাঙবে না — যদিও backend সবসময় `null` পাঠাবে বলে আশা করা হচ্ছে, deploy-ক্রম নিয়ে চিন্তার দরকার নেই।

## Enterprise Dashboard redesign — মালিক-অনুমোদিত ব্যতিক্রম (২০২৬-১২-১৪)

- মক-আপ অনুযায়ী কার্ড redesign (`src/core/ui/business-card.tsx`, `(enterprise)/page.tsx`): hue accent (`src/core/ui/dash-hues.ts`, ইতিমধ্যে contrast-test করা `--dash-{blue,green,purple,orange}-*` token, `kpi-tile.tsx`-এর মতোই কিন্তু core-এ, যাতে core module import না করে), generic by-type description (`dashboard.cardDescription`), round arrow বাটন।
- **Akij/BSRM-ROD/Unique Cement-এর জন্য নির্দিষ্ট লোগো ছবি** (`src/app/(app)/(enterprise)/business-logo.ts`) ব্যবসার `nameEn`-এর সাথে keyword-match করে বসানো হয়েছে — মালিকের সরাসরি অনুমোদনে, যদিও এটা "ব্যবসার নাম কোডে নয়" নিয়মের সচেতন ব্যতিক্রম। আসল business `slug` এই repo থেকে জানা যায় না বলে নাম-ভিত্তিক মিল ব্যবহার করা হয়েছে; মিল না পেলে generic initials badge দেখায় (ভাঙে না)। ছবি তিনটা (`public/dashboard/logos/{akij,bsrm-rod,unique-cement}.png`) মালিক ফাইল হিসেবে দিলে বসবে এতক্ষণ `existsSync` দিয়ে না থাকলে initials badge-এই পড়ে।
- **"Jesan Footware · Coming Soon" কার্ডটা পুরোপুরি হার্ডকোড** (নাম, টাইপ, বর্ণনা — `dashboard.comingSoon.*`) — মালিকের সরাসরি অনুমোদনে, কোনো API/ডেটা নেই এর পেছনে, non-interactive (কোনো href নেই)।
- **"Add More Business" কার্ড** static/অকার্যকর (কোনো href/action নয়) — business-তৈরির API এলে পরে সক্রিয় করতে হবে। TODO: backend-এ business-creation endpoint এলে এটাকে আসল flow-এ যুক্ত করা।

## Enterprise Dashboard: card description সরানো, switcher-এ company name (২০২৬-১২-১৪, আগেরটার সংশোধন)

- মালিক চাননি কার্ডে generic "Manage your {type} business operations." লাইন — সরিয়ে ফেলা হলো (`BusinessCard`-এর `description` prop, `dashboard.cardDescription` key সম্পূর্ণ বাদ)।
- Topbar-এর business switcher (`business-switcher.tsx`) আগে শুধু ব্যবসার নিজের নাম দেখাত; এখন Enterprise Dashboard কার্ডের সাথে একই precedence ব্যবহার করে: `principalSupplier` থাকলে তার নাম, না হলে ব্যবসার নিজের নাম — নতুন shared helper `businessDisplayName()` (`src/core/auth/types.ts`), দুই জায়গাতেই (`business-switcher.tsx`, `(enterprise)/page.tsx`) reuse করা।
- Akij-এর জন্য এটা ঠিকমতো কাজ করতে `jesan_api`-তে (PR #60) তার `principalSupplier`-ও পূর্ণ কোম্পানির নামে বদলানো হয়েছে (আগে ছোট নাম "Akij Cement" ছিল, যা switcher-এ ভুল দেখাত)। ইনভয়েস/রিসিট-এর issuer name (`sales/print/shared.tsx`) অপরিবর্তিত — ওটা ব্যবসার নিজের আইনি নাম হওয়াই ঠিক।
- **সংশোধন (২০২৬-১২-২৫, মালিকের নির্দেশ):** switcher-এর বাটন ও তালিকায় আবার ব্যবসার নিজের নাম (Jesan Enterprise, Zisan Traders, …), প্রধান সরবরাহকারীর নয়। Dashboard-এর কার্ড অপরিবর্তিত: উপরে ব্যবসার শিরোনাম, নিচে সরবরাহকারীর নাম (`businessDisplayName()` এখন শুধু সেখানে)।

## গতিশীল সরবরাহকারী, বাকিতে কেনা ও সাপ্লায়ার পেমেন্ট (২০২৬-১২-১৫, frontend — jesan_api PR #61-এর সাথে)

- **সরবরাহকারী এখন পুরোপুরি CRUD:** আগে `suppliers` পেজ শুধু-পড়ার ছিল (স্থির ডেটা ধরে নেওয়া)। এখন `Customer`-এর মতোই তৈরি/সম্পাদনা/নিষ্ক্রিয়/ledger — `suppliers-list.tsx`, `supplier-form.tsx`, `supplier-detail.tsx`, `supplier-tabs.tsx`, `supplier-header.tsx`, `supplier-ledger.tsx` নতুন ফাইল, পুরনো একক `suppliers.tsx` মোছা হয়েছে।
- **`openingBalance` signed, `creditLimit` unsigned ও শুধু তথ্যের জন্য:** backend DTO (`SIGNED_MONEY_PATTERN` vs `MONEY_PATTERN`) গ্রেপ করে নিশ্চিত করা হয়েছে। ঋণাত্মক opening balance মানে আমরা সরবরাহকারীকে অগ্রিম দিয়েছি (Customer-এর মতোই)। Credit limit ফর্মে স্পষ্ট লেখা আছে এটা কখনো কেনায় বাধা দেয় না (`creditLimitHint`)।
- **কেনায় নগদ/বাকি/আংশিক:** `purchase-form.tsx`-এ নতুন "Payment" ধাপ (radio: full/credit/partial)। `full` হলে `paidAmount` পাঠানো হয় না (ডিফল্ট পুরো টাকা শোধ ধরে নেয়), `credit` হলে `paidAmount: "0"`, `partial` হলে টাইপ করা মান (`compareMoney` দিয়ে validate করা হয় grandTotal-এর চেয়ে কম কিনা — ব্রাউজারে কোনো টাকার যোগ-বিয়োগ হয় না)। Payment method `GET supplier-payment-methods` থেকে, ডিফল্ট প্রথমটা।
- **সরবরাহকারী payment (`supplier-payment-form.tsx`):** `Collection`-এর হুবহু কপি — সরবরাহকারী detail পেজের "Pay a supplier" মেনু আইটেম থেকে modal-এ খোলে, `supplier.payment.create` অনুমতি লাগে।
- **সরবরাহকারীর জন্য change-request (correction) বাটন ইচ্ছাকৃতভাবে নেই:** backend-এর `docs/API.md` §12-এর change-request `entityType` তালিকায় `supplier` নেই (purchase ও supplier_payment আছে, কিন্তু supplier নিজের ফিল্ড — openingBalance/creditLimit/isActive — এর জন্য কোনো entityType backend এখনো বানায়নি)। তাই `useSupplierRequestTarget` সবসময় `null` ফেরত দেয়: non-owner staff-এর জন্য balance/credit-limit শুধু-পড়ার দেখায়, কোনো "correction চাও" বাটন নেই (ভাঙা ফিচার না বানানোই ভালো)। backend-এ supplier entityType যোগ হলে এটা বাস্তবায়ন করতে হবে।
- **Playwright e2e-তে `PW_CHROMIUM_PATH`:** এই container-এ `/opt/pw-browsers/`-এ শুধু `chromium`/`chromium-1243` আছে, Playwright-এর ডিফল্ট প্রত্যাশিত ভার্সন (headless-shell-1255) নেই। `playwright.config.ts`-এ আগে থেকেই থাকা `PW_CHROMIUM_PATH` escape hatch ব্যবহার করে (`PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e`) সব টেস্ট চালানো হয়েছে — এটা শুধু এই পরিবেশের জন্য, কোড/config বদল নয়।

## ২০২৬-১২-১৬: Purchase-এর correct-dialog-এও এখন `paidAmount`/`paymentMethod`

- আগের সিদ্ধান্তে (১৫ ডিসেম্বর) correct-dialog-এ `paidAmount`/`paymentMethod` সম্পাদনার সুযোগ রাখা হয়নি। মালিকের অনুরোধে এখন যোগ করা হলো: `purchase.edit` + `product.cost.view` থাকা ইউজার (owner) correct-dialog-এ Full cash/Full credit/Part cash-part credit বেছে নিতে পারেন, ঠিক purchase-form-এর payment ধাপের মতোই (radio + আংশিক হলে টাকার ঘর + পদ্ধতির select)।
- **"Full" অপরিবর্তিত থাকলে `paidAmount` পাঠানো হয় না:** docs/API.md বলছে লাইন বদলালে আর `paidAmount` আলাদা না দিলে, আগে পুরো-পরিশোধ (নগদ) থাকলে নতুন মোটও পুরো-পরিশোধ থাকে — ব্যাকএন্ড নিজেই এটা ঠিক রাখে। তাই payment মোড 'full'-ই থাকলে (বদলায়নি) `paidAmount` patch-এ যোগ করা হয় না, লাইন যতই বদলাক। মোড Credit/Partial থেকে Full-এ আনলে তখনই নতুন মোট (`computeTotal()`, edited লাইন ধরে BigInt-ভিত্তিক `multiplyMoney`/`sumMoney`, কোনো Number নয়) পাঠানো হয়। Credit/Partial মোডে মান আগেরটার থেকে আলাদা হলেই শুধু পাঠানো হয় (`sameMoney` দিয়ে তুলনা)।
- **Reason বাধ্যতামূলক এখন payment বদলালেও:** `correct.reasonNeeded`-এর বাংলা/ইংরেজি লেখা আপডেট হয়েছে ("...prices or payment change")।
- **Staff-এর (purchase.edit নেই) request-target-এও `paidAmount`/`paymentMethod` যোগ হলো:** `docs/API.md` §12-এ এই দুই ফিল্ড `purchase` entityType-এর change-request-এ আগে থেকেই সমর্থিত ছিল (শুধু frontend-এ বাদ ছিল)। এখন `!canEdit` হলে এই দুটো "Request a correction" dialog-এও দেখা যায় (money ও money field হিসেবে); `paymentMethod` কোনো enum validator নেই এখানে (generic request-dialog শুধু ফিক্সড টাইপ নেয়), approver backend-এর ভ্যালিডেশনেই ভুল মান ধরবে।
- `approvals.fields`-এ নতুন `paidAmount`/`paymentMethod` label key (দুই ভাষাতেই) যোগ হলো যাতে request-dialog জেনেরিক key না দেখিয়ে এই লেবেল দেখায়।

## ২০২৬-১২-১৬ (২): পেমেন্ট মেথড ঘর এখন "এখন টাকা দেওয়া হচ্ছে কিনা" দেখে, "full" কিনা দেখে নয়

- মালিক ধরিয়ে দিলেন একটা অসামঞ্জস্য: purchase-form ও correct-dialog দুই জায়গাতেই মেথড select শুধু `payment !== 'full'` হলে দেখানো হচ্ছিল — মানে **Full cash**-এ মেথড জিজ্ঞেসই করা হতো না (সার্ভারে সবসময় `"cash"` সেভ হতো, বিকাশ/ব্যাংকে পুরো টাকা দিলেও লেখার উপায় ছিল না), অথচ **Full credit**-এ (কিছুই এখন দেওয়া হচ্ছে না) মেথড দেখানো হতো, যেটার আসলে কোনো মানে নেই।
- ঠিক করা হলো: শর্ত এখন `payment !== 'credit'` — অর্থাৎ এখন সত্যিই কোনো টাকা হাতে-হাতে যাচ্ছে কিনা (full বা partial) তার ওপর ভিত্তি করে মেথড দেখানো হয়, "পুরো" কিনা তার ওপর নয়। Credit-এ কিছুই এখন দেওয়া হয় না বলে মেথডের ঘরই নেই।
- `purchase-form.tsx` (তৈরির সময়) ও `purchase-actions.tsx`-এর correct-dialog দুই জায়গাতেই UI-র শর্ত এবং পাঠানোর শর্ত (`payment !== 'credit' && chosenMethod`) একইভাবে বদলানো হয়েছে। docs/API.md-এর নিয়ম অনুযায়ী `paymentMethod`-এর বৈধতা `paidAmount > 0` হলেই প্রযোজ্য, যা full ও partial দুটোতেই সত্যি — তাই এই দুই অবস্থাতেই মেথড পাঠানো নিরাপদ।
- টেস্ট: পুরনো "owner switches a cash purchase to credit and changes the method" টেস্টকে ভেঙে দুটো করা হলো — একটায় credit-এ মেথড ঘরের অনুপস্থিতি যাচাই, আরেকটায় নতুন কেস "owner changes only the method of a fully-paid purchase" (full cash রেখেই শুধু মেথড বদলানো, paidAmount patch-এ না গিয়ে শুধু paymentMethod)।

## ২০২৬-১২-২১: Investment (Capital) module-এর frontend — `src/modules/dealership/capital`

- **ব্যাকএন্ড শেষ ছিল** (jesan_api `main`, #62: capital entries, ব্যবসাগুলোর মধ্যে টাকা সরানো, ফান্ড-নিয়ন্ত্রণ); frontend-এ কিছুই ছিল না, তাই পুরো মডিউল বানানো হলো: `/b/[slug]/capital` (ফান্ড অবস্থান + ফান্ড-নিয়ন্ত্রণ), `/capital/entries` (পুঁজি জমা/তোলা), `/capital/transfers` (ঋণ/ফেরত/পুঁজি হিসেবে অন্য ব্যবসায় টাকা)। সব `capital.view` / `capital.manage`, শুধু মালিক-স্তর। মেনুতে `accounts`-এর পরে "পুঁজি ও ফান্ড"।
- **পদ্ধতির তালিকা = তিনটা বিদ্যমান endpoint-এর ইউনিয়ন:** ব্যাকএন্ডের `allMethods` হলো `collectionMethods ∪ expenseMethods ∪ supplierPaymentMethods`, কিন্তু এর নিজস্ব endpoint নেই। তাই `useFundMethods` তিনটা hook জোড়া দেয়; একটায় 403 এলেও বাকিগুলো চলে, সবকটা ব্যর্থ হলে তবেই ত্রুটি।
- **Profit check অনুরোধে চলে:** `fund/position?check=true` ধীর অংশ। পাতা খুললে `check=false` (ডিফল্ট), "Run the check" চাপলে তবেই `check=true`।
- **গ্রহীতা ব্যবসার তালিকা সেশন থেকে:** `GET auth/me`-র ব্যবসাগুলোর মধ্যে যেখানে `capital.manage` আছে, বর্তমানটা বাদে। না থাকলে ফর্মের বদলে EmptyState। মেলানো হয় API-র `COUNTERPART_BUSINESS_*` ত্রুটিতেও।
- **অন্য ব্যবসার cache-ও মোছে:** transfer তৈরি/বাতিলে দুই ব্যবসারই ফান্ড, ক্যাশবুক, হিসাব, রিপোর্ট ও ড্যাশবোর্ডের key invalidate।
- **ফান্ড-নিয়ন্ত্রণ চালু/বন্ধে `ConfirmDialog`;** চালু করলে বর্তমান ব্যালেন্স দেখানো হয় যাতে মালিক জানেন কী ঘটবে।
- **বিদ্যমান পর্দা:** হিসাবের খাতায় নতুন ধরন `capital_in/out`, `transfer_in/out`; ক্যাশবুকে `totals`-এর চারটা নতুন ঘর (কিছু নড়লে তবেই একটা ছোট বক্স, ব্রাউজারে যোগ-বিয়োগ নেই); সম্মিলিত রিপোর্টের bridge-এ `financingNet` (netProfit − creditSales − stockBuildUp − manualNet + financingNet = cashFlowNet)।
- **`TabNav`-এ প্রতি-আইটেম `exact`:** "Overview" ট্যাব যেন ভেতরের পাতায় জ্বলে না থাকে।
- **নতুন আইকন `landmark`** (`navIcons`)।

## ২০২৬-১২-২১: Investor (কে টাকা দিল) — পুঁজি পাতায় নতুন "Investors" ট্যাব

- backend `investors` (ব্যবসা-পিছু) ও বাধ্যতামূলক `investorId` অনুযায়ী `src/modules/dealership/capital`-এ: তালিকা (`investors-list`), যোগ/সম্পাদনা (`investor-form`), বিস্তারিত (`investor-detail`), পুঁজি-ফর্মে বাছাই (`investor-picker`)। সব সংখ্যা (কতবার, মোট, নিট) API-র; ব্রাউজারে কোনো হিসাব নেই।
- **ব্যবসা-investor** (অন্য ব্যবসা থেকে আসা টাকা) তালিকায় "ব্যবসা" সারি, তার পাতা `investors/from-business/[businessSlug]`-এ (শুধু-পড়া: সম্পাদনা বা নিষ্ক্রিয় নেই, কারণ ওটা ট্রান্সফার থেকে পড়া; সব ট্রান্সফার `fund-transfers?counterpart=` দিয়ে)। পুঁজি-ফর্মের বাছাইয়ে শুধু মানুষ আসে, ব্যবসা নয় (ব্যবসার নামে টাকা বসে ট্রান্সফার দিয়ে)।
- পুঁজি-ফর্ম ছাড়াই যেন ফর্ম ছাড়তে না হয়, তাই বাছাইয়ের পাশে "নতুন investor যোগ" inline (`capital.manage` থাকলে); যোগ হলেই সেটা বাছা হয়। তালিকা খোঁজ দিয়ে সংকীর্ণ হয় (প্রথম ১০ জন), বেশি হলে সেটা লেখা থাকে।
- নিষ্ক্রিয়/আবার-সক্রিয় আলাদা dialog-এ কারণসহ (`VoidDialog` পুনর্ব্যবহার, PATCH `{ isActive, reason }`); পুরনো এন্ট্রি আগের মতোই গোনা হয়।
- refresh: পুঁজি এন্ট্রি বা ট্রান্সফার সেভ/বাতিলে `investors`-ও (সংখ্যা বদলায়); investor বদলালে `investors` ও `capital` (এন্ট্রিতে নাম দেখায়)। নতুন ত্রুটির code `INVESTOR_REQUIRED`, `INVESTOR_NOT_FOUND_OR_INACTIVE`, `INVESTOR_NOT_FOUND` (`apiErrors.codes`)।
- `docs/API.md` jesan-api `main` থেকে হুবহু কপি। নতুন প্যাকেজ নেই।

## ডাটাবেস রিসেট, শুধু development (২০২৬-১২-২১)

- **Settings-এর নিচে "Danger Zone" কার্ড** (সব ট্যাবে, `settings/layout.tsx`), শুধু `isPlatformOwner`-এর জন্য; এটা UI সুবিধা, আসল সুরক্ষা API-তে (`ALLOW_DB_RESET=true`, owner, পাসওয়ার্ড, `RESET`)। browser জানে না সুইচ চালু কি না, তাই বাটন দেখায় আর বন্ধ থাকলে 403 `DATABASE_RESET_NOT_ALLOWED`-এর বার্তা দেখায়।
- **সফল হলে পুরো cache stale:** `invalidateQueries({ predicate: () => true })` (filter আছে, তাই ESLint নিয়ম মানে) + `router.refresh()` (server component-এর ডেটার জন্য)। একমাত্র জায়গা যেখানে সব key একসাথে বদলায়, কারণ সব ডেটাই বদলেছে। এই প্রজেক্টে SWR বা আলাদা store নেই।
- **Toast:** আগে ছিল না; `src/core/ui/toast.tsx` (একবারে একটা, ৬ সেকেন্ডে মিলিয়ে যায়, `role="status"`), `(app)` layout-এ `ToastProvider`।
- **পাসওয়ার্ড** শুধু component state-এ, পাঠানোর পর (সফল বা ব্যর্থ) মুছে ফেলা হয়।
- **রিসেটের পর** মূল সরবরাহকারী ও ডিফল্ট খরচের ধরন ফিরতে backend-এ `npm run db:seed` লাগে (API-র DECISIONS.md)।

- **রিসেট production-এও (২০২৬-১২-২১):** API-র সুইচ `ALLOW_DB_RESET=true` থাকলে যেকোনো পরিবেশে চলে; "শুধু development" লেখা বার্তা থেকে সরানো হয়েছে।

## ফান্ডের থলি ও পদ্ধতির মধ্যে সরানো (২০২৬-১২-২১)

jesan-api-র একই দিনের সিদ্ধান্ত (পদ্ধতি-ভিত্তিক ফান্ড-চেক, `method-transfers`) অনুযায়ী; সংখ্যা সব API-র, ব্রাউজারে কোনো হিসাব নেই।

- **নতুন ট্যাব ও তিন পেজ** `/b/[slug]/capital/method-transfers` (তালিকা, `new`, `[id]`)। শুধু `capital.view`/`capital.manage` (মালিক), আর কোনো নতুন অনুমতি নেই। ফর্মে একই `Idempotency-Key` (ফর্ম খোলার সময় একবার) + ref-guard; ব্যর্থ হলে লেখা মান থাকে।
- **"এখন খরচ করা যায়" কলাম** `fund/position`-এর `byMethod[].available` থেকে হুবহু; ফর্মের "এই পদ্ধতিতে এখন … আছে" একই সংখ্যা। কোন পদ্ধতি থেকে সরাবে তা ডিফল্টে প্রথম যে থলিতে টাকা আছে (API-র `available > 0`), না থাকলে তালিকার প্রথমটা। পদ্ধতির তালিকা আগের মতো তিন তালিকার union (`useFundMethods`)।
- **409 `FUND_INSUFFICIENT`-এ `details.method` থাকলে** `useErrorMessage` বলে কোন পদ্ধতির থলি খালি ("… Bank transfer-এ যথেষ্ট টাকা নেই, আগে সেখানে টাকা সরান"); পদ্ধতির নাম `dealership.expenses.methodNames` থেকে (না থাকলে key-ই)। এটা core-এ রাখলাম কারণ কেনা, খরচ, সরবরাহকারী-পেমেন্ট, পুঁজির ফর্ম সবই একই ত্রুটি পায়; কোনো অঙ্ক দেখানো হয় না (API পাঠায়ও না)। `details` না থাকলে আগের সাধারণ বার্তা।
- **সেভের পর রিফ্রেশ:** `methodTransfers` + ফান্ড, ক্যাশ বই, Accounts, ড্যাশবোর্ডের key (পুঁজির মতো `MONEY_REFRESH`); 409 পেলে তালিকাও রিফ্রেশ (থলি বদলে গিয়ে থাকতে পারে)।
- **ফান্ড-নিয়ন্ত্রণ চালুর সাবধানবাণী আলাদা করে যোগ করিনি:** "এখন খরচ করা যায়" কলাম ও থলির নোট (`availableNote`) নিয়মটা ওই পাতাতেই বলে দেয়; চালু করার ডায়ালগ আগের মতো।

## ২০২৬-১২-২২ — ব্যাংক ও মোবাইল অ্যাকাউন্ট (web)

- "ব্যাংক অ্যাকাউন্ট" আলাদা সাইডবার পাতা (`cashbook.view` বা `payment.account.manage`); ব্যালেন্স ও বিবরণী API থেকে, ব্রাউজারে হিসাব নয়।
- ফর্মে অ্যাকাউন্টের ঘর শুধু পদ্ধতির সক্রিয় অ্যাকাউন্ট থাকলে; একটাই থাকলে আপনা থেকে বাছা। সংশোধনে পদ্ধতির ধরন না বদলালে পুরনো (খালিও) অ্যাকাউন্ট যেমন আছে থাকে।
- সংশোধনের অনুরোধে অ্যাকাউন্টের ঘরের জন্য core request dialog-এ সাধারণ `select` ধরন যোগ; অনুমোদনের পাতায় id-র বদলে "নিচে দেখুন", নাম আসে API-র প্রভাবের লাইনে।
- সরবরাহকারী পেমেন্ট বন্ধ থাকায় তাতে অ্যাকাউন্ট নেই।

## ২০২৬-১২-২২ — পুঁজি ও ফান্ডের নতুন ডিজাইন, শুরুর হিসাব এখানে

- **শুরুর হিসাব Settings থেকে `/b/:slug/capital/opening-balance`-এ** (মালিকের নির্দেশ); পুরনো পথ redirect করে। অনুমতি আগের `opening.balance.*`; তাই "পুঁজি ও ফান্ড" মেনু `capital.view` অথবা opening-balance অনুমতিতে দেখায়, ট্যাবগুলো যার যার অনুমতিতে। API বদলায়নি।
- পুঁজির পাতাগুলোর নিজস্ব KPI কার্ড, প্যানেল ও টেবিলের রূপ `capital/ui.tsx`-এ (`--dash-*` টোকেন; পঞ্চম রঙে আগের `aqua` টোকেন)।
- KPI-র সংখ্যা শুধু API থেকে: এন্ট্রি ও স্থানান্তরের পাতায় সব সময়ের মোট (ফিল্টারে বদলায় না), পদ্ধতির পাতায় `fund/position`-এর "এখন খরচ করা যায়", শুরুর হিসাবে শুধু `goLiveCheck`।

## ২০২৬-১২-২২ — ব্যালেন্সশিট ও ঋণ

- ২০২৬-১২-২২ — **ব্যালেন্সশিট পাতা** (`/b/[slug]/balance-sheet`, `capital.view`): সব অঙ্ক ও "বদল" API-র; ব্রাউজারে কোনো টাকার হিসাব নেই। দৈনিক = সেই দিন বনাম আগের দিন; মাসিক/বার্ষিক (জুলাই–জুন) = সময়ের শেষ (চলমান হলে আজ) বনাম আগের সময়ের শেষ। লেনদেনের প্যানেল টাকা ঢোকা/বেরোনো (বিক্রি/কেনা চিপে সেই তালিকা), নিচে ডেলিভারি ও কেনার মোট। গরমিল থাকলে লুকানো হয় না। মকআপের নমুনা সংখ্যা মেলে না, তাই অনুসরণ করা হয়নি। পাতা প্রতিবার খোলায় নতুন করে পড়ে (`refetchOnMount: 'always'`), প্রতিটা mutation-এর refresh তালিকায় যোগ করার বদলে। ঋণের পাতা এর ভেতরে (`/balance-sheet/loans`)। প্রিন্টে থিম সাময়িক light।

## ২০২৬-১২-২২ — ব্যালেন্সশিটের ব্যাজ ও ব্যাংক অ্যাকাউন্টের রূপ

- মালিকের নির্দেশ: "হিসাব মিলেছে" ব্যাজ ফিল্টারের সারিতে (প্রিন্টে তারিখের পাশে), KPI কার্ড পুরো প্রস্থে। ব্যাংক অ্যাকাউন্টের তালিকা ও স্টেটমেন্ট পুঁজি পাতার `capital/ui.tsx`-এর কার্ড, প্যানেল ও টেবিলে; হিসাব বা API বদলায়নি।

## রসিদ ও ভাউচার (২০২৬-১২-২৪, মালিক অনুমোদিত)

- টাকার প্রতিটা রেকর্ডের `/voucher` পাতা আছে (`src/modules/dealership/vouchers`); অনুমতি মূল রেকর্ড দেখার অনুমতিই, নতুন কোনো অনুমতি নেই।
- টাকা কথায় ব্রাউজারে লেখা হয় (`src/core/i18n/amount-in-words.ts`), শুধু API-র দেওয়া অঙ্কটা বানান করে। ঋণ পরিশোধের রসিদে আসল + সুদ `sumMoney` দিয়ে শুধু দেখানোর জন্য যোগ হয়।
- সরবরাহকারী পেমেন্ট সেভের পর যে পাতায় পাঠানো হতো সেটা ছিল না; `supplier-payments/[id]` পাতা যোগ হলো।

## প্রিন্ট: স্টেটমেন্ট ও তালিকা (২০২৬-১২-২৪)

- তালিকা ও স্টেটমেন্টের প্রিন্ট পেজ `<পেজ>/print`; API থেকে `?all=true` (সর্বোচ্চ ২০০০ সারি), মোট ও চলতি ব্যালেন্স সার্ভারের। পর্দার ফিল্টারই কাগজে যায়; অনুমতি পেজের সমান।
- বাতিল রেকর্ড চিহ্নিত হয়ে থাকে, মোটে ধরা হয় না। গ্রাহক/সরবরাহকারীর স্টেটমেন্টে পণ্য-পরিমাণ-দর টিক তুলে বাদ দেওয়া যায়।
- বিনিয়োগ রিপোর্ট (`reports/investment`, `capital.view`) ও নাম বেছে গ্রাহক/সরবরাহকারীর রিপোর্ট (`reports/statements`); কম্বাইন্ড রিপোর্টে বিনিয়োগ, ঋণ, ট্রান্সফার, সরবরাহকারী পরিশোধ ও অ্যাকাউন্ট ব্যালেন্স (সব সার্ভারের সংখ্যা)।
- গ্রাহক/সরবরাহকারীর রিপোর্ট পেজ: বাঁয়ে নাম+বাকির তালিকা, ডানে পুরো হিসাব (শুরুর বাকি + মাল − টাকা = এখন বাকি, সীমা, লেনদেন); প্রিন্টে "সব সময়ের হিসাব"। সব সংখ্যা API-র, ব্রাউজারে কোনো যোগ-বিয়োগ নয় (তাই "সীমার বাকি জায়গা" দেখানো হয় না)।
- গ্রাহক/সরবরাহকারীর রিপোর্ট পেজ: নাম+বাকির তালিকা থেকে বাছাই; পুরো হিসাব (শুরুর বাকি + মাল − টাকা = এখন বাকি, সীমা, লেনদেন); প্রিন্টে "সব সময়ের হিসাব"। সব টাকার সংখ্যা API-র, ব্রাউজারে যোগ-বিয়োগ নয় (তাই "সীমার বাকি জায়গা" দেখানো হয় না)।
- **২০২৬-১২-২৩:** রিপোর্ট পেজে বাছাই মডালে, হিসাব উপর-নিচে: পণ্য, বাকি অর্ডার, দরসহ অর্ডার/ডেলিভারি/কেনা, টাকা, খাতা; "পুরো রিপোর্ট প্রিন্ট"। যোগফল API-র (`reports/{customers,suppliers}/:id`); ইংরেজিতে "owe"-র বদলে "due"।
- **২০২৬-১২-২৩:** গ্রাহক/সরবরাহকারীর নিজের পাতা আর রিপোর্ট পেজ থেকে একই "পুরো রিপোর্ট" প্রিন্ট হয় (মালিকের দেওয়া ছবির ডিজাইন)। আলাদা স্টেটমেন্ট নেই; চলমান বাকির খাতা রিপোর্টের শেষ অংশ; স্বাক্ষরের দাগ শুধু কাগজে।
- **২০২৬-১২-২৩:** সব টেবিলের শেয়ার্ড `table` স্টাইলে (`capital/ui.tsx`) header row আর কালারফুল (`bg-tint-sky`/`text-fg`, আগে থেকেই contrast-tested) করা হলো, যেন heading row (Name, Code, …) ডেটা থেকে এক নজরে আলাদা বোঝা যায়। Products ও Categories লিস্ট এখন capital/fund-এর মতোই `FilterBar` + shared `table` ব্যবহার করে, এবং সব কলাম (স্টক, শেষ কেনা-দাম, sort order) left-align — আগে numeric কলাম right-align ছিল, যা ভিন্ন ভিন্ন কলামে ভিন্ন alignment দেখাচ্ছিল। Actions কলাম আইকন-বাটন বলে right-aligned রাখা হয়েছে।
- **২০২৬-১২-২৩:** আগের কালারফুল-হেডার/left-align নিয়মটা পুরো software-এ ছড়ানো হলো: `table` ও `FilterBar` এখন সত্যিকারের core (`src/core/ui/list.tsx`)-এ, `capital/ui.tsx` থেকে re-export শুধু পুরনো import ভাঙবে না বলে। সব সাধারণ লিস্ট পেজ (orders, deliveries, collections, purchases, products, categories, customers, suppliers, expenses, stock) একই শেয়ার্ড টেবিল স্টাইল ব্যবহার করছে, ডেটা-কলাম সব left-align (শুধু actions কলাম ডানে, কারণ ওটা আইকন বাটন, ডেটা নয়)। খাতা/লেজার ধাঁচের টেবিল (customer/supplier ledger, cash book, commission, accounts ledger, capital fund-overview, balance sheet, reports) শুধু রঙিন header পেয়েছে — টাকার কলামের right-align অক্ষত রাখা হয়েছে, কারণ হিসাবের খাতায় সব টাকার কলাম সামঞ্জস্যপূর্ণভাবে ডানে রাখাটা প্রতিষ্ঠিত হিসাবরক্ষণ রীতি, products-list-এ যেটা সমস্যা ছিল (কিছু কলাম এলোমেলোভাবে ডানে/বাঁয়ে) সেটা নয়। `TabNav`-এ নতুন `variant="pill"` যোগ হলো (Balance Sheet-এর গোলাকার টগলের ডিজাইন), Products/Categories ট্যাব এখন সেটা ব্যবহার করে।
- **২০২৬-১২-২৩:** Settings আর Approvals পেজের ভেতরের ট্যাব-নেভিগেশনও এখন `TabNav`-এর `variant="pill"` ব্যবহার করে (Balance Sheet/Products-Categories-এর মতো গোলাকার রঙিন toggle), আগের underline-style-এর বদলে।

## মালিক-নির্ধারিত ডিফল্ট মুছে ফেলা (২০২৬-১২-২৩, মালিক অনুমোদিত)

- পেমেন্ট/আদায়/খরচের "পদ্ধতি" (method) ফর্মগুলোতে প্রথম উপলব্ধ পদ্ধতি (প্রায়ই নগদ) লুকিয়ে বেছে নেওয়া থাকত; ভুলে বদল না করলে ব্যাংকের টাকা নগদে ঢুকে যাওয়ার ঝুঁকি ছিল। এখন সব জায়গায় কিছুই বেছে রাখা হয় না — প্রথম ঘর ফাঁকা "বেছে নিন" placeholder, সেভের আগে অবশ্যই বেছে নিতে হবে: `expenses/expense-form.tsx`, `purchases/purchase-form.tsx` (পেমেন্ট পদ্ধতি), `purchases/supplier-payment-form.tsx`, `sales/collections/collection-form.tsx`, `sales/orders/order-form.tsx` (অগ্রিম), `sales/deliveries/delivery-form.tsx` (গাড়ি ভাড়ার পদ্ধতি)।
- কেনার ফর্মে সরবরাহকারীও একইভাবে প্রধান (principal) সরবরাহকারী লুকিয়ে বেছে নেওয়া থাকত; এখন সেটাও ফাঁকা, অবশ্যই বেছে নিতে হবে (তালিকায় প্রধান সরবরাহকারী এখনো "(main supplier)" লেখা দিয়ে চেনা যায়)।
- কমিশন এন্ট্রির "যে পদ্ধতিতে পেলেন" ঘরটা সত্যিকার ঐচ্ছিক (পদ্ধতি না দিলেও টাকা cash-book-এ জমা হয়, এটা পরীক্ষিত ফিচার) — তাই এটা বাধ্যতামূলক করা হয়নি, শুধু "উল্লেখ নেই" লেখাটা "বেছে নিন (ঐচ্ছিক)"-এ বদলানো হলো, যাতে এটা একটা সচেতন পছন্দ মনে হয়, ডিফল্ট অবস্থা নয়।
- খরচের "ধরন" (category)-এর ডিফল্ট এই কাজে বদলানো হয়নি (মালিকের অনুরোধ শুধু "পদ্ধতি" ও সরবরাহকারী নিয়ে ছিল); দরকার হলে আলাদাভাবে জানাতে হবে।
- প্রতিটা সেকশন-পেজের heading (`PageHeader` এর `title`) এখন পেজের ভেতরে না দেখিয়ে টপবারে বিজনেসের নামের ডান পাশে একটা badge (`<h1>`) হিসেবে দেখানো হয় — `PageTitleProvider`/`useRegisterPageTitle` (`src/core/ui/page-title.tsx`) দিয়ে। heading-এর নিচের "… of {business}" বর্ণনা সম্পূর্ণ বাদ (মালিকের অনুরোধ): `PageHeader` এখন শুধু `actions` (থাকলে) রেন্ডার করে। title client-এ hydrate হয়, তাই badge প্রথম রেন্ডারে এক মুহূর্ত খালি থাকে।
- "পাওয়া যায়নি" (404) অবস্থাগুলো আগে `PageHeader` দিয়ে body-তে heading+বর্ণনা দেখাত; title টপবারে সরে যাওয়ায় এগুলো এখন কেন্দ্রস্থ `StatusPage` (`SearchX` আইকন, heading, বর্ণনা, "ফিরুন" লিংক) ব্যবহার করে — `categories/category-detail`, `expenses/categories/expense-category-detail`, `stock/stock-history`, `approvals/detail`।

## ২০২৬-১২-২৩ — "Aurora Glass" থিম (System স্লট → Glass)

- মালিকের নির্দেশে থিম টোগলের ৩য় স্লট "System" (OS-অনুসরণ) সরিয়ে নতুন **"Glass 💎"** থিম বসানো হলো; টোগল এখন **Light · Dark · Glass**। অনুপ্রেরণা: `toys_factory_erp` (hookerp)-এর glassmorphism UI (aurora mesh ব্যাকগ্রাউন্ড, frosted সারফেস, নীল-বেগুনি-মিন্ট প্যালেট)।
- **ডিফল্ট থিম `system` → `glass`** (`config.ts`): নতুন/cookieless ইউজার এখন Glass দেখবে; পুরনো `theme=system` cookie গ্রেসফুলি `glass`-এ ফ্যালব্যাক করে (`resolveTheme`)।
- Glass একটা **light-ভিত্তিক স্থির থিম** (OS ডার্ক/লাইট অনুসরণ আর নেই) — toys_factory নিজেই light-only। নতুন `[data-theme='glass']` টোকেন ব্লক (`tokens.css`); tested জোড়াগুলো solid `#rrggbb` (WCAG AA পাস, `contrast.test.ts`-এ যোগ), translucency শুধু `--surface-glass`/shadow-এ।
- **Glass শুধু Card/Sidebar/Modal-এ** (প্রপোজাল §5/§9.5 অক্ষুণ্ণ) — টেবিল/topbar-এ blur নেই; এই থিমে `--blur-glass` ১২→১৮px (`globals.css`, `html[data-theme='glass']`)। aurora mesh `--aurora-mesh` টোকেন থেকে `<body>`-তে (`background-attachment: fixed`); `/dev/ui`-এর glass প্রিভিউয়ে `.glass-preview-mesh`।
- ফন্ট jesan-এরটাই রাখা হলো (toys-এর Nunito-তে বদলানো আলাদা ব্র্যান্ড-সিদ্ধান্ত, এই কাজে নয়)।
- নিষ্ক্রিয় `[data-theme='system']` CSS ব্লকগুলো (base + `.dash-scope` + `.rpt`) রাখা হলো OS-ডার্ক রেফারেন্স হিসেবে; `system` আর বাছাইযোগ্য নয় বলে এগুলো আর ম্যাচ করে না (ভবিষ্যতে ছাঁটা যায়)।

## ২০২৬-১২-২৩ — "Midnight Royal Blue" থিম (৪র্থ থিম, `night`)

- মালিকের দেওয়া ছবি ও রঙের তালিকা থেকে নতুন গাঢ় থিম; টোগল এখন **Light · Dark · Glass · Midnight Royal Blue**। মালিকের সিদ্ধান্তে **ডিফল্ট Glass-ই** থাকল।
- রঙের অর্থ: সবুজ = বিক্রি/লাভ, বেগুনি = পরিমাণ/কমিশন, কমলা = কেনা, নীল = আদায়। রয়্যাল ব্লু শুধু সক্রিয় মেনু, প্রধান বাটন ও হাইলাইটে।
- লেখার পেছনের সব রঙ solid hex (`tokens.css`), যেন কনট্রাস্ট টেস্ট আসল জোড়াই মাপে; পেছনের আলো, sheen ও কিনারার আভা `src/core/theme/night.css`-এ, সব নিয়ম `[data-theme='night']`-এর ভেতরে। blur আগের মতোই শুধু Card/Sidebar/Modal-এ; টেবিল ও প্যানেলে শুধু আঁকা sheen।
- পেছনের আলো `body::before`-এর fixed স্তরে (`background-attachment: fixed` নয়): স্ক্রলে repaint হয় না, iOS-এও চলে; প্রিন্টে বাদ।
- `app-*` ও `dash-*` ক্লাস (`dash-tile`, `dash-disc`, `dash-badge`, `dash-box`, `dash-pill`, `dash-figure`) শুধু থিমের hook। প্যানেলের সারির ব্যাজ/বক্স, বাটন ইত্যাদির আলাদা টোকেন অন্য তিন থিমে আগের রঙেরই alias।
- মালিকের palette থেকে ছোট সরে আসা: রঙিন কার্ডের ভেতরে গৌণ লেখা `#94A9C8`-এর বদলে `#a3b6d3` (পড়ার সুবিধা); টেবিল/প্যানেলের ভরাট ছবির মতো গাঢ় `#04152f`, `#10264A` বাটন ও মেনুতে।
- সব থিমে দুটো আইকন বদল (ছবির মতো): "Sales & Collection Overview"-এ চার্ট আইকন, "Cash in Hand"-এ wallet।
- **বাগ ঠিক:** `prefers-color-scheme: dark`-এর একটা `:root:not([data-theme='light'])` নিয়ম ডার্ক OS-এ Glass থিমের ড্যাশবোর্ড আইকন কালো করে দিত; এখন শুধু `system` ব্লকে, টেস্টসহ।
- কমিশন চার্টের রেখার `className` রঙ recharts-এর নিজের `stroke`-এর কাছে হেরে যেত; এখন `stroke` prop-এ টোকেন। অন্য থিমে আগের দেখা নীলই (`#3182bd`) রাখা হলো।

## ২০২৬-১২-২৩ — ছাপার কাগজ ব্যবসার নিজের প্যাডের মতো (মালিক অনুমোদিত)

- **রঙ:** ইনভয়েস/ভাউচার/রিপোর্টের নীল (`#1d3c8f`) বাদ; এখন মালিকের কাগজের প্যাডের রঙ, প্যাডের ছবি থেকে সরাসরি নেওয়া। ছবিটা হলদে আলোয় তোলা বলে আগে white balance ঠিক করে (খালি কাগজকে সাদা ধরে) তারপর রঙ নেওয়া হয়েছে — কাঁচা pixel নীলচে দেখাত। মান: গাঢ় সবুজ `#2a6130` (`--doc-accent`, প্যাডের নামের সবুজ `#376b38`-এর একটু গাঢ় রূপ, যাতে সাদায় AA পাস করে ~৭.২:১), ঢেউ `#faf4c7` → `#eaef58` → `#d3e557` → `#acac27` (`--doc-band-*`), রুল `#35584c`, মোটের সারি `#f3f7df`, বিকল্প সারি `#f8faee`। শুধু `.doc-scope`-এ — অ্যাপের স্ক্রিন থিম অপরিবর্তিত।
- **গড়ন:** `PrintDocument`-এর নীল ভরাট হেডার সরিয়ে প্যাডের গড়ন: উপরে লেবু-হলুদ ঢেউ (SVG), তার নিচে ডানে সারিবদ্ধ গাঢ় সবুজ ছাপার নাম, স্বত্বাধিকারী, কী কারবার, আন্ডারলাইন করা ডিস্ট্রিবিউটরশিপ, দুই হেয়ারলাইনের মাঝে ঠিকানা ও নম্বর, আর শেষে প্যাড যেখানে "SL No." / "DATE" ফাঁকা রাখে সেখানে ডকুমেন্টের নাম, নম্বর ও তারিখ।
- ঢেউয়ের div `relative`, তাই নামের div-কেও `relative` দিতে হয়েছে: positioned ভাইয়ের উপরে static ভাই আঁকা হয় না, নইলে ঢেউ নামটা ঢেকে দিত (ধরা পড়েছিল ব্রাউজারে দেখে)।
- **লেখা কোডে নয়:** প্রতিটা ব্যবসার নিজের লেটারহেড `GET b/:slug/settings/letterhead` থেকে (jesan_api PR #75), Settings → লেটারহেড-এ মালিক বসান। জেসান এন্টারপ্রাইজ, পিআর ট্রেড, জিসান ট্রেডার্স — যার কাগজ তার মাথা। কিছু বসানো না থাকলে শুধু ব্যবসার নিজের নাম ছাপে (আগের আচরণ)।
- লেটারহেড সেশনে একবার আনা হয় (`staleTime: Infinity`, key `['print', businessId, 'letterhead']`); সেভে শুধু সেই key রিফ্রেশ।
- **"From" ব্লক বাদ** ইনভয়েস, রসিদ, ভাউচার ও রিপোর্টের শিট থেকে: মাথাই বলে দিচ্ছে কে পাঠিয়েছে, দুবার লেখা দৃষ্টিকটু। পার্টি স্টেটমেন্টের (`party-print.tsx`) নিজের হেডার আছে, তাই সেখানে "From" থাকল — লেটারহেড বসানো থাকলে তার নাম/ঠিকানা/নম্বর থেকে।
- সেভের পর editor remount না করে ফর্মটা API-র ফেরত মান থেকে বসানো হয়: remount করলে react-query-র mutate-স্তরের `onSuccess` (toast) আর চলত না।

## ২০২৬-১২-২৩ — Jesan Group লোগো পুরো অ্যাপে (মালিকের নির্দেশ)

- মালিকের দেওয়া লোগো `public/brand/jesan-group.png` (চারপাশ ছাঁটা, সাদা অংশ স্বচ্ছ); দেখানো শুধু `src/core/ui/brand-logo.tsx` দিয়ে। এটা প্ল্যাটফর্মের লোগো, কোনো ব্যবসার নয়, তাই core-এ।
- **Sidebar ও মোবাইল মেনু:** নামের আগে লোগো, বাঁ কিনারা নিচের মেনু-আইকনের বাঁ কিনারার সোজাসুজি; মালিকের পরের নির্দেশে আইকনের সমান (২০px, আগে ৫৬px ছিল), নামটাও মেনুর লেখার সোজাসুজি। গুটানো sidebar-এ শুধু লোগো, নিচে খোলার বাটন।
- **Login:** ছোট "Jesan Group" লেখার বদলে লোগো (নাম `alt`-এ)। **Favicon:** একই লোগো সাদা গোল-কোনা জমিনে (`src/app/{favicon.ico,icon.png,apple-icon.png}`), যাতে dark ট্যাবেও দেখা যায়।
- নতুন টোকেন `--logo-plate`: লোগোর গাঢ় সবুজ/নীল কালো জমিনে হারিয়ে যায়, তাই dark থিমে পেছনে সাদা প্লেট, light/glass-এ স্বচ্ছ।
- ছাপার কাগজ বদলায়নি: সেখানে প্রতিটা ব্যবসার নিজের লেটারহেড।

## ২০২৬-১২-২৩ — লগইন পেজের নতুন ডিজাইন (মালিকের দেওয়া ছবি)

- নরম সাদা + রয়্যাল ব্লু: বাঁয়ে লোগো, স্বাগতম ও ল্যাপটপে ড্যাশবোর্ডের ছবি; ডানে glass কার্ড। মাপ `src/core/theme/login.css`-এ, একক `--u` = ছবির (১৬৭২×৯৪১) এক পিক্সেল, জানালার মাপে ছোট-বড় হয়। ১০২৪px-এর নিচে শুধু লোগো ও ফর্ম; ছবিটা তখন ডাউনলোডও হয় না (lazy)।
- রঙ `.login-scope`-এ অ্যাপের নিজের টোকেনেরই নতুন মান, তাই ঘর/বাটন/মেনুর আলাদা ক্লাস লাগে না। accent থিমের নিজের রয়্যাল ব্লু: Glass-এ ড্যাশবোর্ডের বাটনের `#2159da → #0c42c4`, অন্যগুলোতে `#2563eb`। dark ও night-এর আলাদা সেট; কনট্রাস্ট টেস্টসহ।
- `public/brand/login-scene.webp`: মালিকের ছবি থেকে ল্যাপটপ ও গাছ কেটে নেওয়া (স্বচ্ছ পটভূমি, সব থিমে চলে); স্ক্রিনের অস্পষ্ট লেখার জায়গায় পরিষ্কার নমুনা ড্যাশবোর্ড। সংখ্যাগুলো বানানো।
- **"Continue with Google" রাখা হয়নি:** API-তে Google লগইন নেই, আর মৃত বাটন নিষেধ। চাইলে আলাদা কাজ (নিরাপত্তার সিদ্ধান্ত, Google OAuth client ও backend লাগবে)।
- ঘরের কিনারা ছবির চেয়ে একটু গাঢ় (৩:১ নিয়ম)। ভাষা ও থিম এখন ছোট গোল মেনু, চারটা থিমই আছে। Backend-এর অবস্থা শুধু বন্ধ থাকলে দেখায়।

## ২০২৬-১২-২৩ — Glass থিমের নতুন চেহারা (মালিক অনুমোদিত নমুনা)

- মালিকের দেওয়া ছবি ও রঙের তালিকা থেকে Glass (ডিফল্ট থিম) বদলাল: পাউডার-ব্লু সাইডবার, `#f5f8fe` জমিন, সাদা কার্ড, গাঢ় রয়্যাল ব্লু মেনু ও বাটন। অন্য তিন থিমের রঙ অপরিবর্তিত। aurora mesh ও `--aurora-mesh` বাদ।
- রঙ `tokens.css`-এ, ঢেউ/gradient/গড়ন নতুন `src/core/theme/glass.css`-এ (`night.css`-এর ধাঁচে); সব নিয়ম `[data-theme='glass']`-এর ভেতরে, টেস্ট দিয়ে আটকানো। পেছনের আলো `body::before`-এ, প্রিন্টে বাদ।
- **ছবির শেড ছবি থেকে মাপা:** Sales কার্ড নীল ও Collection সবুজ, Sales-এর চাকতি তিন সারিতে তিন শেড (নীল, টিল, গাঢ় নীল); চার্টে আগের মতো Collection নীল, Sales সবুজ। এগুলো শুধু Glass-এ।
- **মালিকের তালিকা থেকে সরে আসা:** বাটনের শুরু `#3B82F6`-এ সাদা লেখার কনট্রাস্ট ৩.৬৮, তাই ছবির গাঢ় নীল `#2159da → #0c42c4`; hover তালিকার `#1E40AF`। ইনপুটের কিনারা `#7585a6` (`#D7E3F5` শুধু কার্ডে)। Total Due-র লাল `#cb1626`।
- **KPI কার্ডের লেখা Glass-এ বাঁ-সারিবদ্ধ** (শিরোনাম ও অঙ্ক এক কিনারায়), ছবির মতো; অন্য থিমে ২০২৬-১১-২৭-এর মাঝখানে রাখার নিয়মই চলে।
- **Sidebar-এর মাথা Glass-এ:** লোগো ৩৬px ও নিচে "Business Management" (`shell.tagline`); অন্য থিমে লোগো আগের মতো আইকনের সমান (২০px)। প্রোফাইল বাটনে নামের প্রথম অক্ষর (`Intl.Segmenter`, যাতে বাংলা কার-চিহ্ন না কাটে)।
- সব থিমে আইকন বদল: Dashboard মেনু (বাড়ি), Today (বিদ্যুৎ), Commission Overview (রেখা, আগে ছিল না), Set target (লক্ষ্যচিহ্ন)।
- `accent` টোকেন লেখার রঙ হিসেবেও ব্যবহার হয়, তাই সাদা করা যায় না; গাঢ় চাকতির রঙ আলাদা `--dash-*-disc`-এ, রিপোর্টে `--rpt-*-ink` থেকেই।
- ছবির যে তীরগুলো কোনো তালিকা খোলে না (মাস, This FY, All Time), সেগুলো দেওয়া হয়নি: মৃত বাটন নয়।

## ২০২৬-১২-২৩ — কার্ড ও বক্সের ফাঁকা অর্ধেক (মালিকের নির্দেশ)

- পুরো অ্যাপে KPI কার্ড, প্যানেল, ফর্মের বক্স, ডায়ালগ ও খালি-অবস্থার বক্সের ভেতরের padding, আর বক্সে-বক্সে gap আগের অর্ধেক। ড্যাশবোর্ড: `--dash-gap` ৫/১০/৮ → ৩/৫/৪px; Glass-এর KPI কার্ড ৮×১৪ → ৪×৭px, মাঝে ১৩ → ৬px। অন্য পাতা: কার্ড ১৬ → ৮px, প্যানেল ২০ → ১০px, ফর্মের বক্স ২৪ → ১২px, মাঝে ১২–২০ → ৬–১০px। নতুন পাতা এই মাপেই।
- ফর্মের ঘরের মাঝে ১০px (৮ নয়), যাতে লেবেল কোন ঘরের তা বোঝা যায়। রেডিও, চেকবক্স, চার্টের legend-এর ফাঁক আগের মতো।
- Glass-এর KPI কার্ডে আইকনের পর লেখা সব মাপে ৮px দূরে (আগে মোবাইল ও বড় স্ক্রিনে কার্ডের ৩২%)।
- বদলায়নি: টেবিলের সারি, বাটন ও ঘরের উচ্চতা (৪০px নিয়ম), সাইডবার/মেনু, লগইন, ছাপার কাগজ।

## ২০২৬-১২-২৩ — ক্যাশবুকের প্রিন্ট বাটন, পার্টি রিপোর্ট ও ব্যালেন্সশিটের কাগজ (মালিকের নির্দেশ)

- **ক্যাশবুক:** প্রিন্ট বাটন পাতার মাথা থেকে ফিল্টারের সারিতে, ডান প্রান্তে (আদায়, ডেলিভারি, কেনা, খরচের তালিকার মতো)।
- **গ্রাহক/সরবরাহকারীর পুরো রিপোর্ট** এখন অন্য সব রিপোর্টের একই `ReportSheet`-এ (লেটারহেড, সবুজ টেবিল, KPI, তিন স্বাক্ষর); ২০২৬-১২-২৩-এর আলাদা কার্ড-ডিজাইন ও তার "From" ব্লক বাদ, সঙ্গে শুধু সেটার জন্য থাকা `tone="soft"` ও `--doc-good*`, `--doc-accent-soft` টোকেন। তথ্য ও হিসাব অপরিবর্তিত।
- **ব্যালেন্সশিট:** প্রিন্ট বাটন আর পর্দা ছাপে না, নতুন পাতা `/balance-sheet/print` খোলে (`capital.view`; সময় ও তুলনা URL থেকে)। দুই পাশের সারি পর্দা ও কাগজে একই `useBalanceSides` থেকে।
- **ব্যালেন্সশিটের কাগজে প্রতিটা লেনদেন (মালিকের নির্দেশ):** প্রথমে মোট, তারপর টাকা ঢুকেছে, বেরিয়েছে, বিক্রি ও কেনার পুরো তালিকা (`balance-sheet/transactions?all=true`, jesan_api #76)। পর্দার ধরন-ফিল্টার কাগজে খাটে না। কোনো তালিকা ২০০০-এর বেশি হলে শুধু সেটার মোট ছাপে আর কারণ লেখা থাকে, যাতে ব্যস্ত বছরের ব্যালেন্সশিটও ছাপা যায়।
- **মোট সারি শুধু তালিকার শেষে:** `PrintTable`-এর `tfoot` ছাপায় `table-row-group`, নইলে লম্বা তালিকার প্রতি পাতার নিচে পুরো মোট আসছিল (আগের সিদ্ধান্তের বিপরীতে)। সব রিপোর্টে খাটে।
- `DocSection`-এর শিরোনামে `break-after: avoid`: ছাপায় শিরোনাম পাতার নিচে একা পড়ে থাকে না।

## ২০২৬-১২-২৩ — সাইডবারের ফাঁক ও Glass-এর Key Information (মালিকের নির্দেশ)

- সব থিমে সাইডবার/মোবাইল মেনুর সারির মাঝে ৪ → ২px; সারি ৪০px-ই থাকল।
- **Glass-এর সাইডবার এখন night-এর সমান চওড়া:** ২৫৬px, মেনুর সারি, ফাঁক ও লেখার মাপও এক, তাই "Products & categories" স্ক্রলবার থাকলেও এক লাইনে। বড় স্ক্রিনে চওড়া হওয়ার নিয়ম (`17.8vw`) বাদ।
- **Glass-এর Key Information ও Cash in Hand-এর বক্স night-এর সমান ৪৮px;** নিচু স্ক্রিনে চেপে যাওয়ার নিয়ম বাদ। প্যানেলের সারির সর্বনিম্ন উচ্চতা বাড়ল, তাই নিচু স্ক্রিনে প্রতিটা প্যানেলে আলাদা স্ক্রল নয়, ড্যাশবোর্ড একবারে স্ক্রল হয়।

## ২০২৬-১২-২৩ — সাইডবারের স্ক্রলবার লুকানো (মালিকের নির্দেশ)

- সব থিমে সাইডবারের মেনু স্ক্রল হয়, কিন্তু স্ক্রলবার দেখা যায় না (`scrollbar-width: none`); শুধু ফাঁক কমিয়ে নিচু স্ক্রিনে এটা সরানো যেত না।
- Glass-এর ড্যাশবোর্ড আবার ১৪৪০×৯০০-তে স্ক্রল ছাড়া ধরে; এর চেয়ে নিচু স্ক্রিনে তার নিজের স্ক্রলবার থাকে, যাতে নিচে আরও আছে বোঝা যায়। e2e-তে আটকানো।

## ২০২৬-১২-২৩ — নির্মাতার (CodeTox-IT) পরিচয় (মালিকের নির্দেশ)

- তিন জায়গায় লোগো + "Developed by CodeTox-IT Ltd.": লগইনের footer, ড্যাশবোর্ডের Cash Flow বক্সের নিচে, আর সাইডবার/মোবাইল মেনুর নিচে (গুটানো সাইডবারে শুধু চিহ্ন)। একটাই উপাদান `src/core/ui/developer-credit.tsx`; নাম দুই অনুবাদ ফাইলের `common.developerName`-এ।
- **"Sponsored by" বদলে "Developed by":** sponsor মানে টাকা দিয়ে পৃষ্ঠপোষক, CodeTox-IT সফটওয়্যারটা বানিয়েছে।
- `public/brand/codetox-mark.webp`: মালিকের দেওয়া লোগোর শুধু চিহ্নটুকু, স্বচ্ছ পটভূমিতে; গাঢ় থিমে `logo-plate`-এর সাদা টাইলে। পুরো লোগো নয়: এত ছোট মাপে "SOFTWARE COMPANY" পড়া যায় না, আর নাম পাশেই লেখা।
- সাইডবারের নিচটা স্থির, তাই ১৪৪০×৯০০-তে Glass-এর মেনুর শেষ সারি (Settings) দেখতে একটু স্ক্রল লাগে।

## ২০২৬-১২-২৩ — প্রথম ব্যবসার নাম "Jesan Enterprise" (মালিকের নির্দেশ)

- নাম ও কার্ডের শিরোনাম আসে API থেকে (jesan_api migration `20261224110000_rename_jesan_enterprise`); এখানে নাম কোডে বসানো হয়নি।
- `businessLogoSrc` এখন ব্যবসার নিজের নামের বদলে `principalSupplier`-এর নাম দেখে মেলায় (না থাকলে নিজের নাম): নইলে "Jesan Enterprise" ও "Zisan Traders"-এ Akij/BSRM-এর লোগো আর মিলত না। লোগোর ফাইল এখনো বসানো হয়নি, তাই এখন দেখতে কিছু বদলায় না।

## ২০২৬-১২-২৩: Capital & fund-এর তালিকায় প্রিন্ট বাটন ফিল্টারের সারিতে

- Capital entries, Transfers between businesses ও Moves between methods-এ "প্রিন্ট" আর উপরে আলাদা সারিতে নয়: "নতুন" বাটনের পাশে, ফিল্টারের একই সারির ডান মাথায় (ডেলিভারি, কেনা, আদায়, খরচের তালিকার মতো)। core-এর `FilterBar`-এর `action` এখন একাধিক বাটন পাশাপাশি রাখে; ছোট পর্দায় বাটনগুলো নিচের সারির ডানে নামে।
- এই তিন তালিকার ফিল্টারের ঘর ১২৮০–১৫৩৫px পর্দায় সামান্য ছোট (`filterControl`), নইলে Transfers-এর পাঁচটা ফিল্টারের পাশে বাটন দুটো ধরে না।
- `e2e/dashboard-requests.spec.ts` মাঝে মাঝে ব্যর্থ হতো: লগইনের পরের প্রথম লোডের request reload-এর সঙ্গে গোনা হয়ে যেত। এখন প্রথম লোড শেষ হলে তবে গোনা শুরু; সীমা ও যাচাই একই আছে।

## ২০২৬-১২-২৩: Capital entries-এর তিনটা KPI কার্ড পুরো চওড়ায়

- তিন কার্ডের ডানে ফাঁকা থাকত: `KpiGrid`-এর ডিফল্ট `lg:grid-cols-4` আর পেজের দেওয়া `lg:grid-cols-3` একসঙ্গে বসত, আর CSS-এর ক্রমে ৪ জিতত। এখন `columns` ডিফল্টের জায়গায় বসে, যোগ হয় না।
- একই কারণে শুরুর হিসাবের তিন কার্ড, ফান্ডের এক নজরে (১০২৪–১২৭৯px) ও ব্যাংক অ্যাকাউন্টের কার্ডও এখন কোডে লেখা কলাম মানে।

## ২০২৬-১২-২৩: project-level agent skill ও Chrome DevTools MCP (মালিকের নির্দেশ)

- `.claude/skills/`-এ `vercel-react-best-practices` (vercel-labs/agent-skills) ও `addyosmani/web-quality-skills`-এর ছয়টা skill, upstream থেকে হুবহু; উৎস, commit ও লাইসেন্স `.claude/skills/README.md`-তে। তাই Prettier-এর বাইরে।
- skill আর CLAUDE.md-র নিয়মে অমিল হলে CLAUDE.md মানা হবে (যেমন skill SWR বলে, এখানে TanStack Query)।
- Tailwind সব ফাইল থেকে class খোঁজে, তাই skill-এর নমুনা কোড production CSS-এ ~১.৩ KB অকেজো class ঢোকাত; `globals.css`-এ `@source not '../../.claude'` দিয়ে বাদ।
- `.mcp.json`-এ `chrome-devtools-mcp@1.17.0` (exact), `--headless`। `--isolated`: প্রতিবার অস্থায়ী প্রোফাইল, লগইনের cookie জমে থাকে না। `--no-usage-statistics` ও `--no-performance-crux`: ব্যবহারের তথ্য ও মাপা পেজের URL Google-এ যায় না।
- এই MCP দিয়ে লগইনের পেছনের পেজ মাপতে production পাসওয়ার্ড নয়; সীমিত test account।

## ২০২৬-১২-২৪: বেল-লিংক prefetch বন্ধ + session resume timeout বাড়ানো (পারফরম্যান্স প্ল্যান, Phase 1, মালিক অনুমোদিত)

- `NotificationBell`-এর topbar `Link`-এ (`/b/[slug]/approvals`) এখন `prefetch={false}`: আগে ডিফল্ট prefetch-এ বেল প্রায় প্রতি পেজেই অনুমোদনের পাতা prefetch করত, যা সাইডবার লিংকের নিজের নিয়মের (hover-ছাড়া prefetch নয়) ব্যতিক্রম ছিল অনিচ্ছাকৃতভাবে।
- `src/app/api/v1/auth/resume/route.ts`-এর `REFRESH_TIMEOUT_MS`: ৩০০০ → ১০০০০ (`core/api/client.ts`-এর `DEFAULT_TIMEOUT_MS`-এর সাথে মেলানো), কারণ ব্যাকএন্ড (ঘুমন্ত Render instance) জাগতে কয়েক সেকেন্ড নিতে পারে; আগের ৩s-এ ঠান্ডা ব্যাকএন্ডে বৈধ সেশনও `/login`-এ পাঠিয়ে দিত।
- স্থানীয় (macOS 12.7.6) `npm run test:e2e` চালানো যায়নি: Playwright-এর Chromium এই macOS ভার্সনে সমর্থিত নয় (আগে থেকেই জানা, DECISIONS.md "CI-ই মূল জায়গা; Mac-এ e2e ঐচ্ছিক")। lint, type-check, unit test, build — চারটাই পাস। e2e CI-তে যাচাই হবে।

## ২০২৬-১২-২৪ (২): JavaScript bundle অর্ধেক, recharts বাদ (পারফরম্যান্স প্ল্যান, ধাপ ৩)

- **মাপ (production build, gzip):** ড্যাশবোর্ড ৪০২ → ২০৩ kB; গ্রাহক ২৭৩ → ২০৯, বিক্রয় ২৮১ → ২১৮, রিপোর্ট ২৪৯ → ১৮৬ kB। `e2e/bundle-size.spec.ts` ড্যাশবোর্ডকে ২৩০ kB-র নিচে বেঁধে রাখে।
- **`global-error.tsx`** প্রতিটা পেজের bundle-এ থাকে; সেখানে `en.json` ও `bn.json` import থাকায় দুই ভাষার সব লেখা (৬৪ kB) সব পেজে যেত। এখন শুধু দরকারি চারটা লেখা `messages/global-error.json`-এ; মূল ফাইলের সঙ্গে হুবহু মেলে কিনা টেস্ট দেখে। (JSON-এর named import-এ Turbopack বাকিটা বাদ দেয় না, মেপে দেখা।)
- **recharts-এর বদলে নিজের SVG** (`dashboard/month-chart.tsx`, `chart-geometry.ts`): মাত্র দুটো ১২ মাসের চার্টের জন্য ~১৩৬ kB। Axis-এর দাগ ও রেখার বাঁক মোছার আগে recharts-এর সঙ্গে মেলানো (৬০,০০০ ও ৩,০০০ এলোমেলো নমুনা, অমিল নেই), চেহারা চার থিমে স্ক্রিনশটে মেলানো। তাই উপরের পুরনো "recharts dynamic import" সিদ্ধান্তগুলো আর প্রযোজ্য নয়।
- **tooltip বদলেছে:** থিমের টোকেনে (আগে dark ও night-এ মাসের নাম সাদার উপর সাদা ছিল), ছোট, সারির ক্রম legend-এর মতো। চার্টের এখন নাম আছে (screen reader), তীর-চিহ্নের key দিয়ে মাস বাছা আগের মতোই চলে।
- **ফন্ট:** কোনো ফাইল দুইবার লোড হয় না, তাই কিছু বদলাইনি। Inter একটা variable ফাইল (৪৮ kB), Noto Sans Bengali একটা (১০৮ kB); বাংলা পেজে তার ইংরেজি অংশও (২৬ kB), কারণ সেখানে বাংলা ফন্ট আগে বসে।

## ২০২৬-১২-২৪ (৩): বিক্রি পাতার কার্ড এক অনুরোধে (পারফরম্যান্স, পেজ ১, মালিক অনুমোদিত)

- ছয়টা কার্ড এখন `GET orders/summary` থেকে (আগে ১০টা অনুরোধ); তালিকা আলাদা অনুরোধ, কেউ কারও জন্য অপেক্ষা করে না। পেজ খুলতে API-র অনুরোধ ১২ → ৪, query ৬৬ → ১১। backend-এ endpoint-টা আগে থাকতে হবে।
- `/sales/new`-এর idle prefetch বাদ: পেজ খুললেই দুটো অনুরোধ যেত, নতুন অর্ডার করা হোক বা না হোক। সারিতে pointer নিলে prefetch আগের মতোই (API ডাকে না)।
- **সংখ্যা যেন পুরনো না থাকে:** নতুন key `salesSummary` অর্ডার ও ডেলিভারির তৈরি/সংশোধন/বাতিল এবং শুরুর হিসাবের রিফ্রেশ তালিকায়। তালিকাগুলো এখন `sales/refresh.ts`-এ, আর manifest-এর `changeEntities` সেগুলোই ব্যবহার করে: আগে **অনুমোদিত অনুরোধের** পর বিক্রির কার্ড, রিপোর্ট ও ড্যাশবোর্ড সর্বোচ্চ এক মিনিট পুরনো থাকতে পারত।
- skeleton-এর কার্ড-সংখ্যা এখন ইউজারের অনুমতি অনুযায়ী (`useCan`), তাই সংখ্যা এলে তালিকা নড়ে না।
- `e2e/page-requests.spec.ts` অনুরোধের সংখ্যা বেঁধে রাখে, আর দেখে নতুন অর্ডারের পর কার্ড reload ছাড়াই বদলায়।

## ২০২৬-১২-২৪ (৪): কেনা পাতার কার্ড এক অনুরোধে (পারফরম্যান্স, পেজ ২, মালিক অনুমোদিত)

- পাঁচটা কার্ড এখন `GET purchases/summary/windows` থেকে (আগে চারটা অনুরোধ); পেজ খুলতে API-র অনুরোধ ৮ → ৫, query ২০ → ১৪। backend-এ endpoint-টা আগে থাকতে হবে।
- `PURCHASE_REFRESH` এখন `purchases/refresh.ts`-এ, আর manifest-এর `changeEntities` সেটাই ব্যবহার করে: আগে **অনুমোদিত অনুরোধের** পর কেনার কার্ড, সরবরাহকারীর বাকি, রিপোর্ট ও ড্যাশবোর্ড পুরনো থাকতে পারত।
- সরবরাহকারীর তালিকা (ফিল্টারের জন্য) আলাদা অনুরোধই রইল: ফিল্টারের বাছাই ওটা ছাড়া খালি থাকে।

## ২০২৬-১২-২৪ (৭): পুঁজি ও ফান্ড পাতায় বাড়তি অনুরোধ বাদ, টাকা বদলালে সঙ্গে সঙ্গে তাজা (পারফরম্যান্স, পেজ ৫, মালিক অনুমোদিত)

- ফান্ড নিয়ন্ত্রণের কার্ড আলাদা `GET fund/settings` চাইত; `GET fund/position`-এ দুটো মানই (`fundControl`, `fund.total`) আছে, তাই কার্ড এখন সেখান থেকে নেয়।
- "অন্য ব্যবসার সাথে" অংশ আগে মূল হিসাবের পরে চাওয়া শুরু করত; এখন একসঙ্গে।
- **পুরনো সংখ্যা থাকার ভুল ঠিক হলো:** আদায়, কেনা, খরচ, সরবরাহকারী পরিশোধ, কমিশন, ডেলিভারি, অর্ডার সংশোধন, স্টক সমন্বয় বা গ্রাহক/সরবরাহকারীর বাকি বদলের পর এই পাতা ৩০ সেকেন্ড পর্যন্ত আগের ফান্ড দেখাতে পারত। `fundPosition` এখন `ACCOUNT_MONEY`-র অংশ (টাকা নাড়ে এমন সব কাজ), আর স্টক ও বাকির তালিকাগুলোতেও (`STOCK_REFRESH`, `CUSTOMER_REFRESH`, `ORDER_REFRESH`, `DELIVERY_REFRESH`)।

## ২০২৬-১২-২৪ (৫): আদায় পাতার কার্ড ও বাকি কম অনুরোধে (পারফরম্যান্স, পেজ ৩, মালিক অনুমোদিত)

- আটটা কার্ড এখন `GET collections/summary` থেকে (আগে চারটা অনুরোধ), আর "বর্তমান বাকি" তালিকার সারির সঙ্গেই আসে (আগে সারিপ্রতি একটা `customers/:id`)। পেজ খুলতে API-র অনুরোধ ১৮ → ৫, query ৫৪ → ১৪। backend-এ দুটোই আগে থাকতে হবে।
- **বাকি যেন পুরনো না থাকে:** যা কিছু গ্রাহকের ব্যালেন্স বা নাম বদলায় (অর্ডার সংশোধন, ডেলিভারি, গ্রাহক সম্পাদনা), তার রিফ্রেশ তালিকায় এখন `collections`-ও আছে (`CUSTOMER_REFRESH` নতুন)। নতুন অর্ডারে ব্যালেন্স বদলায় না, তাই সেখানে নেই।
- `COLLECTION_REFRESH`-এ `collectionsSummary` ও `reportsCollections` যোগ: আগে আদায় বা বাতিলের পর আদায় পাতার কার্ড ও রিপোর্ট পুরনো থাকতে পারত। manifest-এর `changeEntities.collection`-ও এখন এই তালিকাই ব্যবহার করে, তাই **অনুমোদিত অনুরোধের** পর হিসাব ও ড্যাশবোর্ডও তাজা হয়।

## ২০২৬-১২-২৪ (৬): ব্যালেন্সশিট পাতার তালিকা আর অপেক্ষা করে না (পারফরম্যান্স, পেজ ৪, মালিক অনুমোদিত)

- লেনদেনের তালিকা আগে মূল হিসাব আসার পরে চাওয়া শুরু হতো; এখন একসঙ্গে যায়, প্রত্যেকের নিজের skeleton। হিসাব না এলেও তালিকা থাকে।
- নিচের "বিক্রি ও কেনা" লাইনের জন্য দুটো পুরো তালিকা আনা হতো; এখন `GET balance-sheet/totals` একটা অনুরোধ। backend-এ endpoint-টা আগে থাকতে হবে।
- পাতাটা খোলার সময় সব সময় নতুন করে পড়ে (`ALWAYS_FRESH`), আগের মতোই।

## ২০২৬-১২-২৪ (৮): পুঁজি ও ফান্ড পাতার দেনায় "ব্যাংক ও অন্য ঋণ" (হিসাবের নিয়ম বদল, মালিক অনুমোদিত)

- নতুন লাইন `liabilities.bankLoan` থেকে; মোট দেনা, নিট সম্পদ ও আয় সব API-র সংখ্যা, এখন ব্যালেন্সশিটের সঙ্গে মেলে। backend আগে deploy হতে হবে, নইলে লাইনটা ফাঁকা থাকবে।

## ২০২৬-১২-২৪ (৯): ব্যালেন্সশিট ও পুঁজি-ফান্ড পাতা লোডের সময় আর লাফায় না (CLS), লেখা আগে আসে (LCP)

- **কারণ:** ধূসর skeleton আসল কার্ড ও টেবিলের চেয়ে অনেক ছোট ছিল, তাই নিচের অংশ ঠেলে সরত; "হিসাব মিলেছে" ব্যাজ পরে এসে ফিল্টারের সারি নামাত। পুঁজি পাতার সবচেয়ে বড় লেখা (ফান্ড-নিয়ন্ত্রণের ব্যাখ্যা) `fund/position`-এর জন্য অপেক্ষা করত।
- **বদল:** আলাদা skeleton নেই; পাতা শুরু থেকেই আসল কার্ড, টেবিল ও লেবেল আঁকে, শুধু সংখ্যার জায়গায় `PendingFigure` / `Figure` (`master-data/shared/display.tsx`), ঠিক এক লাইন উঁচু। উচ্চতা তাই আন্দাজ নয়, একই markup। লেনদেনের কত সারি আসবে আগে জানা যায় না, তাই দুটো তালিকা ও মোট না আসা পর্যন্ত ১০ সারি-উঁচু একটা ফাঁকা অংশ, তারপর সব একসঙ্গে (অনুরোধ আগের মতোই একসঙ্গে যায়)।
- `differenceNote` এখন টেবিলের নিচে (শুধু গরমিল হলে আসে; উপরে থাকলে টেবিল নামাত)।
- **পুঁজি পাতার data server থেকেই শুরু (`capital/early-server.ts`):** আগে JavaScript নামার পরে ব্রাউজার চাইত (ধীর নেটে ~৩.৮s)। এখন সেশন যাচাইয়ের সঙ্গে সমান্তরালে `fund/position`, `fund/inter-business`, `fund/settings` শুরু হয়। প্রথম দুটোর জন্য পাতা **অপেক্ষা করে না** (promise একই response-এ পরে আসে); `fund/settings`-এর জন্য সেশনের পরে সর্বোচ্চ ২০০ms। কোনোটা ব্যর্থ হলে ব্রাউজার আগের মতো নিজে চায়। dashboard-এর সময়কার server prefetch বাদ পড়েছিল কারণ তা HTML আটকাত; এটা আটকায় না।
- **ভুল on/off কখনো নয়:** জানা না থাকলে কিছুই বলা হয় না (ফাঁকা দাগ, বাটন বন্ধ); পুরনো cache-এর চেয়ে পাতার সঙ্গে আসা উত্তর আগে; back করে ফিরলে আগের server-উত্তর আর ব্যবহার হয় না (`capital/early.ts`); বদলানোর পর PATCH-এর উত্তর থেকেই সঙ্গে সঙ্গে বসে।
- **যা আন্দাজ থাকে:** পদ্ধতির সংখ্যা (৫ ধরা)।
- `e2e/loading.spec.ts`: ফোন ও ডেস্কটপ মাপে ধীর API-তে দুই পাতার CLS < ০.০৫।

## ২০২৬-১২-২৪ (১০): কেনা পাতা JavaScript-এর আগেই পড়া যায় (LCP), আর লাফায় না (CLS)

- **LCP-র কারণ:** কার্ডের skeleton-এ কোনো লেখা ছিল না, আর তালিকা ("এখনো কোনো কেনা নেই" বা সারি) আসত সব JavaScript চলার পরে ব্রাউজারের নিজের অনুরোধে। সবচেয়ে বড় লেখাটা তাই সবার শেষে বসত।
- **বদল:** পাতা সরাসরি খুললে সেশন যাচাইয়ের সঙ্গে সমান্তরালে server-ই `purchases/summary/windows` ও তালিকা (URL-এর একই ফিল্টারে) চায় (`purchases/early-server.ts`), আর উত্তর এলে তৈরি HTML একই response-এ যায় (`<Suspense>` + `use`, `core/api/early.ts`)। পাতা কোনোটার জন্য **অপেক্ষা করে না**; ৫ সেকেন্ডে না এলে বা ব্যর্থ হলে ব্রাউজার আগের মতো নিজে চায়। fallback হলো আসল কার্ড ও লেবেল, শুধু সংখ্যার জায়গা ফাঁকা; route-এর `loading.tsx` নয়।
- **শুধু পাতা নতুন করে খুললে** (`Sec-Fetch-Dest: document`): অ্যাপের ভেতরের ক্লিকে সব আগের মতো, ব্রাউজারের cache থেকে, বাড়তি অনুরোধ নেই। back করে ফিরলে server-এর পুরনো উত্তর ব্যবহার হয় না (পুঁজি পাতার নিয়ম, এখন core-এ `useEarly`)।
- **CLS-এর কারণ তিনটা:** (ক) সরবরাহকারীর লম্বা নাম এলে ফিল্টারের ঘর চওড়া হয়ে পরের ঘর নিচের লাইনে নামত, নিচের সব ৭৬px সরত → ঘরের মাপ এখন স্থির; (খ) "মোট পরিমাণ" কার্ডের "এই মাস" লাইন পরে আসত (১৮px) → জায়গা আগেই রাখা; (গ) লম্বা skeleton-এর জায়গায় ছোট তালিকা এলে scrollbar চলে গিয়ে পুরো পাতা ১৫px সরত → এই পাতায় scrollbar-এর জায়গা সব সময় রাখা (`data-steady-scrollbar`)। সব পাতায় নয়: ১২৮০px-এ পুঁজির তালিকার ফিল্টারের লাইন ভেঙে যেত।
- server পর্দার মাপ জানে না, তাই প্রথম HTML-এ টেবিল ও ফোনের কার্ড দুটোই থাকে, CSS একটা দেখায়; hydration-এর পর একটাই (`useKnownIsDesktop`)।
- **মাপ (production build, mock API ৩০০ms, ধীর 4G, CPU ৬× ধীর, ৪৩৫px):** LCP ~৪.০s → ~১.৩s; CLS ০.০৬ → ০.০০। ব্রাউজারের অনুরোধ ৪ → ২।
- `e2e/loading.spec.ts`: JavaScript আটকে রেখেও ফোন ও ডেস্কটপে কার্ড ও সারি দেখা যায়, লম্বা নামেও CLS < ০.০৫।

## ২০২৬-১২-২৪ (১১): Settings-এ সম্পূর্ণ ব্যাকআপ (মালিক অনুমোদিত)

- **কোথায়:** Settings-এ "বিপজ্জনক অংশ"-এর উপরে কার্ড (শুধু platform owner), আর রিসেটের dialog-এ "আগে ব্যাকআপ নিন"। ফাইল বানায় API (docs/API.md §14-গ২); ব্রাউজারে কোনো হিসাব নয়।
- **`apiDownload`** (`src/core/api/client.ts`): JSON নয় এমন উত্তরের জন্য; ৪০১-এ একই refresh, ত্রুটিও একই `ApiError`। মাঝপথে সংযোগ কাটলে কিছুই save হয় না। সময়সীমা ৫ মিনিট (১ লাখ বিক্রিতে মাপা ~৪৭ সেকেন্ড)।
- **মনে করানো:** ৭ দিন হলে বা কখনো না নেওয়া হলে সব ব্যবসার পাতায় কার্ডগুলোর **নিচে**, যাতে উত্তর এলে কিছু না সরে। দিন গোনা ঢাকার ক্যালেন্ডারে।
- পাসওয়ার্ড mutation-এর সঙ্গে cache-এ না থাকে, তাই `gcTime: 0`।

## ২০২৬-১২-২৪ (১২): dashboard-এ data এলে আর পাশে ধাক্কা লাগে না (মালিক অনুমোদিত)

- **কারণ (glass):** মাসিক কেনার লক্ষ্যমাত্রা data-র সঙ্গে আসে, আর তাতে "নগদ প্রবাহ" panel-এর ২৫৯px লাগে, জায়গা ছিল ২৫৮px। ১px-এর জন্য panel-এর ভেতরে scrollbar জন্মে লেখা ১৫px বাঁয়ে সরত → glass-এর নিচের সারি ১৬.২৫ → ১৬.৩৭৫rem (১৪৪০×৯০০-এ আগের মতোই এক পর্দায় ধরে)।
- **কারণ (সব থিম, ~৯০০px উঁচু পর্দা):** data-র সঙ্গে dashboard-এর নিজের scrollbar আসত, সব কার্ড ১৫px সরত → `lg` থেকে scrollbar-এর জায়গা সব সময় রাখা। দাম: scrollbar না থাকলেও ডানে ১৫px ফাঁকা (যেখানে scrollbar ভাসে, যেমন Mac trackpad, সেখানে কিছুই বদলায় না)।
- `e2e/dashboard-steady.spec.ts` আসল scrollbar চালু রেখে মাপে; Playwright ডিফল্টে লুকায়, তাই আগের কোনো টেস্টে ধরা পড়েনি।

## ২০২৬-১২-২৪ (১৩): Settings-এ কম্পিউটারের নিজে থেকে ব্যাকআপ (মালিক অনুমোদিত)

- **কোথায়:** "সম্পূর্ণ ব্যাকআপ" কার্ডের নিচের অংশ: প্রতিটা কম্পিউটারের শেষ ব্যাকআপ, আর "কম্পিউটারে বসান" (Windows ও Mac-এর ধাপ ও কপি করার লাইন)। program ও তার ঠিকানা jesan-api-র release `pc-backup`; ব্রাউজার শুধু লেখা দেখায়।
- **সতর্কতা:** কোনো কম্পিউটারে ২ দিন ব্যাকআপ না এলে তার লাইন লাল; **সব কটা** বন্ধ থাকলে তবেই সব ব্যবসার পাতায় কার্ড। একটাও চালু থাকলে হাতে ব্যাকআপের ৭ দিনের তাগাদা আসে না।
- API আগের version-এ থাকলে (`computers` নেই) পাতা আগের মতোই চলে।

## ২০২৬-১২-২৪ (১৪): সব সরবরাহকারীর মোট বাকি ও লেনদেন (মালিকের অনুরোধ)

- **সরবরাহকারীর তালিকার উপরে KPI কার্ড:** মোট বাকি, মোট কেনা, মোট পরিশোধ, অগ্রিম, শুরুর বাকি (`GET suppliers/summary`, শুধু `supplier.due.view`)। তালিকায় খোঁজা বা filter যা-ই থাক, কার্ড সব সরবরাহকারীর। কার্ডের কাঠামো আগে আঁকা, তাই সংখ্যা এলে তালিকা সরে না।
- **সম্মিলিত রিপোর্টে "সরবরাহকারী" অংশ** (পর্দা ও প্রিন্ট): সময়ের শুরু ও শেষের বাকি, কেনা, পরিশোধ, অগ্রিম, আর সরবরাহকারী-ওয়ারি টেবিল। অগ্রিম থাকলে মোটের সারি লেখে "অগ্রিম বাদে", কারণ কার্ডের বাকি থেকে অগ্রিম বাদ যায় না।
- সরবরাহকারীকে পেমেন্ট বা শুরুর বাকি বদলালে এখন `reportsCombined`-ও রিফ্রেশ হয়।

## ২০২৬-১২-২৪ (১৫): dashboard-এ "মোট ক্রেডিট", আর সরবরাহকারীর সীমায় বাকিতে কেনা বন্ধ (মালিকের নির্দেশ)

- **"হাতে নগদ" এখন "প্রধান তথ্য"-এ;** "নগদ প্রবাহ" প্যানেলের নাম "মোট ক্রেডিট" (Credit Total)। তাতে গ্রাহকের ক্রেডিট ও সরবরাহকারীর ক্রেডিট পাশাপাশি আলাদা দুই ঘরে (credit limit-এর যোগ, এখনকার বাকি নয়; দুটো কখনো যোগ করা হয় না), নিচে আগের মতোই মাসিক কেনার লক্ষ্যমাত্রা। প্রধান তথ্যের "মোট ক্রেডিট" লাইনটাই এখানে "গ্রাহকের ক্রেডিট" হয়ে এসেছে।
- **পাশাপাশি দুই ঘর** (মোট বাকি + হাতে নগদ, আর দুই ক্রেডিট): নিচে নিচে রাখলে ১৪৪০×৭৮৯ পর্দায় "হাতে নগদ" scroll-এর নিচে চলে যেত আর মোট ক্রেডিট প্যানেল কেটে যেত।
- **মোট বাকির লাল সংকেত** প্রধান তথ্যেই থাকল, তুলনা আগের মতোই গ্রাহকের ক্রেডিটের সঙ্গে।
- **কেনায় 409 `SUPPLIER_DUE_TOO_LARGE`:** ফর্মের উপরে সীমা, এখনকার বাকি ও কেনার পরের বাকি দেখায়; `details` না এলে (`supplier.due.view` নেই) সাধারণ বার্তা। ব্রাউজারে আগে থেকে হিসাব করে আটকানো হয় না, সিদ্ধান্ত API-র।

## ২০২৬-১২-২৪ (১৬): স্টক-ইতিহাসে প্রতিটা কেনার দাম (মালিকের অনুরোধ)

- "কেনা-দাম / {unit}" কলাম (মোবাইলে কার্ডের লাইন): API-র `purchaseUnitPrice`, সংশোধন হলে এখনকার দাম; ডেলিভারি ও সমন্বয়ে "—"। শুধু `product.cost.view` থাকলে **এবং** উত্তরে ফিল্ড থাকলে; না হলে কলামই নেই (তাই API আগের version-এ থাকলেও পাতা চলে)।

## ২০২৬-১২-২৪ (১৭): প্রধান তথ্য ও মোট ক্রেডিটে প্রতি লাইনে একটাই সংখ্যা, dashboard scroll ছাড়া (মালিকের নির্দেশ)

- **প্রতি লাইনে একটা:** (১৫)-এর পাশাপাশি দুই ঘর বাদ। মোট বাকি, হাতে নগদ, গ্রাহকের ক্রেডিট, সরবরাহকারীর ক্রেডিট প্রতিটা নিজের লাইনে; বামে আইকন ও নাম, ডানে টাকা, তাই লাইন নিচু আর বড় অঙ্কও কাটে না। জায়গা থাকলে প্রধান তথ্যের লাইনগুলো ঘর জুড়ে সমান ভাগ হয়।
- **নিচু ল্যাপটপ পর্দা** (`src/core/theme/dash-short.css`: চওড়া ১২৮০px থেকে, উচ্চতা ৮৯৬px-এর নিচে): একই কার্ড ও প্যানেল, শুধু ফাঁক ও আইকন একটু ছোট, যাতে ১৩৬৬×৭৬৮ থেকে পুরো dashboard এক পর্দায় ধরে। কোনো তথ্য লুকানো নয়। এর চেয়ে নিচু পর্দায় পেজ একবার scroll করে।

## ২০২৬-১২-২৫: ব্যাংকের ধরন ও CC/OD লিমিট, তালিকায় নতুনটা আগে, পণ্যের ক্যাটাগরি (মালিক অনুমোদিত)

- **পণ্য বাছাইয়ে ক্যাটাগরি:** `ProductPicker`-এ নামের নিচে, আর কেনার ফর্মের লাইনে। একই বাছাই অর্ডারের ফর্ম ও কেনার ফিল্টারেও।
- **ব্যাংক অ্যাকাউন্ট:** শাখা, ধরন ও CC/OD লিমিট আলাদা কলাম; লিমিট থাকলে ব্যালেন্সের নিচে "আর খরচ করা যাবে" (API-র `available`, ব্রাউজারে হিসাব নয়)। ধরন ব্যাংকে বাধ্যতামূলক, তাই পুরনো অ্যাকাউন্ট সংশোধনের সময়ও ধরন বাছতে হয়; ততদিন "দেওয়া হয়নি"।
- **লিমিট বদলে কারণ লাগে** (নম্বর বদলের মতো); নতুন অ্যাকাউন্টে লাগে না।
- **অ্যাকাউন্টের ভেতরের পাতায় "সম্পাদনা"** শুধু `payment.account.manage` থাকলে; পুরো নম্বর তালিকার API থেকে আসে, statement-এ থাকে না।
- **তালিকার ক্রম API-র** (শেষে যোগ করাটা আগে)। ফর্মের বাছাই-তালিকা `sort=name`: পণ্য, গ্রাহক, সরবরাহকারী, ক্যাটাগরি, খরচের খাত, বিনিয়োগকারী।
- **সরবরাহকারীর dropdown-এ সবাই** (`useSupplierOptions`, নামের ক্রমে): আগে শুধু প্রথম ১০ জন আসত, ১১তম জনকে বাছা যেত না। ১০ জন পর্যন্ত একটাই request।
- **ব্যালেন্সশিট ও ফান্ডে "ব্যাংকের CC/OD লিমিট থেকে নেওয়া"** দেনার সারি (`liabilities.bankOverdraft`)।

## ২০২৬-১২-২৫: নতুন অর্ডারের অগ্রিমে ব্যাংক/মোবাইল অ্যাকাউন্ট (ভুল ঠিক)

- অর্ডার ফর্মের "অগ্রিম" অংশে অ্যাকাউন্টের ঘর বাদ পড়েছিল, তাই ব্যাংকে অগ্রিম নিলে অর্ডার সেভ হতো কিন্তু আদায়টা API ফিরিয়ে দিত (`PAYMENT_ACCOUNT_REQUIRED`)। এখন অন্য ফর্মের মতো `useAccountChoice` + `AccountField`; অ্যাকাউন্ট না বাছলে অর্ডারও পাঠানো হয় না। ওই পদ্ধতির সক্রিয় অ্যাকাউন্ট খোলা না থাকলে ঘর আসে না (আগের নিয়ম)।

## ২০২৬-১২-২৫: টাকার ঘরের নিচে কথায় অঙ্ক (মালিকের অনুরোধ)

- **টাকা লেখার সব ঘরে** লেখার সঙ্গে সঙ্গে নিচে "২ কোটি ৫০ লাখ টাকা" (`MoneyInWords`), সংশোধন ও অনুরোধের dialog-সহ। সংখ্যা + একক, কারণ পুরো বানানের চেয়ে এক নজরে পড়া সহজ; ছাপা ভাউচারে আগের মতোই পুরো বানান।
- **এক হাজারের নিচে কিছু দেখায় না** (৫৭০ এমনিতেই পড়া যায়, তাতে দামের ঘর ভারী হতো); ভুল বা অসম্পূর্ণ লেখাতেও না। শুধু দেখানোর জন্য, API-তে যা লেখা হয়েছে তা-ই যায়।

## ২০২৬-১২-২৫: ব্যাংক অ্যাকাউন্টের পেজ পড়তে সহজ করা (মালিক অনুমোদিত)

- **অ্যাকাউন্ট তালিকার পেজে দুইটা নতুন KPI card:** "ব্যাংক ও মোবাইল" (সব অ্যাকাউন্টের ব্যালেন্স যোগ, নিচে ব্যাংক/মোবাইল আলাদা করে) আর "CC/OD লিমিট বাকি" (লিমিট-থাকা অ্যাকাউন্টের `available` যোগ, নিচে লিমিট/নেওয়া আলাদা করে; কোনো অ্যাকাউন্টে লিমিট না থাকলে card-টাই নেই)। যোগফল ব্রাউজারে `sumMoney`/`isNegativeMoney` (BigInt) দিয়ে, যা আগেও এই পেজ থেকেই আসা ডেটার উপর হয়; নতুন কোনো API কল নয়।
- **অ্যাকাউন্টের বিস্তারিত পেজের তথ্যের ঘর ভাগ করা হলো:** ব্যাংক/মোবাইল, শাখা, ধরন, নাম — আগের মতো সাদাসিধে ঘর; ব্যালেন্স, CC/OD লিমিট ও বাকি — এখন `KpiStat` কার্ড (একই দেখতে যা capital পেজে আছে), যাতে টাকার অঙ্কগুলো চোখে পড়ে।
- **ফান্ড ও ব্যালেন্সশিট পেজে এই লিমিট/নেওয়ার ভাঙন যোগ করিনি:** ওই দুই পেজ এখন কোনো client-side API কল করে না (ফান্ড পেজের পরীক্ষা `the browser asks for none` এটাই যাচাই করে; ডেটা server থেকে page-এর সাথেই আসে)। এটা যোগ করতে হলে `fund/position` জবাবেই এই ভাঙন backend-এ যোগ করতে হবে (নতুন client fetch নয়), যা আলাদা একটা ছোট jesan-api কাজ — এখনো করা হয়নি, মালিককে জানানো হয়েছে।

## ২০২৬-১২-২৫ (২): Supplier Details-এ "লেজার ব্যালেন্স" KPI কার্ড + "ক্রেডিট সীমা" + "অবশিষ্ট সীমা" (মালিকের নির্দেশ)

- **কী:** Supplier Details পাতার উপরের তিন KPI কার্ড বদলেছে — আগের **বর্তমান বাকি**, **কেনা হয়েছে**, **পরিশোধ হয়েছে**-র বদলে এখন **লেজার ব্যালেন্স** (আগের currentBalance ঘর, মালিকের দেওয়া নাম — iBOS ERP-র মতো), **ক্রেডিট সীমা** (নতুন card, মান বা "সীমা নেই") এবং **অবশিষ্ট সীমা** (নতুন card, `availableCredit`, নিচে পাতলা progress bar + "ব্যবহৃত X%" লেখা)।
- **কেনা হয়েছে** ও **পরিশোধ হয়েছে** বাদ পড়েনি: "অ্যাকাউন্ট" সেকশনে plain row হিসেবে সরানো হয়েছে (ledger tab-এও আছে, তাই KPI card হিসেবে বড় করে দ্বিগুণ দেখানো দরকার নেই)।
- **অবশিষ্ট সীমা card শুধু সীমা থাকলে:** `creditLimit === null` হলে এই card সম্পূর্ণ render হয় না — ফাঁকা "0" দেখিয়ে বিভ্রান্ত করে না।
- **Over-limit (বাকি সীমা ছাড়িয়ে গেছে):** progress bar সম্পূর্ণ লাল ভরাট; "ব্যবহৃত X%"-র বদলে "সীমার X টাকা উপরে" লাল হরফে। এটা শুধু পুরনো historical ডেটায় সম্ভব — API এখন নতুন করে এই অবস্থা তৈরি করতে দেয় না (SUPPLIER_DUE_TOO_LARGE)।
- **হিসাব API-র:** `availableCredit` ও `creditUsagePercent` API-র `toResponse`-এ হয় (`web/CLAUDE.md` "টাকার হিসাব ব্রাউজারে নয়")। Browser শুধু সংখ্যা ও progress bar আঁকে।
- **নাম হিসেবে "Ledger Balance":** মালিক বললেন "ledger bhalance name diye kpi raikho" — iBOS ERP-র app-এ এটাই label। advance (ঋণাত্মক currentBalance) হলে `Balance` component ভেতরে "অগ্রিম" badge দেখায়, তাই label বদলানোর দরকার নেই।
- **Mock (e2e):** `withSupplierCredit()` helper যোগ হয়েছে যা jesan-api-র `toResponse`-র সমান সূত্রে ঘর দুটো যোগ করে।

## ২০২৬-১২-২৫ (৪): গ্রাহকের area বাছাই-যোগ্য তালিকা, inline তৈরি, ক্রম ও ফিল্টার (মালিকের অনুমোদিত প্ল্যান)

- **area ফ্রি-টেক্সট → বাছাই-যোগ্য master data:** গ্রাহক ফর্মের area এখন `<select>` (business-এর active area তালিকা, `GET customer-areas` থেকে), আগের টেক্সট ঘরের বদলে। মান `areaId` (খালি = "কোনো এলাকা নয়")। `Customer.area` এখন object `{ id, nameEn, nameBn, sortOrder }` বা null — তালিকা/বিস্তারিত/ছাপায় locale অনুযায়ী `nameOf(area)` দিয়ে দেখানো।
- **ফর্ম থেকেই নতুন area:** পণ্য ফর্মের category প্যাটার্ন হুবহু মিরর — `customer.manage` থাকলে "নতুন এলাকা" বাটন `AreaDialog` খোলে; সেভ হলে নতুন area সঙ্গে সঙ্গে select-এ বসে (refetch-এর আগেই `madeHere`)।
- **area ব্যবস্থাপনা পাতা:** `/b/<slug>/customers/areas` — গ্রাহক পাতায় "গ্রাহক | এলাকা" ট্যাব (`CustomersTabs`)। তালিকা, তৈরি/সম্পাদনা (nameEn, nameBn, **দেখানোর ক্রম** input), কারণসহ নিষ্ক্রিয় (`customer.deactivate`, মালিক-স্তর)। categories প্যানেলের মিরর, তবে **change-request plumbing বাদ**: area-র কোনো backend `ChangeHandler` নেই, তাই অনুমতি না থাকলে শুধু action-টাই থাকে না (মৃত বাটন বা অনুরোধ-প্রবাহ নয়)।
- **তালিকার ডিফল্ট ক্রম area:** `GET customers` ডিফল্টে area-ক্রমে দল, ভেতরে নতুন আগে (backend)। toolbar-এ **এলাকা ফিল্টার** (`?area=` → `areaId`) আর **সাজানো** select (এলাকা/নতুন আগে/নাম; `?sort=`, ডিফল্ট area তাই URL-এ লেখে না)। মালিকের "প্রতিটা তালিকা newest-first"-এর অনুমোদিত ব্যতিক্রম শুধু গ্রাহকে — এলাকা-ক্রম চাওয়া হয়েছিল।
- **invalidation:** `useSaveArea` → `areas` + `customers` (সারির area object ও ডিফল্ট দল বদলাতে পারে)। filter ছাড়া কিছু নয়।
- **নতুন error code:** `AREA_NAME_DUPLICATE`, `AREA_NOT_FOUND_OR_INACTIVE`, `AREA_NOT_FOUND` — `error-codes.ts` + দুই অনুবাদ ফাইলের `apiErrors.codes`-এ।
- **i18n:** `dealership.areas.*` ও নতুন `dealership.customers.tab*`/`sort*` key দুই ফাইলে; "এলাকা" = `common.area`-র বাংলা। `dealership` ও `apiErrors` namespace আগে থেকেই client-এ।
- **Mock (e2e):** `customerAreas` + `GET customer-areas`; গ্রাহকের area object; POST customers `areaId` নেয়; `?areaId=` ফিল্টার। print.spec-এ area এখন selectOption।

## ২০২৬-১২-২৫ (৩): Fund & Capital পেজেও CC/OD লিমিটের ভাঙন (jesan-api-র `bankOverdraftDetail`)

- **jesan-api-তে নতুন ফিল্ড** `fund/position.bankOverdraftDetail: { limit, drawn, available } | null` যোগ হওয়ার পর, Fund & Capital পেজের "ব্যবসার যা দেনা"-তে "ব্যাংকের CC/OD লিমিট থেকে নেওয়া" সারির নিচে এখন "Limit X · Drawn Y" লেখা (কোনো অ্যাকাউন্টে লিমিট না থাকলে কিছুই দেখায় না)।
- **কোনো নতুন client-side API কল নয়:** ফিল্ডটা পেজের আগে থেকেই SSR-prefetch করা `fund/position` জবাবেই আসে, তাই `page-requests.spec.ts`-এর "browser asks for none" টেস্ট অক্ষত থাকে (যাচাই করা হয়েছে)।
- **Balance Sheet-এ এখনো যোগ করিনি** — আগের এন্ট্রিতে লেখা কারণেই (ঐতিহাসিক তারিখ, কিন্তু লিমিটের ইতিহাস নেই)।

## ২০২৬-১২-২৬: PWA সেটআপ (Progressive Web App)

- **পদ্ধতি:** Extra package ছাড়া — Next.js 16 built-in `manifest.ts` + hand-crafted service worker। কারণ: কোনো নতুন dependency নেই, Turbopack-safe, পুরো নিয়ন্ত্রণ নিজের হাতে।
- **Service Worker (`public/sw.js`):** Static assets stale-while-revalidate, API GET responses network-first with cache fallback (auth endpoints excluded)। Auth cookie HttpOnly তাই SW তে কোনো token handling নেই।
- **Icons:** `jesan-group.png` থেকে Python Pillow দিয়ে 192x192, 512x512 (regular + maskable) এবং apple-touch-icon (180x180) generate করা হয়েছে।
- **Install prompt:** `beforeinstallprompt` event ধরে bottom banner দেখায়; dismiss করলে ১৪ দিন লুকায় (localStorage)।
- **Offline data entry (Level 3) এখন করা হয়নি:** IndexedDB + Background Sync + conflict resolution আলাদা phase এ করা হবে। কারণ: shared financial data তে conflict resolution ঝুঁকিপূর্ণ।

## ২০২৬-১২-২৭: ক্যাশবুক দিনভিত্তিক বিস্তারিত (Day Detail) পেজ

- **নতুন route `/b/[slug]/cashbook/[date]`:** ক্যাশবুক ওভারভিউ-র দিনের সারিতে "বিস্তারিত" বাটন → এই পেজে যায়।
- **লেআউট:** উপরে ৫টি KPI (opening, in, out, closing, method transferred), নিচে দুই পাশে Money In ও Money Out টেবিল, তারপর Internal Transfers সেকশন।
- **প্রতিটা entry-র সব তথ্য:** সময়, ধরন, কোড, ব্যক্তি, নোট/কারণ, পদ্ধতি, অ্যাকাউন্ট, টাকা।
- **API:** `GET /cash-book/:date` (backend-এর নতুন endpoint)।

## ২০২৬-১২-২৮: All Businesses পেজের প্রিমিয়াম রিডিজাইন

- **"Add More Business" ও "Jesan Footware · Coming Soon" কার্ড দুটো সম্পূর্ণ সরানো হলো** (মালিকের সরাসরি অনুমোদনে, নতুন মাস্টার স্পেক অনুযায়ী) — এটা ২০২৬-এর আগের এন্ট্রির (easier উপরে, ৯৩১-৯৩২ নং লাইন) বিপরীত সিদ্ধান্ত: এখন grid শুধু `session.me.businesses`-এর আসল, API-চালিত কার্ড দেখায়; business-creation বা Footware-এর কোনো placeholder নেই। `messages/{en,bn}.json`-এর `dashboard.addBusiness`/`dashboard.comingSoon` key দুটোও মুছে ফেলা হয়েছে (অব্যবহৃত)।
- **`BusinessCard` সম্পূর্ণ redesign:** উচ্চতা ~232px, নতুন content hierarchy (initials badge → heading → "Distributor" pill → building-icon company name → থিন separator → owner role + arrow)। Background photo এখন শুধু কার্ডের ডান ৪৪% অংশে, opacity ~20%, hue-অনুযায়ী card-bg-এ fade করা gradient দিয়ে বাম দিকে মিশে যায় (আগের ভার্সনের মতো পুরো কার্ড জুড়ে ভিভিড ছবি নয়) — মাস্টার স্পেকের স্পষ্ট ১৫–২৫% intensity নির্দেশ অনুসরণ করে।
- **`--card-photo-fg`/`--card-photo-fg-muted` টোকেন (DECISIONS.md-তে আগে না-লেখা একটা bug-fix exception) সরিয়ে ফেলা হলো:** নতুন ডিজাইনে টেক্সট সবসময় কার্ডের নিজের `--dash-*` tint-এর উপর বসে (ছবির উপর নয়), তাই `dash-contrast.test.ts`-এ আগে থেকেই পরীক্ষিত `dash-fg`/`dash-fg-muted` টোকেন ব্যবহার করাই যথেষ্ট — আলাদা theme-invariant টোকেনের দরকার আর নেই।
- **Profile dropdown (`user-menu.tsx`) অপরিবর্তিত রাখা হলো:** পরিদর্শনে দেখা গেছে এটা ইতিমধ্যে মাস্টার স্পেকের চাওয়া কাঠামোর সাথে প্রায় হুবহু মেলে (avatar+status header, full-width Edit Profile/Change Password row, full-width Language/Theme row, full-width Sign Out) এবং এটা সব পেজের topbar-এ শেয়ার করা component — তাই অপ্রয়োজনীয় ঝুঁকি এড়াতে structurally বদলানো হয়নি, শুধু স্ক্রিনশটে ৪টা থিমেই যাচাই করা হয়েছে।
- **All Businesses পেজ — চূড়ান্ত রেফারেন্স ডিজাইন (মালিক, ২০২৬-১২-২৯):** "Welcome back…" শিরোনাম, সাবটাইটেল ও tagline সরানো (key তিনটিও মোছা); a11y-র জন্য শুধু `sr-only` h1 থাকল। কার্ডের রঙ মালিকের দেওয়া হুবহু palette, নতুন `--biz-*` টোকেনে (light/glass, dark, system-dark, night); প্রতিটা hue-র text/badge/initials জোড়া `dash-contrast.test.ts`-এ। Initials 20px bold (large text) তাই ≥৩:১ — সবুজ #078E77-এ সাদা ৪.১:১।
- **কার্ডের ছবি বদল:** আগের `public/images/business-cards/*.webp`-এ সাদা fade ফাইলেই বসানো ছিল, তাই ছবি ফ্যাকাশে দেখাত; মালিকের দেওয়া পরিষ্কার ছবি দিয়ে বদলানো (≤900px, webp)। ছবি কার্ডের ডান ৫২%-এ পূর্ণ opacity, শুধু বাম প্রান্তে CSS mask দিয়ে কার্ডে মিশে যায়; উপরে-ডানে ও নিচে-ডানে layered SVG wave।
- **পেজের পটভূমি:** মালিকের দেওয়া city skyline illustration (`public/images/enterprise/city-skyline.webp`) `mix-blend-mode: multiply`-এ (সাদা জমিন মিলিয়ে যায়); dark/night-এ invert + screen, কম opacity। নিচে ও বামে organic SVG wave + dot pattern, সব টোকেন রঙে। Glass থিমের topbar-এর layered wave শুধু এই পেজে (`body:has(.biz-home)`), অন্য পেজ বদলায়নি। Grid: ১০২৪px-এর নিচে ১ কলাম, `lg` ২, `xl` ৩ (sidebar-সহ ৭৬৮px-এ ২ কলাম খুব সরু হচ্ছিল)।
- **Business card: dark/night-এ রঙ ও উচ্চতা (মালিক, ২০২৬-১২-২৯):** dark ও night-এ প্রতিটা hue-র card fill, badge ও ink আরো রঙিন; নতুন `--biz-start-mix` টোকেন (light 0%, dark/night 55%) কার্ডের বাম অংশও hue-তে রাঙায়, যাতে নিরপেক্ষ কালো না দেখায়। কার্ড ছোট: min-height 244px, initials 52px, ফাঁক কম (১৪৪০px-এ ~৩১০ → ~২৭৪px)।
- **Business card আরো ছোট ও সমান (মালিক, ২০২৬-১২-২৯):** grid-এ `auto-rows-fr`, তাই প্রতিটা সারি ও প্রতিটা থিমে (light, glass, dark, night) সব card একই উচ্চতা, mobile-এও। লেখার কলাম ৬৪% (শিরোনাম সাধারণত এক লাইনে), initials 48px, শিরোনাম 18px; ১৪৪০px-এ ~২৭৫ → ~২৩১px। Card-এর মাঝের ফাঁক 20 → 12px।

## ২০২৬-১২-২৯: Territory ব্যবস্থা — ধাপ ১ (UI)

- **"টেরিটরি" ট্যাব গ্রাহকের পাতায় (`/customers/territory`, `territory.view`):** পুরো গাছ একবারে `GET territory?active=all` (ছোট, পাতা ছাড়া; area-র মতো ৫ মিনিট staleTime)। জোন, "জোন ছাড়া টেরিটরি", "টেরিটরি ছাড়া এলাকা" আলাদা অংশে; প্রতিটা নোডে সক্রিয় গ্রাহকের সংখ্যা = গ্রাহক তালিকার ফিল্টার করা লিংক। খোলা/বন্ধ `aria-expanded` বাটনে (`<details>` নয়, কারণ ভেতরে লিংক ও মেনু)।
- **একটাই `LevelDialog` পাঁচ স্তরে:** উপরের স্তর বাছাই (route-এর area ও market-এর route বাধ্যতামূলক), নতুন জোনে "এই জোনই একটা টেরিটরি" (`alsoTerritory`)। "কাজ" মেনুতে "এখানে … যোগ করুন" (`RowActions`-এ `extraItems`)। এলাকা বানানো/বদলানো এখন `territory.manage` (API-র মতো); নিষ্ক্রিয় আগের মতো `customer.deactivate` + কারণ।
- **গ্রাহকের ফর্ম:** এলাকার পরে route, তারপর market (শুধু `territory.view` থাকলে এবং বিকল্প থাকলে); এলাকা বদলালে route/market খালি, route বদলালে market খালি (API-র নিয়মের মতো)। ঘরে-বসা নিষ্ক্রিয় route/market বাছাই-তালিকায় থাকে।
- **গ্রাহক তালিকার ফিল্টার:** জোন → টেরিটরি → এলাকা ("এলাকা নেই" = `hasArea=false`) → route → market, URL-এ `zone`, `territory`, `area`, `route`, `market`, `hasArea`; উপরেরটা বদলালে নিচেরগুলো মোছে। `territory.view` না থাকলে আগের মতো শুধু এলাকার তালিকা।
- **গ্রাহক সেভে `territory` key-ও রিফ্রেশ** (গাছের গ্রাহক-সংখ্যা বদলায়); এলাকা/স্তর সেভে `territory`, `areas`, `customers`।
- **ভুল ঠিক:** এলাকার পাতার "এই এলাকার গ্রাহক" লিংক `?areaId=` পাঠাত, তালিকা পড়ে `?area=`; ফিল্টার কাজ করত না। এখন `?area=`।

## ২০২৬-১২-২৯ (২): Territory ধাপ ২ UI — বিক্রয়কর্মী (SR) ও তাঁর এলাকা

- **SR দেওয়া গাছ থেকেই:** territory ও area-র "কাজ" মেনুতে "বিক্রয়কর্মী দিন" / "অন্য বিক্রয়কর্মীকে হস্তান্তর" / "দায়িত্ব শেষ করুন" (শুধু `sr.assign`)। কেউ দায়িত্বে থাকলে dialog আগেই বলে "সেভ করলে হস্তান্তর" এবং `replace: true` পাঠায়; তালিকায় বর্তমানজন থাকে না। মাঝখানে অন্য কেউ নিলে API-র 409 (`AREA_ALREADY_ASSIGNED`) বার্তা দেখায়।
- **চিপে কে দায়িত্বে:** নিজের SR গাঢ়, না থাকলে area-তে territory-র SR "(টেরিটরি)" লেখা হালকা চিপে, কেউ না থাকলে "SR নেই"। পুরনো API (`sr` নেই) হলে চিপই নেই।
- **ইতিহাস আলাদা ট্যাব "বিক্রয়কর্মী" (`/customers/salesmen`, `territory.view`):** পাতা ১০, `?status=open|ended|all` (ডিফল্ট open) ও `?page=` URL-এ; শুধু পড়া, বদল গাছ থেকে।
- **গ্রাহক তালিকায় SR কলাম** (উত্তরে `sr` থাকলে) ও **বিক্রয়কর্মী ফিল্টার `?sr=`** শুধু `sr.assign` থাকলে (বিক্রয়কর্মীর তালিকার endpoint ওই অনুমতি চায়; অন্যদের জন্য ডাকই হয় না)। বিস্তারিত পাতায় "বিক্রয়কর্মী (SR)" সারি।
- **SR-এর গ্রাহক ফর্ম:** `GET territory-scope` `all: false` হলে area-র তালিকায় শুধু নিজের area, আর area বাধ্যতামূলক (পাঠানোর আগেই ঘরের নিচে ত্রুটি)। scope আসার আগে সব area দেখায়; API তো আটকায়ই।
- **mock-api:** Example Salesman (`u3`) Kishoreganj territory-র দায়িত্বে, তাই Bhairab তাঁর; ম্যানেজারের অনুমতিতে `sr.assign`, `territory.all`। বিক্রয়কর্মীর গ্রাহক তৈরির e2e এখন area বাছে (নতুন নিয়ম)। mock-এর বিক্রয়কর্মী এখনও বাকি দেখেন না (মালিক সরাতে পারেন এমন অবস্থার নমুনা)।

## ২০২৬-১২-২৯ (৩): Territory ধাপ ৩-এর UI — লেনদেনে SR ও এলাকা

- অর্ডার, ডেলিভারি ও আদায়ের তালিকায় "SR" কলাম (উত্তরে `sr` থাকলে; পুরনো API-তে কলামই নেই), মোবাইল কার্ডে নামের পাশে। বিস্তারিত পাতায় "বিক্রয়কর্মী (SR)" ও "এলাকা · টেরিটরি" সারি।
- তালিকার ফিল্টার: বিক্রয়কর্মী (`?srId=`, শুধু `sr.assign`, কারণ বিক্রয়কর্মীর তালিকা `GET sr-assignments/salesmen` ওই অনুমতির) আর একটাই "টেরিটরি বা এলাকা" select (`?territoryId=` বা `?areaId=`, `territory.view`), tree থেকে territory অনুযায়ী ভাগ করা। আলাদা zone/route/market ফিল্টার নয়: লেনদেনে শুধু area ও territory রাখা হয় (API-র সিদ্ধান্ত ৮)।
- অর্ডার ও আদায়ের ফর্মে ঐচ্ছিক "বিক্রয়কর্মী (SR)" (শুধু `sr.assign`); ফাঁকা মানে API নিজে বাছবে (এলাকার, আদায়ে অর্ডারের)। বিক্রয়কর্মী এই ঘর দেখেন না, তাঁর কাজ সবসময় তাঁর নামে। অর্ডারের সাথে অগ্রিম আদায় অর্ডারের SR-এর নামে যায় (`orderId` দিয়ে)। নতুন code `SR_ID_NOT_ALLOWED`।
- ফিল্টারের tree ও বিক্রয়কর্মীর তালিকা ছোট, cache-করা master-data; তালিকার পাতায় এগুলোর অনুরোধ টেস্টে অনুমোদিত।

## ২০২৬-১২-২৯ (৪): Territory ধাপ ৪-এর UI — বিক্রয়কর্মীর মাসিক লক্ষ্য

- গ্রাহকের ট্যাবে নতুন "লক্ষ্য" (`/customers/targets`, পাতার গেট `customer.view`): `sr.performance.view` থাকলে সব বিক্রয়কর্মীর মাস (পাতা ১০, `?month=YYYY-MM` ও `?page=` URL-এ), না থাকলে রোল `salesman` হলে শুধু নিজের মাস (`GET sr-performance/me`), অন্যদের ৪০৩ পাতা। রোলের key `salesman` প্ল্যাটফর্মের স্থির রোল, ব্যবসার নাম নয়।
- অর্জন ও শতাংশ সবই API-র (`salesProgress` / `collectionProgress`, Decimal-এ হিসাব, নিচের দিকে পূর্ণসংখ্যা); ব্রাউজার শুধু বার আঁকে (১০০%-এর বেশি হলে বার ভরা, লেখায় আসল শতাংশ)। লক্ষ্য না থাকলে শুধু অঙ্ক, বার নেই।
- "এখনকার বাকি" কলাম শুধু উত্তরে `dueAmount` থাকলে (`customer.due.view`)। "গ্রাহক" লিংক `customers?sr=<id>`-এ, যেখানে ওই বিক্রয়কর্মীর গ্রাহক ও তাঁদের বাকি; মালিক এখান থেকেই কার কাছে কত বাকি দেখেন।
- "লক্ষ্য দিন/বদলান" শুধু `sr.target.manage`; dialog-এ দুটো টাকার ঘর (`MoneyInput`, কথায় টাকা) ও নোট, মাস পর্দার মাসটাই। সেভে শুধু `srPerformance` রিফ্রেশ। একই মাসে আবার দিলে বদলায় (API upsert, audit-এ আগে/পরে)।
- সেভের বার্তা পাতার উপরে `Notice` (অন্য master-data পাতার মতো), toast নয়।

## ফোনে রেসপন্সিভ অডিট ও টপবার (২০২৬-১২-২৯)

- সব পাতা (৮৪টা, তালিকা/ফর্ম/বিস্তারিত) ৩২০, ৩৬০, ৩৭৫px-এ মাপা হলো; নতুন e2e `mobile-layout.spec.ts` ৩২০px-এ glass ও night থিমে ৩৫টা পাতায় পাশে-স্ক্রল নেই আর টপবারের দুই পাশের ফাঁক সমান কিনা যাচাই করে।
- টপবার (ফোন): মেনু বাটনের আইকন বারের প্যাডিং-রেখায় (`-ml-2.5`), তাই বাঁয়ে ও ডানে (অ্যাভাটারের পাশে) সমান ফাঁক। ব্যবসা-বদলের বাটন সবার আগে ছোট হয় (নাম কেটে "…"), তাই ৩২০px-এও অ্যাভাটার পর্দার বাইরে যায় না। পাতার নামের চিপ `sm`-এর নিচে টপবারের দ্বিতীয় লাইনে (লুকানো নয়, কারণ পাতার ভেতরে নাম আর দেখানো হয় না)।
- ব্যবসা-বদলের বাটন: সীমানা ও ছায়াসহ বাক্স, ভেতরে রঙিন টাইল (নতুন টোকেন `--tile-start`/`--tile-end`/`--tile-fg`, নীল→বেগুনি, সব থিমে এক; কনট্রাস্ট টেস্টে জোড়া)। আইকন: সব ব্যবসা `LayoutGrid`, কোনো ব্যবসা `Store`, তীর `ChevronsUpDown`; তালিকার প্রতিটা সারিতেও একই টাইল। "সব ব্যবসা" পাতায় তালিকায় সেটাই চিহ্নিত (`aria-current`)।
- glass থিমে ডেস্কটপ টপবারের বাঁ প্যাডিং ১.৭৫rem → ১rem, যাতে বাটনটা সাইডবারের লোগোর কাছে থাকে; ডান পাশ আগের মতো।
- টেবিলের পাশে-স্ক্রলের বাক্সে (`overflow-x-auto`) এখন `relative`: নইলে শেষ কলামের `sr-only` লেখা (position absolute) বাক্স থেকে বেরিয়ে পুরো পাতাকে চওড়া করত (ক্যাশ বইয়ে ফোনে পাতা ৮৮৮px হয়ে যেত)।
- `FilterBar`-এর ডান পাশের বাটনগুচ্ছ `max-w-full`, তাই ফোনে বাটন পরের লাইনে নামে (টেরিটরি পাতায় "নতুন এলাকা" পর্দার বাইরে যেত)।
- `TabNav`-এর pill রূপ ফোনে এক লাইনে পাশে-স্ক্রল হয় (জড়িয়ে বড় গোল বাক্স হওয়ার বদলে), খোলার সময় চালু ট্যাবটা মাঝখানে আসে (শুধু ওই স্ট্রিপ স্ক্রল হয়, পাতা নয়)।

## ২০২৬-১২-২৯ (৫): গ্রাহকের KPI কার্ড, বিক্রয়কর্মীর পাতা ও "আমার কাজ" (মালিকের অনুরোধ, ধাপ ক)

- গ্রাহক তালিকার উপরে পাঁচটা কার্ড (`GET customers/summary`, সরবরাহকারীর কার্ডের একই `KpiStat` নকশা): বাকি, ক্রেডিট লিমিট, লিমিট পার, অগ্রিম, গ্রাহক। কার্ড তালিকার place/বিক্রয়কর্মী/অবস্থা ফিল্টার মানে, খোঁজা নয় (প্রতি অক্ষরে নতুন ডাক এড়াতে)। key `customers`-এর নিচে, তাই অর্ডার/ডেলিভারি/আদায় সেভে যে `customers` রিফ্রেশ হয়, কার্ডও তাতেই হয়। `customer.due.view` না থাকলে কার্ডও নেই, ডাকও নেই।
- **পুরনো বাগ ঠিক:** `cleanParams` `srId` পাঠাত না, তাই ফেজ ২ থেকে গ্রাহক তালিকার `?sr=` ফিল্টার API-তে পৌঁছাত না (লক্ষ্য ট্যাবের "গ্রাহক" লিংকও সবাইকে দেখাত)। এখন পাঠায়, টেস্টসহ।
- বিক্রয়কর্মীর পাতা `/customers/salesmen/[userId]` (`sr.performance.view`): মাসের লক্ষ্য বনাম অর্জন, তাঁর গ্রাহকের কার্ড (গ্রাহক-সংখ্যা উপরে থাকায় কার্ডে বাদ), আর **বেশি বাকি আগে** তাঁর গ্রাহক (`sort=balance`, পাতা ১০)। ম্যানেজার এখান থেকেই লক্ষ্য দেন বা বদলান। "লিমিট পার" চিহ্ন `compareMoney` (BigInt) দিয়ে শুধু দেখানোর জন্য; বিক্রি আটকানো API-র কাজ।
- "বিক্রয়কর্মী" ট্যাবে উপরে প্রতি বিক্রয়কর্মীর কার্ড (প্রথম ১০, নাম অনুযায়ী; বেশি হলে লক্ষ্য ট্যাবের লিংক), নিচে দায়িত্বের ইতিহাস। একই পাতায় দুটো `?page=` এড়াতে কার্ডের পাতা নেই। ট্যাবটা বিক্রয়কর্মীর পাতাতেও জ্বলে থাকে (`exact: false`)।
- **বিক্রয়কর্মীর ড্যাশবোর্ড:** রোল `salesman` হলে (আর `report.view` না থাকলে) ড্যাশবোর্ডে "আমার কাজ": নিজের মাস, নিজের গ্রাহকের বাকির কার্ড আর বেশি বাকির গ্রাহক। লক্ষ্য ট্যাবেও একই দৃশ্য; পুরনো `MySrMonthPanel` সরানো হলো।

## ফোনে তালিকা: দুই লাইনের টুলবার ও নতুন কার্ড (২০২৬-১২-২৯ (৫), ধাপ ১)

- নতুন core `FilterBar` (`src/core/ui/filter-bar.tsx`), পুরনোটা `list.tsx` থেকে এটাতেই যায়। ফোনে প্রথম লাইনে খোঁজ + "ফিল্টার" বাটন (চালু ফিল্টারের সংখ্যার ব্যাজ) + "⋯" মেনু (প্রিন্ট ইত্যাদি); দ্বিতীয় লাইন শুধু ফিল্টার চালু থাকলে: চিপ (প্রতিটায় ✕) আর "সব মুছুন"। তাই টুলবার সর্বোচ্চ ২ লাইন (e2e `mobile-lists.spec.ts` মাপে)।
- ফিল্টারগুলো ফোনে নিচ থেকে ওঠা sheet-এ ("সব মুছুন" ও "ফলাফল দেখুন")। `<dialog>` নয়: একই ঘর ডেস্কটপে সারিতে আর ফোনে sheet-এ, একবারই mount হয় (দুবার mount হলে অপশনের API দুবার যেত, `page-requests.spec.ts` ধরেছিল)। sheet খোলা থাকলে focus ভেতরে আটকানো, Esc বন্ধ করে, বন্ধ হলে focus বাটনে ফেরে।
- "সব মুছুন" পাতার নিজের `onClearAll` (এক URL বদলে); চিপ ধরে ধরে মুছলে পুরনো URL snapshot-এর কারণে শুধু শেষটা টিকত। হ্যান্ডলার না দিলে "সব মুছুন" নেই, শুধু চিপের ✕।
- ডিফল্ট মানের ফিল্টার (যেমন "সক্রিয়") চিপ নয়; সবসময় ভরা ঘর (ব্যাংক স্টেটমেন্টের তারিখ, শুরুর হিসাবের অর্থবছর) প্রথম লাইনেই, চিপ ছাড়া (`chip={false}`)।
- "নতুন …" ফোনে নিচের ডান কোণে ভাসমান বাটন (`create` prop, `data-fab`); `main`-এর নিচে ফাঁক রাখা হয় যাতে শেষ কার্ড ঢাকা না পড়ে। ডেস্কটপে আগের মতো সারির ডান প্রান্তে।
- ডেস্কটপে ঘরের নাম বাক্সের ভেতরে উপরে (ছোট লেখা), খোঁজ ও সব ঘর এক সারিতে, জায়গা না থাকলে পরের লাইনে। ক্যাটাগরি/এলাকা/টেরিটরি/SR পাতার পরিচিতি-লেখা ফোনে লুকানো (জায়গা বাঁচাতে), ডেস্কটপে আগের মতো।
- core `MobileCard`: মোটা নাম + রঙিন অবস্থার pill, নিচে ছোট মেটা লাইন, ধূসর বাক্সে ২/৩ কলামের তথ্য (ছোট নাম উপরে, বড় মান নিচে, মূল সংখ্যা আরও বড়)। উপরের অংশ পুরোটাই ছুঁলে বিস্তারিতে যায়; নিচের সারিতে দৃশ্যমান "বিস্তারিত ›" (`DetailsLink variant="link"`) আর "কাজ" মেনু, CLAUDE.md-র নিয়ম মেনে।
- core `Pill` (success/warning/danger/neutral/info); নতুন টোকেন `--tint-rose` সব থিমে। light থিমের `--success` #15803d → #147a3a, কারণ `tint-mint`-এর উপর কনট্রাস্ট ৪.৪৬ ছিল (এখন ৪.৫+, টেস্টে জোড়া)।
- ড্যাশবোর্ডের সারাংশ কার্ড ফোনে ২ কলামে (বিজোড় হলে শেষটা পুরো চওড়া)।
- এই ধাপে: বিক্রি, ডেলিভারি, আদায়, কেনা, গ্রাহক (ও এলাকা/টেরিটরি/SR/লক্ষ্য), পণ্য ও ক্যাটাগরি, সরবরাহকারী, স্টক ও স্টকের ইতিহাস, পুঁজির তালিকা, ব্যাংক স্টেটমেন্ট, শুরুর হিসাব। বাকি পাতা (খরচ, ব্যাংক, অনুমোদন, রিপোর্ট, সেটিংস) পরের PR-এ।
- পুঁজির "ব্যবসার মধ্যে টাকা সরানো" পাতায় ১২৮০–১৫৩৬px-এ ঘর একটু সরু (`xl:max-2xl`), যাতে প্রিন্ট ও নতুন বাটন একই লাইনে থাকে (`capital.spec.ts`)।

## ফোনে তালিকা: বাকি পাতা (২০২৬-১২-২৯ (৬), ধাপ ২)

- খরচ ও খরচের ধরন, অনুমোদন, ব্যাংক অ্যাকাউন্ট, ঋণ, কমিশন, সেটিংসের ইউজার: নতুন `FilterBar` (যেখানে ফিল্টার আছে) ও `MobileCard`। খরচের তালিকার "ধরন সামলান" বাটন `action`-এ (ফোনে "⋯")।
- শুধু দুই তারিখের পাতা (ক্যাশ বই, গ্রাহক ও সরবরাহকারীর খাতা, গ্রাহকের কার্যক্রম, হিসাব): তারিখ দুটো প্রথম লাইনে পাশাপাশি, sheet নয়; তারিখ বাক্সেই দেখা যায় বলে চিপ নেই। প্রিন্ট ও "অর্থবছর"/"শুরু থেকে" বাটন `action`-এ (ফোনে "⋯")।
- পুঁজির সংখ্যার কার্ড (`KpiGrid`) ফোনে ২ কলামে (বিজোড় হলে শেষটা পুরো চওড়া), সংখ্যা `text-xl`; কোনো পাতা নিজের `grid-cols-*` দিলে সেটাই থাকে।
- রিপোর্ট: "যেভাবে ভাগ" ঘরের নাম বাক্সের ভেতরে; ফোনে সময়কাল/মাস/অর্থবছরের লেবেল শুধু স্ক্রিন-রিডারে, সময়কালের বোতাম এক লাইনে পাশে-স্ক্রল (শুধু নিজের প্রস্থে, পাতা নয়), আর মাস/দিন/অর্থবছরে তারিখ-সীমার চিপ ফোনে লুকানো (স্টেপারেই নাম আছে)। রিপোর্টের সংখ্যার কার্ড ফোনে ২টা পাশাপাশি। তাই রিপোর্টের উপরের অংশ ফোনে ~৮ লাইন থেকে ৩ লাইন।
- সেটিংসের ইউজার ফোনে কার্ড (নাম, যোগাযোগ, রোল, শেষ লগইন, কাজ); বিস্তারিত পাতা নেই বলে "বিস্তারিত" লিংক নেই। পরিচিতি-লেখা ফোনে লুকানো, বাটন দুটো পুরো চওড়ায়।
- ব্যালান্সশিট ও পক্ষের রিপোর্টের নিয়ন্ত্রণ আগের মতো (সুইচ ও বাছাইয়ের বাটন, ফিল্টার নয়)।

## ২০২৬-১২-২৯ (৬): বিক্রয়কর্মীর লক্ষ্য এককে (ধাপ খ)

- লক্ষ্যের dialog-এ উপরে "এককে লক্ষ্য" (মূল): ব্যবসার প্রতিটা এককের (`GET product-units`) একটা ঘর, যেমন "কত বস্তা ডেলিভারি"; নিচে "টাকায় (ঐচ্ছিক)"। অন্তত একটা লাগে (পাঠানোর আগেই বলা হয়, API-ও `SR_TARGET_REQUIRED` দেয়)। পরিমাণ এককের দশমিক মেনে (`isPositiveQuantity`, বাংলা অঙ্কও চলে); প্রতিবার পুরো লক্ষ্য পাঠানো হয়, খালি ঘর মানে সেই লক্ষ্য নেই।
- API-র `quantities.<n>.…` ত্রুটি n-তম পাঠানো এককের ঘরের নিচে বসে (খালি একক বাদ যায় বলে index থেকে একক মিলিয়ে)।
- দেখানো: লক্ষ্য তালিকায় "ডেলিভারি" কলাম (প্রতি একক "১২ / ৫০০ বস্তা" + API-র শতাংশ), বিক্রয়কর্মীর পাতায় প্রতি এককের কার্ড আগে, তারপর টাকায় বিক্রি, আদায়, গ্রাহক; বিক্রয়কর্মী ট্যাবের কার্ডেও আগে একক। লক্ষ্য বা ডেলিভারি কিছুই না থাকলে পাতায় ব্যবসার মূল এককের কার্ড ০ দিয়ে।
- এককের নাম শুধু settings থেকে; `product.view` না থাকলে (বা settings থেকে একক সরে গেলে) key দেখায়, কিছু ভাঙে না। বাংলায় "বস্তা-এর" ধরনের ভুল বিভক্তি এড়াতে এককের নাম বাক্যের শেষে বা বন্ধনীতে।
- `Progress` এখন `unit-targets.tsx`-এ (চক্রাকার import এড়াতে), `sr-targets-panel` থেকে re-export।

## ফোনে ফর্ম ছোট (২০২৬-১২-৩১)

- ঘরের (`Field`) নাম ও নোট ছোট (১৩px/১২px), ফাঁক কম; বাক্স আগের মতো ৪৪px উঁচু, যাতে ছোঁয়া সহজ থাকে। ডেস্কটপ অপরিবর্তিত। সব ৪১টা ফর্ম একসাথে পায়, কারণ বদলটা core-এ।
- ছোট ঘর জোড়ায় ফোনেও পাশাপাশি: core `formGrid` / `formGrid3` / `FormRow` (দুই কলাম; বিজোড় শেষ ঘর পুরো সারি)। জোড়া: দুই নাম, শুরুর বাকি ও সীমা, তারিখ ও সরবরাহকারী, টাকা ও পদ্ধতি, রেফারেন্স ও নোট ইত্যাদি। লম্বা ঘর (গ্রাহক, ঠিকানা, "এলাকা" + "নতুন এলাকা" বাটন) পুরো চওড়া, কারণ অর্ধেক জায়গায় বাছাইয়ের লেখা কেটে যেত।
- `FormActions` ফোনে পর্দার নিচে আটকানো (`sticky`, নিরাপদ-এলাকা মেনে): সেভ চওড়া (২ ভাগ), বাতিল ১ ভাগ, পাশাপাশি; লম্বা ফর্মে (অর্ডার, কেনা) শেষ পর্যন্ত স্ক্রল ছাড়াই সেভ করা যায়। ছোট ফর্মে বারটা ফর্মের ঠিক নিচে। ডেস্কটপে আগের সারি।
- `FormStep` (অর্ডার/কেনা): নম্বর-বৃত্ত ও শিরোনাম ছোট, সাহায্যের লাইন ছোট কিন্তু আছে (কোথায় যেতে হবে তা বলে); মোট-পরিমাণ ও মোট-টাকার বাক্স ফোনে ২ কলামে (৪ লাইনের বদলে ২)।
- `Modal` ফোনে নিচ থেকে ওঠা sheet (উপরে শিরোনাম আটকানো, ভেতরটা স্ক্রল, `92dvh`); ডেস্কটপে আগের মতো মাঝখানে।
- বদলায়নি: যাচাইয়ের নিয়ম, টাকার "কথায়" লাইন, API, অনুমতি, টাকার হিসাব।

## ফোনে KPI, তালিকা ও কার্ড (২০২৬-১২-৩১)

- `SummaryTile`: টাকার ঘর ফোনেও আইকনের নিচে একই ইন্ডেন্টে (`pl-9`), আগে শুধু `sm`-এ ছিল বলে ফোনে বামে ঘেঁষে যেত। সব KPI পেজ (বিক্রি, আদায়, হিসাব, ক্যাশ বই, ব্যালেন্স শিট) একসাথে ঠিক হলো।
- ব্যালেন্স শিটের KPI: "আগে" ও পরিবর্তন সব মাপে দুই লাইনে (মাঝখানে ভাঙত না), কলাম ২-ই থাকল।
- ফোনে টেবিলের বদলে কার্ড/তালিকা (`useIsDesktop`, ≥768px-এ টেবিল আগের মতো): হিসাব খাতা (`MobileCard`), ক্যাশ বই (পদ্ধতি, অ্যাকাউন্ট, প্রতিদিন; প্রতিদিনের কার্ডে দৃশ্যমান "বিস্তারিত"), দিনের বিস্তারিত (আয়, ব্যয়, ভেতরের স্থানান্তর), পুঁজি ও ফান্ডের "টাকা কোথায় আছে" ও ব্যবসার মধ্যে ধার, ব্যালেন্স শিটের বিবরণী ও লেনদেন (ছোট তালিকা: নাম ও টাকা এক লাইনে, নিচে তারিখ/ধরন/রেফারেন্স)।
- কোনো সংখ্যা ব্রাউজারে হিসাব বা লুকানো হয়নি; কার্ডে টেবিলের সব কলামই আছে।
- অর্ডারের পাতায় "আদায় নিন" তিন-ডটের বাইরে, "ডেলিভারি দিন"-এর পাশে (শুধু `collection.create` থাকলে ও অর্ডার সচল থাকলে; গ্রাহক ও অর্ডার আগে থেকে ভরা)। "সংশোধন" আগের মতোই তিন-ডটের ভেতরে (মালিকের কথা: edit ভেতরে, collection বাইরে); ডেলিভারির কিছু না থাকলে সংশোধন আগের মতো প্রধান বাটন।

## ২০২৬-১২-৩১ — কর্মচারী ও বেতন (Phase C, frontend)

- **নতুন module ফোল্ডার `src/modules/dealership/payroll`:** কর্মচারী, পদবি ও বেতনের ইতিহাস এক জায়গায়; master-data-র ভেতরে না রেখে আলাদা, কারণ পরের ধাপে বেতন পরিশোধের পর্দাগুলোও এখানেই বসবে।
- **সাইডবারে "কর্মচারী" খরচের পরে, কমিশনের আগে** (`employee.view`), আইকন `badge` (নতুন `navIcons` এন্ট্রি, lucide `IdCard`)। তালিকা হালকা, তাই `prefetch: 'hover'` ও `listPrefetch` (প্রথম পাতা, `active=true` — API-র নিজের ডিফল্টের সাথে মিল)।
- **বেতন ফর্মে শুধু তৈরির সময়।** পরে বেতন বদলানো আর্থিক সংশোধন: `POST employees/:id/salary`, কারণ বাধ্যতামূলক, ইতিহাসে আগের অঙ্কসহ সারি — তাই সেটা মানুষটির নিজের পাতায় ডায়ালগে, ফর্মে নয়। `employee.salary.view` না থাকলে ঘরটাই নেই এবং ফর্মে কারণ লেখা থাকে।
- **বেতন দেখা-না-দেখা দুই শর্তে:** অনুমতি **এবং** response-এ `monthlySalary` থাকা; না থাকলে কলাম, কার্ডের ঘর বা সারাংশের কার্ড কিছুই দেখানো হয় না (খালি ঘর নয়)।
- **পদবিতে কোনো টাকা নেই:** পদবির পাতায় শুধু নাম, ক্রম, কতজন ও অবস্থা। নাম/ক্রম `employee.designation.manage`, নিষ্ক্রিয় করা `employee.deactivate` — দুটো আলাদা অনুমতি, তাই বাটনও আলাদা শর্তে।
- **"বেতন" খরচের ধরন সংরক্ষিত** (`isSystem`): খরচের ফর্মের তালিকা থেকে বাদ, নিষ্ক্রিয় করার বাটন নেই, অনুরোধও নেই — backend-ই (`EXPENSE_CATEGORY_RESERVED`) আটকায়, UI শুধু মৃত বাটন দেখায় না।
- **নতুন ত্রুটির code** (`error-codes.ts` + দুই অনুবাদ): `EMPLOYEE_*`, `MONTHLY_SALARY_INVALID`, `EFFECTIVE_FROM_IN_FUTURE`, `JOINING_DATE_IN_FUTURE`, `EXPENSE_CATEGORY_RESERVED`, `EXPENSE_FROM_SALARY`।
- **`e2e/dashboard-dropdowns.spec.ts` তারিখ-নির্ভর ছিল:** ১ জানুয়ারিতে মাসের তালিকার প্রথম আইটেমই আগে থেকে বাছা, তাই নতুন কোনো request যেত না আর টেস্ট ফেল করত (payroll-এর আগে থেকেই, `main`-এও)। এখন মাসের পরে আগের একটা বছরও বাছা হয়, ফলে বছরের যেকোনো দিনে উইন্ডো সত্যিই বদলায়। বছরের তালিকার `toBeInViewport` দাবিটি তোলা হয়েছে (০.৯৯ হওয়ায় ফেল করত; মাসের তালিকার দাবিটি আগের মতোই আছে)।

## ২০২৬-১২-৩১ — PWA অফলাইন সাপোর্ট (Phase 1–3)

- **idb@8.0.4** IndexedDB wrapper (~1.2 KB gzip); `fake-indexeddb@6.2.9` dev dependency টেস্টের জন্য।
- IndexedDB-তে তিন store: `outbox` (অপেক্ষামাণ mutation), `reference-data` (ক্যাশ করা lookup ডেটা), `sync-meta` (শেষ sync সময়)।
- Outbox pattern: অফলাইনে POST ফর্ম জমা হয় IndexedDB-তে, অনলাইন হলে sync engine একে একে পাঠায়। প্রতিটা entry-তে Idempotency-Key আছে, তাই retry নিরাপদ।
- Mismatch detection: সার্ভারের হিসাব (totalAmount/amount) ডিভাইসে দেখানো মানের সাথে না মিললে alert দেখায়; সার্ভারের মান চূড়ান্ত।
- Reference data cache: গ্রাহক, পণ্য, পদ্ধতি, একক, সরবরাহকারী, খরচের ধরন ক্যাশ হয়; ১০ মিনিটে একবার sync।
- Service worker (`public/sw.js` v2): app-shell caching + Background Sync tag (`outbox-sync`) দিয়ে Android-এ স্বয়ংক্রিয়ভাবে wake; iPhone-এ app খুললে sync হয়।
- Connectivity: `navigator.onLine` + `/api/v1/health` ping (৩০ সেকেন্ড)।
- সব অফলাইন কম্পোনেন্ট dynamic import (`ssr: false`) দিয়ে লোড; dashboard-এর bundle size ~230 KB-তে থাকে।
- Core → module import নিষেধ: query invalidation predicate-based (`[<any>, businessId, entity]` pattern), module-specific key import নয়।
- next-intl-এর strict typing-এ dynamic key চলে না: helper function-এ switch statement দিয়ে literal key ব্যবহার।
- Outbox page: `/b/[slug]/outbox` — যেকোনো ব্যবসার সদস্য নিজের সারি দেখতে পারে; rejected entry মুছতে পারে।
- Logout-এ সব অফলাইন ডেটা মুছে যায় (`clearAllOfflineData`)।
- `useOfflineMutation` hook: online হলে `apiFetch`, offline হলে outbox-এ enqueue; caller-কে `{ response, queued }` ফেরায়।

## ২০২৭-০১-০২ — অফলাইন সম্পূর্ণ করা (নেট ছাড়াই ঢোকা, অর্ডার/আদায়/ডেলিভারি)

- **Service worker registration ঠিক:** আগে `load` event-এর listener বসত, কিন্তু provider পেজ লোডের পরে mount হলে (লগইনের পরের client navigation) event আর আসত না, তাই worker কখনো register হতো না। এখন `readyState === 'complete'` হলে সঙ্গে সঙ্গে register (`register-sw.test.ts`)।
- **`public/sw.js` → `jesan-v3`:** পেজ network-first, ভালো পেজ **পরিষ্কার (non-redirected) কপি**-তে রাখা (redirect-করা response navigation-এ দেওয়া যায় না, ব্রাউজার ফেলে দেয়); অচেনা পেজে কাছের পেজ (`/b/slug/a/b` → `/b/slug` → `/`), নইলে ছোট "অফলাইন" পেজ। `/_next/static` cache-first (নামে hash থাকে)। `/api/v1` GET network-first, না পেলে আসল network error (যাতে অ্যাপের নিজের offline reader উত্তর দেয়)। Next-এর RSC/prefetch অনুরোধে worker হাত দেয় না: অফলাইনে সেটা ব্যর্থ হয়, Next তখন সাধারণ পেজ লোড করে, আর সেটা worker থেকে আসে। এভাবেই ব্যবসার কার্ডে ক্লিক অফলাইনে কাজ করে।
- **Warm-up:** অনলাইনে পেজ খোলার ১২ সেকেন্ড পরে (৩০ মিনিটে একবার) engine worker-কে বলে ব্যবসার প্রধান পেজ (`warm-pages.ts`: ড্যাশবোর্ড, বিক্রয়/আদায়/ডেলিভারির তালিকা ও নতুন ফর্ম, গ্রাহক, পণ্য, outbox) খুলে রাখতে; worker পেজের HTML থেকে script/css/font-ও রাখে। ইউজারের **সব** ব্যবসার জন্য (শুধু খোলা ব্যবসা নয়)। আগের `RefDataSync` (শুধু বর্তমান ব্যবসা) বাদ।
- **Reference data ভুল ছিল:** API-র পাতার মাপ স্থির ১০ (`pageSize` মানে না), তাই আগে `pageSize=10000` দিয়ে শুধু প্রথম ১০ গ্রাহক/পণ্য ক্যাশ হতো। এখন সব পাতা (৪টা একসাথে) এনে রাখা হয়। ছোট তালিকা (`collection-methods`, `product-units`…) পুরো উত্তরসহ (`raw`), কারণ `defaultUnitKey`-এর মতো ঘর `items`-এর বাইরে থাকে।
- **Offline reader (`offline-read.ts`):** `apiFetch` GET ব্যর্থ হলে (বা ডিভাইস জানে অফলাইন) ডিভাইসের তালিকা থেকে গ্রাহক/পণ্য/সরবরাহকারী উত্তর দেয়: `search` (নাম, বাংলা নাম, কোড, ফোন), `active`, `page`, `sort=name`, ১০ সারি। অচেনা ফিল্টার বা তালিকায় **অনুমান নয়**, `undefined` (আসল ত্রুটি দেখায়)। reader engine-এর সময় register হয় (`online-flag.ts`), dynamic import নয়: অফলাইনে না-খোলা chunk আনা যেত না।
- **TanStack Query `networkMode: 'always'`** (query ও mutation): নইলে `navigator.onLine === false` হলে query ও mutation থেমে থাকত, ফর্ম "সেভ হচ্ছে…"-তে আটকাত আর নেট ফিরলে চলত।
- **`useOfflineMutation`:** অনলাইনে পাঠায়; ডিভাইস অফলাইন জানলে **বা** পাঠানোর সময় network/timeout ত্রুটি হলে (দুর্বল সিগন্যাল) outbox-এ রাখে। একই Idempotency-Key, তাই সার্ভারে পৌঁছে গিয়ে থাকলেও পুনরায় পাঠানো নিরাপদ।
- **অর্ডার, আদায়, ডেলিভারির ফর্ম অফলাইন-সক্ষম।** ডেলিভারি শুধু আগে একবার খোলা অর্ডারে (অর্ডারের বিস্তারিত worker-এর API cache থেকে আসে); স্টক/সীমা সার্ভার sync-এর সময় যাচাই করে, ব্যর্থ হলে outbox-এ "প্রত্যাখ্যাত" কারণসহ। আদায়ে অর্ডারের রেফারেন্স অফলাইনে বাছা যায় না (অর্ডারের তালিকা ক্যাশ নেই)।
- **Outbox সারিতে** কার জন্য ও কত টাকা (ব্যবহারকারী যা দেখেছিল, শুধু দেখানোর জন্য; সার্ভারের সংখ্যাই চূড়ান্ত) `summary` হিসেবে রাখা। সেভের পর তালিকায় `?saved=queued` notice (`QueuedNotice`)।
- **Sync-engine কঠোর:** শুধু বর্তমান ইউজারের entry পাঠায় (অন্যের কাজ তার cookie দিয়ে নয়); **401/408/429 "ভুল" নয়**, entry pending থাকে (সেশন অফলাইনে ফুরালে লগইনের পর যায়) — আগে এতে সব entry "প্রত্যাখ্যাত" হয়ে যেত; পেজ বন্ধ হওয়ায় "syncing"-এ আটকা entry আবার pending।
- **Logout:** ডিভাইস থেকে worker-এর সব cache (পেজ, API) ও reference data মোছে, যাতে অন্যের ডেটা না থাকে। **Outbox মোছে না** — পাঠানো হয়নি এমন কাজ logout-এ হারাবে না, মালিক আবার লগইন করলে যাবে। অন্য ইউজার লগইন করলে তাঁর শুধু শেষ হওয়া (synced/rejected) সারি মোছে।
- `clientCreatedAt` backend-এ লাগছে না: অর্ডার/আদায়ের তারিখ ফর্মেই (`orderDate`, `collectionDate`, ডিভাইসে কাজের দিনে বসে) body-তে যায়, তাই পরে sync হলেও তারিখ ঠিক থাকে।
- iPhone-এ install-নির্দেশনার UI লাগবে না (মালিকের সিদ্ধান্ত, ২০২৭-০১-০২)।

## ২০২৭-০১-০১ — বেতন পরিশোধ (Phase D, frontend)

- বেতনের পাতা `/b/:slug/salary-payments`: তালিকা (সার্ভার-সাইড ১০ সারি), এক জনকে দেওয়ার ফর্ম (`/new`), মাসিক পরিশোধের পর্দা (`/run`), বিস্তারিত (`/:id`) ও ছাপা (`/print`)। মেনুতে "বেতন" কর্মচারীর পরে, `salary.payment.view` থাকলে।
- মাসিক পরিশোধ একটাই অনুরোধে (`POST salary-payments/batch`, এক transaction): ছকে প্রত্যেকের ধার্য, দেওয়া ও বাকি; প্রতিটা সারির অঙ্ক হাতে বদলানো যায় (একই পদে ভিন্ন বেতন, আংশিক বা অগ্রিম — সবই চলে)। যার বাকি শূন্য, "সবাইকে বাছাই"-এ সে বাদ এবং হাতে বাছলে ঘর খালি থাকে, যাতে ভুল করে শূন্য না যায়।
- পাঠানোর আগেই যাচাই: পদ্ধতি/অ্যাকাউন্ট/অঙ্ক ঠিক না থাকলে নিশ্চিতকরণের dialog-ই খোলে না। Idempotency-Key dialog খোলার সময় নয়, পর্দা খোলার সময় একবার; সফল হলে নতুন key, যাতে পরের রান আলাদা লেখা হয়।
- যে মাসের বেতন তা লেখার ঘর নয়, তালিকা (`MonthField`, `YYYY-MM`): চলতি মাস থেকে ৩০ মাস পিছনে। লেখার সুযোগ থাকলে একটা টাইপো এমন মাসে টাকা বসাত যা নেই।
- রানের সেভে ব্যবহার হয় API-র নিজের `periodMonth` (পর্দার সংখ্যাগুলো যে মাসের), ঘড়ির মাস নয় — মাঝরাতের আগে শুরু করা রান অন্য মাসে বসে না।
- "মাস অনুযায়ী বেতন" চার্ট (অর্থবছরের ১২ মাস, `GET salary-payments/monthly`) ড্যাশবোর্ডে নয়, বেতনের পাতায়: ড্যাশবোর্ড এক পর্দায় আঁটার নিয়মে বাঁধা (`e2e/dashboard-kpi-layout.spec.ts`), চতুর্থ সারি সেটা ভাঙত। সারা বছরে কিছু না দেওয়া থাকলে চার্টের বাক্সটাই থাকে না।
- বাতিলের অনুমতি (`salary.payment.void`) না থাকলে বাটন নেই, `change.request` থাকলে সংশোধনের অনুরোধ (`salary_payment`, ঘর: অঙ্ক, তারিখ, নোট)। অনুমোদনের পর `SALARY_PAYMENT_REFRESH` (বেতন, সারাংশ, মাস, চার্ট, খরচ, cash book, অ্যাকাউন্টের টাকা) রিফ্রেশ হয়, কারণ প্রতিটা পরিশোধ একই সঙ্গে একটা খরচও।

## ২০২৭-০১-০১: পণ্য রিটার্ন (বিক্রয় ও ক্রয়)

- **sidebar-এ নতুন আইটেম নেই।** বিক্রয় রিটার্ন sales-এর route-এ (`/b/[slug]/sales-returns`), ক্রয় রিটার্ন purchases-এর route-এ (`/b/[slug]/purchase-returns`)।
- **changeEntities:** `sales_return` ও `purchase_return` manifest-এ যোগ করা হয়েছে।
- **রিফ্রেশ:** `SALES_RETURN_REFRESH` (salesReturns, deliveries, stock, customers, ledger, accountsSummary, fundPosition, dashboard) ও `PURCHASE_RETURN_REFRESH` (purchaseReturns, purchases, stock, suppliers, supplierLedger, fundPosition, dashboard)।
- **API hooks:** `useSalesReturns`, `useSalesReturn`, `useCreateSalesReturn`, `useVoidSalesReturn`, `usePurchaseReturns`, `usePurchaseReturn`, `useCreatePurchaseReturn`, `useVoidPurchaseReturn`।
- **অনুমতি key:** `sales.return.view`, `sales.return.create`, `sales.return.void`, `purchase.return.view`, `purchase.return.create`, `purchase.return.void`।
- **প্রবেশের পথ (পরে যোগ করা):** পাতা বানানোর পরও কোথাও লিংক ছিল না, তাই মালিক খুঁজে পাননি। ডেলিভারি-র "More" মেনুতে "রিটার্ন" (শুধু `sales.return.create` ও বাকি-ফেরতযোগ্য আইটেম থাকলে) → `/sales-returns/new?deliveryId=`; কেনার "More" মেনুতেও একই ভাবে `purchase.return.create` দিয়ে → `/purchase-returns/new?purchaseId=`। Deliveries ও Purchases পাতার উপরে একটা ছোট লিংক ("বিক্রয় রিটার্ন" / "ক্রয় রিটার্ন", `*.return.view` থাকলে) পুরো তালিকায় নিয়ে যায়; সাইডবারে এখনও কিছু নেই।

## ২০২৭-০১-০২ — অফলাইন: খোলা অর্ডারে ডেলিভারি ও অফলাইন অর্ডারের বিপক্ষে আদায়

- **খোলা অর্ডার ডিভাইসে:** warm-up-এ `orders?status=open` সব পাতা (সর্বোচ্চ ৫০০, নতুন আগে) ও প্রতিটার `orders/:id` (লাইন) `reference-data`-তে (`orders`, `order-details`)। কারণ: ডেলিভারির ফর্ম অর্ডারের লাইন-id চায়, আর আদায়ের অর্ডার-বাছাই খোলা অর্ডার চায়। প্রতি অর্ডারে আলাদা অনুরোধ বলে সীমা ৫০০; আগের ডিটেইলের সংখ্যা (মোট/ডেলিভারি/টাকা) না বদলালে আবার আনা হয় না।
- **Reader কতটুকু বোঝে:** শুধু `status=open` + `customerId` + `page`, আর `orders/:id`; অন্য ফিল্টার বা না-রাখা অর্ডারে `undefined` (অনুমান নয়)।
- **ডিভাইসে তৈরি অর্ডারের বিপক্ষে আদায়:** outbox entry-তে `dependsOn` (আগের entry-র id), body-তে `orderId: 'outbox:<id>'`। sync engine আগের entry `synced` হলে তার response-এর `id` বসিয়ে পাঠায়; আগেরটা অপেক্ষায় থাকলে অপেক্ষা; প্রত্যাখ্যাত (বা নেই) হলে এটাও প্রত্যাখ্যাত (`OFFLINE_DEPENDENCY_REJECTED`, বার্তা অনুবাদে)। নির্ভরশীল entry বাকি থাকতে `purgeSynced` আগের entry মোছে না। ফর্মে এমন অর্ডার "পাঠানোর অপেক্ষায় থাকা অর্ডার · টাকা" নামে দেখায়। নির্ভরশীল কাজ অনলাইনেও আগে queue-তে যায় (অর্ডার সার্ভারে নেই)।
- ~~ডিভাইসে তৈরি অর্ডারের ডেলিভারি নয়~~ — নিচের ২০২৭-০১-০২ (ডেলিভারি) সিদ্ধান্তে বদলেছে।
- **সীমাবদ্ধতা:** অফলাইনে একই অর্ডারে দুবার ডেলিভারি দিলে বাকি-পরিমাণ ডিভাইস জানে না; বেশি হলে API `DELIVERY_QUANTITY_TOO_LARGE` দেয়, outbox-এ প্রত্যাখ্যাত দেখায়।

## ২০২৭-০১-০২ — অফলাইন: ডিভাইসে তৈরি অর্ডারের ডেলিভারি

- **কারণ:** বিক্রয়কর্মী অফলাইনে অর্ডার নিয়ে সঙ্গে সঙ্গে ডেলিভারি ও আদায়ও করবেন (মালিকের অনুরোধ); আগের "ডেলিভারি নয়" সিদ্ধান্ত বদল।
- **লাইন-id:** সার্ভারই লাইন-id বানায়, তাই ডেলিভারির লাইন `outbox-line:<n>` (অর্ডারের n-তম লাইন)। অর্ডার সার্ভারে পৌঁছালে sync engine লাইনের **পণ্য** আর সেই পণ্য অর্ডারে **কত বারের বার** তা দিয়ে response-এর আসল লাইন খোঁজে (ক্রমের ওপর ভরসা নয়, backend বদল লাগে না)। না মিললে অনুমান না করে ডেলিভারি প্রত্যাখ্যাত।
- **ফর্ম:** অর্ডার outbox-এ থাকলে `?orderId=outbox:<id>`; লাইন, পরিমাণ ও দাম বিক্রয়কর্মীর লেখা + ডিভাইসে রাখা গ্রাহক/পণ্য থেকে (`useQueuedOrder`); মোট ও বাকি সংখ্যা সার্ভারের, ব্রাউজারে হিসাব নয়। Outbox-এর pending অর্ডারে "এই অর্ডারের ডেলিভারি দিন" লিংক (`follow-ups.ts`, ব্যবসার ধরন অনুযায়ী, `delivery.create` থাকলে)।
- **অফলাইনে বিক্রির তালিকা:** ডিভাইস জানে শুধু খোলা অর্ডার, তাই নেট না থাকলে ও কোনো অবস্থা ফিল্টার না থাকলে তালিকা `status=open` দেখায় ও লেখা দেয় (সব অর্ডার বলে ভুল দেখানো নয়); সারাংশ কার্ড লুকানো (সার্ভার ছাড়া সংখ্যা নেই)।
- **নেট না থাকলে:** query আর retry করে না এবং "সার্ভার জাগছে" লেখা দেখায় না (`isKnownOffline`), কারণ অপেক্ষায় সার্ভার আসবে না।

## ২০২৭-০১-০২ — অফলাইন: না-রাখা পেজে ভাঙা পেজ নয় (ফোনে "Something went wrong")

- **সমস্যা (মালিকের ফোনে):** অফলাইনে "নতুন অর্ডার" খুললে "Something went wrong"। কারণ: ডিভাইসে পেজ তখনো রাখা হয়নি (warm-up ১২ সেকেন্ড পরে, ৩০ মিনিটে একবার), আর service worker না-পাওয়া পেজের বদলে কাছের parent পেজ (ব্যবসার হোম, এমনকি `/`) দিচ্ছিল; ভুল পেজ ভুল ডেটায় চলতে গিয়ে ভাঙত।
- **Worker:** না-রাখা পেজে parent দেওয়া বন্ধ; শুধু রেকর্ডের পেজ (`.../sales/<uuid>`) তার তালিকা-পেজ ধার নেয় (সেখানে অর্ডার খোলা কাজ করে)। বাকিতে স্পষ্ট "এই পেজ এখনো রাখা হয়নি, নেট চালু করে একটু অপেক্ষা করুন" (ইংরেজি + বাংলা)।
- **Warm-up:** দেরি ১২ → ৪ সেকেন্ড। শুধু "শেষ রাখার সময়" দেখে বাদ নয়: worker-এ প্রতিটা পেজ সত্যিই আছে কিনা দেখে (`missingOfflinePages`); না থাকলে (ক্যাশ মোছা, worker নতুন) আবার রাখে।
- **"Try again":** নেট না থাকলে পেজ reload (শুধু `reset()` ভুল কপি ঠিক করে না)।

## ২০২৭-০১-০২ — অফলাইন: "তৈরি কিনা" দেখানো, না-পাঠানো অর্ডার তালিকায়, নতুন ডেটা ডিভাইসে (ফোনের দ্বিতীয় রিপোর্ট)

- **রিপোর্ট:** ড্যাশবোর্ডে ১ মিনিট থাকলেও পেজ ডিভাইসে থাকে না (যে পেজে ছিল শুধু সেটাই); অফলাইনে নেওয়া অর্ডার তালিকায় নেই; অনলাইনে যোগ করা পণ্য অফলাইনে দেখায় না।
- **"তৈরি কিনা" দেখানো:** অনলাইনে ব্যানারে "পেজ রাখা হচ্ছে" → "অফলাইনে কাজের জন্য তৈরি, এখন নেট বন্ধ করতে পারেন" (৬ সেকেন্ড); না-রাখা পেজ থাকলে কোনগুলো ও কেন (HTTP status / `login`, worker জানায়) সহ "আবার রাখুন" বাটন। Warm-up শেষে আসলেই worker-এ সব পেজ আছে কিনা মেলায়; না থাকলে ২০/৪০/৬০ সেকেন্ড পরে আবার (সর্বোচ্চ ৪ বার) এবং অ্যাপ সামনে এলে। সময় (`warmedAt`) বসে শুধু সব পেজ ও তালিকা এলে।
- **না-পাঠানো অর্ডার:** বিক্রয় তালিকার উপরে "পাঠানোর অপেক্ষায়" অংশ (গ্রাহক, টাকা, "এখনো পাঠানো হয়নি", ডেলিভারি/আদায়ের লিংক)। ফিল্টার বা ২য় পাতায় নয়। পাঠানো হলে আপনা থেকে সরে যায়।
- **আদায়ের লিংকে গ্রাহক:** কালেকশন ফর্ম আগে গ্রাহক চায়, তাই লিংকে `customerId` যায়; offline reader এখন `customers/:id` দেয় তালিকায় রাখা সারি থেকে (ফর্মের জন্য যথেষ্ট; অন্য ধরনের সারি বা ফিল্টারে এখনো `undefined`)।
- **ডেটা ডিভাইসে হালনাগাদ:** গ্রাহক/পণ্য/সরবরাহকারী বা অর্ডার/ডেলিভারি সেভ হলে (`apiFetch`-এর সফল লেখা; আউটবক্স থেকে অর্ডার/ডেলিভারি গেলেও) ২.৫ সেকেন্ড পর সেই তালিকা আবার রাখা। একই তালিকার একাধিক আনা একসাথে চলে না (চলমানটার পর আরেকবার, যাতে মাঝের বদল বাদ না পড়ে)।

## ২০২৭-০১-০২ — অফলাইন: Vercel-এ স্ক্রিপ্টের `?dpl=` (ফোনে "Deliver" চাপলে ভাঙা পেজ)

- **কারণ:** Vercel প্রতিটা `/_next/static/...` ঠিকানার শেষে `?dpl=<deployment>` বসায়। Warm-up ফাইল রাখত ঠিকানা থেকে `?dpl` বাদ দিয়ে; অফলাইনে ব্রাউজার `?dpl` সহ চায়, ক্যাশে মেলে না → স্ক্রিপ্ট আসে না → পেজ hydrate হয় না ("Something went wrong" বা শুধু server-এর খালি HTML)। যে পেজে আগে অনলাইনে ছিলাম সেটা চলত, কারণ তখন ব্রাউজারের চাওয়া ঠিকানাতেই রাখা হয়। localhost-এ `?dpl` নেই, তাই টেস্টে ধরা পড়েনি।
- **ঠিক:** warm-up HTML থেকে `?dpl=` সহ ঠিকানা নেয় এবং `?dpl` ছাড়া ফাইলও রাখে; worker আগে হুবহু ঠিকানায় খোঁজে, না পেলে `?` ছাড়া ফাইলে (`ignoreSearch` নয়: প্রতিটা স্ক্রিপ্টে পুরো ক্যাশ ঘাঁটে, ধীর ও টেস্ট অস্থির হয়েছিল)।
- **ত্রুটির পেজ:** নেট না থাকলে ছোট প্রযুক্তিগত লাইন (`Error: …`, API-র বার্তা নয়), যাতে পরের রিপোর্টে আসল কারণ দেখা যায়।

## ২০২৭-০১-০২ — অফলাইন: আদায় ও ডেলিভারির তালিকা, পেমেন্ট অ্যাকাউন্ট (ফোনের তৃতীয় রিপোর্ট)

- **রিপোর্ট:** ডেলিভারি চলছে, কিন্তু আদায়ের পেজে "কোনো কাজ হচ্ছে না"। **অনুমান** (ফোন দেখিনি): আদায়/ডেলিভারির তালিকা অফলাইনে ফাঁকা (শুধু "Filters") ছিল, সেভ করা আদায় কোথাও দেখা যেত না; আর bKash/ব্যাংক আদায়ে কোন অ্যাকাউন্ট তা অফলাইনে আসত না।
- **তালিকা:** অফলাইনে আদায় ও ডেলিভারির তালিকায় "পাঠানোর অপেক্ষায়" অংশ (গ্রাহক, টাকা, "এখনো পাঠানো হয়নি") ও স্পষ্ট লেখা "পাঠানো রেকর্ডের তালিকা এখন দেখানো যাচ্ছে না"। ফিল্টার বা ২য় পাতায় নয়।
- **পেমেন্ট অ্যাকাউন্ট:** `payment-accounts` ডিভাইসে রাখা (ছোট তালিকা, `DEALERSHIP_REF_DATA`) ও offline reader-এ; ফর্মে পদ্ধতি বাছলে অ্যাকাউন্টের ঘর অফলাইনেও আসে, বাধ্যতামূলক ঘর বাদ পড়ে না। অ্যাকাউন্ট বদলালে ২.৫ সেকেন্ড পর হালনাগাদ (`keepInStep` এখন যেকোনো রাখা তালিকায়)।

## ২০২৭-০১-০২ — অফলাইন: অচেনা chunk ও পুরনো রেকর্ডের পেজ (ফোনের চতুর্থ রিপোর্ট)

- **রিপোর্ট:** ফোনে ডেলিভারি ও আদায় দুটোই "Something went wrong"; `ChunkLoadError: Failed to load chunk /_next/static/immutable/chunks/….js`। আগের অর্ডারে ক্লিক করলে কিছুই আসে না।
- **কারণ ১ (chunk):** warm-up শুধু পেজের HTML-এ লেখা script রাখত। ফর্ম চালু হলে সেই script আরও script ডাকে (নাম script-এর ভেতরে, HTML-এ নয়) ও Vercel-এর পথ `static/immutable/chunks/…` যা regex ধরত না। অফলাইনে সেগুলো না পেয়ে পেজ ভাঙত। **সমাধান:** regex-এ `immutable/`, আর রাখা প্রতিটা `.js` পড়ে তার ভেতরের নাম ধরে ৪ ধাপ পর্যন্ত আনা (প্রতিটা ফাইল একবার)।
- **কারণ ২ (পুরনো রেকর্ড):** না-খোলা রেকর্ডের পেজ (`/sales/<uuid>`) #221 থেকে তালিকা-পেজ ধার নিত: ভুল পেজ, কিছু দেখায় না। **সমাধান:** রেকর্ডের পেজ সব রেকর্ডে একই (শুধু id আলাদা, ডেটা পেজ নিজে আনে), তাই প্রতি ধরনের (অর্ডার, গ্রাহক, পণ্য, সরবরাহকারী) একটা রাখা পেজ "template"; অন্য id-তে তার id বদলে দেওয়া (uuid-র দৈর্ঘ্য সমান, তাই flight data-র দৈর্ঘ্য ঠিক থাকে)। warm-up প্রতি ধরনের একটা রেকর্ডের পেজ আনে; online-এ যেকোনো রেকর্ড খুললেও template হয়। template না থাকলে ভুল পেজ নয়, "এখনো রাখা হয়নি" পেজ।
- **cache `jesan-v4`:** পুরনো cache মুছে ফোন একবার নতুন করে সব রাখবে (অনলাইনে একবার খুলতে হবে)।

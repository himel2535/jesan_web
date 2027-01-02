# CLAUDE.md — jesan-web

Jesan Enterprise মাল্টি-বিজনেস ERP প্ল্যাটফর্মের frontend (Next.js App Router)। Backend আলাদা repo: jesan-api। প্রধান নির্দেশনা রুটের প্রপোজাল PDF (v3); কাজের আগে সংশ্লিষ্ট সেকশন পড়ো।

## কাজের ধরন (স্থায়ী নিয়ম)

1. **প্ল্যান আগে:** প্রতিটা বড় কাজের শুরুতে মালিককে প্ল্যান দেখাও, সব বড় সিদ্ধান্ত পরিষ্কার লিখে। অনুমোদন মানেই পুরো কাজের অনুমতি।
2. **অনুমোদনের পর নিজে শেষ করো:** আর কিছু জিজ্ঞেস না করে কোড, টেস্ট, lint, type-check, build, commit, push, PR খোলা, এবং CI-র সব চেক পাস করলে নিজেই `main`-এ **squash merge**।
3. **কখন থামবে:** অনুমোদিত প্ল্যানের বাইরের বড় সিদ্ধান্ত লাগলে (টাকার হিসাবের নিয়ম বদল, নিরাপত্তা, ডেটা মুছে ফেলার ঝুঁকি, force push, আসল secret বা production) থেমে মালিককে জানাও। ছোট সিদ্ধান্ত নিজে নাও এবং `DECISIONS.md`-তে লেখো।
4. **চেক ব্যর্থ হলে merge নয়:** নিজে ঠিক করো; না পারলে জানাও। টেস্ট skip/disable করে সবুজ করা নিষেধ।
5. **Secret:** আসল secret কখনো কোডে, চ্যাটে বা commit-এ নয় (নিচে বিস্তারিত)।
6. **শেষে রিপোর্ট:** প্রতিটা কাজের শেষে ছোট করে জানাও কী হলো এবং মালিকের কী করতে হবে।

## API চুক্তি (`docs/API.md`)

- প্রতিটা কাজ শুরুর আগে backend repo (`himel2535/jesan_api`) `main`-এর `docs/API.md`-র সঙ্গে এখানকার `docs/API.md` মিলিয়ে নাও। ভিন্ন হলে আগে হুবহু কপি করে হালনাগাদ করো (নিজে সম্পাদনা নয়; Prettier-এর বাইরে রাখা)।
- বাধ্যতামূলক ঘর, দৈর্ঘ্য, টাকার সীমা doc-এ স্পষ্ট না থাকলে অনুমান নয়: backend-এর DTO ও Prisma schema পড়ে মেলাও; তাও না মিললে মালিককে জানাও।

## Git branch নিয়ম

- প্রতিটা নতুন কাজের জন্য সর্বশেষ `main` থেকে নতুন নামের branch: `claude/<কাজের-নাম>` (যেমন `claude/branch-rules`)। আগের কোনো branch পুনরায় ব্যবহার নয়।
- **force push কখনো নয়** (`--force`, `--force-with-lease` কোনোটাই নয়)।
- `main`-এ সরাসরি push নয়; সব পরিবর্তন PR দিয়ে, CI সবুজ হলে squash merge।
- merge-এর পর branch মুছে ফেলো; মুছতে না পারলে শুধু রিপোর্টে জানাও।

## CI (GitHub Actions)

- `.github/workflows/ci.yml` প্রতিটা PR-এ ও `main`-এ push-এ চলে: Node (`.nvmrc` থেকে) → `npm ci` → `format:check` → `lint` → `type-check` → `test` → `build` → Playwright (`npm run test:e2e`, `e2e/mock-api.mjs`-এর উপর)।
- CI সবুজ না হলে merge নয়। লোকালে একই ধাপগুলো চালিয়ে তারপর push করো।
- নতুন স্ক্রিপ্ট (যেমন test) যোগ হলে CI-তেও যোগ করো। Action-এর ভার্সন exact tag-এ রাখো।

## প্রতিটা কাজের পর (বাধ্যতামূলক)

```bash
npm run dev          # চালিয়ে পেজ নিজে দেখো (UI বদলালে /dev/ui-তে দুই থিম ও দুই ভাষায়)
npm run lint
npm run type-check
npm test
npm run build
npm run test:e2e     # Playwright (build-এর পরে); নতুন প্রবাহে e2e/mock-api.mjs-এ endpoint যোগ করো
```

সবগুলো পাস না করলে কাজ শেষ নয়। নতুন উপাদান বা logic-এর সাথে টেস্টও লেখো। `npm run format` দিয়ে ফরম্যাট ঠিক রাখো।

## স্থাপত্য (প্রপোজাল সেকশন ৩)

- `src/core` সবার জন্য এক; কোনো ব্যবসার নাম বা নিয়ম core-এ নয়।
- `src/modules/<type>` (এখন `dealership`) শুধু core ব্যবহার করবে। core কখনো module import করবে না (ESLint দিয়ে আটকানো), এক module অন্য module সরাসরি ডাকবে না।
- API ডাকা শুধু `src/core/api` এর মাধ্যমে।
- Route: `/` Enterprise Dashboard, ব্যবসার ভেতরে `/b/[businessSlug]/...`।

## Frontend নিয়ম

**লেখা ও ভাষা (next-intl)**

- UI-এর কোনো লেখা কোডে নয়: সব `messages/en.json` ও `messages/bn.json`-এ, দুই ফাইলে একই key (টেস্ট যাচাই করে)। JSX-এ সরাসরি লেখা ESLint error।
- URL-এ ভাষার প্রিফিক্স নেই; ভাষা `NEXT_LOCALE` cookie-তে।
- নতুন namespace client component-এ লাগলে `src/core/i18n/client-messages.ts`-এ যোগ করো, নইলে ব্রাউজারে যাবে না।
- সংখ্যা, টাকা, পরিমাণ, তারিখ শুধু `src/core/i18n/format.ts` (`useFormat()` client-এ) দিয়ে। নিজে `toLocaleString` বা ৳ বসানো নয়। টাকার হিসাব ব্রাউজারে নয়।
- টাকা লেখার প্রতিটা ঘরে input-এর ঠিক নিচে `<MoneyInWords value={…} />` (`src/core/ui/money-in-words.tsx`): "২ কোটি ৫০ লাখ টাকা"। `MoneyInput`-এ আপনা থেকে আছে; পরিমাণের ঘরে নয়।
- এককের নাম (বস্তা, টন, …) কোনো বার্তায় হার্ডকোড নয়: অনুবাদে `{unit}` প্যারামিটার, মান `GET product-units` থেকে। নতুন ব্যবসার ধরন যোগ করার নিয়ম `docs/adding-a-business.md`-এ।

**থিম ও স্টাইল**

- রঙ/ছায়া/মাপ শুধু টোকেন ক্লাস দিয়ে (`bg-surface`, `text-fg-muted`, …); hex বা `dark:` নয়। নতুন টোকেন `src/core/theme/tokens.css`-এ, light ও dark দুটোতেই, এবং কনট্রাস্ট টেস্টে জোড়া যোগ করো।
- `glass` (blur) শুধু Card, Sidebar, Modal-এ। টেবিল, লম্বা তালিকা বা topbar-এ নয়।
- কীবোর্ড ফোকাস দৃশ্যমান রাখো, আইকন-বাটনে `aria-label`, বাটন কমপক্ষে ৪০px উঁচু।

**ডেটা আনা (TanStack Query, সেকশন ৯.২)**

- API ডাকা শুধু `apiFetch` (`src/core/api/client.ts`) দিয়ে।
- Query key সবসময় `createModuleKeys(module)` থেকে: `[module, businessId, entity, …]`।
- Mutation-এর পর শুধু সরাসরি প্রভাবিত key invalidate। filter ছাড়া `invalidateQueries()`/`refetchQueries()`/`resetQueries()` নিষেধ (ESLint)। পুরো পেজ refresh নয়।
- সাইডবার লিংক ডিফল্ট prefetch করে না; শুধু হালকা পেজে `prefetch: 'hover'`। সাইডবার নিজে ডেটা আনে না। একমাত্র ব্যতিক্রম: "অনুমোদন"-এর অপেক্ষমাণ সংখ্যার ব্যাজ (`change.view.all`, ৬০ সেকেন্ড, লুকানো ট্যাবে বন্ধ; DECISIONS.md)।
- তালিকা সবসময় সার্ভার-সাইড ১০ সারি, `<Pagination>` ও `?page=` দিয়ে।

**সেশন ও অনুমতি**

- ব্রাউজার API ডাকে শুধু নিজের সাইটের `/api/v1/*` দিয়ে (Next proxy)। সরাসরি API host নয়; `NEXT_PUBLIC_API_URL` নেই। সার্ভারে `serverApiGet` (`API_INTERNAL_URL`)।
- টোকেন কখনো JavaScript-এ, localStorage-এ বা কোডে নয়; cookie HttpOnly, ব্রাউজার নিজে পাঠায়।
- সুরক্ষিত পেজ `src/app/(app)/` গ্রুপে (লেআউট `requireSession`)। নতুন public পেজ লাগলে `src/proxy.ts`-এর matcher-ও দেখো।
- API-র `Set-Cookie` কখনো পার্স করে নতুন করে বানাবে না; `relaySetCookies` দিয়ে হুবহু পাঠাও।
- `useCan` / `<Can>` / manifest-এর `permission` শুধু দেখানো-লুকানোর সুবিধা; আসল সুরক্ষা API-তে। অনুমতি ছাড়া URL সরাসরি খুললেও 403 পেজ দেখাও।
- ব্যবসার নাম কোডে নয়: নাম, ধরন, রোল `GET /auth/me` থেকে; মেনু module manifest থেকে।
- `next` বা redirect-এর পথ সবসময় `safeNextPath` দিয়ে (বাইরের সাইটে পাঠানো নিষেধ)।

**Settings (`src/core/settings`)**

- ছক শুধু `roles.manage`; ইউজারের তালিকা `users.view`, বাটন `users.manage`। এগুলো UI সুবিধা, আসল সুরক্ষা API-তে।
- পাসওয়ার্ডের নিয়ম শুধু `src/core/auth/password-rules.ts` থেকে। পাসওয়ার্ড কখনো URL, log, query cache বা storage-এ নয়; পাঠানোর পর মুছে ফেলো।
- ত্রুটির বার্তা API-র স্থির `code` দেখে, `useErrorMessage()` / `fieldErrorsOf` (`src/core/api/field-errors.ts`) দিয়ে: ঘরের ত্রুটি ঘরের নিচে, বাকিটা form-এর উপরে; অচেনা code হলে status-এর সাধারণ বার্তা। API-র ইংরেজি `message` কখনো দেখানো নয়। নতুন code → `error-codes.ts` + দুই অনুবাদ ফাইল (`apiErrors`)।
- ঝুঁকির কাজে (মোছা, নিষ্ক্রিয়, রিসেট) `ConfirmDialog`।
- API-র ঘাটতির TODO-গুলো DECISIONS.md-তে; backend ঠিক হলে সেখানে লেখা জায়গায় বদলাও।

**ডিলারশিপ মাস্টার ডেটা (`src/modules/dealership/master-data`)**

- টাকা সবসময় স্ট্রিং (`src/core/lib/money.ts`); কখনো Number-এ বদলে হিসাব নয়।
- লুকানো ফিল্ড: অনুমতি থাকলে **এবং** response-এ ফিল্ড থাকলে তবেই কলাম/ঘর; না হলে জায়গাও রাখবে না।
- তৈরির পরে বাকি/সীমা ও নিষ্ক্রিয় করা মালিক-স্তরের: আলাদা অংশে, কারণ বাধ্যতামূলক, অনুমতি না থাকলে শুধু-পড়ার। মৃত বাটন নয়। পণ্যে কোনো দাম হাতে বসানো নয়: শেষ কেনা-দাম শুধু-পড়া, কেনা থেকে আসে।
- PATCH-এ শুধু বদলানো ঘর।
- তালিকার প্রতিটা সারি/কার্ডে দৃশ্যমান "বিস্তারিত" (`DetailsLink`) আর "কাজ" মেনু (`RowActions`): অনুমতি না থাকলে আইটেম নেই, কোনো আইটেম না থাকলে মেনুই নেই। মুছে ফেলার বাটন নেই, শুধু কারণসহ নিষ্ক্রিয় (DECISIONS.md)।

**ব্যাংক/মোবাইল অ্যাকাউন্ট (`src/modules/dealership/bank-accounts`)**

- টাকা নাড়ে এমন নতুন ফর্মে `useAccountChoice` + `AccountField`; রেকর্ড দেখানোর জায়গায় `methodLabel(method, account)`; টাকা নাড়ে এমন mutation-এর refresh তালিকায় `ACCOUNT_MONEY`।

**কেনা ও স্টক (`src/modules/dealership/{purchases,stock}`)**

- পরিমাণ ও টাকা স্ট্রিং; বস্তা পূর্ণসংখ্যা (এককের `decimals`)। ফর্মে লাইন-মোট ও মোট শুধু দেখানোর জন্য `multiplyMoney`/`sumMoney` (BigInt) দিয়ে; Number-এ হিসাব নয়।
- দাম, লাইন-মোট, মোট ও শেষ কেনা-দাম শুধু উত্তরে থাকলে (`product.cost.view`); না থাকলে কলাম বা জায়গাও নেই।
- কেনা বদলালে `purchases`, `stock`, `products` রিফ্রেশ; সমন্বয়ে `stock` ও `fundPosition` (`STOCK_REFRESH`)।
- সরাসরি অনুমতি না থাকলে বাতিল, সংশোধন ও বড় সমন্বয় অনুরোধের মাধ্যমে (core request dialog)।
- সরবরাহকারীর `creditLimit`-এর বেশি বাকিতে কেনা API আটকায় (409 `SUPPLIER_DUE_TOO_LARGE`, মালিকও পার হন না); `details` থাকলে `useSupplierDueMessage` দিয়ে সংখ্যাসহ দেখাও। নগদ কেনা আটকায় না।

**অর্ডার, ডেলিভারি ও আদায় (`src/modules/dealership/sales`)**

- অর্ডারে স্টক বা টাকা বদলায় না; ডেলিভারিতে স্টক কমে ও পাওনা বাড়ে; আদায় সরাসরি ব্যালেন্সে যায়। কোনো হিসাব ব্রাউজারে নয়, সব সংখ্যা API-র।
- দাম প্রতি অর্ডার-লাইনে; কেনা-দামের সঙ্গে তুলনা বা "কম দামে বিক্রি" সতর্কতা নয়।
- আংশিক ডেলিভারি চলে। `details` থাকা ত্রুটি আসল সংখ্যাসহ দেখাও: `DELIVERY_QUANTITY_TOO_LARGE` (`remaining`), `STOCK_INSUFFICIENT` (`available`), `CREDIT_LIMIT_EXCEEDED` (`creditLimit`, `balanceAfter`)।
- অর্ডার বাতিলে আদায় আপনা থেকে ফেরত যায় না (অগ্রিম গ্রাহকের জমা); dialog-এ তা লেখা থাকে। নিষ্ক্রিয় গ্রাহকের পুরনো অর্ডারে ডেলিভারি ও আদায় চলে, নতুন অর্ডার নয়। বিক্রয়কর্মী ডেলিভারির তালিকা দেখেন না, শুধু নিজের অর্ডারের ভেতরে।
- আদায়ের পদ্ধতি `GET collection-methods` থেকে (`useMethodLabel`), অর্ডার শুধু রেফারেন্স — বরাদ্দ নয়। পাওনার বেশি আদায়ে বাধা নেই।
- **গাড়ি ভাড়া (২০২৬-১২-১৩):** ডেলিভারির ফর্মে ঐচ্ছিক "গাড়ি ভাড়া আদায়" ঘর + পদ্ধতি (ডিফল্ট নগদ), শুধু `collection.create` থাকলে; API একই transaction-এ আদায় বানায় (পুরোটাই ভাড়া, `freightAmount`, ব্যালেন্স কমে, বাড়তি চার্জ নয়)। আদায়ের তালিকায় "গাড়ি ভাড়া" কলাম, সারাংশে `totalFreightAmount`, ডেলিভারিতে `freightCollected` (শুধু `collection.view`; না থাকলে কলামও নেই)। ডেলিভারি বাতিলে এই আদায় ফেরে না, dialog-এ লেখা।
- খাতায় সারি-ভিত্তিক চলমান ব্যালেন্স নেই (API-তে `balance_after` নেই); সারাংশে এখনকার ব্যালেন্স, ঋণাত্মক হলে "অগ্রিম"।
- সেভের পর রিফ্রেশ: অর্ডার তৈরি → `orders`, `customers`; অর্ডার বদল/বাতিল → `orders`, `deliveries`, `customers`, `ledger`; ডেলিভারি → `deliveries`, `orders`, `stock`, `customers`, `ledger` (ডেলিভারি তৈরিতে গাড়ি ভাড়ার আদায় হলে `COLLECTION_REFRESH`-ও); আদায় → `collections`, `customers`, `ledger`।

**অফলাইন (`src/core/offline`, `public/sw.js`; DECISIONS.md ২০২৭-০১-০২)**

- নেট ছাড়া কাজ চলবে এমন নতুন ফর্ম `useOfflineMutation` দিয়ে (`{ response, queued }`), সেভের পর `queued` হলে তালিকায় `?saved=queued` (`QueuedNotice`); `summary`-তে কার জন্য ও কত টাকা। ফর্মের তালিকা (গ্রাহক, পণ্য…) offline reader-এ আনতে হলে `reference-data.ts` ও `offline-read.ts`-এ যোগ করো; অচেনা ফিল্টারে অনুমান নয়।
- অফলাইনে খুলবে এমন নতুন পেজ `warm-pages.ts`-এর তালিকায়। Service worker-এ ব্যবহারকারীর ডেটা থাকে: logout-এ `clearDeviceCaches()`। `/api` GET ও navigation ছাড়া অন্য কিছু worker-এ ক্যাশ করো না।
- না-রাখা পেজে worker ভুল পেজ (parent) দেয় না: শুধু রেকর্ডের (uuid) পেজ রাখা template-এ নিজের id বসিয়ে খোলে (`keepTemplate`, `sampleRecordPaths`); warm-up রাখা script পড়ে ভেতরের chunk-ও আনে; বাকিতে "এখনো রাখা হয়নি" পেজ। Warm-up `missingOfflinePages` দিয়ে দেখে কোন পেজ নেই।
- ব্যানারে "অফলাইনের জন্য তৈরি কিনা" দেখায় (`readiness`, `prepare`); নতুন পেজ warm-up তালিকায় গেলে আপনা থেকে মেলানো হয়। গ্রাহক/পণ্য/সরবরাহকারী/অর্ডার সেভ হলে ডিভাইসের কপি `setWriteListener` দিয়ে হালনাগাদ হয় (নতুন তালিকা offline reader-এ আনলে `DEALERSHIP_REF_DATA`-তেও যোগ করো)। না-পাঠানো অর্ডার বিক্রয় তালিকার উপরে (`QueuedOrders`), আদায় ও ডেলিভারি নিজ নিজ তালিকার উপরে (`QueuedRecordsList`); অফলাইনে সার্ভারের তালিকা না আনা গেলে ফাঁকা নয়, `OfflineListNote`।
- Outbox-এর কাজ logout-এ মোছা নয়; 401/408/429 "প্রত্যাখ্যাত" নয়।
- খোলা অর্ডার (`status=open`, সর্বোচ্চ ৫০০, সঙ্গে লাইন) ডিভাইসে থাকে (`syncOpenOrders`); reader শুধু `orders?status=open&customerId=&page=` ও `orders/:id` বোঝে। ডিভাইসে তৈরি অথচ না-পাঠানো অর্ডারের বিপক্ষে আদায়: `useQueuedRecords` দিয়ে দেখাও, `orderId: 'outbox:<id>'` ও `dependsOn` দিয়ে জমা দাও; sync engine আগে অর্ডার পাঠিয়ে আসল id বসায়, অর্ডার প্রত্যাখ্যাত হলে আদায়ও প্রত্যাখ্যাত। ডেলিভারিও চলে: ফর্মে `orderId: 'outbox:<id>'`, লাইনে `outbox-line:<n>` (`queued-lines.ts`); sync engine আসল অর্ডার-id ও লাইন-id বসায় (পণ্য + সেই পণ্য কত বারের বার দিয়ে)। offline-এ অর্ডার তালিকা শুধু খোলা অর্ডার দেখায়।

**অনুমোদন ও সংশোধনের অনুরোধ (`src/core/approvals`)**

- ইনবক্স core-এ; রেকর্ডের পাতা ও অনুমোদনের পর কোন key রিফ্রেশ, তা module manifest-এর `changeEntities`-এ। নতুন রেকর্ডের ধরন এলে সেখানে যোগ করো।
- অনুরোধের বাটন শুধু `change.request` আছে অথচ সরাসরি অনুমতি নেই এমন ইউজারের জন্য; ঘর শুধু যা API পাঠায়। নিজের অনুরোধে অনুমোদন/প্রত্যাখ্যানের বাটন নয়। প্রস্তাবিত মান অনুমোদনকারী বদলাতে পারে না।
- অনুরোধ পাঠাতে Idempotency-Key (dialog খোলার সময় একবার) + ref-guard; ব্যর্থ হলে লেখা মান মুছবে না।

**UI উপাদান**

- পুনর্ব্যবহারযোগ্য উপাদান `src/core/ui`-তে, কোনো ব্যবসার নাম ছাড়া। ডেভ-অনলি পেজ `page.dev.tsx` নামে (production-এ বাদ যায়)।
- তালিকার টুলবার `FilterBar` (`src/core/ui/filter-bar.tsx`) দিয়ে: খোঁজ `search`-এ, ফিল্টার `FilterSelect`/`FilterDate`/`FilterPicker` children-এ, প্রিন্টের মতো বাটন `action`-এ, "নতুন …" `create`-এ, আর `onClearAll`। ফোনে টুলবার সর্বোচ্চ ২ লাইন (`e2e/mobile-lists.spec.ts`)। ফোনের কার্ড `MobileCard`/`CardList` (`src/core/ui/mobile-card.tsx`), অবস্থা `Pill` দিয়ে।

## পারফরম্যান্স চেকলিস্ট (সেকশন ৯.৬) — প্রতিটা feature শেষে

1. এই পেজ/API কি পুরো table আনছে? (pagination আছে?)
2. প্রতিটা ফিল্টার ও join-এর কলামে index আছে? EXPLAIN ANALYZE দেখেছি?
3. লুপের ভেতরে কোনো query বা ক্রমিক await আছে? (স্বাধীন কাজ `Promise.all`-এ)
4. সেভ বাটনে double-click করলে একই কাজ দুইবার হয়? (idempotency key আছে?)
5. দুজন একসাথে এই কাজ করলে stock/নম্বর/বাকি ভুল হয়? (atomic ও transaction আছে?)
6. সেভের পর অপ্রয়োজনীয় query-ও কি refetch হচ্ছে?
7. ১ লক্ষ invoice-এর seed ডেটায় লক্ষ্যমাত্রা মিলছে?

Frontend-এ এছাড়া: ডেটা-ভারী লিংকে prefetch বন্ধ বা hover-এ, sidebar নিজে fetch করবে না, ভারী লাইব্রেরি dynamic import, যেখানে সম্ভব Server Component, বড় তালিকা/table-এর উপর backdrop blur নয়, লোডিং-এ skeleton।

## সিদ্ধান্ত ও ভার্সন

- প্রতিটা সিদ্ধান্ত (বিশেষ করে প্রপোজাল থেকে সরে আসা) এক লাইনে `DECISIONS.md`-তে লেখো।
- নতুন প্যাকেজের আগে `npm view <pkg> version dist-tags` ও peer dependency দেখো। শুধু সর্বশেষ stable; RC/beta/canary নয়। `--force` বা `--legacy-peer-deps` কখনো নয়। exact version-এ install করো, lockfile commit করো।
- Node 22 (`.nvmrc`), কারণ DECISIONS.md-তে।

## Secret

কোনো আসল secret, token, পাসওয়ার্ড বা connection string কখনো কোডে, চ্যাটে বা commit-এ নয়। লোকাল মান `.env.local`-এ (git-ignored); নতুন env variable-এর নাম ও নিরাপদ উদাহরণ `.env.example`-এ। `NEXT_PUBLIC_*` ব্রাউজারে যায়, তাই তাতে কখনো secret নয়।

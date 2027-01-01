// Mock jesan-api for Playwright (follows docs/API.md: cookies, refresh, Origin check, hidden
// fields by permission, 409s). Example data and TEST-ONLY passwords; nothing real.
import http from 'node:http';

const PORT = Number(process.env.MOCK_API_PORT ?? 4000);
const ORIGINS = ['http://localhost:3000'];

const MANAGER = [
  'cashbook.view',
  'report.view',
  'collection.create',
  'collection.view',
  'delivery.create',
  'delivery.view',
  'customer.due.view',
  'customer.manage',
  'customer.view',
  'territory.manage',
  'territory.view',
  'territory.all',
  'sr.assign',
  'sr.target.manage',
  'sr.performance.view',
  'expense.category.manage',
  'expense.create',
  'expense.view',
  'product.cost.view',
  'product.manage',
  'product.view',
  'purchase.create',
  'purchase.view',
  'sale.create',
  'sale.view.all',
  'settings.view',
  'stock.adjust',
  'stock.view',
  'supplier.due.view',
  'supplier.manage',
  'supplier.payment.create',
  'supplier.payment.view',
  'supplier.view',
  'users.view',
  'change.request',
  'change.view.own',
  'employee.view',
  'employee.manage',
  'employee.salary.view',
  'employee.designation.manage',
  'salary.payment.view',
  'salary.payment.create',
];
const SALESMAN = [
  'customer.manage',
  'customer.view',
  'territory.view',
  'product.view',
  'sale.create',
  'sale.view.own',
  'stock.view',
  'change.request',
  'change.view.own',
];
const OWNER = [
  ...MANAGER,
  'capital.view',
  'capital.manage',
  'payment.account.manage',
  'product.deactivate',
  'customer.balance.edit',
  'customer.deactivate',
  'supplier.balance.edit',
  'supplier.deactivate',
  'supplier.payment.edit',
  'supplier.payment.void',
  'settings.manage',
  'users.manage',
  'roles.manage',
  'audit.view',
  'commission.view',
  'commission.manage',
  'profit.view',
  'purchase.void',
  'purchase.edit',
  'sale.edit',
  'sale.void',
  'delivery.edit',
  'delivery.void',
  'delivery.credit.override',
  'collection.edit',
  'collection.void',
  'expense.edit',
  'expense.void',
  'stock.adjust.large',
  'ledger.view',
  'ledger.entry.create',
  'payment.create',
  'change.view.all',
  'change.approve',
  'opening.balance.view',
  'opening.balance.manage',
  'dashboard.settings.manage',
  'employee.salary.edit',
  'employee.deactivate',
  'salary.payment.edit',
  'salary.payment.void',
];

const role = (key, nameEn, nameBn) => ({ id: `r-${key}`, key, nameEn, nameBn });
const business = (r, permissions) => ({
  id: 'b1',
  slug: 'example-cement',
  nameEn: 'Example Cement',
  nameBn: 'উদাহরণ সিমেন্ট',
  type: 'dealership',
  principalSupplier: null,
  cardHeading: null,
  role: r,
  permissions: [...permissions].sort(),
});
const USERS = {
  'owner@example.com': {
    password: 'e2e-owner-pass',
    user: {
      id: 'u1',
      name: 'Example Owner',
      email: 'owner@example.com',
      phone: null,
      isActive: true,
      isPlatformOwner: true,
    },
    businesses: [business(role('owner', 'Owner', 'মালিক'), OWNER)],
  },
  'manager@example.com': {
    password: 'e2e-manager-pass',
    user: {
      id: 'u2',
      name: 'Example Manager',
      email: 'manager@example.com',
      phone: null,
      isActive: true,
      isPlatformOwner: false,
    },
    businesses: [business(role('manager', 'Manager', 'ম্যানেজার'), MANAGER)],
  },
  'salesman@example.com': {
    password: 'e2e-salesman-pass',
    user: {
      id: 'u3',
      name: 'Example Salesman',
      email: 'salesman@example.com',
      phone: null,
      isActive: true,
      isPlatformOwner: false,
    },
    businesses: [business(role('salesman', 'Salesman', 'বিক্রয়কর্মী'), SALESMAN)],
  },
};

const now = '2026-11-17T08:38:04.236Z';
const categories = [
  {
    id: 'c1',
    nameEn: 'OPC',
    nameBn: 'ওপিসি',
    sortOrder: 1,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'c2',
    nameEn: 'PCC',
    nameBn: 'পিসিসি',
    sortOrder: 2,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  },
];
const customerAreas = [
  {
    id: 'ar1',
    nameEn: 'Bhairab',
    nameBn: 'ভৈরব',
    sortOrder: 0,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'ar2',
    nameEn: 'Kuliarchar',
    nameBn: 'কুলিয়ারচর',
    sortOrder: 10,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  },
];
/** Territory tree (docs/API.md §9): one zone that is its own territory, holding Bhairab. */
const node = (id, nameEn, nameBn, extra = {}) => ({
  id,
  nameEn,
  nameBn,
  sortOrder: 0,
  isActive: true,
  version: 1,
  createdAt: now,
  updatedAt: now,
  ...extra,
});
const territoryStore = {
  zone: [node('zn1', 'Kishoreganj', 'কিশোরগঞ্জ')],
  territory: [node('tr1', 'Kishoreganj', 'কিশোরগঞ্জ', { zoneId: 'zn1' })],
  route: [node('rt1', 'Station Road', 'স্টেশন রোড', { areaId: 'ar1' })],
  market: [node('mk1', 'Bazar', 'বাজার', { routeId: 'rt1' })],
};
customerAreas[0].territoryId = 'tr1';
customerAreas[1].territoryId = null;
/** Salesmen in charge (phase 2): u3 has the Kishoreganj territory, so Bhairab (ar1) is theirs. */
const salesmenOfBusiness = [{ id: 'u3', name: 'Example Salesman' }];
const srAssignments = [
  {
    id: 'sa1',
    userId: 'u3',
    areaId: null,
    territoryId: 'tr1',
    startsOn: '2026-12-01',
    endsOn: null,
    endReason: null,
    createdAt: now,
  },
];
const openSr = (key, id) => srAssignments.find((a) => a.endsOn === null && a[key] === id) ?? null;
const treeSr = (key, id) => {
  const a = openSr(key, id);
  const u = a && salesmenOfBusiness.find((x) => x.id === a.userId);
  return u ? { id: u.id, name: u.name, assignmentId: a.id } : null;
};
/** Areas a salesman works in: own areas, plus their territories' areas not given to another. */
const areasOfSr = (userId) =>
  customerAreas
    .filter((area) => {
      const own = openSr('areaId', area.id);
      if (own) return own.userId === userId;
      return openSr('territoryId', area.territoryId)?.userId === userId;
    })
    .map((area) => area.id);
/** A customer's salesman: their area's own, or else its territory's (as jesan-api). */
const withSr = (c) => {
  const area = customerAreas.find((a) => a.id === c.area?.id);
  const a =
    (area && openSr('areaId', area.id)) || (area && openSr('territoryId', area.territoryId));
  const u = a && salesmenOfBusiness.find((x) => x.id === a.userId);
  return { ...c, sr: u ? { id: u.id, name: u.name } : null };
};
/** Where a sale is made (territory phase 3): the customer's area, its territory and salesman. */
const salePlace = (customer) => {
  const area = customerAreas.find((a) => a.id === customer?.area?.id) ?? null;
  return {
    srId: customer ? (withSr(customer).sr?.id ?? null) : null,
    areaId: area?.id ?? null,
    territoryId: area?.territoryId ?? null,
  };
};
/** The record's `sr`, `area`, `territory` as the API sends them. */
const salePlaceView = (rec) => ({
  sr: salesmenOfBusiness.find((u) => u.id === rec.srId) ?? null,
  area: placeRef(customerAreas.find((a) => a.id === rec.areaId)),
  territory: placeRef(territoryStore.territory.find((t) => t.id === rec.territoryId)),
});
const salePlaceMatch = (rec, f) =>
  (!f.srId || rec.srId === f.srId) &&
  (!f.areaId || rec.areaId === f.areaId) &&
  (!f.territoryId || rec.territoryId === f.territoryId);
/** Salesmen's monthly targets (phase 4), by `${userId}:${YYYY-MM}`. */
const srTargets = new Map();
/** One salesman's month as jesan-api answers it (achievement summed here, as the API does). */
const srMonth = (user, month, mayDue) => {
  const target = srTargets.get(`${user.id}:${month}`) ?? null;
  const sales = deliveries
    .filter((d) => d.srId === user.id && d.status === 'active' && d.deliveryDate.startsWith(month))
    .reduce(
      (sum, d) => sum + d.items.reduce((a, i) => a + Number(i.quantity) * Number(i.unitPrice), 0),
      0,
    );
  const collected = collections
    .filter(
      (c) => c.srId === user.id && c.status === 'active' && c.collectionDate.startsWith(month),
    )
    .reduce((sum, c) => sum + Number(c.amount), 0);
  const areaIds = areasOfSr(user.id);
  const theirs = customers.filter((c) => c.isActive && areaIds.includes(c.area?.id));
  const owing = theirs.filter((c) => Number(c.currentBalance) > 0);
  const progress = (got, goal) =>
    goal && Number(goal) > 0 ? Math.floor((got * 100) / Number(goal)) : null;
  // Delivered per unit, by each product's unit (bags are whole, so plain sums are exact here).
  const deliveredOf = new Map();
  for (const d of deliveries) {
    if (d.srId !== user.id || d.status !== 'active' || !d.deliveryDate.startsWith(month)) continue;
    for (const item of d.items) {
      const unitKey = products.find((p) => p.id === item.productId)?.unitKey ?? 'bag';
      deliveredOf.set(unitKey, (deliveredOf.get(unitKey) ?? 0) + Number(item.quantity));
    }
  }
  const goalOf = new Map((target?.quantities ?? []).map((q) => [q.unitKey, q.quantity]));
  const unitKeys = [...new Set([...goalOf.keys(), ...deliveredOf.keys()])];
  return {
    user: { id: user.id, name: user.name },
    target,
    units: unitKeys.map((unitKey) => {
      const done = deliveredOf.get(unitKey) ?? 0;
      const goal = goalOf.get(unitKey) ?? null;
      return { unitKey, target: goal, delivered: String(done), progress: progress(done, goal) };
    }),
    salesAmount: (Math.round(sales * 100) / 100).toFixed(2),
    salesProgress: progress(sales, target?.salesTarget),
    collectionAmount: collected.toFixed(2),
    collectionProgress: progress(collected, target?.collectionTarget),
    customerCount: theirs.length,
    ...(mayDue
      ? {
          dueAmount: owing.reduce((a, c) => a + Number(c.currentBalance), 0).toFixed(2),
          dueCustomerCount: owing.length,
        }
      : {}),
  };
};
const srAssignmentOut = (a) => ({
  id: a.id,
  user: salesmenOfBusiness.find((u) => u.id === a.userId),
  area: placeRef(customerAreas.find((x) => x.id === a.areaId)),
  territory: placeRef(territoryStore.territory.find((x) => x.id === a.territoryId)),
  startsOn: a.startsOn,
  endsOn: a.endsOn,
  endReason: a.endReason,
  createdAt: a.createdAt,
});
const LEVEL_OF_PATH = {
  zones: 'zone',
  territories: 'territory',
  routes: 'route',
  markets: 'market',
};
const PARENT_FIELD = { territory: 'zoneId', route: 'areaId', market: 'routeId' };
const placeRef = (p) => (p ? { id: p.id, nameEn: p.nameEn, nameBn: p.nameBn } : null);
/** A customer's place fields from its area, route and market ids. */
const placeOf = (areaId, routeId, marketId) => {
  const area = customerAreas.find((a) => a.id === areaId) ?? null;
  const route = territoryStore.route.find((r) => r.id === routeId) ?? null;
  const market = territoryStore.market.find((m) => m.id === marketId) ?? null;
  const territory = territoryStore.territory.find((t) => t.id === area?.territoryId) ?? null;
  const zone = territoryStore.zone.find((z) => z.id === territory?.zoneId) ?? null;
  return {
    area: areaRef(area),
    route: placeRef(route),
    market: placeRef(market),
    territory: placeRef(territory),
    zone: placeRef(zone),
  };
};
/** The slim area object a customer response carries (null when the customer has no area). */
const areaRef = (a) =>
  a ? { id: a.id, nameEn: a.nameEn, nameBn: a.nameBn, sortOrder: a.sortOrder } : null;
const products = Array.from({ length: 12 }, (_, i) => {
  const n = i + 1;
  const cat = categories[n % 2];
  return {
    id: `p${n}`,
    code: `P-${String(n).padStart(4, '0')}`,
    category: { id: cat.id, nameEn: cat.nameEn, nameBn: cat.nameBn },
    nameEn: `Sample ${cat.nameEn} ${String(n).padStart(2, '0')}`,
    nameBn: `নমুনা ${cat.nameBn} ${n}`,
    unitKey: 'bag',
    // Read-only, from purchases: the first few were bought, the rest not yet (null).
    lastPurchasePrice: n <= 6 ? `${500 + n}.00` : null,
    lastPurchasedAt: n <= 6 ? '2026-11-16T10:00:00.000Z' : null,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
});
const customers = [
  {
    id: 'cu1',
    code: 'C-00001',
    nameEn: 'Sample Store One',
    nameBn: 'নমুনা স্টোর এক',
    phone: '+8801000000001',
    address: null,
    area: areaRef(customerAreas[0]),
    openingBalance: '12500.00',
    currentBalance: '1250000.00',
    creditLimit: null,
    pendingDeliveryQuantity: '0',
    deliveredAmount: '0.00',
    collectedAmount: '0.00',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'cu2',
    code: 'C-00002',
    nameEn: 'Advance Shop',
    nameBn: null,
    phone: '+8801000000002',
    address: null,
    area: null,
    openingBalance: '-200.50',
    currentBalance: '-200.50',
    creditLimit: '50000.00',
    pendingDeliveryQuantity: '0',
    deliveredAmount: '0.00',
    collectedAmount: '0.00',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  },
];
// The first customer sits on a route and in a market; every one shows its full place.
for (const [i, c] of customers.entries())
  Object.assign(c, placeOf(c.area?.id, i === 0 ? 'rt1' : null, i === 0 ? 'mk1' : null));
const suppliers = [
  {
    id: 's1',
    code: 'S-001',
    nameEn: 'Example Supplier',
    nameBn: 'উদাহরণ সরবরাহকারী',
    phone: null,
    address: null,
    isPrincipal: true,
    openingBalance: '0.00',
    currentBalance: '0.00',
    purchasedAmount: '0.00',
    paidAmount: '0.00',
    creditLimit: null,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  },
];
const supplierPayments = [];

const access = new Map();
const refresh = new Map();
let seq = 0;
const cookiesOf = (req) =>
  Object.fromEntries(
    (req.headers.cookie ?? '')
      .split(';')
      .map((c) => c.trim().split('='))
      .filter((p) => p[0]),
  );
function issue(res, email) {
  seq += 1;
  access.set(`at${seq}`, email);
  refresh.set(`rt${seq}`, email);
  res.setHeader('Set-Cookie', [
    `jesan_at=at${seq}; Max-Age=900; Path=/; HttpOnly; SameSite=Lax`,
    `jesan_rt=rt${seq}; Max-Age=2592000; Path=/api/v1/auth; HttpOnly; SameSite=Lax`,
  ]);
}
/**
 * Test-only latency, so a spec can watch the loading states instead of racing them. A spec turns
 * it on with `POST /__test/delay { ms, paths }` straight to this server and off again afterwards.
 * It has to be here rather than in a cookie, because the server-rendered part of a page sends
 * only the access cookie (`serverApiGet`), so GET /auth/me could not otherwise be slowed down —
 * and that is exactly the request a route's `loading.tsx` waits for.
 *
 * `currentDelay` is set per request below and read here, which is safe because every handler
 * calls `send` synchronously within its own request.
 */
const MAX_DELAY_MS = 3000;
let delay = { ms: 0, paths: null };
/**
 * Rows one printed report may hold (jesan-api `REPORT_PRINT_LIMIT`). A spec lowers it with
 * `POST /__test/print-limit { limit }` to see REPORT_TOO_LARGE, and sets it back afterwards.
 */
const PRINT_LIMIT = 2000;
let printLimit = PRINT_LIMIT;
let currentDelay = 0;
/** Owner-set monthly purchase target in bags (null = not set). `PUT /dashboard/settings` updates it. */
let dashboardTarget = null;
/**
 * The business's printed letterhead (`GET`/`PUT settings/letterhead`). Starts set, the way a
 * business that has filled its Settings is, so every printed sheet in the e2e run carries a
 * head. Sample wording only: no real business's address or numbers live here.
 */
let letterhead = {
  tradeNameEn: 'M/S Example Enterprise',
  tradeNameBn: 'এম/এস এক্সাম্পল এন্টারপ্রাইজ',
  proprietorEn: 'Proprietor: A. Proprietor',
  proprietorBn: 'স্বত্বাধিকারী: এ. প্রোপ্রাইটর',
  taglineEn: 'All Kind of Rod WholeSaler',
  taglineBn: 'সব ধরনের রডের পাইকারি বিক্রেতা',
  distributorEn: 'Exclusive Distributor: Example Cement Co. LTD.',
  distributorBn: 'এক্সক্লুসিভ ডিস্ট্রিবিউটর: এক্সাম্পল সিমেন্ট কোং লিঃ',
  addressEn: '1/1, Example Ferry Ghat, Example Town',
  addressBn: '১/১, এক্সাম্পল ফেরিঘাট, এক্সাম্পল টাউন',
  phones: ['01700000000', '01800000000', '01900000000'],
};
const LETTERHEAD_LINES = [
  'tradeNameEn',
  'tradeNameBn',
  'proprietorEn',
  'proprietorBn',
  'taglineEn',
  'taglineBn',
  'distributorEn',
  'distributorBn',
  'addressEn',
  'addressBn',
];
const send = (res, status, body, headers = {}) => {
  const write = () => {
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
    res.end(body === undefined ? '' : JSON.stringify(body));
  };
  if (currentDelay > 0) setTimeout(write, currentDelay);
  else write();
};
// Errors in the docs/API.md §11 shape: stable `code`, and `field` + `errors[]` for one field.
const CODE_BY_STATUS = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'ACCESS_DENIED',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
};
const err = (res, status, message, code = CODE_BY_STATUS[status], field) =>
  send(res, status, {
    message,
    statusCode: status,
    code,
    ...(field ? { field, errors: [{ field, code, message }] } : {}),
  });
/** 400 VALIDATION_FAILED with one entry per field. */
const invalid = (res, list) =>
  send(res, 400, {
    message: list.map((e) => e.message),
    statusCode: 400,
    code: 'VALIDATION_FAILED',
    errors: list,
  });

/**
 * Change requests (docs/API.md §10), in memory. Fields per type: who may SEE them, and which
 * direct permission applies them. Values hidden from a viewer are left out of every answer.
 */
const changeRequests = [];
/** Opening balances: the months before go-live (docs/API.md §১৪-খ), seeded with one row. */
const openingBalances = [
  {
    id: 'ob-seed-1',
    fiscalYear: 2024,
    month: 7,
    purchaseAmount: '125000.00',
    purchaseQuantity: '500',
    salesAmount: '140000.00',
    salesQuantity: '480',
    commissionAmount: '3500.00',
    expenseAmount: '9000.00',
    // Server-computed (docs/API.md §১৪-খ); kept up to date by recomputeOpeningDue() below.
    dueAmount: '22000.00',
    collectionAmount: '118000.00',
    version: 1,
    createdAt: '2026-01-05T10:00:00Z',
    updatedAt: '2026-01-05T10:00:00Z',
  },
];
/** Fiscal-month sort key: July starts the fiscal year, so it sorts before the January after it. */
function openingPeriod(o) {
  const calendarYear = o.month >= 7 ? o.fiscalYear : o.fiscalYear + 1;
  return calendarYear * 100 + o.month;
}
/**
 * `dueAmount` is never taken from the request; the server (and this mock) always computes it:
 * chained from the earliest typed month (previous due + that month's sales − collection).
 */
function recomputeOpeningDue() {
  const rows = [...openingBalances].sort((a, b) => openingPeriod(a) - openingPeriod(b));
  let running = 0;
  for (const row of rows) {
    running = running + Number(row.salesAmount) - Number(row.collectionAmount);
    row.dueAmount = running.toFixed(2);
  }
}
const COST_FIELDS = ['lastPurchasePrice', 'lastPurchasedAt'];
const idempotency = new Map();
/** Bank and mobile accounts (docs/API.md §14-ঙ): none until the owner adds one. */
const paymentAccounts = [];
const CHANGE_FIELDS = {
  product: {
    isActive: { see: null, apply: 'product.deactivate', label: 'Active' },
  },
  customer: {
    openingBalance: {
      see: 'customer.due.view',
      apply: 'customer.balance.edit',
      label: 'Opening balance',
    },
    creditLimit: {
      see: 'customer.due.view',
      apply: 'customer.balance.edit',
      label: 'Credit limit',
    },
    isActive: { see: null, apply: 'customer.deactivate', label: 'Active' },
  },
  product_category: { isActive: { see: null, apply: 'product.deactivate', label: 'Active' } },
};
const money = (v) => {
  if (v === null) return null;
  const [a, b = ''] = String(v).split('.');
  return `${a}.${(b + '00').slice(0, 2)}`;
};
const INACTIVE_NOTE = 'While inactive it cannot be chosen for new entries; existing records stay.';

// ---- Purchases and stock (docs/API.md §10), in memory ----
const purchases = [];
const movements = [];
const stockOf = new Map(); // productId → current stock (integer bags, as a number internally)
const seededLast = new Map(); // productId → seeded last purchase (kept when no purchase remains)
const adjustedToday = new Map(); // `${email}:${productId}` → absolute bags adjusted today
const purchaseIdempotency = new Map();
const ADJUST_LIMIT = 10;

// ---- Commission: amount received + reason (docs/API.md §10, Akij, owner-only) ----
const commissionEntries = [];
const commissionIdempotency = new Map();
const commissionEntryView = (e) => ({
  code: e.code,
  id: e.id,
  amount: e.amount,
  receivedDate: e.receivedDate,
  note: e.note,
  createdAt: e.createdAt,
});
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
const qtyString = (n) => String(n);
// Whole Taka, half up (docs/API.md: a line total is rounded to the Taka on the server).
const lineTotal = (q, price) => Math.round(Number(q) * Number(price)).toFixed(2);

// ---- "vs last period" (docs/API.md §13): the window before and the change in percent ----
const isoDay = (t) => new Date(t).toISOString().slice(0, 10);
const dayMs = 86_400_000;
const lastOfMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
function previousWindow(from, to) {
  const f = Date.parse(`${from}T00:00:00Z`);
  const t = Date.parse(`${to}T00:00:00Z`);
  const length = Math.round((t - f) / dayMs) + 1;
  if (length === 1) return { from: isoDay(f - dayMs), to: isoDay(f - dayMs) };
  const [y, m, d] = from.split('-').map(Number);
  if (d === 1 && to.slice(0, 7) === from.slice(0, 7)) {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    const end = Math.min(length, lastOfMonth(py, pm));
    const mm = String(pm).padStart(2, '0');
    return { from: `${py}-${mm}-01`, to: `${py}-${mm}-${String(end).padStart(2, '0')}` };
  }
  if (m === 7 && d === 1 && to <= `${y + 1}-06-30`) {
    const back = (date) => {
      const [yy, mo, dd] = date.split('-').map(Number);
      const day = Math.min(dd, lastOfMonth(yy - 1, mo));
      return `${yy - 1}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    };
    return { from: back(from), to: back(to) };
  }
  return { from: isoDay(f - length * dayMs), to: isoDay(f - dayMs) };
}
function changePercent(current, previous) {
  const prev = Number(previous);
  if (prev === 0) return null;
  const v = ((Number(current) - prev) / Math.abs(prev)) * 100;
  const rounded = (Math.sign(v) * Math.round(Math.abs(v) * 10)) / 10;
  return rounded === 0 ? '0.0' : rounded.toFixed(1);
}
/** `{ from, to, ...previousTotals, change }` for the keys both windows have. */
function comparisonOf(current, previousRange, previousTotals) {
  const change = {};
  for (const key of Object.keys(previousTotals)) {
    if (current[key] !== undefined) change[key] = changePercent(current[key], previousTotals[key]);
  }
  return { ...previousRange, ...previousTotals, change };
}
const sumMoneyStr = (list) =>
  (list.reduce((a, v) => a + Math.round(Number(v) * 100), 0) / 100).toFixed(2);
const productRef = (p) => ({
  id: p.id,
  code: p.code,
  nameEn: p.nameEn,
  nameBn: p.nameBn,
  unitKey: p.unitKey,
});
const supplierRef = (s) => ({ id: s.id, code: s.code, nameEn: s.nameEn, nameBn: s.nameBn });

/** Change stock (no negative stock: returns the STOCK_INSUFFICIENT details instead). */
function moveStock(product, delta, kind, source, reason, user) {
  const current = stockOf.get(product.id) ?? 0;
  if (current + delta < 0)
    return { productId: product.id, available: qtyString(current), required: qtyString(-delta) };
  stockOf.set(product.id, current + delta);
  movements.unshift({
    id: `mv${movements.length + 1}`,
    productId: product.id,
    kind,
    quantity: qtyString(delta),
    balanceAfter: qtyString(current + delta),
    movementDate: today(),
    source,
    reason: reason ?? null,
    createdBy: { id: user.id, name: user.name },
    createdAt: new Date().toISOString(),
  });
  return null;
}

/** The last valid purchase sets a product's last purchase price; else the seeded value. */
function recomputeLast(productId) {
  const p = products.find((x) => x.id === productId);
  const latest = purchases
    .filter((pu) => pu.status === 'active' && pu.items.some((i) => i.productId === productId))
    .sort((a, b) => (a.purchaseDate < b.purchaseDate ? 1 : -1))[0];
  if (latest) {
    p.lastPurchasePrice = latest.items.find((i) => i.productId === productId).unitPrice;
    p.lastPurchasedAt = `${latest.purchaseDate}T00:00:00.000+06:00`;
  } else {
    const seed = seededLast.get(productId);
    p.lastPurchasePrice = seed.price;
    p.lastPurchasedAt = seed.at;
  }
}

function purchaseSummary(pu, perms) {
  const out = {
    id: pu.id,
    code: pu.code,
    purchaseDate: pu.purchaseDate,
    supplier: supplierRef(suppliers.find((x) => x.id === pu.supplierId)),
    paymentMethod: pu.paymentMethod ?? 'cash',
    paidAmount:
      pu.paidAmount ?? sumMoneyStr(pu.items.map((i) => lineTotal(i.quantity, i.unitPrice))),
    itemCount: pu.items.length,
    totalQuantity: qtyString(pu.items.reduce((a, i) => a + Number(i.quantity), 0)),
    totalAmount: sumMoneyStr(pu.items.map((i) => lineTotal(i.quantity, i.unitPrice))),
    status: pu.status,
    supplierReference: pu.supplierReference,
    createdBy: pu.createdBy,
    createdAt: pu.createdAt,
  };
  if (!perms.includes('product.cost.view')) {
    delete out.totalAmount;
    delete out.paidAmount;
  }
  return out;
}

function purchaseView(pu, perms) {
  const cost = perms.includes('product.cost.view');
  return {
    ...purchaseSummary(pu, perms),
    note: pu.note,
    version: pu.version,
    items: pu.items.map((i) => {
      const item = {
        id: i.id,
        product: productRef(products.find((x) => x.id === i.productId)),
        quantity: i.quantity,
      };
      if (cost) {
        item.unitPrice = i.unitPrice;
        item.lineTotal = lineTotal(i.quantity, i.unitPrice);
      }
      return item;
    }),
    voidedAt: pu.voidedAt,
    voidReason: pu.voidReason,
    voidedBy: pu.voidedBy,
    updatedAt: pu.updatedAt,
  };
}

function stockRow(p, perms) {
  const row = {
    id: p.id,
    code: p.code,
    nameEn: p.nameEn,
    nameBn: p.nameBn,
    unitKey: p.unitKey,
    category: p.category,
    currentStock: qtyString(stockOf.get(p.id) ?? 0),
    isActive: p.isActive,
    lastPurchasePrice: p.lastPurchasePrice,
    lastPurchasedAt: p.lastPurchasedAt,
  };
  return hide(perms, row, ['lastPurchasePrice', 'lastPurchasedAt'], 'product.cost.view');
}

/** Void a purchase: stock back down (fails without stock), counters/last price recomputed. */
function voidPurchase(pu, reason, user) {
  for (const i of pu.items) {
    const p = products.find((x) => x.id === i.productId);
    if ((stockOf.get(p.id) ?? 0) < Number(i.quantity))
      return {
        productId: p.id,
        available: qtyString(stockOf.get(p.id) ?? 0),
        required: i.quantity,
      };
  }
  for (const i of pu.items) {
    const p = products.find((x) => x.id === i.productId);
    moveStock(
      p,
      -Number(i.quantity),
      'purchase_void',
      { type: 'purchase', id: pu.id, code: pu.code },
      reason,
      user,
    );
  }
  pu.status = 'void';
  pu.voidedAt = new Date().toISOString();
  pu.voidReason = reason;
  pu.voidedBy = { id: user.id, name: user.name };
  pu.updatedAt = pu.voidedAt;
  for (const i of pu.items) recomputeLast(i.productId);
  return null;
}
for (const p of products)
  seededLast.set(p.id, { price: p.lastPurchasePrice, at: p.lastPurchasedAt });

// ---- Orders, deliveries, collections and the customer ledger (docs/API.md §11) ----
const orders = [];
const deliveries = [];
const collections = [];
const ledger = []; // append-only; newest first
const salesIdempotency = new Map();
const COLLECTION_METHODS = ['cash', 'bkash', 'nagad', 'bank', 'cheque'];
const CREDIT_LIMIT_MODE = 'warn';

// ---- Employees, designations and pay (docs/API.md §১৪-ছ) ----
// Pay belongs to the person, never to the designation: two managers may be on different amounts.
let designations = [
  { id: 'd1', nameEn: 'Manager', nameBn: 'ম্যানেজার', sortOrder: 1, isActive: true, version: 1 },
  { id: 'd2', nameEn: 'Driver', nameBn: 'ড্রাইভার', sortOrder: 2, isActive: true, version: 1 },
];
let employees = [
  {
    id: 'em1',
    code: 'EMP-0001',
    name: 'Rahim Uddin',
    phone: '+8801711000001',
    designationId: 'd1',
    monthlySalary: '50000.00',
    joiningDate: '2026-01-15',
    isActive: true,
    inactiveReason: null,
    inactiveAt: null,
    address: null,
    nid: null,
    note: null,
    version: 1,
  },
  {
    id: 'em2',
    code: 'EMP-0002',
    name: 'Shahana Begum',
    phone: '+8801711000002',
    designationId: 'd1',
    // The same designation on a different amount: the point of the whole module.
    monthlySalary: '38000.00',
    joiningDate: '2026-03-01',
    isActive: true,
    inactiveReason: null,
    inactiveAt: null,
    address: null,
    nid: null,
    note: null,
    version: 1,
  },
];
let salaryChanges = [
  {
    id: 'sc1',
    employeeId: 'em1',
    effectiveFrom: '2026-01-15',
    previousAmount: null,
    amount: '45000.00',
    reason: null,
  },
  {
    id: 'sc2',
    employeeId: 'em1',
    effectiveFrom: '2026-07-01',
    previousAmount: '45000.00',
    amount: '50000.00',
    reason: 'Yearly raise',
  },
  {
    id: 'sc3',
    employeeId: 'em2',
    effectiveFrom: '2026-03-01',
    previousAmount: null,
    amount: '38000.00',
    reason: null,
  },
];

// Salary paid (docs/API.md §১৪-ছ). Each one is also an expense, so the cash book counts it once.
let salaryPayments = [];
let salaryPaymentSeq = 0;
const salaryIdempotency = new Map();

// ---- Expenses and the cash book (docs/API.md §13) ----
const expenses = [];
const expenseIdempotency = new Map();
let expenseCategories = [
  // The salary kind is recorded by the payroll module, so the expense form may not use it.
  {
    id: 'ec1',
    nameEn: 'Salary',
    nameBn: 'বেতন',
    sortOrder: 1,
    isActive: true,
    isSystem: true,
    version: 1,
  },
  { id: 'ec2', nameEn: 'Rent', nameBn: 'ভাড়া', sortOrder: 2, isActive: true, version: 1 },
  { id: 'ec3', nameEn: 'Utilities', nameBn: 'বিদ্যুৎ', sortOrder: 3, isActive: true, version: 1 },
];
// `expenseMethods` falls back to `collectionMethods` when not set separately (docs/API.md §13).
const EXPENSE_METHODS = COLLECTION_METHODS;
const CASH_METHOD_KEYS = ['cash'];

// ---- Capital, fund transfers and the fund (docs/API.md §১৪-গ) ----
// The mock has one business, so there is nobody to move money to: transfers stay empty.
const loans = [];

const balanceSide = (values) => ({
  assets: values.assets,
  liabilities: values.liabilities,
  equity: values.equity,
  liabilitiesAndEquity: values.assets.total,
});
const balanceLines = (assets, liabilities, equity) => {
  const money = (values) =>
    Object.fromEntries(Object.entries(values).map(([k, v]) => [k, `${v}.00`]));
  return { assets: money(assets), liabilities: money(liabilities), equity: money(equity) };
};
const BALANCE_NOW = balanceLines(
  {
    cash: 350000,
    bankMobile: 520000,
    stock: 650000,
    customerReceivable: 210000,
    supplierAdvance: 80000,
    interBusinessReceivable: 140000,
    total: 1950000,
  },
  {
    supplierPayable: 180000,
    customerAdvance: 90000,
    interBusinessPayable: 120000,
    bankLoan: 200000,
    bankOverdraft: 0,
    total: 590000,
  },
  { capital: 1240000, retained: 120000, total: 1360000 },
);
const BALANCE_BEFORE = balanceLines(
  {
    cash: 320000,
    bankMobile: 480000,
    stock: 620000,
    customerReceivable: 190000,
    supplierAdvance: 70000,
    interBusinessReceivable: 130000,
    total: 1810000,
  },
  {
    supplierPayable: 170000,
    customerAdvance: 80000,
    interBusinessPayable: 110000,
    bankLoan: 200000,
    bankOverdraft: 0,
    total: 560000,
  },
  { capital: 1160000, retained: 90000, total: 1250000 },
);
const BALANCE_CHANGE = {
  ...balanceLines(
    {
      cash: 30000,
      bankMobile: 40000,
      stock: 30000,
      customerReceivable: 20000,
      supplierAdvance: 10000,
      interBusinessReceivable: 10000,
      total: 140000,
    },
    {
      supplierPayable: 10000,
      customerAdvance: 10000,
      interBusinessPayable: 10000,
      bankLoan: 0,
      bankOverdraft: 0,
      total: 30000,
    },
    { capital: 80000, retained: 30000, total: 110000 },
  ),
  liabilitiesAndEquity: '140000.00',
};
const balanceSnapshot = (date, values) => ({
  date,
  ...balanceSide(values),
  check: { expectedRetained: values.equity.retained, difference: '0.00', balanced: true },
  costComplete: true,
});
const balanceRecord = (id, date, type, group, party, reference, amount) => ({
  id,
  date,
  type,
  group,
  party,
  reference,
  amount,
});
const BALANCE_RECORDS = {
  in: [
    balanceRecord(
      'r1',
      '2026-12-20',
      'collection',
      'collections',
      'Sample Traders',
      'COL-0007',
      '120000.00',
    ),
    balanceRecord('r2', '2026-12-18', 'loan_in', 'loans', 'Sample Bank', 'LOAN-0001', '200000.00'),
  ],
  out: [
    balanceRecord('r3', '2026-12-21', 'expense', 'expenses', 'Office rent', 'EXP-0004', '50000.00'),
  ],
  sales: [balanceRecord('r4', '2026-12-19', 'sale', 'all', 'City Store', 'DEL-0003', '250000.00')],
  purchases: [
    balanceRecord(
      'r5',
      '2026-12-17',
      'purchase',
      'all',
      'Sample Supplier',
      'PUR-0002',
      '180000.00',
    ),
  ],
};

const capitalEntries = [];
/** Moves between the business's own methods (cash, bank, ...): nothing enters or leaves. */
const methodTransfers = [];
const capitalIdempotency = new Map();
/** Recorded investors of the (single) mock business; capital entries name one of them. */
const investors = [];
const investorIdempotency = new Map();
let fundControl = 'off';
let lastBackupAt = null;
/** Active capital in minus out inside the range: the `financingNet` of the profit-to-cash bridge. */
function financingNetOf(from, to) {
  return capitalEntries
    .filter((c) => c.status === 'active' && c.entryDate >= from && c.entryDate <= to)
    .reduce((a, c) => a + (c.kind === 'investment' ? 1 : -1) * Number(c.amount), 0);
}

/** A person's row. The pay is left OUT, not nulled, for a reader without employee.salary.view. */
const employeeView = (e, perms) => {
  const d = designations.find((x) => x.id === e.designationId);
  const row = {
    id: e.id,
    code: e.code,
    name: e.name,
    phone: e.phone,
    designation: { id: d.id, nameEn: d.nameEn, nameBn: d.nameBn },
    user: null,
    joiningDate: e.joiningDate,
    isActive: e.isActive,
    inactiveReason: e.inactiveReason,
    inactiveAt: e.inactiveAt,
    address: e.address,
    nid: e.nid,
    note: e.note,
    version: e.version,
    createdBy: { id: 'u1', name: 'Example Owner' },
    createdAt: now,
    updatedAt: now,
  };
  if (perms.includes('employee.salary.view')) row.monthlySalary = e.monthlySalary;
  return row;
};
/** One payment's row, with the person it belongs to as a reference. */
const salaryPaymentView = (p) => {
  const e = employees.find((x) => x.id === p.employeeId);
  const d = designations.find((x) => x.id === e.designationId);
  return {
    id: p.id,
    code: p.code,
    employee: {
      id: e.id,
      code: e.code,
      name: e.name,
      designation: { id: d.id, nameEn: d.nameEn, nameBn: d.nameBn },
    },
    periodMonth: p.periodMonth,
    paymentDate: p.paymentDate,
    method: p.method,
    account: null,
    amount: p.amount,
    agreedSalary: p.agreedSalary,
    note: p.note ?? null,
    status: p.status,
    version: p.version,
    expenseId: p.expenseId,
    createdBy: { id: 'u1', name: 'Example Owner' },
    createdAt: now,
    updatedAt: now,
    voidedAt: p.voidedAt ?? null,
    voidReason: p.voidReason ?? null,
    voidedBy: p.voidedBy ?? null,
  };
};

const designationView = (d) => ({
  ...d,
  employeeCount: employees.filter((e) => e.designationId === d.id && e.isActive).length,
  createdAt: now,
  updatedAt: now,
});

const expenseCategoryView = (c) => ({
  ...c,
  isSystem: c.isSystem === true,
  createdAt: c.createdAt ?? now,
  updatedAt: c.updatedAt ?? now,
});

function expenseView(e) {
  const cat = expenseCategories.find((c) => c.id === e.categoryId);
  return {
    id: e.id,
    code: e.code,
    expenseDate: e.expenseDate,
    category: { id: cat.id, nameEn: cat.nameEn, nameBn: cat.nameBn },
    method: e.method,
    amount: e.amount,
    note: e.note,
    proofNote: e.proofNote,
    status: e.status,
    version: e.version,
    createdBy: e.createdBy,
    createdAt: e.createdAt,
    voidedAt: e.voidedAt,
    voidReason: e.voidReason,
    voidedBy: e.voidedBy,
    updatedAt: e.updatedAt,
  };
}

/** Every number counted live from the active collections, expenses and purchases (no table). */
function cashBookCompute(from, to) {
  const activeC = collections.filter((c) => c.status === 'active');
  const activeE = expenses.filter((e) => e.status === 'active');
  const activeP = purchases.filter((p) => p.status === 'active');
  const purchaseTotal = (p) =>
    Number(sumMoneyStr(p.items.map((i) => lineTotal(i.quantity, i.unitPrice))));

  // Every money movement, the way the API reads it: one row per ledger entry. Commission
  // receipts carry no method, so they are money in with `method: null` (docs/API.md §13).
  const rows = [
    ...activeC.map((c) => ({
      date: c.collectionDate,
      type: 'collection',
      method: c.method,
      direction: 'in',
      amount: Number(c.amount),
    })),
    ...commissionEntries.map((r) => ({
      date: r.receivedDate,
      type: 'commission_receipt',
      method: null,
      direction: 'in',
      amount: Number(r.amount),
    })),
    ...activeE.map((e) => ({
      date: e.expenseDate,
      type: 'expense',
      method: e.method,
      direction: 'out',
      amount: Number(e.amount),
    })),
    ...activeP.map((p) => ({
      date: p.purchaseDate,
      type: 'purchase',
      method: 'cash',
      direction: 'out',
      amount: purchaseTotal(p),
    })),
    ...capitalEntries
      .filter((c) => c.status === 'active')
      .map((c) => ({
        date: c.entryDate,
        type: c.kind === 'investment' ? 'capital_in' : 'capital_out',
        method: c.method,
        direction: c.kind === 'investment' ? 'in' : 'out',
        amount: Number(c.amount),
      })),
  ];
  const inRange = (row) => row.date >= from && row.date <= to;
  const ranged = rows.filter(inRange);
  const sum = (test) => ranged.filter(test).reduce((a, row) => a + row.amount, 0);
  const typeTotal = (type, direction) =>
    sum((row) => row.type === type && row.direction === direction);

  const openingBalance = rows
    .filter((row) => row.date < from)
    .reduce((a, row) => a + (row.direction === 'in' ? row.amount : -row.amount), 0);

  const inRangeDates = [...new Set(ranged.map((row) => row.date))].sort();
  let running = openingBalance;
  const days = inRangeDates.map((date) => {
    const onDay = ranged.filter((row) => row.date === date);
    const of = (type, direction) =>
      onDay
        .filter((row) => row.type === type && row.direction === direction)
        .reduce((a, row) => a + row.amount, 0);
    const named = ['collection', 'commission_receipt', 'expense', 'purchase'];
    const other = (direction) =>
      onDay
        .filter((row) => row.direction === direction && !named.includes(row.type))
        .reduce((a, row) => a + row.amount, 0);
    const inAmt = onDay.filter((r) => r.direction === 'in').reduce((a, r) => a + r.amount, 0);
    const outAmt = onDay.filter((r) => r.direction === 'out').reduce((a, r) => a + r.amount, 0);
    const opening = running;
    running = opening + inAmt - outAmt;
    return {
      date,
      opening: fixed(opening),
      collections: fixed(of('collection', 'in')),
      commission: fixed(of('commission_receipt', 'in')),
      expenses: fixed(of('expense', 'out')),
      purchases: fixed(of('purchase', 'out')),
      otherIn: fixed(other('in')),
      otherOut: fixed(other('out')),
      in: fixed(inAmt),
      out: fixed(outAmt),
      closing: fixed(running),
    };
  });

  const methodKeys = [...EXPENSE_METHODS];
  if (ranged.some((row) => row.method === null)) methodKeys.push('unassigned');
  const byMethod = methodKeys.map((method) => {
    const mine = (row) => (row.method ?? 'unassigned') === method;
    const inAmt = sum((row) => mine(row) && row.direction === 'in');
    const outAmt = sum((row) => mine(row) && row.direction === 'out');
    return {
      method,
      isCash: CASH_METHOD_KEYS.includes(method),
      in: fixed(inAmt),
      out: fixed(outAmt),
      net: fixed(inAmt - outAmt),
    };
  });

  const totalIn = sum((row) => row.direction === 'in');
  const totalOut = sum((row) => row.direction === 'out');
  // Only rows whose method is a cash method: a receipt with no method is neither cash nor bank.
  const isCashRow = (row) => row.method !== null && CASH_METHOD_KEYS.includes(row.method);
  const cashIn = sum((row) => row.direction === 'in' && isCashRow(row));
  const cashOut = sum((row) => row.direction === 'out' && isCashRow(row));
  return {
    from,
    to,
    openingBalance: fixed(openingBalance),
    // From the whole range, not the page's last running balance.
    closingBalance: fixed(openingBalance + totalIn - totalOut),
    totals: {
      collections: fixed(typeTotal('collection', 'in')),
      commission: fixed(typeTotal('commission_receipt', 'in')),
      expenses: fixed(typeTotal('expense', 'out')),
      purchases: fixed(typeTotal('purchase', 'out')),
      supplierPayments: fixed(typeTotal('supplier_payment', 'out')),
      manualIn: fixed(typeTotal('manual', 'in')),
      manualOut: fixed(typeTotal('manual', 'out')),
      capitalIn: fixed(typeTotal('capital_in', 'in')),
      capitalOut: fixed(typeTotal('capital_out', 'out')),
      transferIn: fixed(0),
      transferOut: fixed(0),
      in: fixed(totalIn),
      out: fixed(totalOut),
      net: fixed(totalIn - totalOut),
      cashIn: fixed(cashIn),
      cashOut: fixed(cashOut),
      cashNet: fixed(cashIn - cashOut),
    },
    byMethod,
    days,
  };
}
const customerRef = (c) => ({ id: c.id, code: c.code, nameEn: c.nameEn, nameBn: c.nameBn });
const addMoney = (a, b) => (Math.round(Number(a) * 100) + Math.round(Number(b) * 100)) / 100;
const fixed = (n) => n.toFixed(2);
/** Bags on a delivery. Module scope: both the dashboard and the reports below use it. */
const deliveryQty = (d) => d.items.reduce((a, i) => a + Number(i.quantity), 0);

/** Every supplier over a window, from the active documents (as jesan-api's `supplierPosition`). */
function supplierPosition(from, to) {
  const rows = suppliers.map((s) => {
    const row = { s, opening: Number(s.openingBalance), purchased: 0, atPurchase: 0, later: 0 };
    for (const pu of purchases) {
      if (pu.status !== 'active' || pu.supplierId !== s.id || pu.purchaseDate > to) continue;
      const total = Number(sumMoneyStr(pu.items.map((i) => lineTotal(i.quantity, i.unitPrice))));
      const paid = pu.paidAmount === undefined ? total : Number(pu.paidAmount);
      if (pu.purchaseDate < from) row.opening += total - paid;
      else {
        row.purchased += total;
        row.atPurchase += paid;
      }
    }
    for (const sp of supplierPayments) {
      if (sp.status !== 'active' || sp.supplier.id !== s.id || sp.paymentDate > to) continue;
      if (sp.paymentDate < from) row.opening -= Number(sp.amount);
      else row.later += Number(sp.amount);
    }
    return { ...row, closing: row.opening + row.purchased - row.atPurchase - row.later };
  });
  const sum = (pick) => fixed(rows.reduce((a, r) => a + pick(r), 0));
  return {
    totals: {
      dueAtStart: sum((r) => Math.max(r.opening, 0)),
      advanceAtStart: sum((r) => Math.max(-r.opening, 0)),
      opening: sum((r) => r.opening),
      purchased: sum((r) => r.purchased),
      paidAtPurchase: sum((r) => r.atPurchase),
      paidLater: sum((r) => r.later),
      paid: sum((r) => r.atPurchase + r.later),
      closing: sum((r) => r.closing),
      dueAtEnd: sum((r) => Math.max(r.closing, 0)),
      dueCount: rows.filter((r) => r.closing > 0).length,
      advanceAtEnd: sum((r) => Math.max(-r.closing, 0)),
      advanceCount: rows.filter((r) => r.closing < 0).length,
    },
    items: rows
      .filter((r) => r.opening || r.purchased || r.atPurchase || r.later || r.closing)
      .sort((a, b) => b.closing - a.closing)
      .map((r) => ({
        supplier: supplierRef(r.s),
        opening: fixed(r.opening),
        purchased: fixed(r.purchased),
        paid: fixed(r.atPurchase + r.later),
        closing: fixed(r.closing),
      })),
  };
}

/** The customer's balance and counters, always recomputed from the active documents. */
function refreshCustomer(customer) {
  const delivered = deliveries
    .filter((d) => d.status === 'active' && d.customerId === customer.id)
    .flatMap((d) => d.items.map((i) => lineTotal(i.quantity, i.unitPrice)));
  const collected = collections
    .filter((c) => c.status === 'active' && c.customerId === customer.id)
    .map((c) => c.amount);
  customer.deliveredAmount = sumMoneyStr(delivered);
  customer.collectedAmount = sumMoneyStr(collected);
  customer.currentBalance = fixed(
    addMoney(
      addMoney(customer.openingBalance, customer.deliveredAmount),
      -customer.collectedAmount,
    ),
  );
  customer.pendingDeliveryQuantity = qtyString(
    orders
      .filter((o) => o.status === 'active' && o.customerId === customer.id)
      .reduce(
        (a, o) =>
          a + o.items.reduce((b, i) => b + (Number(i.quantity) - Number(i.deliveredQuantity)), 0),
        0,
      ),
  );
}

function ledgerAdd(customer, kind, amount, source, reason, user) {
  ledger.unshift({
    id: `le${ledger.length + 1}`,
    customerId: customer.id,
    kind,
    amount,
    entryDate: today(),
    source,
    reason: reason ?? null,
    createdBy: { id: user.id, name: user.name },
    createdAt: new Date().toISOString(),
  });
  refreshCustomer(customer);
}

const orderStatusOf = (o) => {
  const delivered = o.items.reduce((a, i) => a + Number(i.deliveredQuantity), 0);
  const total = o.items.reduce((a, i) => a + Number(i.quantity), 0);
  return delivered === 0 ? 'pending' : delivered < total ? 'partial' : 'delivered';
};

function orderSummaryView(o, perms) {
  const customer = customers.find((c) => c.id === o.customerId);
  const out = {
    id: o.id,
    code: o.code,
    customer: customerRef(customer),
    orderDate: o.orderDate,
    deliveryWindow: o.deliveryWindow,
    deliverBy: o.deliverBy,
    totalQuantity: qtyString(o.items.reduce((a, i) => a + Number(i.quantity), 0)),
    deliveredQuantity: qtyString(o.items.reduce((a, i) => a + Number(i.deliveredQuantity), 0)),
    remainingQuantity: qtyString(
      o.items.reduce((a, i) => a + Number(i.quantity) - Number(i.deliveredQuantity), 0),
    ),
    totalAmount: sumMoneyStr(o.items.map((i) => lineTotal(i.quantity, i.unitPrice))),
    status: o.status,
    deliveryStatus: o.status === 'void' ? 'pending' : orderStatusOf(o),
    ...salePlaceView(o),
    createdBy: o.createdBy,
    createdAt: o.createdAt,
  };
  void perms;
  return out;
}

function orderView(o, perms) {
  return {
    ...orderSummaryView(o, perms),
    note: o.note,
    version: o.version,
    items: o.items.map((i) => ({
      id: i.id,
      product: productRef(products.find((p) => p.id === i.productId)),
      quantity: i.quantity,
      deliveredQuantity: i.deliveredQuantity,
      remainingQuantity: qtyString(Number(i.quantity) - Number(i.deliveredQuantity)),
      unitPrice: i.unitPrice,
      lineTotal: lineTotal(i.quantity, i.unitPrice),
    })),
    deliveries: deliveries
      .filter((d) => d.orderId === o.id)
      .map((d) => ({
        id: d.id,
        code: d.code,
        deliveryDate: d.deliveryDate,
        totalQuantity: qtyString(d.items.reduce((a, i) => a + Number(i.quantity), 0)),
        totalAmount: sumMoneyStr(d.items.map((i) => lineTotal(i.quantity, i.unitPrice))),
        status: d.status,
      })),
    voidedAt: o.voidedAt,
    voidReason: o.voidReason,
    voidedBy: o.voidedBy,
    updatedAt: o.updatedAt,
  };
}

function deliveryView(d, perms, full) {
  const order = orders.find((o) => o.id === d.orderId);
  const customer = customers.find((c) => c.id === d.customerId);
  const out = {
    id: d.id,
    code: d.code,
    order: { id: order.id, code: order.code },
    customer: customerRef(customer),
    deliveryDate: d.deliveryDate,
    transportReference: d.transportReference,
    totalQuantity: qtyString(d.items.reduce((a, i) => a + Number(i.quantity), 0)),
    totalAmount: sumMoneyStr(d.items.map((i) => lineTotal(i.quantity, i.unitPrice))),
    status: d.status,
    ...salePlaceView(d),
    createdBy: d.createdBy,
    createdAt: d.createdAt,
  };
  // The fare taken at the door: only for someone who may see collections.
  if (perms.includes('collection.view'))
    out.freightCollected = fixed(
      collections
        .filter((c) => c.deliveryId === d.id && c.status === 'active')
        .reduce((a, c) => a + Number(c.freightAmount ?? 0), 0),
    );
  // The flag is money-sensitive: only for someone who may see the due.
  if (perms.includes('customer.due.view')) out.creditLimitExceeded = d.creditLimitExceeded;
  if (!full) return out;
  return {
    ...out,
    note: d.note,
    version: d.version,
    items: d.items.map((i) => ({
      id: i.id,
      orderItemId: i.orderItemId,
      product: productRef(products.find((p) => p.id === i.productId)),
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: lineTotal(i.quantity, i.unitPrice),
    })),
    voidedAt: d.voidedAt,
    voidReason: d.voidReason,
    voidedBy: d.voidedBy,
    updatedAt: d.updatedAt,
  };
}

function collectionView(c) {
  const customer = customers.find((x) => x.id === c.customerId);
  const order = c.orderId ? orders.find((o) => o.id === c.orderId) : null;
  return {
    id: c.id,
    code: c.code,
    customer: customerRef(customer),
    order: order ? { id: order.id, code: order.code } : null,
    collectionDate: c.collectionDate,
    method: c.method,
    amount: c.amount,
    freightAmount: c.freightAmount ?? '0.00',
    delivery: c.deliveryId
      ? { id: c.deliveryId, code: deliveries.find((d) => d.id === c.deliveryId)?.code }
      : null,
    reference: c.reference,
    note: c.note,
    status: c.status,
    version: c.version,
    ...salePlaceView(c),
    createdBy: c.createdBy,
    createdAt: c.createdAt,
    voidedAt: c.voidedAt,
    voidReason: c.voidReason,
    voidedBy: c.voidedBy,
    updatedAt: c.updatedAt,
  };
}

/** Void a delivery: stock back up, the order's delivered count down, a reversing ledger line. */
function voidDelivery(d, reason, user) {
  const customer = customers.find((c) => c.id === d.customerId);
  const order = orders.find((o) => o.id === d.orderId);
  for (const i of d.items) {
    moveStock(
      products.find((p) => p.id === i.productId),
      Number(i.quantity),
      'delivery_void',
      { type: 'delivery', id: d.id, code: d.code },
      reason,
      user,
    );
    const line = order.items.find((x) => x.id === i.orderItemId);
    line.deliveredQuantity = qtyString(Number(line.deliveredQuantity) - Number(i.quantity));
  }
  d.status = 'void';
  d.voidedAt = new Date().toISOString();
  d.voidReason = reason;
  d.voidedBy = { id: user.id, name: user.name };
  d.updatedAt = d.voidedAt;
  order.updatedAt = d.voidedAt;
  ledgerAdd(
    customer,
    'delivery_void',
    fixed(-Number(sumMoneyStr(d.items.map((i) => lineTotal(i.quantity, i.unitPrice))))),
    { type: 'delivery', id: d.id, code: d.code },
    reason,
    user,
  );
}

function voidCollection(c, reason, user) {
  const customer = customers.find((x) => x.id === c.customerId);
  c.status = 'void';
  c.voidedAt = new Date().toISOString();
  c.voidReason = reason;
  c.voidedBy = { id: user.id, name: user.name };
  c.updatedAt = c.voidedAt;
  ledgerAdd(
    customer,
    'collection_void',
    c.amount,
    { type: 'collection', id: c.id, code: c.code },
    reason,
    user,
  );
}

function voidOrder(o, reason, user) {
  if (deliveries.some((d) => d.orderId === o.id && d.status === 'active')) return 'DELIVERY_EXISTS';
  o.status = 'void';
  o.voidedAt = new Date().toISOString();
  o.voidReason = reason;
  o.voidedBy = { id: user.id, name: user.name };
  o.updatedAt = o.voidedAt;
  // Money already collected stays as the customer's advance (step-5b decision 3).
  refreshCustomer(customers.find((c) => c.id === o.customerId));
  return null;
}
for (const c of customers) refreshCustomer(c);

/** Someone with an account in another business only (for "add existing user"). */
const OUTSIDER = {
  id: 'u4',
  name: 'Example Accountant',
  email: 'accountant@example.com',
  phone: '+8801700000004',
  isActive: true,
};
/** Members of example-cement as GET users shows them (platform owners are not listed). */
const members = [
  { id: 'u2', name: 'Example Manager', email: 'manager@example.com', phone: null, role: 'manager' },
  {
    id: 'u3',
    name: 'Example Salesman',
    email: 'salesman@example.com',
    phone: null,
    role: 'salesman',
  },
].map((m) => ({ ...m, isActive: true, isPlatformOwner: false, lastLoginAt: null }));
const normalizePhone = (v) => {
  const c = String(v)
    .replace(/[\s\-().]/g, '')
    .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 2534));
  const cand = /^01\d{9}$/.test(c) ? `+880${c.slice(1)}` : /^8801\d{9}$/.test(c) ? `+${c}` : c;
  return /^\+[1-9]\d{7,14}$/.test(cand) ? cand : null;
};
const hide = (perms, row, fields, perm) => {
  if (perms.includes(perm)) return row;
  const copy = { ...row };
  for (const f of fields) delete copy[f];
  return copy;
};
const pageOf = (items, page) => ({
  items: items.slice((page - 1) * 10, page * 10),
  page,
  pageSize: 10,
  total: items.length,
});
/** The last one added first, or by name for the lists of a form (docs/API.md: `sort`). */
const sorted = (list, sort) =>
  sort === 'name'
    ? [...list].sort((a, b) => (a.nameEn ?? a.name).localeCompare(b.nameEn ?? b.name))
    : [...list].reverse();
const match = (q, ...values) =>
  !q || values.some((v) => v && String(v).toLowerCase().includes(q.toLowerCase()));

http
  .createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const url = new URL(req.url, 'http://x');
      const path = url.pathname.replace(/^\/api\/v1/, '');
      const body = raw ? JSON.parse(raw) : {};
      const cookies = cookiesOf(req);
      if (req.method !== 'GET' && req.headers.origin && !ORIGINS.includes(req.headers.origin))
        return err(res, 403, 'Origin not allowed', 'ORIGIN_NOT_ALLOWED');
      currentDelay =
        delay.ms > 0 && (!delay.paths || delay.paths.some((p) => path.startsWith(p)))
          ? delay.ms
          : 0;
      if (path === '/health') return send(res, 200, { status: 'ok' });
      if (path === '/__test/delay' && req.method === 'POST') {
        delay = {
          ms: Math.min(Math.max(Number(body.ms) || 0, 0), MAX_DELAY_MS),
          paths: Array.isArray(body.paths) && body.paths.length > 0 ? body.paths : null,
        };
        currentDelay = 0; // answer the control call itself at once
        return send(res, 200, delay);
      }
      if (path === '/__test/print-limit' && req.method === 'POST') {
        printLimit = Math.max(Number(body.limit) || PRINT_LIMIT, 0);
        return send(res, 200, { limit: printLimit });
      }
      if (path === '/auth/login') {
        const u =
          USERS[
            String(body.identifier ?? '')
              .trim()
              .toLowerCase()
          ];
        if (!u || u.password !== body.password)
          return err(res, 401, 'Invalid credentials', 'INVALID_CREDENTIALS');
        issue(res, u.user.email);
        return send(res, 200, { user: u.user });
      }
      if (path === '/auth/refresh') {
        const email = refresh.get(cookies.jesan_rt);
        if (!email) return err(res, 401, 'Unauthorized');
        refresh.delete(cookies.jesan_rt);
        issue(res, email);
        return send(res, 200, { status: 'ok' });
      }
      if (path === '/auth/logout') {
        res.setHeader('Set-Cookie', [
          'jesan_at=; Max-Age=0; Path=/',
          'jesan_rt=; Max-Age=0; Path=/api/v1/auth',
        ]);
        res.writeHead(204);
        return res.end();
      }
      const email = access.get(cookies.jesan_at);
      if (!email) return err(res, 401, 'Unauthorized');
      const me = USERS[email];
      if (path === '/auth/me') return send(res, 200, { user: me.user, businesses: me.businesses });

      if (path === '/admin/reset-database' && req.method === 'POST') {
        // Development reset (docs/API.md §14-ঘ): owner only, password + RESET.
        if (!me.user.isPlatformOwner)
          return err(res, 403, 'Only the platform owner', 'DATABASE_RESET_FORBIDDEN');
        if (me.password !== body.password)
          return err(res, 400, 'Password is incorrect', 'PASSWORD_INVALID', 'password');
        if (body.confirmText !== 'RESET')
          return err(res, 400, 'Bad text', 'CONFIRM_TEXT_INVALID', 'confirmText');
        return send(res, 200, {
          truncatedCount: 33,
          truncatedTables: [],
          preservedTables: [],
        });
      }

      if (path === '/admin/backup') {
        // Full backup (docs/API.md §14-গ২): owner only; a tiny stand-in for the ZIP.
        if (!me.user.isPlatformOwner) return err(res, 403, 'Owner only', 'BACKUP_FORBIDDEN');
        if (req.method === 'GET') return send(res, 200, { lastBackupAt, computers: [] });
        if (me.password !== body.password)
          return err(res, 400, 'Password is incorrect', 'PASSWORD_INVALID', 'password');
        lastBackupAt = new Date().toISOString();
        res.writeHead(200, {
          'Content-Type': 'application/zip',
          'Content-Disposition': 'attachment; filename="business-backup-2026-12-24.zip"',
        });
        return res.end(`PK ${body.language}`);
      }

      const m = path.match(/^\/b\/([^/]+)\/(.+)$/);
      if (!m || m[1] !== 'example-cement') return err(res, 403, 'Access denied');
      const perms = me.businesses[0].permissions;
      const need = (p) => (perms.includes(p) ? true : (err(res, 403, 'Access denied'), false));
      /** Whose sale (as jesan-api's saleSr): a salesman's own; else the one named; else `fallback`. */
      const saleSr = (requested, fallback) => {
        if (me.businesses[0].role.key === 'salesman') {
          if (requested && requested !== me.user.id) {
            err(res, 400, 'Not your own', 'SR_ID_NOT_ALLOWED', 'srId');
            return undefined;
          }
          return me.user.id;
        }
        if (requested) {
          if (!salesmenOfBusiness.some((u) => u.id === requested)) {
            err(res, 400, 'Not an active salesman', 'SR_NOT_FOUND_OR_INACTIVE', 'srId');
            return undefined;
          }
          return requested;
        }
        return fallback;
      };
      const rest = m[2];
      const page = Number(url.searchParams.get('page') ?? 1);
      const active = url.searchParams.get('active') ?? 'true';
      const activeOk = (r) => active === 'all' || r.isActive === (active === 'true');
      const search = url.searchParams.get('search') ?? '';

      const sort = url.searchParams.get('sort') ?? 'newest';

      // ---- Bank and mobile accounts ----
      const accountBalance = (a) => ({
        id: a.id,
        channel: a.channel,
        bankName: a.bankName,
        branchName: a.branchName,
        accountName: a.accountName,
        numberLast4: a.numberLast4,
        accountType: a.accountType,
        isActive: a.isActive,
        balance: '0.00',
        overdraftLimit: a.overdraftLimit,
        available: a.overdraftLimit,
      });
      if (rest === 'payment-accounts' && req.method === 'GET') {
        const manage = perms.includes('payment.account.manage');
        return send(res, 200, {
          items: sorted(paymentAccounts).map(({ accountNumber, overdraftLimit, ...a }) =>
            manage ? { ...a, accountNumber, overdraftLimit } : a,
          ),
          channels: ['bank', 'bkash', 'nagad'],
        });
      }
      if (rest === 'payment-accounts' && req.method === 'POST') {
        if (!need('payment.account.manage')) return;
        if (body.channel === 'bank' && !body.accountType)
          return err(res, 400, 'Choose the type', 'ACCOUNT_TYPE_REQUIRED', 'accountType');
        const account = {
          id: `pa${paymentAccounts.length + 1}`,
          channel: body.channel,
          bankName: body.bankName ?? null,
          branchName: body.branchName ?? null,
          accountType: body.accountType ?? null,
          overdraftLimit: body.overdraftLimit ? Number(body.overdraftLimit).toFixed(2) : null,
          accountName: body.accountName,
          accountNumber: body.accountNumber,
          numberLast4: String(body.accountNumber).slice(-4),
          note: body.note ?? null,
          isActive: true,
          version: 1,
          createdAt: new Date().toISOString(),
        };
        paymentAccounts.push(account);
        return send(res, 201, account);
      }
      const accountPatch = rest.match(/^payment-accounts\/([^/]+)$/);
      if (accountPatch && req.method === 'PATCH') {
        if (!need('payment.account.manage')) return;
        const account = paymentAccounts.find((a) => a.id === accountPatch[1]);
        if (!account) return err(res, 404, 'Not found');
        const { reason, ...patch } = body;
        if (('overdraftLimit' in patch || 'accountNumber' in patch) && !reason)
          return err(res, 400, 'Say why', 'REASON_REQUIRED', 'reason');
        if (patch.overdraftLimit) patch.overdraftLimit = Number(patch.overdraftLimit).toFixed(2);
        Object.assign(account, patch, { version: account.version + 1 });
        account.numberLast4 = String(account.accountNumber).slice(-4);
        return send(res, 200, account);
      }
      if (rest === 'payment-accounts/balances' && req.method === 'GET') {
        if (!need('cashbook.view')) return;
        return send(res, 200, {
          accounts: sorted(paymentAccounts).map(accountBalance),
          others: [{ method: 'cash', balance: '0.00', unassigned: false }],
          total: '0.00',
        });
      }
      const statement = rest.match(/^payment-accounts\/([^/]+)\/statement$/);
      if (statement && req.method === 'GET') {
        if (!need('cashbook.view')) return;
        const account = paymentAccounts.find((a) => a.id === statement[1]);
        if (!account) return err(res, 404, 'Not found');
        return send(res, 200, {
          account: accountBalance(account),
          from: url.searchParams.get('from') ?? today().slice(0, 7) + '-01',
          to: url.searchParams.get('to') ?? today(),
          openingBalance: '0.00',
          totalIn: '0.00',
          totalOut: '0.00',
          closingBalance: '0.00',
          items: [],
          page: 1,
          pageSize: 10,
          total: 0,
        });
      }
      if (rest === 'product-units')
        return (
          need('product.view') &&
          send(res, 200, {
            defaultUnitKey: 'bag',
            items: [{ key: 'bag', nameEn: 'Bag', nameBn: 'বস্তা', decimals: 0 }],
          })
        );
      if (rest === 'product-categories' && req.method === 'GET')
        return (
          need('product.view') &&
          send(res, 200, { items: sorted(categories.filter(activeOk), sort) })
        );
      if (rest === 'products' && req.method === 'GET') {
        if (!need('product.view')) return;
        const cat = url.searchParams.get('categoryId');
        const list = sorted(
          products.filter(
            (p) =>
              activeOk(p) &&
              (!cat || p.category.id === cat) &&
              match(search, p.nameEn, p.nameBn, p.code),
          ),
          sort,
        );
        return send(res, 200, {
          ...pageOf(list, page),
          items: pageOf(list, page).items.map((p) =>
            hide(perms, p, COST_FIELDS, 'product.cost.view'),
          ),
        });
      }
      if (rest === 'products' && req.method === 'POST') {
        if (!need('product.manage')) return;
        if ('defaultSalePrice' in body)
          return invalid(res, [
            {
              field: 'defaultSalePrice',
              code: 'DEFAULT_SALE_PRICE_NOT_ALLOWED',
              message: 'property defaultSalePrice should not exist',
            },
          ]);
        for (const [field, code] of [
          ['purchasePrice', 'PURCHASE_PRICE_NOT_ALLOWED'],
          ['lastPurchasePrice', 'LAST_PURCHASE_PRICE_NOT_ALLOWED'],
        ])
          if (field in body) return err(res, 400, `${field} cannot be set`, code, field);
        const cat = categories.find((c) => c.id === body.categoryId && c.isActive);
        if (!cat)
          return err(
            res,
            400,
            'Category not found or inactive',
            'CATEGORY_NOT_FOUND_OR_INACTIVE',
            'categoryId',
          );
        const name = String(body.nameEn ?? '').trim();
        if (products.some((p) => p.nameEn.toLowerCase() === name.toLowerCase()))
          return err(
            res,
            409,
            'A product with this name already exists',
            'NAME_EN_DUPLICATE',
            'nameEn',
          );
        const n = products.length + 1;
        const p = {
          id: `p${n}`,
          code: `P-${String(n).padStart(4, '0')}`,
          category: { id: cat.id, nameEn: cat.nameEn, nameBn: cat.nameBn },
          nameEn: name,
          nameBn: body.nameBn,
          unitKey: body.unitKey ?? 'bag',
          lastPurchasePrice: null,
          lastPurchasedAt: null,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        };
        products.push(p);
        return send(res, 201, hide(perms, p, COST_FIELDS, 'product.cost.view'));
      }
      // ---- Purchases ----
      if (rest === 'purchases' && req.method === 'POST') {
        if (!need('purchase.create') || !need('product.cost.view')) return;
        const key = req.headers['idempotency-key'];
        const seen = key && purchaseIdempotency.get(`${email}:${key}`);
        if (seen) return send(res, 200, purchaseView(seen, perms));
        const items = Array.isArray(body.items) ? body.items : [];
        if (items.length < 1 || items.length > 50)
          return err(res, 400, 'items must contain 1 to 50 lines', 'ITEMS_INVALID', 'items');
        const date = body.purchaseDate ?? today();
        if (date > today())
          return err(
            res,
            400,
            'Purchase date is in the future',
            'PURCHASE_DATE_IN_FUTURE',
            'purchaseDate',
          );
        const seenIds = new Set();
        for (const [n, line] of items.entries()) {
          if (seenIds.has(line.productId))
            return err(res, 400, 'Duplicate product', 'PRODUCT_DUPLICATE', `items.${n}.productId`);
          seenIds.add(line.productId);
          const prod = products.find((x) => x.id === line.productId && x.isActive);
          if (!prod)
            return err(
              res,
              400,
              'Product not found or inactive',
              'PRODUCT_NOT_FOUND_OR_INACTIVE',
              `items.${n}.productId`,
            );
          if (!/^[1-9]\d*$/.test(String(line.quantity)))
            return err(
              res,
              400,
              'Quantity is not valid',
              'QUANTITY_INVALID',
              `items.${n}.quantity`,
            );
          if (!/^\d{1,12}(\.0{1,2})?$/.test(String(line.unitPrice)))
            return invalid(res, [
              { field: `items.${n}.unitPrice`, code: 'UNIT_PRICE_INVALID', message: 'x' },
            ]);
        }
        const supplier = suppliers.find(
          (x) => x.id === (body.supplierId ?? suppliers.find((y) => y.isPrincipal).id),
        );
        if (!supplier?.isActive)
          return err(
            res,
            400,
            'Supplier not found or inactive',
            'SUPPLIER_NOT_FOUND_OR_INACTIVE',
            'supplierId',
          );
        // Only the unpaid part is new due; a purchase paid in full is never stopped.
        const total = items.reduce((a, l) => a + Number(l.quantity) * Number(l.unitPrice), 0);
        const dueAdded = body.paidAmount === undefined ? 0 : total - Number(body.paidAmount);
        const dueAfter = Number(supplier.currentBalance) + dueAdded;
        if (dueAdded > 0 && supplier.creditLimit != null && dueAfter > Number(supplier.creditLimit))
          return send(res, 409, {
            statusCode: 409,
            message: 'x',
            code: 'SUPPLIER_DUE_TOO_LARGE',
            ...(perms.includes('supplier.due.view')
              ? {
                  details: {
                    creditLimit: money(supplier.creditLimit),
                    currentBalance: money(supplier.currentBalance),
                    balanceAfter: money(dueAfter),
                  },
                }
              : {}),
          });
        const n = purchases.length + 1;
        const nowIso = new Date().toISOString();
        const pu = {
          id: `pu${n}`,
          code: `PUR-${String(n).padStart(4, '0')}`,
          purchaseDate: date,
          supplierId: supplier.id,
          status: 'active',
          paymentMethod: body.paymentMethod || 'cash',
          paidAmount: body.paidAmount !== undefined ? money(body.paidAmount) : undefined,
          supplierReference: body.supplierReference ?? null,
          note: body.note ?? null,
          version: 1,
          createdBy: { id: me.user.id, name: me.user.name },
          createdAt: nowIso,
          updatedAt: nowIso,
          voidedAt: null,
          voidReason: null,
          voidedBy: null,
          items: items.map((line, i) => ({
            id: `it${n}-${i + 1}`,
            productId: line.productId,
            quantity: String(line.quantity),
            unitPrice: money(line.unitPrice),
          })),
        };
        purchases.unshift(pu);
        for (const i of pu.items) {
          moveStock(
            products.find((x) => x.id === i.productId),
            Number(i.quantity),
            'purchase',
            { type: 'purchase', id: pu.id, code: pu.code },
            null,
            me.user,
          );
          recomputeLast(i.productId);
        }
        if (key) purchaseIdempotency.set(`${email}:${key}`, pu);
        return send(res, 201, purchaseView(pu, perms));
      }
      if (rest === 'purchases/summary/windows' && req.method === 'GET') {
        if (!need('purchase.view')) return;
        const now = today();
        const year = Number(now.slice(0, 4)) - (Number(now.slice(5, 7)) >= 7 ? 0 : 1);
        const since = (from) => {
          const lines = purchases
            .filter(
              (pu) => pu.status === 'active' && pu.purchaseDate >= from && pu.purchaseDate <= now,
            )
            .flatMap((pu) => pu.items);
          return {
            totalQuantity: qtyString(lines.reduce((a, i) => a + Number(i.quantity), 0)),
            ...(perms.includes('product.cost.view')
              ? { totalAmount: sumMoneyStr(lines.map((i) => lineTotal(i.quantity, i.unitPrice))) }
              : {}),
          };
        };
        return send(res, 200, {
          today: since(now),
          thisMonth: since(`${now.slice(0, 7)}-01`),
          thisFiscalYear: since(`${year}-07-01`),
          total: since('2000-01-01'),
        });
      }
      if (rest === 'purchases' && req.method === 'GET') {
        if (!need('purchase.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const list = purchases.filter(
          (pu) =>
            (!f.from || pu.purchaseDate >= f.from) &&
            (!f.to || pu.purchaseDate <= f.to) &&
            (!f.supplierId || pu.supplierId === f.supplierId) &&
            (!f.status || pu.status === f.status) &&
            (!f.productId || pu.items.some((i) => i.productId === f.productId)),
        );
        const pg = pageOf(list, page);
        return send(res, 200, { ...pg, items: pg.items.map((pu) => purchaseSummary(pu, perms)) });
      }
      let pm = rest.match(/^purchases\/([^/]+)(\/void)?$/);
      if (pm) {
        const pu = purchases.find((x) => x.id === pm[1]);
        if (!need('purchase.view')) return;
        if (!pu) return err(res, 404, 'Purchase not found', 'PURCHASE_NOT_FOUND');
        if (req.method === 'GET' && !pm[2]) return send(res, 200, purchaseView(pu, perms));
        if (req.method === 'POST' && pm[2]) {
          if (!need('purchase.void')) return;
          if (pu.status === 'void') return err(res, 409, 'Already void', 'PURCHASE_ALREADY_VOID');
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
          const short = voidPurchase(pu, body.reason.trim(), me.user);
          if (short)
            return send(res, 409, {
              statusCode: 409,
              message: 'Not enough stock',
              code: 'STOCK_INSUFFICIENT',
              details: short,
            });
          return send(res, 200, purchaseView(pu, perms));
        }
        if (req.method === 'PATCH') {
          if (pu.status === 'void') return err(res, 409, 'Already void', 'PURCHASE_ALREADY_VOID');
          const sensitive = 'purchaseDate' in body || Array.isArray(body.items);
          if (sensitive && !need('purchase.edit')) return;
          if (!sensitive && !need('purchase.create')) return;
          if (sensitive && (!body.reason || body.reason.trim().length < 3))
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
          for (const change of body.items ?? []) {
            const item = pu.items.find((i) => i.id === change.id);
            if (change.quantity !== undefined) {
              const delta = Number(change.quantity) - Number(item.quantity);
              const short = moveStock(
                products.find((x) => x.id === item.productId),
                delta,
                'purchase_edit',
                { type: 'purchase', id: pu.id, code: pu.code },
                body.reason,
                me.user,
              );
              if (short)
                return send(res, 409, {
                  statusCode: 409,
                  message: 'Not enough stock',
                  code: 'STOCK_INSUFFICIENT',
                  field: `items.${item.id}.quantity`,
                  errors: [
                    {
                      field: `items.${item.id}.quantity`,
                      code: 'STOCK_INSUFFICIENT',
                      message: 'x',
                    },
                  ],
                  details: short,
                });
              item.quantity = String(change.quantity);
            }
            if (change.unitPrice !== undefined) item.unitPrice = money(change.unitPrice);
          }
          for (const k of ['purchaseDate', 'note', 'supplierReference'])
            if (k in body) pu[k] = body[k];
          pu.version += 1;
          pu.updatedAt = new Date().toISOString();
          for (const i of pu.items) recomputeLast(i.productId);
          return send(res, 200, purchaseView(pu, perms));
        }
      }
      // ---- Commission: amount received + reason (docs/API.md §10, Akij, owner-only) ----
      if (rest === 'commission-entries' && req.method === 'GET') {
        if (!need('commission.view')) return;
        const list = [...commissionEntries].sort((a, b) =>
          a.receivedDate < b.receivedDate ? 1 : -1,
        );
        const pg = pageOf(list, page);
        return send(res, 200, { ...pg, items: pg.items.map(commissionEntryView) });
      }
      if (rest === 'commission-entries' && req.method === 'POST') {
        if (!need('commission.manage')) return;
        const key = req.headers['idempotency-key'];
        const seen = key && commissionIdempotency.get(`${email}:${key}`);
        if (seen) return send(res, 200, commissionEntryView(seen));
        if (!(Number(body.amount) > 0))
          return err(res, 400, 'Amount too small', 'AMOUNT_TOO_SMALL', 'amount');
        if (body.receivedDate > today())
          return err(
            res,
            400,
            'receivedDate in the future',
            'COMMISSION_DATE_IN_FUTURE',
            'receivedDate',
          );
        if (!String(body.note ?? '').trim())
          return invalid(res, [
            { field: 'note', code: 'VALIDATION_FAILED', message: 'note is required' },
          ]);
        const e = {
          id: `ce${commissionEntries.length + 1}`,
          code: `COM-${String(commissionEntries.length + 1).padStart(4, '0')}`,
          amount: money(body.amount),
          receivedDate: body.receivedDate,
          note: String(body.note).trim(),
          createdAt: new Date().toISOString(),
        };
        commissionEntries.push(e);
        if (key) commissionIdempotency.set(`${email}:${key}`, e);
        return send(res, 201, commissionEntryView(e));
      }
      let ceIdMatch = rest.match(/^commission-entries\/([^/]+)$/);
      if (ceIdMatch) {
        if (!need('commission.view')) return;
        const e = commissionEntries.find((x) => x.id === ceIdMatch[1]);
        if (!e) return err(res, 404, 'Entry not found', 'COMMISSION_ENTRY_NOT_FOUND');
        if (req.method === 'GET') return send(res, 200, commissionEntryView(e));
        if (req.method === 'PATCH') {
          if (!need('commission.manage')) return;
          if (body.amount !== undefined && !(Number(body.amount) > 0))
            return err(res, 400, 'Amount too small', 'AMOUNT_TOO_SMALL', 'amount');
          if (body.receivedDate !== undefined && body.receivedDate > today())
            return err(
              res,
              400,
              'receivedDate in the future',
              'COMMISSION_DATE_IN_FUTURE',
              'receivedDate',
            );
          if (body.amount !== undefined) e.amount = money(body.amount);
          if (body.receivedDate !== undefined) e.receivedDate = body.receivedDate;
          if (body.note !== undefined) e.note = String(body.note).trim();
          return send(res, 200, commissionEntryView(e));
        }
      }
      // ---- Dashboard aggregates (docs/API.md §14-ক): same rows as the other mock routes ----
      const dashMonthRange = (f) => {
        const monthStart = today().slice(0, 7) + '-01';
        return { from: f.from ?? monthStart, to: f.to ?? today() };
      };
      const dashMoney = (items) => sumMoneyStr(items);
      const dashPurchaseAmount = (p) =>
        dashMoney(p.items.map((i) => lineTotal(i.quantity, i.unitPrice)));
      const dashPurchaseQty = (p) => p.items.reduce((a, i) => a + Number(i.quantity), 0);
      const dashDeliveryAmount = (d) =>
        dashMoney(d.items.map((i) => lineTotal(i.quantity, i.unitPrice)));
      const dashDeliveryQty = (d) => d.items.reduce((a, i) => a + Number(i.quantity), 0);
      // GET dashboard/overview: every part is what the endpoint of the same name answers, so the
      // mock asks itself (same cookie) instead of keeping a second copy of the figures.
      if (rest === 'dashboard/overview' && req.method === 'GET') {
        if (!need('report.view')) return;
        const q = Object.fromEntries(url.searchParams);
        const pull = async (suffix) => {
          const answer = await fetch(
            `http://localhost:${PORT}/api/v1/b/example-cement/dashboard/${suffix}`,
            { headers: { cookie: req.headers.cookie ?? '' } },
          );
          return answer.ok ? answer.json() : undefined;
        };
        const span = (a, b) => `from=${q[a]}&to=${q[b]}`;
        const years = [Number(q.fiscalYear), Number(q.fiscalYear) - 1];
        const delayNow = currentDelay;
        currentDelay = 0;
        // `part=core` leaves the finance summaries out, `part=finance` is only them.
        const core = q.part !== 'finance';
        const heavy = q.part !== 'core';
        Promise.all([
          Promise.all(
            [
              ['dayFrom', 'dayTo'],
              ['monthFrom', 'monthTo'],
              ['fiscalFrom', 'fiscalTo'],
            ].map(([a, b]) => (core ? pull(`kpis?${span(a, b)}`) : undefined)),
          ),
          Promise.all(
            [
              ['dayFrom', 'dayTo'],
              ['monthFrom', 'monthTo'],
              ['prevFrom', 'prevTo'],
              ['fiscalFrom', 'fiscalTo'],
            ].map(([a, b]) => (heavy ? pull(`finance-summary?${span(a, b)}`) : undefined)),
          ),
          Promise.all(
            years.map((y) => (core ? pull(`monthly-series?fiscalYear=${y}`) : undefined)),
          ),
          core ? pull('settings') : undefined,
          core && perms.includes('commission.view')
            ? Promise.all(years.map((y) => pull(`commission-series?fiscalYear=${y}`)))
            : undefined,
          core && perms.includes('cashbook.view')
            ? pull(`cashbook?${span('monthFrom', 'monthTo')}`)
            : undefined,
        ]).then(([kpis, finance, monthly, settings, commission, cashbook]) => {
          currentDelay = delayNow;
          send(res, 200, {
            ...(core ? { kpis: { day: kpis[0], month: kpis[1], fiscal: kpis[2] } } : {}),
            ...(heavy
              ? {
                  finance: {
                    day: finance[0],
                    month: finance[1],
                    previous: finance[2],
                    fiscal: finance[3],
                  },
                }
              : {}),
            ...(core
              ? { monthlySeries: { thisFiscalYear: monthly[0], lastFiscalYear: monthly[1] } }
              : {}),
            ...(core ? { settings } : {}),
            ...(commission
              ? {
                  commissionSeries: {
                    thisFiscalYear: commission[0],
                    lastFiscalYear: commission[1],
                  },
                }
              : {}),
            ...(cashbook ? { cashbook } : {}),
          });
        });
        return;
      }
      if (rest === 'dashboard/cashbook' && req.method === 'GET') {
        if (!need('cashbook.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const { from, to } = dashMonthRange(f);
        const rows = [
          ...collections
            .filter((c) => c.status === 'active')
            .map((c) => ({
              type: 'collection',
              method: c.method,
              dir: 'in',
              amount: c.amount,
              date: c.collectionDate,
            })),
          ...expenses
            .filter((e) => e.status === 'active')
            .map((e) => ({
              type: 'expense',
              method: e.method,
              dir: 'out',
              amount: e.amount,
              date: e.expenseDate,
            })),
          ...purchases
            .filter((p) => p.status === 'active')
            .map((p) => ({
              type: 'purchase',
              method: 'cash',
              dir: 'out',
              amount: dashPurchaseAmount(p),
              date: p.purchaseDate,
            })),
        ];
        const cashMethods = new Set(['cash']);
        const bucket = () => ({ opening: 0, collectionsIn: 0, in: 0, out: 0 });
        const buckets = { cash: bucket(), bank: bucket() };
        for (const row of rows) {
          const b = buckets[cashMethods.has(row.method) ? 'cash' : 'bank'];
          const amt = Number(row.amount);
          if (row.date < from) {
            b.opening += row.dir === 'in' ? amt : -amt;
          } else if (row.date <= to) {
            if (row.dir === 'in') {
              b.in += amt;
              if (row.type === 'collection') b.collectionsIn += amt;
            } else {
              b.out += amt;
            }
          }
        }
        const view = (b) => ({
          opening: b.opening.toFixed(2),
          collectionsIn: b.collectionsIn.toFixed(2),
          in: b.in.toFixed(2),
          out: b.out.toFixed(2),
          closing: (b.opening + b.in - b.out).toFixed(2),
        });
        const cash = view(buckets.cash);
        const bank = view(buckets.bank);
        const zero = view(bucket());
        return send(res, 200, {
          from,
          to,
          cash,
          bank,
          unassigned: zero,
          availableCashAndBank: (Number(cash.closing) + Number(bank.closing)).toFixed(2),
        });
      }
      if (rest === 'dashboard/finance-summary' && req.method === 'GET') {
        if (!need('report.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const { from, to } = dashMonthRange(f);
        const inRange = (date) => date >= from && date <= to;
        const salesTotal = deliveries
          .filter((d) => d.status === 'active' && inRange(d.deliveryDate))
          .reduce((a, d) => a + Number(dashDeliveryAmount(d)), 0);
        const collectionTotal = collections
          .filter((c) => c.status === 'active' && inRange(c.collectionDate))
          .reduce((a, c) => a + Number(c.amount), 0);
        const expenseTotal = expenses
          .filter((e) => e.status === 'active' && inRange(e.expenseDate))
          .reduce((a, e) => a + Number(e.amount), 0);
        const purchaseTotal = purchases
          .filter((p) => p.status === 'active' && inRange(p.purchaseDate))
          .reduce((a, p) => a + Number(dashPurchaseAmount(p)), 0);
        const commissionTotal = commissionEntries
          .filter((r) => inRange(r.receivedDate))
          .reduce((a, r) => a + Number(r.amount), 0);
        const due = customers
          .filter((c) => c.isActive !== false && Number(c.currentBalance ?? 0) > 0)
          .reduce((a, c) => a + Number(c.currentBalance ?? 0), 0);
        // Half the delivered value stands in for cost here; the real figure is
        // the FIFO cost frozen on each delivery line (docs/API.md).
        const cogs = salesTotal * 0.5;
        const body = {
          from,
          to,
          sales: fixed(salesTotal),
          collection: fixed(collectionTotal),
          customerDue: fixed(due),
          expenses: fixed(expenseTotal),
        };
        if (perms.includes('customer.due.view')) {
          body.customerCreditLimit = fixed(
            customers
              .filter((c) => c.isActive !== false && c.creditLimit != null)
              .reduce((a, c) => a + Number(c.creditLimit), 0),
          );
        }
        if (perms.includes('supplier.due.view')) {
          body.supplierCreditLimit = fixed(
            suppliers
              .filter((s) => s.isActive !== false && s.creditLimit != null)
              .reduce((a, s) => a + Number(s.creditLimit), 0),
          );
        }
        if (perms.includes('commission.view')) {
          body.commissionReceived = fixed(commissionTotal);
        }
        if (perms.includes('profit.view')) {
          body.totalPurchase = fixed(purchaseTotal);
          body.currentStockQuantity = qtyString(
            products.reduce((a, p) => a + Number(stockOf.get(p.id) ?? 0), 0),
          );
          body.currentStockValue = fixed(cogs);
          body.cogs = fixed(cogs);
          body.grossProfit = fixed(salesTotal - cogs);
          const netProfit = salesTotal - cogs - expenseTotal + commissionTotal;
          body.netProfit = fixed(netProfit);
          // Profit to cash: three differences that account for the whole gap (docs/API.md).
          const creditSales = salesTotal - collectionTotal;
          const stockBuildUp = purchaseTotal - cogs;
          const manualNet = 0;
          const financingNet = financingNetOf(from, to);
          body.cashFlowNet = fixed(
            netProfit - creditSales - stockBuildUp - manualNet + financingNet,
          );
          body.bridge = {
            creditSales: fixed(creditSales),
            stockBuildUp: fixed(stockBuildUp),
            manualNet: fixed(manualNet),
            financingNet: fixed(financingNet),
          };
          body.uncostedQuantityDelivered = '0.000';
          body.uncostedQuantityOnHand = '0.000';
          body.uncostedDeliveryLines = 0;
          body.productsWithUnknownCostStock = 0;
          body.costComplete = true;
        }
        return send(res, 200, body);
      }
      if (rest === 'dashboard/kpis' && req.method === 'GET') {
        if (!need('report.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const windowOf = ({ from, to }) => {
          const inRange = (date) => date >= from && date <= to;
          const active = deliveries.filter((d) => d.status === 'active' && inRange(d.deliveryDate));
          const out = {
            from,
            to,
            collection: fixed(
              collections
                .filter((c) => c.status === 'active' && inRange(c.collectionDate))
                .reduce((a, c) => a + Number(c.amount), 0),
            ),
            sales: fixed(active.reduce((a, d) => a + Number(dashDeliveryAmount(d)), 0)),
            salesQuantity: qtyString(active.reduce((a, d) => a + deliveryQty(d), 0)),
          };
          if (perms.includes('purchase.view')) {
            out.purchaseQuantity = qtyString(
              purchases
                .filter((pu) => pu.status === 'active' && inRange(pu.purchaseDate))
                .reduce((a, pu) => a + pu.items.reduce((s2, i) => s2 + Number(i.quantity), 0), 0),
            );
          }
          return out;
        };
        const current = windowOf(dashMonthRange(f));
        return send(res, 200, { current });
      }
      // `?fiscalYear=` (July to June) or `?year=` (January to December), never both (docs/API.md).
      const yearWindowOf = () => {
        const fy = url.searchParams.get('fiscalYear');
        if (fy !== null && url.searchParams.get('year') !== null) {
          err(
            res,
            400,
            'Give year or fiscalYear, not both',
            'FISCAL_YEAR_NOT_ALLOWED',
            'fiscalYear',
          );
          return null;
        }
        if (fy !== null) {
          const y = Number(fy);
          const monthKeys = Array.from({ length: 12 }, (_, i) => {
            const m = ((i + 6) % 12) + 1;
            return `${m >= 7 ? y : y + 1}-${String(m).padStart(2, '0')}`;
          });
          return { fields: { fiscalYear: y }, monthKeys, from: `${y}-07-01`, to: `${y + 1}-06-30` };
        }
        const y = Number(url.searchParams.get('year') ?? new Date().getFullYear());
        const monthKeys = Array.from(
          { length: 12 },
          (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`,
        );
        return { fields: { year: y }, monthKeys, from: `${y}-01-01`, to: `${y}-12-31` };
      };
      if (rest === 'dashboard/monthly-series' && req.method === 'GET') {
        if (!need('report.view')) return;
        const span = yearWindowOf();
        if (!span) return;
        const showCost = perms.includes('product.cost.view');
        const months = span.monthKeys.map((month) => {
          const inMonth = (date) => String(date).startsWith(month);
          const collection = collections
            .filter((c) => c.status === 'active' && inMonth(c.collectionDate))
            .reduce((a, c) => a + Number(c.amount), 0);
          const dl = deliveries.filter((d) => d.status === 'active' && inMonth(d.deliveryDate));
          const pu = purchases.filter((p) => p.status === 'active' && inMonth(p.purchaseDate));
          const row = {
            month,
            collection: collection.toFixed(2),
            sales: dl.reduce((a, d) => a + Number(dashDeliveryAmount(d)), 0).toFixed(2),
            salesQuantity: dl.reduce((a, d) => a + dashDeliveryQty(d), 0).toFixed(3),
            purchaseQuantity: pu.reduce((a, p) => a + dashPurchaseQty(p), 0).toFixed(3),
          };
          if (showCost) {
            row.purchaseAmount = pu
              .reduce((a, p) => a + Number(dashPurchaseAmount(p)), 0)
              .toFixed(2);
          }
          return row;
        });
        return send(res, 200, { ...span.fields, months });
      }
      if (rest === 'dashboard/commission-series' && req.method === 'GET') {
        if (!need('commission.view')) return;
        const span = yearWindowOf();
        if (!span) return;
        const months = span.monthKeys.map((month) => {
          const received = commissionEntries
            .filter((r) => String(r.receivedDate).startsWith(month))
            .reduce((a, r) => a + Number(r.amount), 0);
          return { month, received: received.toFixed(2) };
        });
        const lifetimeReceived = commissionEntries.reduce((a, r) => a + Number(r.amount), 0);
        return send(res, 200, {
          ...span.fields,
          months,
          yearReceived: months.reduce((a, m) => a + Number(m.received), 0).toFixed(2),
          lifetimeReceived: lifetimeReceived.toFixed(2),
        });
      }
      if (rest === 'commission-summary' && req.method === 'GET') {
        if (!need('commission.view')) return;
        const span = yearWindowOf();
        if (!span) return;
        const yearEntries = commissionEntries.filter(
          (r) => r.receivedDate >= span.from && r.receivedDate <= span.to,
        );
        return send(res, 200, {
          ...span.fields,
          totalReceived: sumMoneyStr(yearEntries.map((r) => r.amount)),
          entryCount: yearEntries.length,
        });
      }
      if (rest === 'settings/letterhead' && req.method === 'GET') {
        return send(res, 200, letterhead);
      }
      if (rest === 'settings/letterhead' && req.method === 'PUT') {
        if (!need('settings.manage')) return;
        const next = { phones: [] };
        for (const field of LETTERHEAD_LINES) {
          const value = body?.[field];
          if (value !== undefined && value !== null && typeof value !== 'string') {
            return err(res, 400, `${field} must be a string`, 'VALIDATION_FAILED', field);
          }
          const text = typeof value === 'string' ? value.trim() : '';
          const max = field.startsWith('address') ? 200 : 160;
          if (text.length > max) {
            return err(res, 400, `${field} is too long`, 'VALIDATION_FAILED', field);
          }
          next[field] = text === '' ? null : text;
        }
        const phones = Array.isArray(body?.phones) ? body.phones : [];
        if (phones.length > 5) {
          return err(res, 400, 'phones must hold at most 5 numbers', 'VALIDATION_FAILED', 'phones');
        }
        next.phones = phones
          .map((phone) => (typeof phone === 'string' ? phone.trim() : ''))
          .filter((phone) => phone !== '');
        letterhead = next;
        return send(res, 200, letterhead);
      }
      if (rest === 'dashboard/settings' && req.method === 'GET') {
        if (!need('report.view')) return;
        return send(res, 200, { monthlyPurchaseTargetBags: dashboardTarget });
      }
      if (rest === 'dashboard/settings' && req.method === 'PUT') {
        if (!need('dashboard.settings.manage')) return;
        const value = body?.monthlyPurchaseTargetBags;
        if (value !== null) {
          if (
            typeof value !== 'number' ||
            !Number.isInteger(value) ||
            value < 1 ||
            value > 9_999_999
          ) {
            return err(
              res,
              400,
              'monthlyPurchaseTargetBags must be a whole number of bags between 1 and 9,999,999',
              'VALIDATION_FAILED',
              'monthlyPurchaseTargetBags',
            );
          }
        }
        dashboardTarget = value;
        return send(res, 200, { monthlyPurchaseTargetBags: dashboardTarget });
      }
      if (rest === 'purchase-counters' && req.method === 'GET') {
        if (!need('commission.view')) return;
        const year = String(url.searchParams.get('year') ?? new Date().getFullYear());
        const months = Array.from({ length: 12 }, (_, i) => {
          const month = `${year}-${String(i + 1).padStart(2, '0')}`;
          const quantity = purchases
            .filter((pu) => pu.status !== 'void' && pu.purchaseDate.startsWith(month))
            .flatMap((pu) => pu.items.map((item) => Number(item.quantity)))
            .reduce((sum, qty) => sum + qty, 0);
          return { month, quantity: String(quantity) };
        });
        return send(res, 200, { year: Number(year), months });
      }
      // ---- Orders, deliveries and collections (docs/API.md §11) ----
      if (rest === 'collection-methods' && req.method === 'GET')
        return need('collection.create') && send(res, 200, { items: COLLECTION_METHODS });
      if (rest === 'orders' && req.method === 'POST') {
        if (!need('sale.create')) return;
        const key = req.headers['idempotency-key'];
        const seen = key && salesIdempotency.get(`${email}:${key}`);
        if (seen) return send(res, 200, orderView(seen, perms));
        const customer = customers.find((c) => c.id === body.customerId && c.isActive);
        if (!customer)
          return err(
            res,
            400,
            'Customer not found or inactive',
            'CUSTOMER_NOT_FOUND_OR_INACTIVE',
            'customerId',
          );
        if (!['today', 'two_days', 'one_week'].includes(body.deliveryWindow))
          return err(
            res,
            400,
            'Unknown delivery window',
            'DELIVERY_WINDOW_INVALID',
            'deliveryWindow',
          );
        const items = Array.isArray(body.items) ? body.items : [];
        if (items.length < 1 || items.length > 50)
          return err(res, 400, 'items must contain 1 to 50 lines', 'ITEMS_INVALID', 'items');
        const date = body.orderDate ?? today();
        if (date > today())
          return err(res, 400, 'Order date is in the future', 'ORDER_DATE_IN_FUTURE', 'orderDate');
        if (body.deliverBy && body.deliverBy < date)
          return err(
            res,
            400,
            'Promised date is before the order',
            'DELIVER_BY_INVALID',
            'deliverBy',
          );
        const seenIds = new Set();
        for (const [n, line] of items.entries()) {
          if (seenIds.has(line.productId))
            return err(res, 400, 'Duplicate product', 'PRODUCT_DUPLICATE', `items.${n}.productId`);
          seenIds.add(line.productId);
          const product = products.find((x) => x.id === line.productId && x.isActive);
          if (!product)
            return err(
              res,
              400,
              'Product not found or inactive',
              'PRODUCT_NOT_FOUND_OR_INACTIVE',
              `items.${n}.productId`,
            );
          if (!/^[1-9]\d*$/.test(String(line.quantity)))
            return err(
              res,
              400,
              'Quantity is not valid',
              'QUANTITY_INVALID',
              `items.${n}.quantity`,
            );
          if (!/^\d{1,12}(\.0{1,2})?$/.test(String(line.unitPrice)))
            return invalid(res, [
              { field: `items.${n}.unitPrice`, code: 'UNIT_PRICE_INVALID', message: 'x' },
            ]);
        }
        const n = orders.length + 1;
        const orderPlace = salePlace(customer);
        const orderSr = saleSr(body.srId, orderPlace.srId);
        if (orderSr === undefined) return;
        const nowIso = new Date().toISOString();
        const o = {
          id: `o${n}`,
          ...orderPlace,
          srId: orderSr,
          code: `ORD-${String(n).padStart(4, '0')}`,
          customerId: customer.id,
          orderDate: date,
          deliveryWindow: body.deliveryWindow,
          deliverBy: body.deliverBy ?? null,
          note: body.note ?? null,
          status: 'active',
          version: 1,
          createdBy: { id: me.user.id, name: me.user.name },
          createdAt: nowIso,
          updatedAt: nowIso,
          voidedAt: null,
          voidReason: null,
          voidedBy: null,
          items: items.map((line, i) => ({
            id: `oi${n}-${i + 1}`,
            productId: line.productId,
            quantity: String(line.quantity),
            deliveredQuantity: '0',
            unitPrice: money(line.unitPrice),
          })),
        };
        orders.unshift(o);
        refreshCustomer(customer);
        if (key) salesIdempotency.set(`${email}:${key}`, o);
        return send(res, 201, orderView(o, perms));
      }
      if (rest === 'orders' && req.method === 'GET') {
        if (!perms.includes('sale.view.all') && !perms.includes('sale.view.own'))
          return err(res, 403, 'Access denied');
        const f = Object.fromEntries(url.searchParams);
        const mine = !perms.includes('sale.view.all');
        const list = orders.filter((o) => {
          const status = o.status === 'void' ? 'void' : orderStatusOf(o);
          return (
            (!mine || o.createdBy.id === me.user.id || o.srId === me.user.id) &&
            (!f.customerId || o.customerId === f.customerId) &&
            salePlaceMatch(o, f) &&
            (!f.from || o.orderDate >= f.from) &&
            (!f.to || o.orderDate <= f.to) &&
            (!f.status ||
              (f.status === 'open'
                ? o.status === 'active' && status !== 'delivered'
                : f.status === status))
          );
        });
        const pg = pageOf(list, page);
        return send(res, 200, {
          ...pg,
          items: pg.items.map((o) => orderSummaryView(o, perms)),
        });
      }
      if (rest === 'orders/summary' && req.method === 'GET') {
        if (!perms.includes('sale.view.all') && !perms.includes('sale.view.own'))
          return err(res, 403, 'Access denied');
        const now = today();
        const year = Number(now.slice(0, 4)) - (Number(now.slice(5, 7)) >= 7 ? 0 : 1);
        const starts = {
          today: now,
          thisMonth: `${now.slice(0, 7)}-01`,
          thisFiscalYear: `${year}-07-01`,
        };
        const counts = (dates) => ({
          total: dates.length,
          thisMonth: dates.filter((d) => d >= starts.thisMonth && d <= now).length,
          thisFiscalYear: dates.filter((d) => d >= starts.thisFiscalYear && d <= now).length,
        });
        const salesSince = (from) => {
          const lines = deliveries
            .filter((d) => d.status === 'active' && d.deliveryDate >= from && d.deliveryDate <= now)
            .flatMap((d) => d.items);
          return {
            totalAmount: sumMoneyStr(lines.map((i) => lineTotal(i.quantity, i.unitPrice))),
            totalQuantity: qtyString(lines.reduce((a, i) => a + Number(i.quantity), 0)),
          };
        };
        const mine = !perms.includes('sale.view.all');
        return send(res, 200, {
          orders: counts(
            orders.filter((o) => !mine || o.createdBy.id === me.user.id).map((o) => o.orderDate),
          ),
          ...(perms.includes('delivery.view')
            ? { deliveries: counts(deliveries.map((d) => d.deliveryDate)) }
            : {}),
          ...(perms.includes('report.view')
            ? {
                sales: {
                  today: salesSince(starts.today),
                  thisMonth: salesSince(starts.thisMonth),
                  thisFiscalYear: salesSince(starts.thisFiscalYear),
                  total: salesSince('2000-01-01'),
                },
              }
            : {}),
        });
      }
      let om = rest.match(/^orders\/([^/]+)(\/void)?$/);
      if (om) {
        const o = orders.find((x) => x.id === om[1]);
        if (!perms.includes('sale.view.all') && !perms.includes('sale.view.own'))
          return err(res, 403, 'Access denied');
        const mine = !perms.includes('sale.view.all');
        if (!o || (mine && o.createdBy.id !== me.user.id))
          return err(res, 404, 'Order not found', 'ORDER_NOT_FOUND');
        if (req.method === 'GET' && !om[2]) return send(res, 200, orderView(o, perms));
        if (req.method === 'POST' && om[2]) {
          if (!need('sale.void')) return;
          if (o.status === 'void') return err(res, 409, 'Already void', 'ORDER_ALREADY_VOID');
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
          const blocked = voidOrder(o, body.reason.trim(), me.user);
          if (blocked) return err(res, 409, 'Active deliveries exist', blocked);
          return send(res, 200, orderView(o, perms));
        }
        if (req.method === 'PATCH') {
          if (!need('sale.edit')) return;
          if (o.status === 'void') return err(res, 409, 'Already void', 'ORDER_ALREADY_VOID');
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
          for (const change of body.items ?? []) {
            const line = o.items.find((i) => i.id === change.id);
            if (!line)
              return err(
                res,
                400,
                'Line not found',
                'ORDER_ITEM_NOT_FOUND',
                `items.${change.id}.quantity`,
              );
            if (change.quantity !== undefined) {
              if (Number(change.quantity) < Number(line.deliveredQuantity))
                return err(
                  res,
                  400,
                  'Below what is delivered',
                  'ORDER_QUANTITY_TOO_SMALL',
                  `items.${line.id}.quantity`,
                );
              line.quantity = String(change.quantity);
            }
            if (change.unitPrice !== undefined) line.unitPrice = money(change.unitPrice);
          }
          for (const k of ['orderDate', 'deliveryWindow', 'deliverBy', 'note'])
            if (k in body) o[k] = body[k];
          o.version += 1;
          o.updatedAt = new Date().toISOString();
          refreshCustomer(customers.find((c) => c.id === o.customerId));
          return send(res, 200, orderView(o, perms));
        }
      }
      if (rest === 'deliveries' && req.method === 'POST') {
        if (!need('delivery.create')) return;
        const key = req.headers['idempotency-key'];
        const seen = key && salesIdempotency.get(`${email}:${key}`);
        if (seen) return send(res, 200, deliveryView(seen, perms, true));
        const o = orders.find((x) => x.id === body.orderId);
        if (!o) return err(res, 404, 'Order not found', 'ORDER_NOT_FOUND', 'orderId');
        if (o.status === 'void') return err(res, 409, 'Order is void', 'ORDER_ALREADY_VOID');
        const customer = customers.find((c) => c.id === o.customerId);
        const date = body.deliveryDate ?? today();
        if (date > today())
          return err(res, 400, 'In the future', 'DELIVERY_DATE_IN_FUTURE', 'deliveryDate');
        if (date < o.orderDate)
          return err(res, 400, 'Before the order', 'DELIVERY_DATE_INVALID', 'deliveryDate');
        const items = Array.isArray(body.items) ? body.items : [];
        if (items.length < 1)
          return err(res, 400, 'items must contain 1 line at least', 'ITEMS_INVALID', 'items');
        const seenLines = new Set();
        for (const [n, line] of items.entries()) {
          const orderItem = o.items.find((i) => i.id === line.orderItemId);
          if (!orderItem)
            return err(
              res,
              400,
              'Not this order',
              'ORDER_ITEM_NOT_FOUND',
              `items.${n}.orderItemId`,
            );
          if (seenLines.has(line.orderItemId))
            return err(res, 400, 'Twice', 'ORDER_ITEM_DUPLICATE', `items.${n}.orderItemId`);
          seenLines.add(line.orderItemId);
          if (!/^[1-9]\d*$/.test(String(line.quantity)))
            return err(
              res,
              400,
              'Quantity is not valid',
              'QUANTITY_INVALID',
              `items.${n}.quantity`,
            );
          const remaining = Number(orderItem.quantity) - Number(orderItem.deliveredQuantity);
          if (Number(line.quantity) > remaining)
            return send(res, 400, {
              statusCode: 400,
              message: 'More than is left to deliver on this order line',
              code: 'DELIVERY_QUANTITY_TOO_LARGE',
              field: `items.${n}.quantity`,
              errors: [
                { field: `items.${n}.quantity`, code: 'DELIVERY_QUANTITY_TOO_LARGE', message: 'x' },
              ],
              details: { remaining: qtyString(remaining) },
            });
          const available = stockOf.get(orderItem.productId) ?? 0;
          if (Number(line.quantity) > available)
            return send(res, 409, {
              statusCode: 409,
              message: 'Not enough stock',
              code: 'STOCK_INSUFFICIENT',
              field: `items.${n}.quantity`,
              errors: [{ field: `items.${n}.quantity`, code: 'STOCK_INSUFFICIENT', message: 'x' }],
              details: {
                productId: orderItem.productId,
                available: qtyString(available),
                required: String(line.quantity),
              },
            });
        }
        const lines = items.map((line, i) => {
          const orderItem = o.items.find((x) => x.id === line.orderItemId);
          return {
            id: `di${deliveries.length + 1}-${i + 1}`,
            orderItemId: orderItem.id,
            productId: orderItem.productId,
            quantity: String(line.quantity),
            unitPrice: orderItem.unitPrice,
          };
        });
        const amount = sumMoneyStr(lines.map((i) => lineTotal(i.quantity, i.unitPrice)));
        const fare = body.freightAmount ? String(body.freightAmount) : null;
        if (fare) {
          if (!perms.includes('collection.create'))
            return err(res, 403, 'Not allowed', 'FREIGHT_AMOUNT_FORBIDDEN', 'freightAmount');
          if (!/^\d{1,12}(\.\d{1,2})?$/.test(fare) || Number(fare) <= 0)
            return err(res, 400, 'Amount is too small', 'AMOUNT_TOO_SMALL', 'freightAmount');
          if (!COLLECTION_METHODS.includes(body.freightMethod ?? 'cash'))
            return err(res, 400, 'Unknown method', 'COLLECTION_METHOD_UNKNOWN', 'freightMethod');
        }
        const balanceAfter = fixed(addMoney(customer.currentBalance, amount));
        const overLimit =
          customer.creditLimit !== null && Number(balanceAfter) > Number(customer.creditLimit);
        if (
          overLimit &&
          CREDIT_LIMIT_MODE === 'block' &&
          !perms.includes('delivery.credit.override')
        )
          return send(res, 409, {
            statusCode: 409,
            message: 'Credit limit exceeded',
            code: 'CREDIT_LIMIT_EXCEEDED',
            field: 'items',
            errors: [{ field: 'items', code: 'CREDIT_LIMIT_EXCEEDED', message: 'x' }],
            details: { creditLimit: customer.creditLimit, balanceAfter },
          });
        const n = deliveries.length + 1;
        const nowIso = new Date().toISOString();
        const d = {
          id: `d${n}`,
          code: `DEL-${String(n).padStart(4, '0')}`,
          orderId: o.id,
          customerId: customer.id,
          srId: o.srId ?? null,
          areaId: o.areaId ?? null,
          territoryId: o.territoryId ?? null,
          deliveryDate: date,
          transportReference: body.transportReference ?? null,
          note: body.note ?? null,
          status: 'active',
          creditLimitExceeded: overLimit,
          version: 1,
          createdBy: { id: me.user.id, name: me.user.name },
          createdAt: nowIso,
          updatedAt: nowIso,
          voidedAt: null,
          voidReason: null,
          voidedBy: null,
          items: lines,
        };
        deliveries.unshift(d);
        for (const i of d.items) {
          moveStock(
            products.find((p) => p.id === i.productId),
            -Number(i.quantity),
            'delivery',
            { type: 'delivery', id: d.id, code: d.code },
            null,
            me.user,
          );
          const line = o.items.find((x) => x.id === i.orderItemId);
          line.deliveredQuantity = qtyString(Number(line.deliveredQuantity) + Number(i.quantity));
        }
        o.updatedAt = nowIso;
        ledgerAdd(
          customer,
          'delivery',
          amount,
          { type: 'delivery', id: d.id, code: d.code },
          null,
          me.user,
        );
        if (fare) {
          const cn = collections.length + 1;
          const col = {
            id: `col${cn}`,
            code: `COL-${String(cn).padStart(4, '0')}`,
            customerId: customer.id,
            orderId: o.id,
            deliveryId: d.id,
            srId: me.businesses[0].role.key === 'salesman' ? me.user.id : (o.srId ?? null),
            areaId: o.areaId ?? null,
            territoryId: o.territoryId ?? null,
            collectionDate: date,
            method: body.freightMethod ?? 'cash',
            amount: money(fare),
            freightAmount: money(fare),
            reference: null,
            note: null,
            status: 'active',
            version: 1,
            createdBy: { id: me.user.id, name: me.user.name },
            createdAt: nowIso,
            updatedAt: nowIso,
            voidedAt: null,
            voidReason: null,
            voidedBy: null,
          };
          collections.unshift(col);
          ledgerAdd(
            customer,
            'collection',
            fixed(-Number(col.amount)),
            { type: 'collection', id: col.id, code: col.code },
            null,
            me.user,
          );
        }
        if (key) salesIdempotency.set(`${email}:${key}`, d);
        return send(res, 201, deliveryView(d, perms, true));
      }
      if (rest === 'deliveries' && req.method === 'GET') {
        if (!need('delivery.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const list = deliveries.filter(
          (d) =>
            (!f.orderId || d.orderId === f.orderId) &&
            (!f.customerId || d.customerId === f.customerId) &&
            salePlaceMatch(d, f) &&
            (!f.status || d.status === f.status) &&
            (!f.from || d.deliveryDate >= f.from) &&
            (!f.to || d.deliveryDate <= f.to),
        );
        const pg = pageOf(list, page);
        return send(res, 200, { ...pg, items: pg.items.map((d) => deliveryView(d, perms, false)) });
      }
      let dm = rest.match(/^deliveries\/([^/]+)(\/void)?$/);
      if (dm) {
        if (!need('delivery.view')) return;
        const d = deliveries.find((x) => x.id === dm[1]);
        if (!d) return err(res, 404, 'Delivery not found', 'DELIVERY_NOT_FOUND');
        if (req.method === 'GET' && !dm[2]) return send(res, 200, deliveryView(d, perms, true));
        if (req.method === 'POST' && dm[2]) {
          if (!need('delivery.void')) return;
          if (d.status === 'void') return err(res, 409, 'Already void', 'DELIVERY_ALREADY_VOID');
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
          voidDelivery(d, body.reason.trim(), me.user);
          return send(res, 200, deliveryView(d, perms, true));
        }
        if (req.method === 'PATCH') {
          if (!need('delivery.edit')) return;
          if (d.status === 'void') return err(res, 409, 'Already void', 'DELIVERY_ALREADY_VOID');
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
          const o = orders.find((x) => x.id === d.orderId);
          const customer = customers.find((c) => c.id === d.customerId);
          const before = sumMoneyStr(d.items.map((i) => lineTotal(i.quantity, i.unitPrice)));
          for (const change of body.items ?? []) {
            const line = d.items.find((i) => i.id === change.id);
            if (!line) continue;
            const delta = Number(change.quantity) - Number(line.quantity);
            const orderLine = o.items.find((x) => x.id === line.orderItemId);
            const remaining =
              Number(orderLine.quantity) - Number(orderLine.deliveredQuantity) - delta;
            if (remaining < 0)
              return send(res, 400, {
                statusCode: 400,
                message: 'More than is left',
                code: 'DELIVERY_QUANTITY_TOO_LARGE',
                field: `items.${line.id}.quantity`,
                errors: [
                  {
                    field: `items.${line.id}.quantity`,
                    code: 'DELIVERY_QUANTITY_TOO_LARGE',
                    message: 'x',
                  },
                ],
                details: {
                  remaining: qtyString(
                    Number(orderLine.quantity) - Number(orderLine.deliveredQuantity),
                  ),
                },
              });
            const short = moveStock(
              products.find((p) => p.id === line.productId),
              -delta,
              'delivery_edit',
              { type: 'delivery', id: d.id, code: d.code },
              body.reason,
              me.user,
            );
            if (short)
              return send(res, 409, {
                statusCode: 409,
                message: 'Not enough stock',
                code: 'STOCK_INSUFFICIENT',
                field: `items.${line.id}.quantity`,
                errors: [
                  { field: `items.${line.id}.quantity`, code: 'STOCK_INSUFFICIENT', message: 'x' },
                ],
                details: short,
              });
            line.quantity = String(change.quantity);
            orderLine.deliveredQuantity = qtyString(Number(orderLine.deliveredQuantity) + delta);
          }
          for (const k of ['deliveryDate', 'transportReference', 'note'])
            if (k in body) d[k] = body[k];
          d.version += 1;
          d.updatedAt = new Date().toISOString();
          const after = sumMoneyStr(d.items.map((i) => lineTotal(i.quantity, i.unitPrice)));
          if (after !== before)
            ledgerAdd(
              customer,
              'delivery_edit',
              fixed(addMoney(after, -before)),
              { type: 'delivery', id: d.id, code: d.code },
              body.reason,
              me.user,
            );
          else refreshCustomer(customer);
          return send(res, 200, deliveryView(d, perms, true));
        }
      }
      if (rest === 'collections' && req.method === 'POST') {
        if (!need('collection.create')) return;
        const key = req.headers['idempotency-key'];
        const seen = key && salesIdempotency.get(`${email}:${key}`);
        if (seen) return send(res, 200, collectionView(seen));
        // An inactive customer may still pay off an older order (step-5b decision 8).
        const customer = customers.find((c) => c.id === body.customerId);
        if (!customer)
          return err(res, 404, 'Customer not found', 'CUSTOMER_NOT_FOUND', 'customerId');
        if (!COLLECTION_METHODS.includes(body.method))
          return err(res, 400, 'Unknown method', 'COLLECTION_METHOD_UNKNOWN', 'method');
        if (!/^\d{1,12}(\.0{1,2})?$/.test(String(body.amount ?? '')) || Number(body.amount) <= 0)
          return err(res, 400, 'Amount is too small', 'AMOUNT_TOO_SMALL', 'amount');
        const date = body.collectionDate ?? today();
        if (date > today())
          return err(res, 400, 'In the future', 'COLLECTION_DATE_IN_FUTURE', 'collectionDate');
        let forOrder = null;
        if (body.orderId) {
          forOrder = orders.find((x) => x.id === body.orderId && x.customerId === customer.id);
          if (!forOrder) return err(res, 404, 'Order not found', 'ORDER_NOT_FOUND', 'orderId');
        }
        const paidPlace = salePlace(customer);
        const paidSr = saleSr(body.srId, forOrder?.srId ?? paidPlace.srId);
        if (paidSr === undefined) return;
        const n = collections.length + 1;
        const nowIso = new Date().toISOString();
        const c = {
          id: `col${n}`,
          code: `COL-${String(n).padStart(4, '0')}`,
          customerId: customer.id,
          orderId: body.orderId ?? null,
          ...paidPlace,
          srId: paidSr,
          collectionDate: date,
          method: body.method,
          amount: money(body.amount),
          reference: body.reference ?? null,
          note: body.note ?? null,
          status: 'active',
          version: 1,
          createdBy: { id: me.user.id, name: me.user.name },
          createdAt: nowIso,
          updatedAt: nowIso,
          voidedAt: null,
          voidReason: null,
          voidedBy: null,
        };
        collections.unshift(c);
        ledgerAdd(
          customer,
          'collection',
          fixed(-Number(c.amount)),
          { type: 'collection', id: c.id, code: c.code },
          null,
          me.user,
        );
        if (key) salesIdempotency.set(`${email}:${key}`, c);
        return send(res, 201, collectionView(c));
      }
      if (rest === 'collections/summary' && req.method === 'GET') {
        if (!need('report.view')) return;
        const now = today();
        const year = Number(now.slice(0, 4)) - (Number(now.slice(5, 7)) >= 7 ? 0 : 1);
        const since = (from) => {
          const active = collections.filter(
            (c) => c.status === 'active' && c.collectionDate >= from && c.collectionDate <= now,
          );
          return {
            totalAmount: sumMoneyStr(active.map((c) => c.amount)),
            totalFreightAmount: sumMoneyStr(active.map((c) => c.freightAmount ?? '0.00')),
          };
        };
        return send(res, 200, {
          today: since(now),
          thisMonth: since(`${now.slice(0, 7)}-01`),
          thisFiscalYear: since(`${year}-07-01`),
          total: since('2000-01-01'),
        });
      }
      if (rest === 'collections' && req.method === 'GET') {
        if (!need('collection.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const list = collections.filter(
          (c) =>
            (!f.customerId || c.customerId === f.customerId) &&
            (!f.orderId || c.orderId === f.orderId) &&
            salePlaceMatch(c, f) &&
            (!f.method || c.method === f.method) &&
            (!f.status || c.status === f.status) &&
            (!f.from || c.collectionDate >= f.from) &&
            (!f.to || c.collectionDate <= f.to),
        );
        const pg = pageOf(list, page);
        const mayDue = perms.includes('customer.view') && perms.includes('customer.due.view');
        return send(res, 200, {
          ...pg,
          items: pg.items.map((c) => {
            const view = collectionView(c);
            if (!mayDue) return view;
            const { currentBalance } = customers.find((x) => x.id === c.customerId);
            return { ...view, customer: { ...view.customer, currentBalance } };
          }),
        });
      }
      let cm = rest.match(/^collections\/([^/]+)(\/void)?$/);
      if (cm) {
        if (!need('collection.view')) return;
        const c = collections.find((x) => x.id === cm[1]);
        if (!c) return err(res, 404, 'Collection not found', 'COLLECTION_NOT_FOUND');
        if (req.method === 'GET' && !cm[2]) return send(res, 200, collectionView(c));
        if (req.method === 'POST' && cm[2]) {
          if (!need('collection.void')) return;
          if (c.status === 'void') return err(res, 409, 'Already void', 'COLLECTION_ALREADY_VOID');
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
          voidCollection(c, body.reason.trim(), me.user);
          return send(res, 200, collectionView(c));
        }
        if (req.method === 'PATCH') {
          if (!need('collection.edit')) return;
          if (c.status === 'void') return err(res, 409, 'Already void', 'COLLECTION_ALREADY_VOID');
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
          const customer = customers.find((x) => x.id === c.customerId);
          const before = c.amount;
          for (const k of ['collectionDate', 'method', 'reference', 'note'])
            if (k in body) c[k] = body[k];
          if (body.amount !== undefined) c.amount = money(body.amount);
          c.version += 1;
          c.updatedAt = new Date().toISOString();
          if (c.amount !== before)
            ledgerAdd(
              customer,
              'collection_edit',
              fixed(-addMoney(c.amount, -before)),
              { type: 'collection', id: c.id, code: c.code },
              body.reason,
              me.user,
            );
          else refreshCustomer(customer);
          return send(res, 200, collectionView(c));
        }
      }
      // ---- Employees, designations and pay (docs/API.md §১৪-ছ) ----
      if (rest === 'employee-designations' && req.method === 'GET') {
        if (!need('employee.view')) return;
        const activeQ = url.searchParams.get('active') ?? 'true';
        const ok = (d) => activeQ === 'all' || d.isActive === (activeQ === 'true');
        return send(res, 200, {
          items: sorted(designations.filter(ok), sort).map(designationView),
        });
      }
      if (rest === 'employee-designations' && req.method === 'POST') {
        if (!need('employee.designation.manage')) return;
        const nameEn = String(body.nameEn ?? '').trim();
        const nameBn = String(body.nameBn ?? '').trim();
        if (designations.some((d) => d.nameEn.toLowerCase() === nameEn.toLowerCase()))
          return err(res, 409, 'Name already used', 'EMPLOYEE_DESIGNATION_DUPLICATE', 'nameEn');
        const d = {
          id: `d${designations.length + 1}`,
          nameEn,
          nameBn,
          sortOrder: body.sortOrder ?? designations.length + 1,
          isActive: true,
          version: 1,
        };
        designations = [...designations, d];
        return send(res, 201, designationView(d));
      }
      const edm = rest.match(/^employee-designations\/([^/]+)$/);
      if (edm && req.method === 'PATCH') {
        const d = designations.find((x) => x.id === edm[1]);
        if ('isActive' in body) {
          if (!need('employee.deactivate')) return;
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
        } else if (!need('employee.designation.manage')) return;
        if (!d) return err(res, 404, 'Not found', 'EMPLOYEE_DESIGNATION_NOT_FOUND');
        for (const k of ['nameEn', 'nameBn', 'sortOrder', 'isActive'])
          if (k in body) d[k] = body[k];
        d.version += 1;
        return send(res, 200, designationView(d));
      }
      if (rest === 'employees/summary' && req.method === 'GET') {
        if (!need('employee.view')) return;
        const active = employees.filter((e) => e.isActive);
        const summary = {
          activeCount: active.length,
          inactiveCount: employees.length - active.length,
        };
        // The month's wage bill is a money figure: only with the permission, and only from here.
        if (perms.includes('employee.salary.view'))
          summary.monthlySalaryTotal = fixed(
            active.reduce((acc, e) => acc + Number(e.monthlySalary), 0),
          );
        return send(res, 200, summary);
      }
      if (rest === 'employees' && req.method === 'GET') {
        if (!need('employee.view')) return;
        const activeQ = url.searchParams.get('active') ?? 'true';
        const designationId = url.searchParams.get('designationId');
        const q = url.searchParams.get('search');
        const rows = employees.filter(
          (e) =>
            (activeQ === 'all' || e.isActive === (activeQ === 'true')) &&
            (!designationId || e.designationId === designationId) &&
            match(q, e.name, e.phone, e.code),
        );
        const sortQ = url.searchParams.get('sort');
        const ordered =
          sortQ === 'name'
            ? [...rows].sort((a, b) => a.name.localeCompare(b.name))
            : [...rows].reverse();
        const page = Number(url.searchParams.get('page') ?? '1');
        const result = pageOf(ordered, page);
        return send(res, 200, {
          ...result,
          items: result.items.map((e) => employeeView(e, perms)),
        });
      }
      if (rest === 'employees' && req.method === 'POST') {
        if (!need('employee.manage')) return;
        const name = String(body.name ?? '').trim();
        const d = designations.find((x) => x.id === body.designationId && x.isActive);
        if (!d)
          return err(
            res,
            400,
            'Designation not found',
            'EMPLOYEE_DESIGNATION_NOT_FOUND_OR_INACTIVE',
            'designationId',
          );
        const phone = body.phone ? String(body.phone).trim() : null;
        if (phone && employees.some((e) => e.phone === phone))
          return err(res, 409, 'Phone already used', 'EMPLOYEE_PHONE_DUPLICATE', 'phone');
        if (body.monthlySalary !== undefined && !perms.includes('employee.salary.view'))
          return err(res, 403, 'Access denied');
        const e = {
          id: `em${employees.length + 1}`,
          code: `EMP-${String(employees.length + 1).padStart(4, '0')}`,
          name,
          phone,
          designationId: d.id,
          monthlySalary: fixed(Number(body.monthlySalary ?? 0)),
          joiningDate: body.joiningDate ?? today(),
          isActive: true,
          inactiveReason: null,
          inactiveAt: null,
          address: body.address ?? null,
          nid: body.nid ?? null,
          note: body.note ?? null,
          version: 1,
        };
        employees = [...employees, e];
        salaryChanges = [
          ...salaryChanges,
          {
            id: `sc${salaryChanges.length + 1}`,
            employeeId: e.id,
            effectiveFrom: e.joiningDate,
            previousAmount: null,
            amount: e.monthlySalary,
            reason: null,
          },
        ];
        return send(res, 201, employeeView(e, perms));
      }
      const emSalary = rest.match(/^employees\/([^/]+)\/salary$/);
      if (emSalary && req.method === 'POST') {
        if (!need('employee.salary.view') || !need('employee.salary.edit')) return;
        const e = employees.find((x) => x.id === emSalary[1]);
        if (!e) return err(res, 404, 'Not found', 'EMPLOYEE_NOT_FOUND');
        if (!body.reason || body.reason.trim().length < 3)
          return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
        const amount = fixed(Number(body.monthlySalary));
        // What it was is kept, so the owner can always see who was on what, and when.
        salaryChanges = [
          ...salaryChanges,
          {
            id: `sc${salaryChanges.length + 1}`,
            employeeId: e.id,
            effectiveFrom: body.effectiveFrom ?? today(),
            previousAmount: e.monthlySalary,
            amount,
            reason: body.reason.trim(),
          },
        ];
        e.monthlySalary = amount;
        e.version += 1;
        return send(res, 201, employeeView(e, perms));
      }
      const emHistory = rest.match(/^employees\/([^/]+)\/salary-history$/);
      if (emHistory && req.method === 'GET') {
        if (!need('employee.salary.view')) return;
        const e = employees.find((x) => x.id === emHistory[1]);
        if (!e) return err(res, 404, 'Not found', 'EMPLOYEE_NOT_FOUND');
        const rows = salaryChanges
          .filter((c) => c.employeeId === e.id)
          .map((c) => ({
            id: c.id,
            effectiveFrom: c.effectiveFrom,
            previousAmount: c.previousAmount,
            amount: c.amount,
            reason: c.reason,
            createdBy: { id: 'u1', name: 'Example Owner' },
            createdAt: now,
          }))
          .reverse();
        return send(res, 200, pageOf(rows, Number(url.searchParams.get('page') ?? '1')));
      }
      const emActive = rest.match(/^employees\/([^/]+)\/(activate|deactivate)$/);
      if (emActive && req.method === 'POST') {
        if (!need('employee.deactivate')) return;
        const e = employees.find((x) => x.id === emActive[1]);
        if (!e) return err(res, 404, 'Not found', 'EMPLOYEE_NOT_FOUND');
        if (!body.reason || body.reason.trim().length < 3)
          return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
        e.isActive = emActive[2] === 'activate';
        e.inactiveReason = e.isActive ? null : body.reason.trim();
        e.inactiveAt = e.isActive ? null : now;
        e.version += 1;
        return send(res, 200, employeeView(e, perms));
      }
      const emOne = rest.match(/^employees\/([^/]+)$/);
      if (emOne && req.method === 'GET') {
        if (!need('employee.view')) return;
        const e = employees.find((x) => x.id === emOne[1]);
        if (!e) return err(res, 404, 'Not found', 'EMPLOYEE_NOT_FOUND');
        return send(res, 200, employeeView(e, perms));
      }
      if (emOne && req.method === 'PATCH') {
        if (!need('employee.manage')) return;
        const e = employees.find((x) => x.id === emOne[1]);
        if (!e) return err(res, 404, 'Not found', 'EMPLOYEE_NOT_FOUND');
        if (body.phone && employees.some((x) => x.id !== e.id && x.phone === body.phone))
          return err(res, 409, 'Phone already used', 'EMPLOYEE_PHONE_DUPLICATE', 'phone');
        for (const k of ['name', 'phone', 'designationId', 'address', 'nid', 'note'])
          if (k in body) e[k] = body[k];
        e.version += 1;
        return send(res, 200, employeeView(e, perms));
      }

      // ---- Salary paid (docs/API.md §১৪-ছ) ----
      if (rest === 'salary-payments/methods' && req.method === 'GET') {
        if (!need('salary.payment.view')) return;
        return send(res, 200, { items: ['cash', 'bank', 'bkash'] });
      }
      if (rest === 'salary-payments/summary' && req.method === 'GET') {
        if (!need('salary.payment.view')) return;
        const periodMonth = url.searchParams.get('periodMonth') || today().slice(0, 7);
        const paid = salaryPayments.filter(
          (p) => p.status === 'active' && p.periodMonth === periodMonth,
        );
        const active = employees.filter((e) => e.isActive);
        const totalPaid = paid.reduce((a, p) => a + Number(p.amount), 0);
        const totalAgreed = active.reduce((a, e) => a + Number(e.monthlySalary), 0);
        return send(res, 200, {
          periodMonth,
          totalPaid: fixed(totalPaid),
          paymentCount: paid.length,
          employeeCount: active.length,
          totalAgreed: fixed(totalAgreed),
          totalRemaining: fixed(Math.max(0, totalAgreed - totalPaid)),
        });
      }
      if (rest === 'salary-payments/month' && req.method === 'GET') {
        if (!need('salary.payment.view')) return;
        const periodMonth = url.searchParams.get('periodMonth') || today().slice(0, 7);
        const designationId = url.searchParams.get('designationId');
        const rows = employees.filter(
          (e) => e.isActive && (!designationId || e.designationId === designationId),
        );
        const result = pageOf(rows, Number(url.searchParams.get('page') ?? '1'));
        return send(res, 200, {
          periodMonth,
          ...result,
          items: result.items.map((e) => {
            const mine = salaryPayments.filter(
              (p) =>
                p.status === 'active' && p.periodMonth === periodMonth && p.employeeId === e.id,
            );
            const paidThisMonth = mine.reduce((a, p) => a + Number(p.amount), 0);
            const d = designations.find((x) => x.id === e.designationId);
            return {
              employee: {
                id: e.id,
                code: e.code,
                name: e.name,
                designation: { id: d.id, nameEn: d.nameEn, nameBn: d.nameBn },
              },
              agreedSalary: e.monthlySalary,
              paidThisMonth: fixed(paidThisMonth),
              remaining: fixed(Math.max(0, Number(e.monthlySalary) - paidThisMonth)),
              paymentCount: mine.length,
            };
          }),
        });
      }
      if (rest === 'salary-payments/monthly' && req.method === 'GET') {
        if (!need('salary.payment.view')) return;
        // Either a calendar year, or a fiscal year that runs July to June (docs/API.md §১৪-ছ).
        const fiscalYear = url.searchParams.get('fiscalYear');
        const year = Number(fiscalYear ?? url.searchParams.get('year') ?? today().slice(0, 4));
        const months = Array.from({ length: 12 }, (_, i) => {
          const shift = fiscalYear ? i + 6 : i;
          const month = `${year + Math.floor(shift / 12)}-${String((shift % 12) + 1).padStart(2, '0')}`;
          const mine = salaryPayments.filter(
            (p) => p.status === 'active' && p.periodMonth === month,
          );
          return {
            month,
            totalAmount: fixed(mine.reduce((a, p) => a + Number(p.amount), 0)),
            paymentCount: mine.length,
          };
        });
        return send(res, 200, {
          ...(fiscalYear ? { fiscalYear: year } : { year }),
          months,
          totalAmount: fixed(months.reduce((a, m) => a + Number(m.totalAmount), 0)),
        });
      }
      if (rest === 'salary-payments' && req.method === 'GET') {
        if (!need('salary.payment.view')) return;
        const status = url.searchParams.get('status');
        const employeeId = url.searchParams.get('employeeId');
        const periodMonth = url.searchParams.get('periodMonth');
        const method = url.searchParams.get('method');
        const rows = salaryPayments
          .filter(
            (p) =>
              (!status || p.status === status) &&
              (!employeeId || p.employeeId === employeeId) &&
              (!periodMonth || p.periodMonth === periodMonth) &&
              (!method || p.method === method),
          )
          .reverse();
        if (url.searchParams.get('all') === 'true')
          return send(res, 200, {
            items: rows.map(salaryPaymentView),
            totalAmount: fixed(
              rows.filter((p) => p.status === 'active').reduce((a, p) => a + Number(p.amount), 0),
            ),
          });
        const result = pageOf(rows, Number(url.searchParams.get('page') ?? '1'));
        return send(res, 200, { ...result, items: result.items.map(salaryPaymentView) });
      }
      if (rest === 'salary-payments' && req.method === 'POST') {
        if (!need('salary.payment.create')) return;
        const key = req.headers['idempotency-key'];
        if (key && salaryIdempotency.has(key))
          return send(res, 200, { created: false, payment: salaryIdempotency.get(key) });
        const e = employees.find((x) => x.id === body.employeeId && x.isActive);
        if (!e) return err(res, 404, 'Not found', 'EMPLOYEE_NOT_FOUND_OR_INACTIVE', 'employeeId');
        if (!/^\d{4}-\d{2}$/.test(String(body.periodMonth ?? '')))
          return err(res, 400, 'Bad month', 'PERIOD_MONTH_INVALID', 'periodMonth');
        if (!(Number(body.amount) > 0))
          return err(res, 400, 'Too small', 'AMOUNT_TOO_SMALL', 'amount');
        salaryPaymentSeq += 1;
        const payment = {
          id: `sp${salaryPaymentSeq}`,
          code: `SAL-${String(salaryPaymentSeq).padStart(4, '0')}`,
          employeeId: e.id,
          periodMonth: body.periodMonth,
          paymentDate: body.paymentDate ?? today(),
          method: body.method,
          amount: fixed(Number(body.amount)),
          agreedSalary: e.monthlySalary,
          note: body.note ?? null,
          status: 'active',
          expenseId: `ex-sal-${salaryPaymentSeq}`,
          version: 1,
        };
        salaryPayments.push(payment);
        const view = salaryPaymentView(payment);
        if (key) salaryIdempotency.set(key, view);
        return send(res, 201, { created: true, payment: view });
      }
      if (rest === 'salary-payments/batch' && req.method === 'POST') {
        if (!need('salary.payment.create')) return;
        const key = req.headers['idempotency-key'];
        if (key && salaryIdempotency.has(key))
          return send(res, 200, { created: 0, payments: salaryIdempotency.get(key) });
        const items = Array.isArray(body.items) ? body.items : [];
        if (items.length === 0) return err(res, 400, 'Empty', 'SALARY_BATCH_EMPTY', 'items');
        if (items.length > 100) return err(res, 400, 'Too many', 'SALARY_BATCH_TOO_LARGE', 'items');
        // One transaction: every line is checked before a single one is written.
        for (const item of items) {
          const e = employees.find((x) => x.id === item.employeeId && x.isActive);
          if (!e)
            return err(res, 404, 'Not found', 'EMPLOYEE_NOT_FOUND_OR_INACTIVE', 'items.employeeId');
          if (!(Number(item.amount) > 0))
            return err(res, 400, 'Too small', 'AMOUNT_TOO_SMALL', 'items.amount');
        }
        const made = items.map((item) => {
          salaryPaymentSeq += 1;
          const e = employees.find((x) => x.id === item.employeeId);
          const payment = {
            id: `sp${salaryPaymentSeq}`,
            code: `SAL-${String(salaryPaymentSeq).padStart(4, '0')}`,
            employeeId: e.id,
            periodMonth: body.periodMonth,
            paymentDate: body.paymentDate ?? today(),
            method: body.method,
            amount: fixed(Number(item.amount)),
            agreedSalary: e.monthlySalary,
            note: item.note ?? null,
            status: 'active',
            expenseId: `ex-sal-${salaryPaymentSeq}`,
            version: 1,
          };
          salaryPayments.push(payment);
          return salaryPaymentView(payment);
        });
        if (key) salaryIdempotency.set(key, made);
        return send(res, 201, { created: made.length, payments: made });
      }
      const salVoid = rest.match(/^salary-payments\/([^/]+)\/void$/);
      if (salVoid && req.method === 'POST') {
        if (!need('salary.payment.void')) return;
        const p = salaryPayments.find((x) => x.id === salVoid[1]);
        if (!p) return err(res, 404, 'Not found', 'SALARY_PAYMENT_NOT_FOUND');
        if (p.status === 'void')
          return err(res, 409, 'Already cancelled', 'SALARY_PAYMENT_ALREADY_VOID');
        if (!body.reason || body.reason.trim().length < 3)
          return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
        p.status = 'void';
        p.voidReason = body.reason.trim();
        p.voidedAt = now;
        p.voidedBy = { id: 'u1', name: 'Example Owner' };
        p.version += 1;
        return send(res, 200, salaryPaymentView(p));
      }
      const salOne = rest.match(/^salary-payments\/([^/]+)$/);
      if (salOne && req.method === 'GET') {
        if (!need('salary.payment.view')) return;
        const p = salaryPayments.find((x) => x.id === salOne[1]);
        if (!p) return err(res, 404, 'Not found', 'SALARY_PAYMENT_NOT_FOUND');
        return send(res, 200, salaryPaymentView(p));
      }

      // ---- Expenses and the cash book (docs/API.md §13) ----
      if (rest === 'expense-categories' && req.method === 'GET') {
        if (!need('expense.view')) return;
        const activeQ = url.searchParams.get('active') ?? 'true';
        const ok = (c) => activeQ === 'all' || c.isActive === (activeQ === 'true');
        return send(res, 200, {
          items: sorted(expenseCategories.filter(ok), sort).map(expenseCategoryView),
        });
      }
      if (rest === 'expense-categories' && req.method === 'POST') {
        if (!need('expense.category.manage')) return;
        const nameEn = String(body.nameEn ?? '').trim();
        const nameBn = String(body.nameBn ?? '').trim();
        if (expenseCategories.some((c) => c.nameEn.toLowerCase() === nameEn.toLowerCase()))
          return err(res, 409, 'Name already used', 'NAME_EN_DUPLICATE', 'nameEn');
        if (expenseCategories.some((c) => c.nameBn === nameBn))
          return err(res, 409, 'Name already used', 'NAME_BN_DUPLICATE', 'nameBn');
        const cat = {
          id: `ec${expenseCategories.length + 1}`,
          nameEn,
          nameBn,
          sortOrder: body.sortOrder ?? expenseCategories.length + 1,
          isActive: true,
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        expenseCategories = [...expenseCategories, cat];
        return send(res, 201, expenseCategoryView(cat));
      }
      let ecm = rest.match(/^expense-categories\/([^/]+)$/);
      if (ecm && req.method === 'PATCH') {
        if (!need('expense.category.manage')) return;
        const cat = expenseCategories.find((c) => c.id === ecm[1]);
        if (!cat) return err(res, 404, 'Not found', 'EXPENSE_CATEGORY_NOT_FOUND');
        if (cat.isSystem && body.isActive === false)
          return err(
            res,
            400,
            'Recorded by its own module',
            'EXPENSE_CATEGORY_RESERVED',
            'isActive',
          );
        if ('isActive' in body && (!body.reason || body.reason.trim().length < 3))
          return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
        for (const k of ['nameEn', 'nameBn', 'sortOrder', 'isActive'])
          if (k in body) cat[k] = body[k];
        cat.version += 1;
        cat.updatedAt = new Date().toISOString();
        return send(res, 200, expenseCategoryView(cat));
      }
      if (rest === 'expense-methods' && req.method === 'GET')
        return need('expense.create') && send(res, 200, { items: EXPENSE_METHODS });
      if (rest === 'expenses' && req.method === 'POST') {
        if (!need('expense.create')) return;
        if (expenseCategories.find((c) => c.id === body.categoryId)?.isSystem)
          return err(
            res,
            400,
            'Recorded by its own module',
            'EXPENSE_CATEGORY_RESERVED',
            'categoryId',
          );
        const key = req.headers['idempotency-key'];
        const seen = key && expenseIdempotency.get(`${email}:${key}`);
        if (seen) return send(res, 200, expenseView(seen));
        const cat = expenseCategories.find((c) => c.id === body.categoryId && c.isActive);
        if (!cat)
          return err(
            res,
            400,
            'Expense type not found or inactive',
            'EXPENSE_CATEGORY_NOT_FOUND_OR_INACTIVE',
            'categoryId',
          );
        if (!EXPENSE_METHODS.includes(body.method))
          return err(res, 400, 'Unknown method', 'EXPENSE_METHOD_UNKNOWN', 'method');
        if (!/^\d{1,12}(\.0{1,2})?$/.test(String(body.amount ?? '')) || Number(body.amount) <= 0)
          return err(res, 400, 'Amount is too small', 'AMOUNT_TOO_SMALL', 'amount');
        const date = body.expenseDate ?? today();
        if (date > today())
          return err(res, 400, 'In the future', 'EXPENSE_DATE_IN_FUTURE', 'expenseDate');
        const n = expenses.length + 1;
        const nowIso = new Date().toISOString();
        const e = {
          id: `exp${n}`,
          code: `EXP-${String(n).padStart(4, '0')}`,
          categoryId: cat.id,
          expenseDate: date,
          method: body.method,
          amount: money(body.amount),
          note: body.note ?? null,
          proofNote: body.proofNote ?? null,
          status: 'active',
          version: 1,
          createdBy: { id: me.user.id, name: me.user.name },
          createdAt: nowIso,
          updatedAt: nowIso,
          voidedAt: null,
          voidReason: null,
          voidedBy: null,
        };
        expenses.unshift(e);
        if (key) expenseIdempotency.set(`${email}:${key}`, e);
        return send(res, 201, expenseView(e));
      }
      if (rest === 'expenses' && req.method === 'GET') {
        if (!need('expense.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const list = expenses.filter(
          (e) =>
            (!f.categoryId || e.categoryId === f.categoryId) &&
            (!f.method || e.method === f.method) &&
            (!f.status || e.status === f.status) &&
            (!f.from || e.expenseDate >= f.from) &&
            (!f.to || e.expenseDate <= f.to),
        );
        const pg = pageOf(list, page);
        return send(res, 200, { ...pg, items: pg.items.map(expenseView) });
      }
      let em = rest.match(/^expenses\/([^/]+)(\/void)?$/);
      if (em) {
        if (!need('expense.view')) return;
        const e = expenses.find((x) => x.id === em[1]);
        if (!e) return err(res, 404, 'Expense not found', 'EXPENSE_NOT_FOUND');
        if (req.method === 'GET' && !em[2]) return send(res, 200, expenseView(e));
        if (req.method === 'POST' && em[2]) {
          if (!need('expense.void')) return;
          if (e.status === 'void') return err(res, 409, 'Already void', 'EXPENSE_ALREADY_VOID');
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
          e.status = 'void';
          e.voidedAt = new Date().toISOString();
          e.voidReason = body.reason.trim();
          e.voidedBy = { id: me.user.id, name: me.user.name };
          e.updatedAt = e.voidedAt;
          return send(res, 200, expenseView(e));
        }
        if (req.method === 'PATCH') {
          if (!need('expense.edit')) return;
          if (e.status === 'void') return err(res, 409, 'Already void', 'EXPENSE_ALREADY_VOID');
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
          for (const k of ['expenseDate', 'categoryId', 'method', 'note', 'proofNote'])
            if (k in body) e[k] = body[k];
          if (body.amount !== undefined) e.amount = money(body.amount);
          e.version += 1;
          e.updatedAt = new Date().toISOString();
          return send(res, 200, expenseView(e));
        }
      }
      if (rest === 'cash-book' && req.method === 'GET') {
        if (!need('cashbook.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const monthStart = today().slice(0, 7) + '-01';
        const from = f.from ?? monthStart;
        const to = f.to ?? today();
        const full = cashBookCompute(from, to);
        const dayPage = pageOf(full.days, page);
        // Typed opening-balance months in the range: in the totals, on no day (docs/API.md).
        const typed = openingBalances.filter((o) => {
          const year = o.month >= 7 ? o.fiscalYear : o.fiscalYear + 1;
          const start = `${String(year)}-${String(o.month).padStart(2, '0')}-01`;
          return start >= from && start <= to;
        });
        const typedSum = (keys) =>
          typed.reduce((a, o) => a + keys.reduce((b, k) => b + Number(o[k]), 0), 0);
        const flowIn = typedSum(['collectionAmount', 'commissionAmount']);
        const flowOut = typedSum(['purchaseAmount', 'expenseAmount']);
        const openingFlows = typed.length
          ? { in: fixed(flowIn), out: fixed(flowOut), net: fixed(flowIn - flowOut) }
          : null;
        if (openingFlows) {
          full.totals = {
            ...full.totals,
            in: fixed(Number(full.totals.in) + flowIn),
            out: fixed(Number(full.totals.out) + flowOut),
            net: fixed(Number(full.totals.net) + flowIn - flowOut),
          };
          full.closingBalance = fixed(Number(full.closingBalance) + flowIn - flowOut);
        }
        return send(res, 200, {
          ...full,
          openingFlows,
          days: dayPage.items,
          page,
          pageSize: 10,
          total: full.days.length,
        });
      }
      // ---- Reports (docs/API.md §13) ----
      /** Typed opening-balance months whose first day falls in [from, to]. */
      const typedIn = (from, to) =>
        openingBalances.filter((o) => {
          const year = o.month >= 7 ? o.fiscalYear : o.fiscalYear + 1;
          const start = `${String(year)}-${String(o.month).padStart(2, '0')}-01`;
          return start >= from && start <= to;
        });
      const OPENING_FIELDS = {
        sales: ['salesAmount', 'salesQuantity'],
        collections: ['collectionAmount'],
        expenses: ['expenseAmount'],
        purchases: ['purchaseAmount', 'purchaseQuantity'],
        commission: ['commissionAmount'],
      };
      /**
       * The API's `opening` row (2026-12-09): the typed months go into the totals and into this one
       * row, never into `items`. `null` when none (or `groupBy: 'month'`, where a typed month is
       * its own month row there).
       */
      const withOpening = (kind, body) => {
        const typed = body.groupBy === 'month' ? [] : typedIn(body.from, body.to);
        if (typed.length === 0) return { ...body, opening: null };
        const [amountKey, quantityKey] = OPENING_FIELDS[kind];
        const total = (key) => typed.reduce((a, o) => a + Number(o[key]), 0);
        const opening = {};
        const out = { ...body, opening };
        // No cost permission: no amount anywhere, the opening row included.
        if (body.totalAmount !== undefined) {
          opening.amount = fixed(total(amountKey));
          out.totalAmount = fixed(Number(body.totalAmount) + total(amountKey));
        }
        if (quantityKey) {
          opening.quantity = qtyString(total(quantityKey));
          out.totalQuantity = qtyString(Number(body.totalQuantity) + total(quantityKey));
        }
        return out;
      };
      const monthRange = (f) => {
        const monthStart = today().slice(0, 7) + '-01';
        return { from: f.from ?? monthStart, to: f.to ?? today() };
      };
      const deliveryAmount = (d) =>
        Number(sumMoneyStr(d.items.map((i) => lineTotal(i.quantity, i.unitPrice))));
      const printAll = url.searchParams.get('all') === 'true';
      /** Ten rows a page, or every row for a print (`all=true`); null once REPORT_TOO_LARGE is sent. */
      const reportPage = (list) => {
        if (!printAll) return pageOf(list, page);
        if (list.length > printLimit) {
          send(res, 400, {
            message: 'Too many rows to print',
            statusCode: 400,
            code: 'REPORT_TOO_LARGE',
            details: { limit: printLimit, total: list.length },
          });
          return null;
        }
        return { items: list, page: 1, pageSize: printLimit, total: list.length };
      };
      const byDateThenCode = (dateOf) => (a, b) =>
        dateOf(a).localeCompare(dateOf(b)) || a.code.localeCompare(b.code);
      const customerOf = (id) => {
        const c = customers.find((x) => x.id === id);
        return c ? customerRef(c) : null;
      };
      const inWindow = (date, w) => date >= w.from && date <= w.to;
      const salesTotals = (w) => {
        const list = deliveries.filter((d) => d.status === 'active' && inWindow(d.deliveryDate, w));
        return {
          totalAmount: fixed(list.reduce((a, d) => a + deliveryAmount(d), 0)),
          totalQuantity: qtyString(list.reduce((a, d) => a + deliveryQty(d), 0)),
          totalCount: list.length,
        };
      };
      const amountCountTotals = (records, dateOf) => (w) => {
        const list = records().filter(
          (x) => (x.status ?? 'active') === 'active' && inWindow(dateOf(x), w),
        );
        return {
          totalAmount: fixed(list.reduce((a, x) => a + Number(x.amount), 0)),
          totalCount: list.length,
        };
      };
      const collectionTotals = amountCountTotals(
        () => collections,
        (c) => c.collectionDate,
      );
      const expenseTotals = amountCountTotals(
        () => expenses,
        (e) => e.expenseDate,
      );
      const commissionTotals = amountCountTotals(
        () => commissionEntries,
        (e) => e.receivedDate,
      );
      const compare = (from, to, totals) => {
        const w = previousWindow(from, to);
        return (current) => comparisonOf(current, w, totals(w));
      };
      if (rest === 'reports/sales' && req.method === 'GET') {
        if (!need('report.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const { from, to } = monthRange(f);
        const groupBy = f.groupBy ?? 'date';
        const active = deliveries.filter(
          (d) => d.status === 'active' && d.deliveryDate >= from && d.deliveryDate <= to,
        );
        const totalQuantity = qtyString(active.reduce((a, d) => a + deliveryQty(d), 0));
        const totalAmount = fixed(active.reduce((a, d) => a + deliveryAmount(d), 0));
        const totalCount = active.length;
        const comparison = compare(
          from,
          to,
          salesTotals,
        )({ totalAmount, totalQuantity, totalCount });
        if (groupBy === 'transaction') {
          // One line per product of each delivery, with that line's own price.
          const lines = [...active].sort(byDateThenCode((d) => d.deliveryDate)).flatMap((d) =>
            d.items.map((i, index) => {
              const p = products.find((x) => x.id === i.productId);
              return {
                key: i.id ?? `${d.id}-${String(index)}`,
                label: d.code,
                code: d.code,
                date: d.deliveryDate,
                customer: customerOf(d.customerId),
                product: p ? productRef(p) : null,
                quantity: qtyString(Number(i.quantity)),
                unitPrice: fixed(Number(i.unitPrice)),
                amount: lineTotal(i.quantity, i.unitPrice),
              };
            }),
          );
          const pg = reportPage(lines);
          if (!pg) return;
          return send(
            res,
            200,
            withOpening('sales', {
              from,
              to,
              groupBy,
              totalQuantity,
              totalAmount,
              totalCount,
              comparison,
              ...pg,
            }),
          );
        }
        const byKey = new Map();
        if (groupBy === 'customer') {
          for (const d of active) {
            const c = customers.find((x) => x.id === d.customerId);
            const bucket = byKey.get(d.customerId) ?? {
              label: `${c.code} ${c.nameEn}`,
              quantity: 0,
              amount: 0,
            };
            bucket.quantity += deliveryQty(d);
            bucket.amount += deliveryAmount(d);
            byKey.set(d.customerId, bucket);
          }
        } else if (groupBy === 'product' || groupBy === 'category') {
          for (const d of active) {
            for (const i of d.items) {
              const p = products.find((x) => x.id === i.productId);
              const key = groupBy === 'product' ? p.id : p.category.id;
              const label = groupBy === 'product' ? `${p.code} ${p.nameEn}` : p.category.nameEn;
              const bucket = byKey.get(key) ?? { label, quantity: 0, amount: 0 };
              bucket.quantity += Number(i.quantity);
              bucket.amount += Number(lineTotal(i.quantity, i.unitPrice));
              byKey.set(key, bucket);
            }
          }
        } else {
          for (const d of active) {
            const bucket = byKey.get(d.deliveryDate) ?? {
              label: d.deliveryDate,
              quantity: 0,
              amount: 0,
            };
            bucket.quantity += deliveryQty(d);
            bucket.amount += deliveryAmount(d);
            byKey.set(d.deliveryDate, bucket);
          }
        }
        const groups = [...byKey.entries()].map(([key, b]) => ({
          key,
          label: b.label,
          quantity: qtyString(b.quantity),
          amount: fixed(b.amount),
        }));
        const sortByQuantity = groupBy === 'customer' && f.sort === 'quantity';
        groups.sort((a, b) =>
          groupBy === 'date'
            ? a.key < b.key
              ? 1
              : -1
            : sortByQuantity
              ? Number(b.quantity) - Number(a.quantity)
              : Number(b.amount) - Number(a.amount),
        );
        const pg = reportPage(groups);
        if (!pg) return;
        return send(
          res,
          200,
          withOpening('sales', {
            from,
            to,
            groupBy,
            items: pg.items,
            totalQuantity,
            totalAmount,
            totalCount,
            comparison,
            page: pg.page,
            pageSize: pg.pageSize,
            total: pg.total,
          }),
        );
      }
      if (rest === 'reports/collections' && req.method === 'GET') {
        if (!need('report.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const { from, to } = monthRange(f);
        const groupBy = f.groupBy ?? 'date';
        const active = collections.filter(
          (c) => c.status === 'active' && c.collectionDate >= from && c.collectionDate <= to,
        );
        const totalAmount = fixed(active.reduce((a, c) => a + Number(c.amount), 0));
        const totalFreightAmount = fixed(
          active.reduce((a, c) => a + Number(c.freightAmount ?? 0), 0),
        );
        const totalCount = active.length;
        const comparison = compare(from, to, collectionTotals)({ totalAmount, totalCount });
        if (groupBy === 'transaction') {
          const lines = [...active].sort(byDateThenCode((c) => c.collectionDate)).map((c) => ({
            key: c.id,
            count: 1,
            amount: c.amount,
            code: c.code,
            date: c.collectionDate,
            customer: customerOf(c.customerId),
            method: c.method,
          }));
          const pg = reportPage(lines);
          if (!pg) return;
          return send(
            res,
            200,
            withOpening('collections', {
              from,
              to,
              groupBy,
              totalAmount,
              totalFreightAmount,
              totalCount,
              comparison,
              ...pg,
            }),
          );
        }
        const byKey = new Map();
        for (const c of active) {
          const key = groupBy === 'method' ? c.method : c.collectionDate;
          const bucket = byKey.get(key) ?? { count: 0, amount: 0 };
          bucket.count += 1;
          bucket.amount += Number(c.amount);
          byKey.set(key, bucket);
        }
        const groups = [...byKey.entries()].map(([key, b]) => ({
          key,
          count: b.count,
          amount: fixed(b.amount),
        }));
        groups.sort((a, b) =>
          groupBy === 'date' ? (a.key < b.key ? 1 : -1) : a.key.localeCompare(b.key),
        );
        const pg = reportPage(groups);
        if (!pg) return;
        return send(
          res,
          200,
          withOpening('collections', {
            from,
            to,
            groupBy,
            items: pg.items,
            totalAmount,
            totalFreightAmount,
            totalCount,
            comparison,
            page: pg.page,
            pageSize: pg.pageSize,
            total: pg.total,
          }),
        );
      }
      if (rest === 'reports/dues' && req.method === 'GET') {
        if (!need('report.view')) return;
        const list = customers
          .filter((c) => c.isActive && Number(c.currentBalance) !== 0)
          .sort((a, b) => a.nameEn.localeCompare(b.nameEn));
        const pg = reportPage(list);
        if (!pg) return;
        const items = pg.items.map((c) => {
          const bal = Number(c.currentBalance);
          const due = bal > 0 ? bal : 0;
          const advance = bal < 0 ? -bal : 0;
          return {
            id: c.id,
            code: c.code,
            nameEn: c.nameEn,
            nameBn: c.nameBn,
            currentBalance: fixed(bal),
            dueAmount: fixed(due),
            advanceAmount: fixed(advance),
            // Simplified for the mock: FIFO aging isn't replicated, the whole due is "recent".
            aging: { d0To7: fixed(due), d8To30: '0.00', d30Plus: '0.00' },
          };
        });
        const totalDue = fixed(list.reduce((a, c) => a + Math.max(Number(c.currentBalance), 0), 0));
        const totalAdvance = fixed(
          list.reduce((a, c) => a + Math.max(-Number(c.currentBalance), 0), 0),
        );
        return send(res, 200, {
          items,
          totalDue,
          totalAdvance,
          page: pg.page,
          pageSize: pg.pageSize,
          total: pg.total,
        });
      }
      if (rest === 'reports/stock' && req.method === 'GET') {
        if (!need('report.view')) return;
        const list = products.filter((p) => p.isActive);
        const pg = reportPage(list);
        if (!pg) return;
        const items = pg.items.map((p) => ({
          id: p.id,
          code: p.code,
          nameEn: p.nameEn,
          nameBn: p.nameBn,
          unitKey: p.unitKey,
          currentStock: qtyString(stockOf.get(p.id) ?? 0),
          isActive: p.isActive,
        }));
        return send(res, 200, { items, page: pg.page, pageSize: pg.pageSize, total: pg.total });
      }
      if (rest === 'reports/stock-movements' && req.method === 'GET') {
        if (!need('report.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const { from, to } = monthRange(f);
        const inRange = movements.filter((m) => m.movementDate >= from && m.movementDate <= to);
        const byProduct = new Map();
        for (const m of inRange) {
          const bucket = byProduct.get(m.productId) ?? { net: 0, byKind: new Map() };
          bucket.net += Number(m.quantity);
          bucket.byKind.set(m.kind, (bucket.byKind.get(m.kind) ?? 0) + Number(m.quantity));
          byProduct.set(m.productId, bucket);
        }
        const groups = [...byProduct.entries()].map(([productId, b]) => {
          const p = products.find((x) => x.id === productId);
          return {
            productId,
            code: p.code,
            nameEn: p.nameEn,
            nameBn: p.nameBn,
            unitKey: p.unitKey,
            net: qtyString(b.net),
            byKind: [...b.byKind.entries()].map(([kind, quantity]) => ({
              kind,
              quantity: qtyString(quantity),
            })),
          };
        });
        groups.sort((a, b) => Number(b.net) - Number(a.net));
        const pg = reportPage(groups);
        if (!pg) return;
        return send(res, 200, {
          from,
          to,
          items: pg.items,
          page: pg.page,
          pageSize: pg.pageSize,
          total: pg.total,
        });
      }
      if (rest === 'reports/expenses' && req.method === 'GET') {
        if (!need('report.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const { from, to } = monthRange(f);
        const groupBy = f.groupBy ?? 'category';
        const active = expenses.filter(
          (e) => e.status === 'active' && e.expenseDate >= from && e.expenseDate <= to,
        );
        const totalAmount = fixed(active.reduce((a, e) => a + Number(e.amount), 0));
        const totalCount = active.length;
        const comparison = compare(from, to, expenseTotals)({ totalAmount, totalCount });
        if (groupBy === 'transaction') {
          const lines = [...active].sort(byDateThenCode((e) => e.expenseDate)).map((e) => ({
            key: e.id,
            label: expenseCategories.find((c) => c.id === e.categoryId).nameEn,
            count: 1,
            amount: e.amount,
            code: e.code,
            date: e.expenseDate,
            method: e.method,
            note: e.note,
          }));
          const pg = reportPage(lines);
          if (!pg) return;
          return send(
            res,
            200,
            withOpening('expenses', {
              from,
              to,
              groupBy,
              totalAmount,
              totalCount,
              comparison,
              ...pg,
            }),
          );
        }
        const byKey = new Map();
        for (const e of active) {
          const key =
            groupBy === 'month' ? e.expenseDate.slice(0, 7).replace('-', '') : e.categoryId;
          const label =
            groupBy === 'month'
              ? e.expenseDate.slice(0, 7)
              : expenseCategories.find((c) => c.id === e.categoryId).nameEn;
          const bucket = byKey.get(key) ?? { label, count: 0, amount: 0 };
          bucket.count += 1;
          bucket.amount += Number(e.amount);
          byKey.set(key, bucket);
        }
        const items = [...byKey.entries()]
          .map(([key, b]) => ({ key, label: b.label, count: b.count, amount: fixed(b.amount) }))
          .sort((a, b) => Number(b.amount) - Number(a.amount));
        if (printAll && items.length > printLimit) return reportPage(items);
        return send(
          res,
          200,
          withOpening('expenses', {
            from,
            to,
            groupBy,
            items,
            totalAmount,
            totalCount,
            comparison,
          }),
        );
      }
      const purchaseQty = (pu) => pu.items.reduce((a, i) => a + Number(i.quantity), 0);
      const purchaseAmount = (pu) =>
        Number(sumMoneyStr(pu.items.map((i) => lineTotal(i.quantity, i.unitPrice))));
      const supplierOf = (id) => {
        const sp = suppliers.find((x) => x.id === id);
        return sp ? supplierRef(sp) : null;
      };
      const purchaseTotals = (cost) => (w) => {
        const list = purchases.filter(
          (pu) => pu.status === 'active' && inWindow(pu.purchaseDate, w),
        );
        return {
          totalCount: list.length,
          totalQuantity: qtyString(list.reduce((a, pu) => a + purchaseQty(pu), 0)),
          ...(cost
            ? { totalAmount: fixed(list.reduce((a, pu) => a + purchaseAmount(pu), 0)) }
            : {}),
        };
      };
      if (rest === 'reports/purchases' && req.method === 'GET') {
        if (!need('report.view') || !need('purchase.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const { from, to } = monthRange(f);
        const groupBy = f.groupBy ?? 'date';
        const cost = perms.includes('product.cost.view');
        const active = purchases.filter(
          (pu) => pu.status === 'active' && pu.purchaseDate >= from && pu.purchaseDate <= to,
        );
        const withAmount = (row, amount) => (cost ? { ...row, amount: fixed(amount) } : row);
        let rows;
        if (groupBy === 'transaction') {
          // One line per product of each purchase; the price only with the cost.
          rows = [...active].sort(byDateThenCode((pu) => pu.purchaseDate)).flatMap((pu) =>
            pu.items.map((i, index) => {
              const p = products.find((x) => x.id === i.productId);
              const row = withAmount(
                {
                  key: `${pu.id}-${String(index)}`,
                  label: pu.code,
                  count: 1,
                  quantity: qtyString(Number(i.quantity)),
                  code: pu.code,
                  date: pu.purchaseDate,
                  supplier: supplierOf(pu.supplierId),
                  product: p ? productRef(p) : null,
                },
                Number(lineTotal(i.quantity, i.unitPrice)),
              );
              return cost ? { ...row, unitPrice: fixed(Number(i.unitPrice)) } : row;
            }),
          );
        } else {
          const byKey = new Map();
          const add = (key, label, quantity, amount) => {
            const b = byKey.get(key) ?? { label, count: 0, quantity: 0, amount: 0 };
            b.count += 1;
            b.quantity += quantity;
            b.amount += amount;
            byKey.set(key, b);
          };
          for (const pu of active) {
            if (groupBy === 'product') {
              for (const i of pu.items) {
                const pr = products.find((x) => x.id === i.productId);
                add(
                  pr.id,
                  `${pr.code} ${pr.nameEn}`,
                  Number(i.quantity),
                  Number(lineTotal(i.quantity, i.unitPrice)),
                );
              }
            } else if (groupBy === 'supplier') {
              const sp = suppliers.find((x) => x.id === pu.supplierId);
              add(sp.id, `${sp.code} ${sp.nameEn}`, purchaseQty(pu), purchaseAmount(pu));
            } else if (groupBy === 'month') {
              const month = pu.purchaseDate.slice(0, 7);
              add(month.replace('-', ''), month, purchaseQty(pu), purchaseAmount(pu));
            } else {
              add(pu.purchaseDate, pu.purchaseDate, purchaseQty(pu), purchaseAmount(pu));
            }
          }
          rows = [...byKey.entries()]
            .map(([key, b]) =>
              withAmount(
                { key, label: b.label, count: b.count, quantity: qtyString(b.quantity) },
                b.amount,
              ),
            )
            .sort((a, b) =>
              groupBy === 'date' || groupBy === 'month'
                ? b.key.localeCompare(a.key)
                : Number(b.quantity) - Number(a.quantity),
            );
        }
        const pg = reportPage(rows);
        if (!pg) return;
        const current = purchaseTotals(cost)({ from, to });
        return send(
          res,
          200,
          withOpening('purchases', {
            from,
            to,
            groupBy,
            ...pg,
            ...current,
            comparison: compare(from, to, purchaseTotals(cost))(current),
          }),
        );
      }
      if (rest === 'reports/commission' && req.method === 'GET') {
        if (!need('report.view') || !need('commission.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const { from, to } = monthRange(f);
        const groupBy = f.groupBy ?? 'date';
        const inRange = commissionEntries.filter(
          (e) => e.receivedDate >= from && e.receivedDate <= to,
        );
        let rows;
        if (groupBy === 'transaction') {
          rows = [...inRange]
            .sort((a, b) => a.receivedDate.localeCompare(b.receivedDate))
            .map((e) => ({
              key: e.id,
              count: 1,
              amount: e.amount,
              date: e.receivedDate,
              note: e.note,
            }));
        } else {
          const byKey = new Map();
          for (const e of inRange) {
            const key = groupBy === 'month' ? e.receivedDate.slice(0, 7) : e.receivedDate;
            const b = byKey.get(key) ?? { count: 0, amount: 0 };
            b.count += 1;
            b.amount += Number(e.amount);
            byKey.set(key, b);
          }
          rows = [...byKey.entries()]
            .map(([key, b]) => ({ key, count: b.count, amount: fixed(b.amount) }))
            .sort((a, b) => b.key.localeCompare(a.key));
        }
        const pg = reportPage(rows);
        if (!pg) return;
        return send(
          res,
          200,
          withOpening('commission', {
            from,
            to,
            groupBy,
            ...pg,
            ...commissionTotals({ from, to }),
            comparison: compare(from, to, commissionTotals)(commissionTotals({ from, to })),
          }),
        );
      }
      // One party's full account: a fixed sample (the real sums are the API's own tests).
      let party = rest.match(/^reports\/(customers|suppliers)\/([^/]+)$/);
      if (party && req.method === 'GET') {
        const isCustomer = party[1] === 'customers';
        if (!need(isCustomer ? 'customer.due.view' : 'supplier.due.view')) return;
        const product = {
          id: 'p-sample',
          code: 'PRD-001',
          nameEn: 'Sample Cement',
          nameBn: 'নমুনা সিমেন্ট',
          unitKey: 'bag',
        };
        const line = {
          product,
          quantity: '10',
          deliveredQuantity: '4',
          remainingQuantity: '6',
          unitPrice: '520.00',
          lineTotal: '5200.00',
        };
        const date = new Date().toISOString().slice(0, 10);
        const one = (item) => ({ items: [item], page: 1, pageSize: 10, total: 1 });
        const money = one({
          id: 'm1',
          code: isCustomer ? 'COL-0001' : 'SPAY-0001',
          date,
          method: 'cash',
          amount: '1500.00',
          freightAmount: '0.00',
          reference: null,
          note: null,
        });
        if (!isCustomer) {
          return send(res, 200, {
            totals: {
              purchases: 1,
              purchasedQuantity: '100',
              purchasedAmount: '45000.00',
              paidAtPurchase: '1000.00',
              payments: 1,
              paymentAmount: '1500.00',
            },
            products: [{ product, purchasedQuantity: '100', purchasedAmount: '45000.00' }],
            purchases: one({
              id: 'pu1',
              code: 'PUR-0001',
              date,
              supplierReference: null,
              totalAmount: '45000.00',
              paidAmount: '1000.00',
              items: [{ product, quantity: '100', unitPrice: '450.00', lineTotal: '45000.00' }],
            }),
            payments: money,
          });
        }
        const order = {
          id: 'o1',
          code: 'ORD-0001',
          date,
          deliveryStatus: 'partial',
          totalQuantity: '10',
          totalAmount: '5200.00',
          items: [line],
        };
        return send(res, 200, {
          totals: {
            orders: 1,
            orderedAmount: '5200.00',
            deliveries: 1,
            deliveredAmount: '2080.00',
            collections: 1,
            collectedAmount: '1500.00',
          },
          products: [
            {
              product,
              orderedQuantity: '10',
              orderedAmount: '5200.00',
              deliveredQuantity: '4',
              deliveredAmount: '2080.00',
            },
          ],
          pendingOrders: [order],
          orders: one(order),
          deliveries: one({
            id: 'd1',
            code: 'DEL-0001',
            date,
            orderCode: 'ORD-0001',
            totalAmount: '2080.00',
            items: [{ product, quantity: '4', unitPrice: '520.00', lineTotal: '2080.00' }],
          }),
          collections: money,
        });
      }
      if (rest === 'reports/investment' && req.method === 'GET') {
        if (!need('capital.view')) return;
        return send(res, 200, {
          from: url.searchParams.get('from'),
          to: url.searchParams.get('to'),
          totals: { invested: '150000.00', withdrawn: '20000.00', net: '130000.00' },
          investors: [
            {
              id: 'inv-sample',
              code: 'INV-001',
              name: 'Sample Investor',
              timesInvested: 2,
              invested: '150000.00',
              timesWithdrawn: 1,
              withdrawn: '20000.00',
              net: '130000.00',
            },
          ],
          businesses: [],
          loans: { count: 1, taken: '30000.00', repaid: '0.00', outstanding: '30000.00' },
        });
      }
      if (rest === 'reports/combined' && req.method === 'GET') {
        if (!need('report.view')) return;
        const f = Object.fromEntries(url.searchParams);
        const { from, to } = monthRange(f);
        const has = (perm) => perms.includes(perm);
        const inside = (date) => date >= from && date <= to;
        const dels = deliveries.filter((d) => d.status === 'active' && inside(d.deliveryDate));
        const cols = collections.filter((c) => c.status === 'active' && inside(c.collectionDate));
        const exps = expenses.filter((e) => e.status === 'active' && inside(e.expenseDate));
        const purs = purchases.filter((pu) => pu.status === 'active' && inside(pu.purchaseDate));
        const coms = commissionEntries.filter((e) => inside(e.receivedDate));
        const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
        const detail = days <= 7 ? 'transaction' : days <= 92 ? 'day' : 'month';
        const sum = (list, value) => fixed(list.reduce((a, x) => a + value(x), 0));
        const salesAmount = sum(dels, deliveryAmount);
        const expenseAmount = sum(exps, (e) => Number(e.amount));
        const groupSum = (list, keyOf, labelOf) => {
          const byKey = new Map();
          for (const x of list) {
            const b = byKey.get(keyOf(x)) ?? { label: labelOf?.(x), count: 0, amount: 0 };
            b.count += 1;
            b.amount += Number(x.amount);
            byKey.set(keyOf(x), b);
          }
          return [...byKey.entries()].map(([key, b]) => ({
            key,
            ...(b.label !== undefined ? { label: b.label } : {}),
            count: b.count,
            amount: fixed(b.amount),
          }));
        };
        const totals = {
          salesAmount,
          salesQuantity: qtyString(dels.reduce((a, d) => a + deliveryQty(d), 0)),
          deliveryCount: dels.length,
          collectionAmount: sum(cols, (c) => Number(c.amount)),
          collectionCount: cols.length,
          collectionByMethod: groupSum(cols, (c) => c.method),
          expenseAmount,
          expenseCount: exps.length,
          expenseByCategory: groupSum(
            exps,
            (e) => e.categoryId,
            (e) => expenseCategories.find((c) => c.id === e.categoryId).nameEn,
          ),
        };
        if (has('purchase.view')) {
          totals.purchaseCount = purs.length;
          totals.purchaseQuantity = qtyString(purs.reduce((a, pu) => a + purchaseQty(pu), 0));
        }
        if (has('product.cost.view')) totals.purchaseAmount = sum(purs, purchaseAmount);
        if (has('commission.view')) {
          totals.commissionAmount = sum(coms, (e) => Number(e.amount));
          totals.commissionCount = coms.length;
        }
        if (has('customer.due.view')) {
          // Due and advance apart: one customer's advance never cancels another's due.
          totals.dueAtEnd = sum(customers, (c) => Math.max(Number(c.currentBalance), 0));
          totals.advanceAtEnd = sum(customers, (c) => Math.max(-Number(c.currentBalance), 0));
        }
        if (has('profit.view')) {
          // The mock has no cost of goods: the shape is what matters to the page. The bridge
          // still adds up exactly, as the API guarantees (docs/API.md).
          const netProfit = Number(salesAmount) - Number(expenseAmount);
          const creditSales = Number(salesAmount) - Number(totals.collectionAmount);
          const stockBuildUp = 0;
          const manualNet = 0;
          const financingNet = financingNetOf(from, to);
          totals.profit = {
            sales: salesAmount,
            cogs: '0.00',
            grossProfit: salesAmount,
            expenses: expenseAmount,
            commission: totals.commissionAmount ?? '0.00',
            netProfit: fixed(netProfit),
            cashFlowNet: fixed(netProfit - creditSales - stockBuildUp - manualNet + financingNet),
            bridge: {
              creditSales: fixed(creditSales),
              stockBuildUp: fixed(stockBuildUp),
              manualNet: fixed(manualNet),
              financingNet: fixed(financingNet),
            },
            costComplete: false,
          };
        }
        if (has('cashbook.view')) {
          const book = cashBookCompute(from, to);
          totals.cash = {
            opening: book.openingBalance,
            in: book.totals.in,
            out: book.totals.out,
            closing: book.closingBalance,
          };
        }
        const out = { from, to, detail, totals };
        if (has('supplier.due.view')) out.suppliers = supplierPosition(from, to);
        const earlier = previousWindow(from, to);
        const ps = salesTotals(earlier);
        const pc = collectionTotals(earlier);
        const pe = expenseTotals(earlier);
        const prev = {
          salesAmount: ps.totalAmount,
          salesQuantity: ps.totalQuantity,
          deliveryCount: ps.totalCount,
          collectionAmount: pc.totalAmount,
          collectionCount: pc.totalCount,
          expenseAmount: pe.totalAmount,
          expenseCount: pe.totalCount,
        };
        if (has('purchase.view')) {
          const pp = purchaseTotals(has('product.cost.view'))(earlier);
          prev.purchaseCount = pp.totalCount;
          prev.purchaseQuantity = pp.totalQuantity;
          if (pp.totalAmount !== undefined) prev.purchaseAmount = pp.totalAmount;
        }
        if (has('commission.view')) {
          const pm = commissionTotals(earlier);
          prev.commissionAmount = pm.totalAmount;
          prev.commissionCount = pm.totalCount;
        }
        const { change } = comparisonOf(totals, earlier, prev);
        out.previous = { ...earlier, ...prev };
        out.change = change;
        if (detail === 'transaction') {
          const tx = {
            deliveries: [...dels].sort(byDateThenCode((d) => d.deliveryDate)).map((d) => ({
              id: d.id,
              code: d.code,
              date: d.deliveryDate,
              customer: customerOf(d.customerId),
              quantity: qtyString(deliveryQty(d)),
              amount: fixed(deliveryAmount(d)),
            })),
            collections: [...cols].sort(byDateThenCode((c) => c.collectionDate)).map((c) => ({
              id: c.id,
              code: c.code,
              date: c.collectionDate,
              customer: customerOf(c.customerId),
              method: c.method,
              amount: c.amount,
            })),
            expenses: [...exps].sort(byDateThenCode((e) => e.expenseDate)).map((e) => ({
              id: e.id,
              code: e.code,
              date: e.expenseDate,
              category: expenseCategories.find((c) => c.id === e.categoryId).nameEn,
              method: e.method,
              amount: e.amount,
              note: e.note,
            })),
          };
          if (has('purchase.view')) {
            tx.purchases = [...purs].sort(byDateThenCode((pu) => pu.purchaseDate)).map((pu) => ({
              id: pu.id,
              code: pu.code,
              date: pu.purchaseDate,
              supplier: supplierOf(pu.supplierId),
              quantity: qtyString(purchaseQty(pu)),
              ...(has('product.cost.view') ? { amount: fixed(purchaseAmount(pu)) } : {}),
            }));
          }
          if (has('commission.view')) {
            tx.commissions = [...coms]
              .sort((a, b) => a.receivedDate.localeCompare(b.receivedDate))
              .map((e) => ({ id: e.id, date: e.receivedDate, amount: e.amount, note: e.note }));
          }
          out.transactions = tx;
        }
        // Day rows for a short window too: the page draws its trend lines from them.
        {
          const keyOf = (date) => (detail === 'month' ? date.slice(0, 7) : date);
          const keys = [];
          for (let t = Date.parse(from); t <= Date.parse(to); t += 86_400_000) {
            const key = keyOf(new Date(t).toISOString().slice(0, 10));
            if (keys.at(-1) !== key) keys.push(key);
          }
          out.rows = keys.map((key) => {
            const at = (date) => keyOf(date) === key;
            const row = {
              key,
              salesAmount: sum(
                dels.filter((d) => at(d.deliveryDate)),
                deliveryAmount,
              ),
              salesQuantity: qtyString(
                dels.filter((d) => at(d.deliveryDate)).reduce((a, d) => a + deliveryQty(d), 0),
              ),
              collectionAmount: sum(
                cols.filter((c) => at(c.collectionDate)),
                (c) => Number(c.amount),
              ),
              expenseAmount: sum(
                exps.filter((e) => at(e.expenseDate)),
                (e) => Number(e.amount),
              ),
            };
            const dayPurs = purs.filter((pu) => at(pu.purchaseDate));
            if (has('purchase.view')) {
              row.purchaseQuantity = qtyString(dayPurs.reduce((a, pu) => a + purchaseQty(pu), 0));
            }
            if (has('product.cost.view')) row.purchaseAmount = sum(dayPurs, purchaseAmount);
            if (has('commission.view')) {
              row.commissionAmount = sum(
                coms.filter((e) => at(e.receivedDate)),
                (e) => Number(e.amount),
              );
            }
            return row;
          });
          // Months before the first one with anything in it are left out (an "All time" window).
          if (detail === 'month') {
            const dates = [
              ...dels.map((d) => d.deliveryDate),
              ...cols.map((c) => c.collectionDate),
              ...exps.map((e) => e.expenseDate),
              ...purs.map((pu) => pu.purchaseDate),
              ...coms.map((e) => e.receivedDate),
            ].sort();
            const first = dates[0] ? keyOf(dates[0]) : out.rows.at(-1)?.key;
            out.rows = out.rows.filter((row) => row.key >= first);
          }
        }
        // Typed opening-balance months: one `openingRow` (not with month detail), in the totals.
        {
          const typed = detail === 'month' ? [] : typedIn(from, to);
          out.openingRow = null;
          if (typed.length > 0) {
            const total = (key) => typed.reduce((a, o) => a + Number(o[key]), 0);
            const row = {
              key: 'opening',
              salesAmount: fixed(total('salesAmount')),
              salesQuantity: qtyString(total('salesQuantity')),
              collectionAmount: fixed(total('collectionAmount')),
              expenseAmount: fixed(total('expenseAmount')),
            };
            if (has('purchase.view')) row.purchaseQuantity = qtyString(total('purchaseQuantity'));
            if (has('product.cost.view')) row.purchaseAmount = fixed(total('purchaseAmount'));
            if (has('commission.view')) row.commissionAmount = fixed(total('commissionAmount'));
            out.openingRow = row;
            for (const key of Object.keys(row)) {
              if (key === 'key' || totals[key] === undefined) continue;
              totals[key] = key.endsWith('Quantity')
                ? qtyString(Number(totals[key]) + Number(row[key]))
                : fixed(Number(totals[key]) + Number(row[key]));
            }
          }
        }
        return send(res, 200, out);
      }
      if (rest === 'reports/daily-summary' && req.method === 'GET') {
        if (!need('report.view')) return;
        const date = url.searchParams.get('date') || today();
        const dayOrders = orders.filter((o) => o.status === 'active' && o.orderDate === date);
        const dayDeliveries = deliveries.filter(
          (d) => d.status === 'active' && d.deliveryDate === date,
        );
        const dayCollections = collections.filter(
          (c) => c.status === 'active' && c.collectionDate === date,
        );
        const dayExpenses = expenses.filter((e) => e.status === 'active' && e.expenseDate === date);
        const stat = (list, amountOf) => ({
          count: list.length,
          amount: fixed(list.reduce((a, x) => a + amountOf(x), 0)),
        });
        const out = {
          date,
          orders: stat(dayOrders, (o) => deliveryAmount(o)),
          deliveries: stat(dayDeliveries, (d) => deliveryAmount(d)),
          collections: stat(dayCollections, (c) => Number(c.amount)),
          expenses: stat(dayExpenses, (e) => Number(e.amount)),
        };
        if (perms.includes('cashbook.view')) {
          const cb = cashBookCompute(date, date);
          out.cash = {
            openingBalance: cb.openingBalance,
            closingBalance: cb.closingBalance,
            net: cb.totals.net,
          };
        }
        return send(res, 200, out);
      }
      let lm = rest.match(/^customers\/([^/]+)\/ledger$/);
      if (lm && req.method === 'GET') {
        if (!need('customer.due.view')) return;
        const customer = customers.find((c) => c.id === lm[1]);
        if (!customer)
          return err(res, 404, 'Customer not found', 'CUSTOMER_NOT_FOUND', 'customerId');
        refreshCustomer(customer);
        const f = Object.fromEntries(url.searchParams);
        const list = ledger.filter(
          (e) =>
            e.customerId === customer.id &&
            (!f.from || e.entryDate >= f.from) &&
            (!f.to || e.entryDate <= f.to),
        );
        // `all=true` (a printed statement): oldest first, with the balance after each line.
        const print = f.all === 'true';
        let running = Number(customer.openingBalance);
        const pg = print
          ? {
              items: [...list].reverse().map((e) => {
                running += Number(e.amount);
                return { ...e, balanceAfter: running.toFixed(2) };
              }),
              page: 1,
              pageSize: 2000,
              total: list.length,
            }
          : pageOf(list, page);
        return send(res, 200, {
          ...(print
            ? {
                periodOpeningBalance: customer.openingBalance,
                periodClosingBalance: customer.currentBalance,
              }
            : {}),
          customer: {
            id: customer.id,
            code: customer.code,
            nameEn: customer.nameEn,
            openingBalance: customer.openingBalance,
            deliveredAmount: customer.deliveredAmount,
            collectedAmount: customer.collectedAmount,
            currentBalance: customer.currentBalance,
            creditLimit: customer.creditLimit,
          },
          ...pg,
          items: pg.items.map((e) => {
            const copy = { ...e };
            delete copy.customerId;
            return copy;
          }),
        });
      }
      // ---- Stock ----
      if (rest === 'stock' && req.method === 'GET') {
        if (!need('stock.view')) return;
        const cat = url.searchParams.get('categoryId');
        const list = products
          .filter(
            (p) =>
              activeOk(p) &&
              (!cat || p.category.id === cat) &&
              match(search, p.nameEn, p.nameBn, p.code),
          )
          .sort((a, b) => (a.nameEn < b.nameEn ? -1 : 1));
        const pg = pageOf(list, page);
        return send(res, 200, { ...pg, items: pg.items.map((p) => stockRow(p, perms)) });
      }
      let sm = rest.match(/^stock\/([^/]+)\/movements$/);
      if (sm && req.method === 'GET') {
        if (!need('stock.view')) return;
        const p = products.find((x) => x.id === sm[1]);
        if (!p) return err(res, 404, 'Product not found', 'PRODUCT_NOT_FOUND');
        const kind = url.searchParams.get('kind');
        const list = movements.filter((m) => m.productId === p.id && (!kind || m.kind === kind));
        const pg = pageOf(list, page);
        const row = stockRow(p, perms);
        delete row.lastPurchasePrice;
        delete row.lastPurchasedAt;
        return send(res, 200, {
          product: row,
          ...pg,
          items: pg.items.map((m) => {
            const copy = { ...m };
            delete copy.productId;
            if (perms.includes('product.cost.view')) {
              const bought = purchases.find((pu) => pu.id === m.source.id);
              copy.purchaseUnitPrice =
                bought?.items.find((i) => i.productId === p.id)?.unitPrice ?? null;
            }
            return copy;
          }),
        });
      }
      if (rest === 'stock/adjustments' && req.method === 'POST') {
        if (!need('stock.adjust')) return;
        const p = products.find((x) => x.id === body.productId);
        if (!p) return err(res, 404, 'Product not found', 'PRODUCT_NOT_FOUND');
        if (!/^-?[1-9]\d*$/.test(String(body.quantity ?? '')))
          return err(res, 400, 'Quantity is not valid', 'QUANTITY_INVALID', 'quantity');
        if (!body.reason || body.reason.trim().length < 3)
          return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
        const q = Number(body.quantity);
        const used = adjustedToday.get(`${email}:${p.id}`) ?? 0;
        if (!perms.includes('stock.adjust.large') && used + Math.abs(q) > ADJUST_LIMIT)
          return send(res, 403, {
            statusCode: 403,
            message: 'This adjustment is above your daily limit; send a change request instead',
            code: 'ADJUSTMENT_APPROVAL_REQUIRED',
            field: 'quantity',
            errors: [{ field: 'quantity', code: 'ADJUSTMENT_APPROVAL_REQUIRED', message: 'x' }],
            details: { limit: String(ADJUST_LIMIT), usedToday: String(used) },
          });
        const short = moveStock(
          p,
          q,
          'adjustment',
          { type: 'adjustment', id: null, code: null },
          body.reason.trim(),
          me.user,
        );
        if (short)
          return send(res, 409, {
            statusCode: 409,
            message: 'Not enough stock',
            code: 'STOCK_INSUFFICIENT',
            field: 'quantity',
            errors: [{ field: 'quantity', code: 'STOCK_INSUFFICIENT', message: 'x' }],
            details: short,
          });
        adjustedToday.set(`${email}:${p.id}`, used + Math.abs(q));
        return send(res, 201, stockRow(p, perms));
      }
      if (rest === 'change-requests' || rest.startsWith('change-requests/')) {
        const sub = rest.slice('change-requests'.length).replace(/^\//, '');
        const records = {
          product: products,
          customer: customers,
          product_category: categories,
          purchase: purchases,
          product_stock: products,
          sales_order: orders,
          delivery: deliveries,
          collection: collections,
        };
        /** Field rules, including the dynamic purchase line fields (items.<id>.quantity). */
        const ruleOf = (type, field) => {
          if (type === 'purchase') {
            if (field === 'purchaseDate')
              return { see: null, apply: 'purchase.edit', label: 'Purchase date' };
            if (field === 'note' || field === 'supplierReference')
              return {
                see: null,
                apply: 'purchase.create',
                label: field === 'note' ? 'Note' : 'Paper number',
              };
            const m = /^items\.([^.]+)\.(quantity|unitPrice)$/.exec(field);
            if (m)
              return m[2] === 'quantity'
                ? { see: null, apply: 'purchase.edit', label: 'Bags' }
                : { see: 'product.cost.view', apply: 'purchase.edit', label: 'Price' };
            return undefined;
          }
          if (type === 'product_stock')
            return field === 'adjustBy'
              ? { see: null, apply: 'stock.adjust.large', label: 'Stock change' }
              : undefined;
          if (type === 'sales_order') {
            if (['orderDate', 'deliveryWindow', 'deliverBy', 'note'].includes(field))
              return { see: null, apply: 'sale.edit', label: field };
            const line = /^items\.([^.]+)\.(quantity|unitPrice)$/.exec(field);
            if (line)
              return {
                see: null,
                apply: 'sale.edit',
                label: line[2] === 'quantity' ? 'Quantity' : 'Price',
              };
            return undefined;
          }
          if (type === 'delivery') {
            if (['deliveryDate', 'transportReference', 'note'].includes(field))
              return { see: null, apply: 'delivery.edit', label: field };
            const line = /^items\.([^.]+)\.quantity$/.exec(field);
            return line ? { see: null, apply: 'delivery.edit', label: 'Quantity' } : undefined;
          }
          if (type === 'collection') {
            if (field === 'amount')
              return { see: 'collection.view', apply: 'collection.edit', label: 'Amount' };
            if (['collectionDate', 'method', 'reference', 'note'].includes(field))
              return { see: null, apply: 'collection.edit', label: field };
            return undefined;
          }
          return CHANGE_FIELDS[type]?.[field];
        };
        const valueOf = (type, rec, field) => {
          const line =
            ['purchase', 'sales_order', 'delivery'].includes(type) &&
            /^items\.([^.]+)\.(quantity|unitPrice)$/.exec(field);
          if (line) return rec.items.find((i) => i.id === line[1])?.[line[2]];
          if (type === 'product_stock') return null;
          return rec[field];
        };
        const visible = (type, field) => {
          const rule = ruleOf(type, field);
          return rule && (!rule.see || perms.includes(rule.see));
        };
        const only = (type, obj) =>
          obj && Object.fromEntries(Object.entries(obj).filter(([k]) => visible(type, k)));
        const labelOf = (type, rec) =>
          type === 'product_category'
            ? rec.nameEn
            : ['purchase', 'sales_order', 'delivery', 'collection'].includes(type)
              ? rec.code
              : `${rec.code} ${rec.nameEn}`;
        const stockLine = (product, delta) => {
          const before = stockOf.get(product.id) ?? 0;
          return {
            key: `stock.${product.id}`,
            label: `Stock ${product.code}`,
            before: qtyString(before),
            after: qtyString(before + delta),
            delta: `${delta >= 0 ? '+' : ''}${delta}`,
            unit: product.unitKey,
          };
        };
        const impactOf = (type, rec, change, kind = 'edit') => {
          if (type === 'purchase') {
            const lines = [];
            for (const item of rec.items) {
              const product = products.find((x) => x.id === item.productId);
              const q = change[`items.${item.id}.quantity`];
              const delta =
                kind === 'void'
                  ? -Number(item.quantity)
                  : q !== undefined
                    ? Number(q) - Number(item.quantity)
                    : 0;
              if (delta !== 0) lines.push(stockLine(product, delta));
            }
            return lines;
          }
          if (type === 'product_stock') return [stockLine(rec, Number(change.adjustBy))];
          if (type === 'sales_order') {
            if (kind === 'void')
              return [
                {
                  key: 'order.remainingQuantity',
                  label: 'Left to deliver',
                  before: qtyString(
                    rec.items.reduce(
                      (a, i) => a + Number(i.quantity) - Number(i.deliveredQuantity),
                      0,
                    ),
                  ),
                  after: '0',
                },
              ];
            const before = sumMoneyStr(rec.items.map((i) => lineTotal(i.quantity, i.unitPrice)));
            const after = sumMoneyStr(
              rec.items.map((i) =>
                lineTotal(
                  change[`items.${i.id}.quantity`] ?? i.quantity,
                  change[`items.${i.id}.unitPrice`] ?? i.unitPrice,
                ),
              ),
            );
            return [{ key: 'order.totalAmount', label: 'Order total', before, after }];
          }
          if (type === 'delivery' || type === 'collection') {
            const amount =
              type === 'collection'
                ? rec.amount
                : sumMoneyStr(rec.items.map((i) => lineTotal(i.quantity, i.unitPrice)));
            return [
              {
                key: 'customer.currentBalance',
                label: 'Customer balance',
                before: customers.find((c) => c.id === rec.customerId).currentBalance,
                after: fixed(
                  addMoney(
                    customers.find((c) => c.id === rec.customerId).currentBalance,
                    kind === 'void' ? (type === 'collection' ? amount : -amount) : 0,
                  ),
                ),
              },
            ];
          }
          return Object.entries(only(type, change)).flatMap(([field, after]) => {
            const before = rec[field];
            const line = {
              key: `${type}.${field}`,
              label: CHANGE_FIELDS[type][field].label,
              before,
              after,
            };
            if (field === 'isActive' && after === false) line.note = INACTIVE_NOTE;
            const lines = [line];
            if (type === 'customer' && field === 'openingBalance' && visible(type, field)) {
              const delta = (Number(after) - Number(before)).toFixed(2);
              lines.push({
                key: 'customer.currentBalance',
                label: 'Current balance',
                before: rec.currentBalance,
                after: (Number(rec.currentBalance) + Number(delta)).toFixed(2),
                delta: `${Number(delta) >= 0 ? '+' : ''}${delta}`,
              });
            }
            return lines;
          });
        };
        const summaryOf = (type, snap, change) =>
          Object.keys(change ?? {})
            .map((f) =>
              visible(type, f)
                ? `${ruleOf(type, f).label}: ${snap[f]} → ${change[f]}`
                : `${ruleOf(type, f).label} changed`,
            )
            .join('; ');
        const view = (cr, full) => {
          const rec = records[cr.entityType].find((x) => x.id === cr.entityId);
          const base = {
            id: cr.id,
            entityType: cr.entityType,
            entityId: cr.entityId,
            entityLabel: cr.entityLabel,
            kind: cr.kind,
            summary:
              cr.kind === 'void'
                ? `Void ${cr.entityType.replace('_', ' ')}`
                : summaryOf(cr.entityType, cr.snapshot, cr.proposedChange),
            status: cr.status,
            requestedBy: cr.requestedBy,
            requestedAt: cr.requestedAt,
            decidedBy: cr.decidedBy,
            decidedAt: cr.decidedAt,
          };
          if (!full) return base;
          const stale =
            cr.status === 'stale' ||
            (cr.status === 'pending' &&
              cr.entityType !== 'product_stock' &&
              rec.updatedAt > cr.requestedAt);
          return {
            ...base,
            reason: cr.reason,
            snapshot: cr.kind === 'void' ? null : only(cr.entityType, cr.snapshot),
            proposedChange: cr.kind === 'void' ? null : only(cr.entityType, cr.proposedChange),
            impact:
              cr.status === 'pending'
                ? impactOf(cr.entityType, rec, cr.proposedChange ?? {}, cr.kind)
                : null,
            isStale: stale,
            decisionNote: cr.decisionNote,
            appliedAt: cr.appliedAt,
          };
        };
        const readBody = () => {
          const type = body.entityType;
          const list = records[type];
          if (!list)
            return [
              null,
              err(res, 400, 'Unknown record type', 'ENTITY_TYPE_UNKNOWN', 'entityType'),
            ];
          const rec = list.find((x) => x.id === body.entityId);
          if (!rec)
            return [null, err(res, 404, 'Record not found', 'RECORD_NOT_FOUND', 'entityId')];
          const change = {};
          const kind = body.kind === 'void' ? 'void' : 'edit';
          if (kind === 'void') {
            if (!['purchase', 'sales_order', 'delivery', 'collection'].includes(type))
              return [null, err(res, 400, 'Cannot be voided', 'VOID_NOT_SUPPORTED', 'kind')];
            return [{ type, rec, change, kind }, null];
          }
          for (const [k, v] of Object.entries(body.proposedChange ?? {})) {
            if (!ruleOf(type, k))
              return [
                null,
                err(
                  res,
                  400,
                  'Field cannot be changed by request',
                  'FIELD_NOT_CHANGEABLE',
                  `proposedChange.${k}`,
                ),
              ];
            if (!visible(type, k)) return [null, err(res, 403, 'Access denied', 'ACCESS_DENIED')];
            const asIs =
              k === 'isActive' ||
              k === 'adjustBy' ||
              k.endsWith('.quantity') ||
              [
                'purchaseDate',
                'note',
                'supplierReference',
                'orderDate',
                'deliveryWindow',
                'deliverBy',
                'deliveryDate',
                'collectionDate',
                'method',
                'transportReference',
                'reference',
              ].includes(k);
            change[k] = asIs ? v : money(v);
          }
          if (!Object.keys(change).length)
            return [null, err(res, 400, 'Empty change', 'PROPOSED_CHANGE_EMPTY', 'proposedChange')];
          return [{ type, rec, change, kind }, null];
        };

        if (sub === 'preview' && req.method === 'POST') {
          if (!perms.includes('change.request') && !perms.includes('change.approve'))
            return err(res, 403, 'Access denied');
          const [ok] = readBody();
          if (!ok) return;
          return send(res, 200, {
            entityLabel: labelOf(ok.type, ok.rec),
            impact: impactOf(ok.type, ok.rec, ok.change, ok.kind),
          });
        }
        if (sub === '' && req.method === 'POST') {
          if (!need('change.request')) return;
          const key = req.headers['idempotency-key'];
          const seen = key && idempotency.get(`${email}:${key}`);
          if (seen) return send(res, 200, view(seen, true));
          if (!body.reason || body.reason.trim().length < 3)
            return err(
              res,
              400,
              'reason must be longer than or equal to 3 characters',
              'REASON_TOO_SHORT',
              'reason',
            );
          const [ok] = readBody();
          if (!ok) return;
          const pending = changeRequests.find(
            (c) => c.entityId === ok.rec.id && c.status === 'pending',
          );
          if (pending) {
            // The id only when the requester may open it (own, or change.view.all).
            const visibleToMe =
              pending.requestedBy.id === me.user.id || perms.includes('change.view.all');
            return send(res, 409, {
              statusCode: 409,
              message: 'This record already has a pending change request',
              code: 'CHANGE_REQUEST_PENDING_EXISTS',
              ...(visibleToMe ? { changeRequestId: pending.id } : {}),
            });
          }
          const cr = {
            id: `cr${changeRequests.length + 1}`,
            entityType: ok.type,
            entityId: ok.rec.id,
            entityLabel: labelOf(ok.type, ok.rec),
            kind: ok.kind,
            snapshot: Object.fromEntries(
              Object.keys(ok.change).map((k) => [k, valueOf(ok.type, ok.rec, k)]),
            ),
            proposedChange: ok.kind === 'void' ? null : ok.change,
            status: 'pending',
            reason: body.reason.trim(),
            requestedBy: { id: me.user.id, name: me.user.name },
            requestedAt: new Date().toISOString(),
            decidedBy: null,
            decidedAt: null,
            decisionNote: null,
            appliedAt: null,
          };
          changeRequests.unshift(cr);
          if (key) idempotency.set(`${email}:${key}`, cr);
          return send(res, 201, view(cr, true));
        }
        const filterList = (list) => {
          const status = url.searchParams.get('status');
          const type = url.searchParams.get('entityType');
          const eid = url.searchParams.get('entityId');
          return list.filter(
            (c) =>
              (!status || c.status === status) &&
              (!type || c.entityType === type) &&
              (!eid || c.entityId === eid),
          );
        };
        if (sub === 'mine' && req.method === 'GET') {
          if (!need('change.view.own')) return;
          const list = filterList(changeRequests.filter((c) => c.requestedBy.id === me.user.id));
          const pg = pageOf(list, page);
          return send(res, 200, { ...pg, items: pg.items.map((c) => view(c, false)) });
        }
        if (sub === '' && req.method === 'GET') {
          if (!need('change.view.all')) return;
          const pg = pageOf(filterList(changeRequests), page);
          return send(res, 200, { ...pg, items: pg.items.map((c) => view(c, false)) });
        }
        if (sub === 'pending-count' && req.method === 'GET') {
          if (!need('change.view.all')) return;
          return send(res, 200, {
            count: changeRequests.filter((c) => c.status === 'pending').length,
          });
        }
        const m2 = sub.match(/^([^/]+)(?:\/(approve|reject|cancel))?$/);
        const cr = m2 && changeRequests.find((c) => c.id === m2[1]);
        const own = cr && cr.requestedBy.id === me.user.id;
        if (!cr || !(own ? perms.includes('change.view.own') : perms.includes('change.view.all')))
          return err(res, 404, 'Change request not found', 'CHANGE_REQUEST_NOT_FOUND');
        const action = m2[2];
        if (!action && req.method === 'GET') return send(res, 200, view(cr, true));
        if (req.method !== 'POST') return err(res, 404, 'Not Found', 'ROUTE_NOT_FOUND');
        if (action === 'cancel') {
          if (!own) return err(res, 404, 'Change request not found', 'CHANGE_REQUEST_NOT_FOUND');
          if (cr.status !== 'pending')
            return err(res, 409, 'Already decided', 'CHANGE_REQUEST_ALREADY_DECIDED');
          cr.status = 'cancelled';
          cr.decidedAt = new Date().toISOString();
          return send(res, 200, view(cr, true));
        }
        if (!need('change.approve')) return;
        if (own)
          return err(
            res,
            403,
            'You cannot decide your own change request',
            'SELF_DECISION_FORBIDDEN',
          );
        if (cr.status !== 'pending')
          return err(res, 409, 'Already decided', 'CHANGE_REQUEST_ALREADY_DECIDED');
        const rec = records[cr.entityType].find((x) => x.id === cr.entityId);
        const decided = () => {
          cr.decidedBy = { id: me.user.id, name: me.user.name };
          cr.decidedAt = new Date().toISOString();
          cr.decisionNote = body.note?.trim() || null;
        };
        if (action === 'reject') {
          if (!body.note || body.note.trim().length < 3)
            return err(
              res,
              400,
              'note must be longer than or equal to 3 characters',
              'NOTE_TOO_SHORT',
              'note',
            );
          cr.status = 'rejected';
          decided();
          return send(res, 200, view(cr, true));
        }
        if (cr.entityType !== 'product_stock' && rec.updatedAt > cr.requestedAt) {
          cr.status = 'stale';
          return err(res, 409, 'The record changed after this request was made', 'STALE_REQUEST');
        }
        const stockShort = (details) =>
          send(res, 409, {
            statusCode: 409,
            message: 'Not enough stock',
            code: 'STOCK_INSUFFICIENT',
            details,
          });
        if (cr.kind === 'void') {
          const voidPermission = {
            purchase: 'purchase.void',
            sales_order: 'sale.void',
            delivery: 'delivery.void',
            collection: 'collection.void',
          }[cr.entityType];
          if (!need(voidPermission)) return;
          if (cr.entityType === 'purchase') {
            const short = voidPurchase(rec, cr.reason, cr.requestedBy);
            if (short) return stockShort(short);
          } else if (cr.entityType === 'sales_order') {
            const blocked = voidOrder(rec, cr.reason, cr.requestedBy);
            if (blocked) return err(res, 409, 'Active deliveries exist', blocked);
          } else if (cr.entityType === 'delivery') {
            voidDelivery(rec, cr.reason, cr.requestedBy);
          } else {
            voidCollection(rec, cr.reason, cr.requestedBy);
          }
        } else {
          for (const f of Object.keys(cr.proposedChange))
            if (!perms.includes(ruleOf(cr.entityType, f).apply))
              return err(res, 403, 'Access denied');
          if (cr.entityType === 'product_stock') {
            const short = moveStock(
              rec,
              Number(cr.proposedChange.adjustBy),
              'adjustment',
              { type: 'adjustment', id: null, code: null },
              cr.reason,
              cr.requestedBy,
            );
            if (short) return stockShort(short);
          } else if (cr.entityType === 'purchase') {
            for (const [f, v] of Object.entries(cr.proposedChange)) {
              const m = /^items\.([^.]+)\.(quantity|unitPrice)$/.exec(f);
              if (!m) rec[f] = v;
              else if (m[2] === 'unitPrice') rec.items.find((i) => i.id === m[1]).unitPrice = v;
              else {
                const item = rec.items.find((i) => i.id === m[1]);
                const short = moveStock(
                  products.find((x) => x.id === item.productId),
                  Number(v) - Number(item.quantity),
                  'purchase_edit',
                  { type: 'purchase', id: rec.id, code: rec.code },
                  cr.reason,
                  cr.requestedBy,
                );
                if (short) return stockShort(short);
                item.quantity = String(v);
              }
            }
            rec.updatedAt = new Date().toISOString();
            for (const i of rec.items) recomputeLast(i.productId);
          } else if (['sales_order', 'delivery', 'collection'].includes(cr.entityType)) {
            for (const [f, v] of Object.entries(cr.proposedChange)) {
              const line = /^items\.([^.]+)\.(quantity|unitPrice)$/.exec(f);
              if (!line) {
                rec[f] = v;
                continue;
              }
              const item = rec.items.find((i) => i.id === line[1]);
              if (line[2] === 'unitPrice') item.unitPrice = v;
              else item.quantity = String(v);
            }
            rec.updatedAt = new Date().toISOString();
            refreshCustomer(customers.find((c) => c.id === rec.customerId));
          } else {
            Object.assign(rec, cr.proposedChange, { updatedAt: new Date().toISOString() });
          }
        }
        cr.status = 'approved';
        decided();
        cr.appliedAt = cr.decidedAt;
        return send(res, 200, view(cr, true));
      }
      if (rest === 'users' && req.method === 'GET')
        return need('users.view') && send(res, 200, pageOf(members, page));
      if (rest === 'users/lookup' && req.method === 'POST') {
        if (!need('users.manage')) return;
        const id = String(body.identifier ?? '')
          .trim()
          .toLowerCase();
        if (!id)
          return err(
            res,
            400,
            'identifier should not be empty',
            'IDENTIFIER_REQUIRED',
            'identifier',
          );
        const phone = normalizePhone(id);
        const known = Object.values(USERS).map((u) => u.user);
        const hit = [...known, OUTSIDER].find(
          (u) => u.email === id || (phone && u.phone === phone),
        );
        if (!hit) return err(res, 404, 'User not found', 'USER_NOT_FOUND');
        const member = members.find((m) => m.id === hit.id);
        return send(res, 200, {
          id: hit.id,
          name: hit.name,
          isActive: hit.isActive,
          isPlatformOwner: Boolean(hit.isPlatformOwner),
          hasAccess: Boolean(hit.isPlatformOwner || member),
          role: member?.role ?? null,
        });
      }
      let r = rest.match(/^users\/([^/]+)\/access$/);
      if (r && req.method === 'POST') {
        if (!need('users.manage')) return;
        const hit = [OUTSIDER, ...members].find((u) => u.id === r[1]);
        if (!hit) return err(res, 404, 'User not found', 'USER_NOT_FOUND');
        const existing = members.find((m) => m.id === hit.id);
        if (existing) existing.role = body.roleKey;
        else
          members.push({
            id: hit.id,
            name: hit.name,
            email: hit.email,
            phone: hit.phone,
            isActive: hit.isActive,
            isPlatformOwner: false,
            lastLoginAt: null,
            role: body.roleKey,
          });
        return send(res, 200, { id: hit.id, role: body.roleKey });
      }
      r = rest.match(/^products\/([^/]+)$/);
      if (r && req.method === 'GET') {
        const p = products.find((x) => x.id === r[1]);
        return (
          need('product.view') &&
          (p
            ? send(res, 200, hide(perms, p, COST_FIELDS, 'product.cost.view'))
            : err(res, 404, 'Product not found', 'PRODUCT_NOT_FOUND'))
        );
      }
      if (r && req.method === 'PATCH') {
        const p = products.find((x) => x.id === r[1]);
        if (!p) return err(res, 404, 'Product not found', 'PRODUCT_NOT_FOUND');
        for (const [field, code] of [
          ['purchasePrice', 'PURCHASE_PRICE_NOT_ALLOWED'],
          ['lastPurchasePrice', 'LAST_PURCHASE_PRICE_NOT_ALLOWED'],
        ])
          if (field in body) return err(res, 400, `${field} cannot be set`, code, field);
        if ('isActive' in body) {
          if (!need('product.deactivate')) return;
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
          p.isActive = body.isActive;
        } else if (!need('product.manage')) return;
        for (const k of ['nameEn', 'nameBn']) if (k in body) p[k] = body[k];
        p.updatedAt = new Date().toISOString();
        return send(res, 200, hide(perms, p, COST_FIELDS, 'product.cost.view'));
      }
      const dueFields = [
        'openingBalance',
        'currentBalance',
        'creditLimit',
        'deliveredAmount',
        'collectedAmount',
      ];
      if (rest === 'territory' && req.method === 'GET') {
        if (!need('territory.view')) return;
        const active = url.searchParams.get('active') ?? 'true';
        const keep = (x) => active === 'all' || String(x.isActive) === active;
        const liveCustomers = customers.filter((c) => c.isActive);
        const count = (key, id) => liveCustomers.filter((c) => c[key]?.id === id).length;
        const counted = (list, key) =>
          list.filter(keep).map((x) => ({ ...x, customerCount: count(key, x.id) }));
        return send(res, 200, {
          zones: counted(territoryStore.zone, 'zone'),
          territories: counted(territoryStore.territory, 'territory').map((x) => ({
            ...x,
            sr: treeSr('territoryId', x.id),
          })),
          areas: counted(customerAreas, 'area').map((a) => ({
            ...a,
            territoryId: a.territoryId ?? null,
            sr: treeSr('areaId', a.id),
          })),
          routes: counted(territoryStore.route, 'route'),
          markets: counted(territoryStore.market, 'market'),
          customersWithoutArea: liveCustomers.filter((c) => !c.area).length,
        });
      }
      if (rest === 'sr-performance' && req.method === 'GET') {
        if (!need('sr.performance.view')) return;
        const month = url.searchParams.get('month') ?? today().slice(0, 7);
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
          return err(res, 400, 'Validation failed', 'VALIDATION_FAILED');
        const mayDue = perms.includes('customer.due.view');
        const pg = pageOf(salesmenOfBusiness, page);
        return send(res, 200, {
          month,
          ...pg,
          items: pg.items.map((u) => srMonth(u, month, mayDue)),
        });
      }
      if (
        rest.startsWith('sr-performance/') &&
        rest !== 'sr-performance/me' &&
        req.method === 'GET'
      ) {
        if (!need('sr.performance.view')) return;
        const month = url.searchParams.get('month') ?? today().slice(0, 7);
        const user = salesmenOfBusiness.find((u) => u.id === rest.split('/')[1]);
        if (!user) return err(res, 404, 'Not a salesman here', 'SR_NOT_FOUND_OR_INACTIVE');
        return send(res, 200, {
          month,
          ...srMonth(user, month, perms.includes('customer.due.view')),
        });
      }
      if (rest === 'sr-performance/me' && req.method === 'GET') {
        const month = url.searchParams.get('month') ?? today().slice(0, 7);
        const self = salesmenOfBusiness.find((u) => u.id === me.user.id);
        if (me.businesses[0].role.key !== 'salesman' || !self)
          return err(res, 404, 'Only a salesman has targets', 'SR_NOT_FOUND_OR_INACTIVE');
        return send(res, 200, {
          month,
          ...srMonth(self, month, perms.includes('customer.due.view')),
        });
      }
      if (rest === 'sr-targets' && req.method === 'PUT') {
        if (!need('sr.target.manage')) return;
        const user = salesmenOfBusiness.find((u) => u.id === body.userId);
        if (!user) return err(res, 400, 'Not a salesman', 'SR_NOT_FOUND_OR_INACTIVE', 'userId');
        const wholeTaka = (v) => v == null || /^\d{1,12}(\.0{1,2})?$/.test(String(v));
        const invalid = [
          ...(wholeTaka(body.salesTarget)
            ? []
            : [{ field: 'salesTarget', code: 'SALES_TARGET_INVALID', message: 'x' }]),
          ...(wholeTaka(body.collectionTarget)
            ? []
            : [{ field: 'collectionTarget', code: 'COLLECTION_TARGET_INVALID', message: 'x' }]),
        ];
        // The mock business sells in bags only (whole numbers), as GET product-units says.
        const quantities = body.quantities ?? [];
        for (const [n, q] of quantities.entries()) {
          if (q.unitKey !== 'bag')
            return err(res, 400, 'Unknown unit', 'UNIT_UNKNOWN', `quantities.${n}.unitKey`);
          if (!/^\d{1,12}$/.test(String(q.quantity)) || Number(q.quantity) <= 0)
            return err(res, 400, 'Bad quantity', 'QUANTITY_INVALID', `quantities.${n}.quantity`);
        }
        if (quantities.length === 0 && body.salesTarget == null && body.collectionTarget == null)
          return err(res, 400, 'No target', 'SR_TARGET_REQUIRED');
        if (invalid.length)
          return send(res, 400, {
            statusCode: 400,
            message: 'Validation failed',
            code: 'VALIDATION_FAILED',
            errors: invalid,
          });
        const key = `${user.id}:${body.month}`;
        const before = srTargets.get(key);
        srTargets.set(key, {
          quantities: quantities.map((q) => ({ unitKey: q.unitKey, quantity: String(q.quantity) })),
          salesTarget: body.salesTarget == null ? null : money(body.salesTarget),
          collectionTarget: body.collectionTarget == null ? null : money(body.collectionTarget),
          note: body.note ?? null,
          version: (before?.version ?? 0) + 1,
          updatedBy: { id: me.user.id, name: me.user.name },
          updatedAt: new Date().toISOString(),
        });
        return send(res, 200, {
          month: body.month,
          ...srMonth(user, body.month, perms.includes('customer.due.view')),
        });
      }
      if (rest === 'territory-scope' && req.method === 'GET') {
        if (!need('customer.view')) return;
        return perms.includes('territory.all')
          ? send(res, 200, { all: true, areaIds: [] })
          : send(res, 200, { all: false, areaIds: areasOfSr(me.user.id) });
      }
      if (rest === 'sr-assignments/salesmen' && req.method === 'GET') {
        if (!need('sr.assign')) return;
        return send(res, 200, { items: salesmenOfBusiness });
      }
      if (rest === 'sr-assignments' && req.method === 'GET') {
        if (!need('territory.view')) return;
        const status = url.searchParams.get('status') ?? 'open';
        const list = srAssignments
          .filter((a) => status === 'all' || (status === 'open') === (a.endsOn === null))
          .slice()
          .reverse()
          .map(srAssignmentOut);
        return send(res, 200, pageOf(list, Number(url.searchParams.get('page') ?? '1')));
      }
      if (rest === 'sr-assignments' && req.method === 'POST') {
        if (!need('sr.assign')) return;
        const key = body.areaId ? 'areaId' : 'territoryId';
        if (Boolean(body.areaId) === Boolean(body.territoryId))
          return err(res, 400, 'Give either an area or a territory', 'SR_TARGET_INVALID');
        if (!salesmenOfBusiness.some((u) => u.id === body.userId))
          return err(res, 400, 'Salesman not found', 'SR_NOT_FOUND_OR_INACTIVE', 'userId');
        const current = openSr(key, body[key]);
        if (current?.userId === body.userId)
          return err(res, 409, 'Already in charge', 'SR_ASSIGNMENT_DUPLICATE', 'userId');
        if (current && !body.replace)
          return err(
            res,
            409,
            'Someone else is in charge',
            key === 'areaId' ? 'AREA_ALREADY_ASSIGNED' : 'TERRITORY_ALREADY_ASSIGNED',
            key,
          );
        if (current) Object.assign(current, { endsOn: '2026-12-29', endReason: 'Handed over' });
        const a = {
          id: `sa${srAssignments.length + 1}`,
          userId: body.userId,
          areaId: body.areaId ?? null,
          territoryId: body.territoryId ?? null,
          startsOn: '2026-12-29',
          endsOn: null,
          endReason: null,
          createdAt: new Date().toISOString(),
        };
        srAssignments.push(a);
        return send(res, 201, srAssignmentOut(a));
      }
      r = rest.match(/^sr-assignments\/([^/]+)\/end$/);
      if (r && req.method === 'POST') {
        if (!need('sr.assign')) return;
        const a = srAssignments.find((x) => x.id === r[1]);
        if (!a) return err(res, 404, 'Not found', 'SR_ASSIGNMENT_NOT_FOUND');
        if (a.endsOn) return err(res, 409, 'Already ended', 'SR_ASSIGNMENT_ALREADY_ENDED');
        Object.assign(a, { endsOn: '2026-12-29', endReason: body.reason || null });
        return send(res, 200, srAssignmentOut(a));
      }
      r = rest.match(/^(zones|territories|routes|markets)(?:\/([^/]+))?$/);
      if (r && (req.method === 'POST' || req.method === 'PATCH')) {
        const level = LEVEL_OF_PATH[r[1]];
        const list = territoryStore[level];
        const field = PARENT_FIELD[level];
        const subject = level === 'route' ? 'SALES_ROUTE' : level.toUpperCase();
        const existing = r[2] ? list.find((x) => x.id === r[2]) : null;
        if (r[2] && !existing) return err(res, 404, `${level} not found`, `${subject}_NOT_FOUND`);
        if ('isActive' in body) {
          if (!need('customer.deactivate')) return;
          if (!body.reason || body.reason.trim().length < 3)
            return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
        } else if (!need('territory.manage')) return;
        const name = body.nameEn?.trim().toLowerCase();
        const sameParent = (x) =>
          !field || level === 'territory' || x[field] === (body[field] ?? existing?.[field]);
        if (
          name &&
          list.some(
            (x) => x.id !== existing?.id && sameParent(x) && x.nameEn.toLowerCase() === name,
          )
        )
          return err(res, 409, 'Name already used', `${subject}_NAME_DUPLICATE`, 'nameEn');
        if (existing) {
          for (const k of ['nameEn', 'nameBn', 'sortOrder', 'isActive', field])
            if (k && k in body) existing[k] = body[k];
          existing.version += 1;
          existing.updatedAt = new Date().toISOString();
          return send(res, 200, existing);
        }
        const created = node(`${level.slice(0, 2)}${list.length + 1}`, body.nameEn, body.nameBn, {
          sortOrder: body.sortOrder ?? 0,
          ...(field ? { [field]: body[field] ?? null } : {}),
        });
        list.push(created);
        if (level === 'zone') {
          const territory = body.alsoTerritory
            ? node(`tr${territoryStore.territory.length + 1}`, body.nameEn, body.nameBn, {
                zoneId: created.id,
              })
            : null;
          if (territory) territoryStore.territory.push(territory);
          return send(res, 201, { ...created, territory });
        }
        return send(res, 201, created);
      }
      if (rest === 'customer-areas' && req.method === 'GET')
        return (
          need('customer.view') &&
          send(res, 200, { items: sorted(customerAreas.filter(activeOk), sort) })
        );
      // The list's filters, shared with the cards above it (`customers/summary`).
      const customerFilter = (c) => {
        const areaId = url.searchParams.get('areaId');
        const hasArea = url.searchParams.get('hasArea');
        const srId = url.searchParams.get('srId');
        return (
          activeOk(c) &&
          (!areaId || c.area?.id === areaId) &&
          ['zoneId', 'territoryId', 'routeId', 'marketId'].every((key) => {
            const id = url.searchParams.get(key);
            return !id || c[key.replace('Id', '')]?.id === id;
          }) &&
          (!hasArea || Boolean(c.area) === (hasArea === 'true')) &&
          (!srId || withSr(c).sr?.id === srId)
        );
      };
      if (rest === 'customers/summary' && req.method === 'GET') {
        if (!need('customer.view') || !need('customer.due.view')) return;
        const list = customers.filter(customerFilter);
        const cents = (v) => Math.round(Number(v) * 100);
        const sum = (rows, pick) => (rows.reduce((a, c) => a + pick(c), 0) / 100).toFixed(2);
        const owing = list.filter((c) => cents(c.currentBalance) > 0);
        const ahead = list.filter((c) => cents(c.currentBalance) < 0);
        const limited = list.filter((c) => c.creditLimit !== null && c.creditLimit !== undefined);
        const over = limited.filter((c) => cents(c.currentBalance) > cents(c.creditLimit));
        return send(res, 200, {
          customerCount: list.length,
          due: sum(owing, (c) => cents(c.currentBalance)),
          dueCount: owing.length,
          advance: sum(ahead, (c) => -cents(c.currentBalance)),
          advanceCount: ahead.length,
          creditLimit: sum(limited, (c) => cents(c.creditLimit)),
          creditLimitCount: limited.length,
          overLimitCount: over.length,
          overLimitAmount: sum(over, (c) => cents(c.currentBalance) - cents(c.creditLimit)),
        });
      }
      if (rest === 'customers' && req.method === 'GET') {
        if (!need('customer.view')) return;
        if (sort === 'balance' && !need('customer.due.view')) return;
        const q = search.replace(/^0/, '');
        const found = customers.filter(
          (c) =>
            customerFilter(c) &&
            (match(search, c.nameEn, c.nameBn, c.code) || Boolean(q && c.phone.includes(q))),
        );
        const list =
          sort === 'balance'
            ? [...found].sort((a, b) => Number(b.currentBalance) - Number(a.currentBalance))
            : sorted(found, sort);
        return send(res, 200, {
          ...pageOf(list, page),
          items: pageOf(list, page).items.map((c) =>
            hide(perms, withSr(c), dueFields, 'customer.due.view'),
          ),
        });
      }
      if (rest === 'customers' && req.method === 'POST') {
        if (!need('customer.manage')) return;
        if (
          ('openingBalance' in body || 'creditLimit' in body) &&
          !perms.includes('customer.due.view')
        )
          return err(res, 403, 'Access denied');
        const phone = normalizePhone(body.phone ?? '');
        if (!phone) return err(res, 400, 'Phone number is not valid', 'PHONE_INVALID', 'phone');
        if (customers.some((c) => c.phone === phone))
          return err(
            res,
            409,
            'A customer with this phone number already exists',
            'PHONE_DUPLICATE',
            'phone',
          );
        const n = customers.length + 1;
        const c = {
          id: `cu${n}`,
          code: `C-${String(n).padStart(5, '0')}`,
          nameEn: body.nameEn,
          nameBn: body.nameBn ?? null,
          phone,
          address: body.address ?? null,
          ...placeOf(
            body.areaId ?? territoryStore.route.find((x) => x.id === body.routeId)?.areaId ?? null,
            body.routeId ?? territoryStore.market.find((x) => x.id === body.marketId)?.routeId,
            body.marketId,
          ),
          openingBalance: body.openingBalance
            ? `${body.openingBalance}`.includes('.')
              ? body.openingBalance
              : `${body.openingBalance}.00`
            : '0.00',
          currentBalance: '0.00',
          creditLimit: body.creditLimit ?? null,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        };
        c.currentBalance = c.openingBalance;
        customers.push(c);
        return send(res, 201, hide(perms, withSr(c), dueFields, 'customer.due.view'));
      }
      r = rest.match(/^customers\/([^/]+)$/);
      if (r && req.method === 'GET') {
        const c = customers.find((x) => x.id === r[1]);
        return (
          need('customer.view') &&
          (c
            ? send(res, 200, hide(perms, withSr(c), dueFields, 'customer.due.view'))
            : err(res, 404, 'Customer not found', 'CUSTOMER_NOT_FOUND'))
        );
      }
      const supplierDueFields = [
        'openingBalance',
        'currentBalance',
        'purchasedAmount',
        'paidAmount',
        'creditLimit',
        'availableCredit',
        'creditUsagePercent',
      ];
      /** Adds the two derived credit figures jesan-api computes in `toResponse`. */
      const withSupplierCredit = (s) => {
        if (s.creditLimit === null || s.creditLimit === undefined) {
          return { ...s, availableCredit: null, creditUsagePercent: null };
        }
        const limit = Number(s.creditLimit);
        const due = Number(s.currentBalance);
        const available = (limit - due).toFixed(2);
        const percent = limit === 0 ? null : ((Math.max(0, due) / limit) * 100).toFixed(1);
        return { ...s, availableCredit: available, creditUsagePercent: percent };
      };
      if (rest === 'suppliers' && req.method === 'GET') {
        if (!need('supplier.view')) return;
        const hasDue = url.searchParams.get('hasDue');
        const dueMatch = (s) => {
          const v = Number(s.currentBalance ?? '0');
          if (hasDue === 'true') return v > 0;
          if (hasDue === 'false') return v <= 0;
          return true; // omitted or 'all'
        };
        const filtered = suppliers.filter(
          (s) => activeOk(s) && dueMatch(s) && match(search, s.nameEn, s.nameBn, s.code),
        );
        const list =
          sort === 'balance'
            ? [...filtered].sort(
                (a, b) =>
                  Number(b.currentBalance ?? '0') - Number(a.currentBalance ?? '0') ||
                  a.id.localeCompare(b.id),
              )
            : sorted(filtered, sort);
        return send(res, 200, {
          ...pageOf(list, page),
          items: pageOf(list, page).items.map((s) =>
            hide(perms, withSupplierCredit(s), supplierDueFields, 'supplier.due.view'),
          ),
        });
      }
      if (rest === 'suppliers/summary' && req.method === 'GET') {
        if (!need('supplier.due.view')) return;
        const { totals } = supplierPosition('2000-01-01', '2999-12-31');
        return send(res, 200, {
          supplierCount: suppliers.length,
          due: totals.dueAtEnd,
          dueCount: totals.dueCount,
          advance: totals.advanceAtEnd,
          advanceCount: totals.advanceCount,
          openingBalance: totals.opening,
          purchasedAmount: totals.purchased,
          paidAmount: totals.paid,
        });
      }
      if (rest === 'suppliers' && req.method === 'POST') {
        if (!need('supplier.manage')) return;
        if (
          ('openingBalance' in body || 'creditLimit' in body) &&
          !perms.includes('supplier.due.view')
        )
          return err(res, 403, 'Access denied');
        const n = suppliers.length + 1;
        const s = {
          id: `s${n}`,
          code: `S-${String(n).padStart(3, '0')}`,
          nameEn: body.nameEn,
          nameBn: body.nameBn ?? null,
          phone: body.phone ?? null,
          address: body.address ?? null,
          isPrincipal: false,
          openingBalance: body.openingBalance
            ? `${body.openingBalance}`.includes('.')
              ? body.openingBalance
              : `${body.openingBalance}.00`
            : '0.00',
          currentBalance: '0.00',
          purchasedAmount: '0.00',
          paidAmount: '0.00',
          creditLimit: body.creditLimit ?? null,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        };
        s.currentBalance = s.openingBalance;
        suppliers.push(s);
        return send(
          res,
          201,
          hide(perms, withSupplierCredit(s), supplierDueFields, 'supplier.due.view'),
        );
      }
      r = rest.match(/^suppliers\/([^/]+)\/ledger$/);
      if (r && req.method === 'GET') {
        const s = suppliers.find((x) => x.id === r[1]);
        if (!need('supplier.due.view')) return;
        if (!s) return err(res, 404, 'Supplier not found', 'SUPPLIER_NOT_FOUND');
        return send(res, 200, {
          supplier: {
            id: s.id,
            code: s.code,
            nameEn: s.nameEn,
            nameBn: s.nameBn,
            openingBalance: s.openingBalance,
            purchasedAmount: s.purchasedAmount,
            paidAmount: s.paidAmount,
            currentBalance: s.currentBalance,
            creditLimit: s.creditLimit,
          },
          items: [],
          page: 1,
          pageSize: 10,
          total: 0,
        });
      }
      r = rest.match(/^suppliers\/([^/]+)$/);
      if (r && req.method === 'PATCH') {
        const s = suppliers.find((x) => x.id === r[1]);
        if (!s) return err(res, 404, 'Supplier not found', 'SUPPLIER_NOT_FOUND');
        if (!need('supplier.manage')) return;
        for (const k of ['nameEn', 'nameBn', 'phone', 'address']) if (k in body) s[k] = body[k];
        if ('isActive' in body) {
          if (!perms.includes('supplier.deactivate')) return err(res, 403, 'Access denied');
          s.isActive = body.isActive;
        }
        if ('openingBalance' in body || 'creditLimit' in body) {
          if (!perms.includes('supplier.balance.edit')) return err(res, 403, 'Access denied');
          if ('openingBalance' in body) s.openingBalance = body.openingBalance;
          if ('creditLimit' in body) s.creditLimit = body.creditLimit;
        }
        s.updatedAt = new Date().toISOString();
        return send(
          res,
          200,
          hide(perms, withSupplierCredit(s), supplierDueFields, 'supplier.due.view'),
        );
      }
      r = rest.match(/^suppliers\/([^/]+)$/);
      if (r && req.method === 'GET') {
        const s = suppliers.find((x) => x.id === r[1]);
        return (
          need('supplier.view') &&
          (s
            ? send(
                res,
                200,
                hide(perms, withSupplierCredit(s), supplierDueFields, 'supplier.due.view'),
              )
            : err(res, 404, 'Supplier not found', 'SUPPLIER_NOT_FOUND'))
        );
      }
      if (rest === 'supplier-payment-methods' && req.method === 'GET')
        return (
          need('supplier.payment.create') &&
          send(res, 200, { items: ['cash', 'bkash', 'nagad', 'bank', 'cheque'] })
        );
      r = rest.match(/^supplier-payments\/([^/]+)$/);
      if (r && req.method === 'GET') {
        if (!need('supplier.payment.view')) return;
        const sp = supplierPayments.find((x) => x.id === r[1]);
        return sp
          ? send(res, 200, sp)
          : err(res, 404, 'Payment not found', 'SUPPLIER_PAYMENT_NOT_FOUND');
      }
      if (rest === 'supplier-payments' && req.method === 'POST') {
        if (!need('supplier.payment.create')) return;
        const s = suppliers.find((x) => x.id === body.supplierId);
        if (!s) return err(res, 404, 'Supplier not found', 'SUPPLIER_NOT_FOUND', 'supplierId');
        const n = supplierPayments.length + 1;
        const amount = `${body.amount}`.includes('.') ? body.amount : `${body.amount}.00`;
        const sp = {
          id: `sp${n}`,
          code: `SPAY-${String(n).padStart(4, '0')}`,
          supplier: { id: s.id, code: s.code, nameEn: s.nameEn, nameBn: s.nameBn },
          purchase: null,
          paymentDate: body.paymentDate || now.slice(0, 10),
          method: body.method,
          amount,
          reference: body.reference ?? null,
          note: body.note ?? null,
          status: 'active',
          version: 1,
          createdBy: { id: 'u1', name: 'Mock User' },
          createdAt: now,
          voidedAt: null,
          voidReason: null,
          voidedBy: null,
          updatedAt: now,
        };
        supplierPayments.push(sp);
        return send(res, 201, sp);
      }

      // ---- Balance sheet and loans (§১৪-চ). Fixed figures: the sums are jesan-api's job. ----
      if (/^(balance-sheet|loans)(\/|$)/.test(rest)) {
        const loanView = (loan) => {
          const paid = loan.repayments.filter((r) => r.status === 'active');
          const principal = paid.reduce((acc, r) => acc + Number(r.principal), 0);
          return {
            ...loan,
            repaid: fixed(principal),
            outstanding: fixed(loan.status === 'void' ? 0 : Number(loan.amount) - principal),
            interestPaid: fixed(paid.reduce((acc, r) => acc + Number(r.interest), 0)),
          };
        };
        if (rest === 'balance-sheet') {
          if (!need('capital.view')) return;
          const date = url.searchParams.get('date');
          const compareDate = url.searchParams.get('compareDate');
          return send(res, 200, {
            current: balanceSnapshot(date, BALANCE_NOW),
            previous: compareDate ? balanceSnapshot(compareDate, BALANCE_BEFORE) : null,
            change: compareDate ? BALANCE_CHANGE : null,
          });
        }
        if (rest === 'balance-sheet/totals') {
          if (!need('capital.view')) return;
          const total = (list) =>
            fixed(BALANCE_RECORDS[list].reduce((acc, r) => acc + Number(r.amount), 0));
          return send(res, 200, {
            from: url.searchParams.get('from'),
            to: url.searchParams.get('to'),
            salesAmount: total('sales'),
            purchasesAmount: total('purchases'),
          });
        }
        if (rest === 'balance-sheet/transactions') {
          if (!need('capital.view')) return;
          const f = Object.fromEntries(url.searchParams);
          const group = f.group ?? 'all';
          const items = BALANCE_RECORDS[f.list].filter((r) => group === 'all' || r.group === group);
          const paged = reportPage(items);
          if (!paged) return;
          return send(res, 200, {
            from: f.from,
            to: f.to,
            ...paged,
            totalAmount: fixed(items.reduce((acc, r) => acc + Number(r.amount), 0)),
          });
        }
        if (rest === 'loans' && req.method === 'GET') {
          if (!need('capital.view')) return;
          const views = loans.map(loanView);
          return send(res, 200, {
            ...pageOf(views, page),
            totalOutstanding: fixed(views.reduce((acc, l) => acc + Number(l.outstanding), 0)),
          });
        }
        if (rest === 'loans' && req.method === 'POST') {
          if (!need('capital.manage')) return;
          const loan = {
            id: `loan${loans.length + 1}`,
            code: `LOAN-${String(loans.length + 1).padStart(4, '0')}`,
            lenderName: body.lenderName,
            entryDate: body.entryDate,
            method: body.method,
            account: null,
            amount: fixed(Number(body.amount)),
            note: body.note ?? null,
            status: 'active',
            repayments: [],
          };
          loans.unshift(loan);
          return send(res, 201, loanView(loan));
        }
        const loanMatch = rest.match(/^loans\/([^/]+)(\/repayments)?$/);
        if (loanMatch) {
          if (!need(req.method === 'GET' ? 'capital.view' : 'capital.manage')) return;
          const loan = loans.find((x) => x.id === loanMatch[1]);
          if (!loan) return err(res, 404, 'Not found', 'LOAN_NOT_FOUND');
          if (req.method === 'GET') return send(res, 200, loanView(loan));
          if (Number(body.principal) > Number(loanView(loan).outstanding))
            return err(res, 409, 'Too much', 'LOAN_PRINCIPAL_TOO_LARGE', 'principal');
          loan.repayments.unshift({
            id: `lr${loan.repayments.length + 1}`,
            code: `LRP-${String(loan.repayments.length + 1).padStart(4, '0')}`,
            entryDate: body.entryDate,
            method: body.method,
            account: null,
            principal: fixed(Number(body.principal)),
            interest: fixed(Number(body.interest ?? 0)),
            note: null,
            status: 'active',
          });
          return send(res, 201, loanView(loan));
        }
        return err(res, 404, 'Not found', 'NOT_FOUND');
      }

      // ---- Capital, fund transfers and the fund (§১৪-গ) ----
      if (/^(capital|fund-transfers|method-transfers|fund|investors)(\/|$)/.test(rest)) {
        const capitalView = (c) => ({
          ...c,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
        });
        // The investor figures count active capital entries only, as jesan-api does.
        const investorView = (v) => {
          const mine = capitalEntries.filter(
            (c) => c.status === 'active' && c.investor.id === v.id,
          );
          const sum = (kind) =>
            mine.filter((c) => c.kind === kind).reduce((acc, c) => acc + Number(c.amount), 0);
          const count = (kind) => mine.filter((c) => c.kind === kind).length;
          const last =
            mine
              .map((c) => c.entryDate)
              .sort()
              .at(-1) ?? null;
          return {
            type: 'person',
            id: v.id,
            code: v.code,
            name: v.name,
            business: null,
            phone: v.phone,
            address: v.address,
            note: v.note,
            isActive: v.isActive,
            version: v.version,
            timesInvested: count('investment'),
            totalInvested: fixed(sum('investment')),
            timesWithdrawn: count('withdrawal'),
            totalWithdrawn: fixed(sum('withdrawal')),
            net: fixed(sum('investment') - sum('withdrawal')),
            capitalNet: null,
            loanNet: null,
            lastEntryDate: last,
            createdAt: v.createdAt,
          };
        };
        if (rest === 'investors' && req.method === 'POST') {
          if (!need('capital.manage')) return;
          const key = req.headers['idempotency-key'];
          const seen = key && investorIdempotency.get(`${email}:${key}`);
          if (seen) return send(res, 200, investorView(seen));
          const name = String(body.name ?? '').trim();
          if (name.length < 2) return err(res, 400, 'Name is required', 'NAME_REQUIRED', 'name');
          const phone = body.phone ? String(body.phone).replace(/[\s-]/g, '') : null;
          if (phone && investors.some((x) => x.phone === phone))
            return err(res, 409, 'Phone in use', 'PHONE_DUPLICATE', 'phone');
          const nowIso = new Date().toISOString();
          const v = {
            id: `inv${investors.length + 1}`,
            code: `INV-${String(investors.length + 1).padStart(4, '0')}`,
            name,
            phone,
            address: body.address ?? null,
            note: body.note ?? null,
            isActive: true,
            version: 1,
            createdAt: nowIso,
          };
          investors.push(v);
          if (key) investorIdempotency.set(`${email}:${key}`, v);
          return send(res, 201, investorView(v));
        }
        if (rest === 'investors' && req.method === 'GET') {
          if (!need('capital.view')) return;
          const f = Object.fromEntries(url.searchParams);
          const q = (f.search ?? '').toLowerCase();
          const list = investors
            .filter((v) => (f.active === 'all' ? true : v.isActive === (f.active !== 'false')))
            .filter(
              (v) => !q || v.name.toLowerCase().includes(q) || v.code.toLowerCase().includes(q),
            )
            .sort((a, b) => a.name.localeCompare(b.name));
          const pg = pageOf(list, page);
          const active = capitalEntries.filter((c) => c.status === 'active');
          const total = (kind) =>
            active.filter((c) => c.kind === kind).reduce((acc, c) => acc + Number(c.amount), 0);
          const net = total('investment') - total('withdrawal');
          return send(res, 200, {
            ...pg,
            items: pg.items.map(investorView),
            summary: {
              investorCount: investors.length,
              businessCount: 0,
              totalInvested: fixed(total('investment')),
              totalWithdrawn: fixed(total('withdrawal')),
              net: fixed(net),
              capitalNet: fixed(net),
              loanNet: fixed(0),
            },
          });
        }
        const invMatch = rest.match(/^investors\/([^/]+)$/);
        if (invMatch) {
          if (!need('capital.view')) return;
          const v = investors.find((x) => x.id === invMatch[1]);
          if (!v) return err(res, 404, 'Not found', 'INVESTOR_NOT_FOUND');
          if (req.method === 'GET') return send(res, 200, investorView(v));
          if (req.method === 'PATCH') {
            if (!need('capital.manage')) return;
            if (body.isActive !== undefined && body.isActive !== v.isActive) {
              if (!body.reason || body.reason.trim().length < 3)
                return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
              v.isActive = body.isActive;
            }
            for (const field of ['name', 'phone', 'address', 'note'])
              if (body[field] !== undefined) v[field] = body[field];
            v.version += 1;
            return send(res, 200, investorView(v));
          }
        }
        if (/^investors\/from-business\//.test(rest)) {
          if (!need('capital.view')) return;
          return err(res, 404, 'Not found', 'INVESTOR_NOT_FOUND');
        }
        if (rest === 'capital' && req.method === 'POST') {
          if (!need('capital.manage')) return;
          const key = req.headers['idempotency-key'];
          const seen = key && capitalIdempotency.get(`${email}:${key}`);
          if (seen) return send(res, 200, capitalView(seen));
          if (!body.investorId)
            return err(res, 400, 'Investor required', 'INVESTOR_REQUIRED', 'investorId');
          const chosen = investors.find((x) => x.id === body.investorId && x.isActive);
          if (!chosen)
            return err(
              res,
              400,
              'Investor not usable',
              'INVESTOR_NOT_FOUND_OR_INACTIVE',
              'investorId',
            );
          if (!['investment', 'withdrawal'].includes(body.kind))
            return err(res, 400, 'Invalid kind', 'CAPITAL_KIND_INVALID', 'kind');
          if (!EXPENSE_METHODS.includes(body.method))
            return err(res, 400, 'Unknown method', 'CAPITAL_METHOD_UNKNOWN', 'method');
          if (!/^\d{1,12}$/.test(String(body.amount ?? '')) || Number(body.amount) <= 0)
            return err(res, 400, 'Amount is too small', 'AMOUNT_TOO_SMALL', 'amount');
          const date = body.entryDate ?? today();
          if (date > today())
            return err(res, 400, 'In the future', 'CAPITAL_DATE_IN_FUTURE', 'entryDate');
          const n = capitalEntries.length + 1;
          const nowIso = new Date().toISOString();
          const c = {
            id: `cap${n}`,
            code: `CAP-${String(n).padStart(4, '0')}`,
            kind: body.kind,
            investor: { id: chosen.id, code: chosen.code, name: chosen.name },
            method: body.method,
            amount: money(body.amount),
            entryDate: date,
            reference: body.reference ?? null,
            note: body.note ?? null,
            status: 'active',
            version: 1,
            createdBy: { id: me.user.id, name: me.user.name },
            createdAt: nowIso,
            updatedAt: nowIso,
            voidedAt: null,
            voidReason: null,
            voidedBy: null,
          };
          capitalEntries.unshift(c);
          if (key) capitalIdempotency.set(`${email}:${key}`, c);
          return send(res, 201, capitalView(c));
        }
        if (rest === 'capital' && req.method === 'GET') {
          if (!need('capital.view')) return;
          const f = Object.fromEntries(url.searchParams);
          const list = capitalEntries.filter(
            (c) =>
              (!f.kind || c.kind === f.kind) &&
              (!f.status || c.status === f.status) &&
              (!f.investorId || c.investor.id === f.investorId) &&
              (!f.from || c.entryDate >= f.from) &&
              (!f.to || c.entryDate <= f.to),
          );
          const pg = pageOf(list, page);
          return send(res, 200, { ...pg, items: pg.items.map(capitalView) });
        }
        const cm = rest.match(/^capital\/([^/]+)(\/void)?$/);
        if (cm) {
          if (!need('capital.view')) return;
          const c = capitalEntries.find((x) => x.id === cm[1]);
          if (!c) return err(res, 404, 'Not found', 'CAPITAL_ENTRY_NOT_FOUND');
          if (req.method === 'GET' && !cm[2]) return send(res, 200, capitalView(c));
          if (req.method === 'POST' && cm[2]) {
            if (!need('capital.manage')) return;
            if (c.status === 'void')
              return err(res, 409, 'Already void', 'CAPITAL_ENTRY_ALREADY_VOID');
            if (!body.reason || body.reason.trim().length < 3)
              return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
            c.status = 'void';
            c.voidedAt = new Date().toISOString();
            c.voidReason = body.reason.trim();
            c.voidedBy = { id: me.user.id, name: me.user.name };
            c.updatedAt = c.voidedAt;
            return send(res, 200, capitalView(c));
          }
        }
        const moveView = (m) => ({ ...m });
        const methodPocket = (method) => {
          const active = capitalEntries.filter((c) => c.status === 'active' && c.method === method);
          const moves = methodTransfers.filter((m) => m.status === 'active');
          return (
            active.reduce((a, c) => a + (c.kind === 'investment' ? 1 : -1) * Number(c.amount), 0) +
            moves.filter((m) => m.toMethod === method).reduce((a, m) => a + Number(m.amount), 0) -
            moves.filter((m) => m.fromMethod === method).reduce((a, m) => a + Number(m.amount), 0)
          );
        };
        const insufficient = (method) =>
          send(res, 409, {
            statusCode: 409,
            message: 'The pocket is empty',
            code: 'FUND_INSUFFICIENT',
            details: { method },
          });
        if (rest === 'method-transfers' && req.method === 'POST') {
          if (!need('capital.manage')) return;
          if (!EXPENSE_METHODS.includes(body.fromMethod))
            return err(res, 400, 'Unknown method', 'FROM_METHOD_UNKNOWN', 'fromMethod');
          if (!EXPENSE_METHODS.includes(body.toMethod))
            return err(res, 400, 'Unknown method', 'TO_METHOD_UNKNOWN', 'toMethod');
          if (body.fromMethod === body.toMethod)
            return err(res, 400, 'Same method', 'TO_METHOD_INVALID', 'toMethod');
          if (!/^\d{1,12}$/.test(String(body.amount ?? '')) || Number(body.amount) <= 0)
            return err(res, 400, 'Amount is too small', 'AMOUNT_TOO_SMALL', 'amount');
          if (fundControl === 'block' && methodPocket(body.fromMethod) < Number(body.amount))
            return insufficient(body.fromMethod);
          const n = methodTransfers.length + 1;
          const nowIso = new Date().toISOString();
          const m = {
            id: `mt${n}`,
            code: `MTR-${String(n).padStart(4, '0')}`,
            entryDate: body.entryDate ?? today(),
            fromMethod: body.fromMethod,
            toMethod: body.toMethod,
            amount: money(body.amount),
            reference: body.reference ?? null,
            note: body.note ?? null,
            status: 'active',
            version: 1,
            createdBy: { id: me.user.id, name: me.user.name },
            createdAt: nowIso,
            voidedAt: null,
            voidReason: null,
            voidedBy: null,
          };
          methodTransfers.unshift(m);
          return send(res, 201, moveView(m));
        }
        if (rest === 'method-transfers' && req.method === 'GET') {
          if (!need('capital.view')) return;
          const f = Object.fromEntries(url.searchParams);
          const list = methodTransfers.filter((m) => !f.status || m.status === f.status);
          const pg = pageOf(list, page);
          return send(res, 200, { ...pg, items: pg.items.map(moveView) });
        }
        const mtMatch = rest.match(/^method-transfers\/([^/]+)(\/void)?$/);
        if (mtMatch) {
          if (!need('capital.view')) return;
          const m = methodTransfers.find((x) => x.id === mtMatch[1]);
          if (!m) return err(res, 404, 'Not found', 'METHOD_TRANSFER_NOT_FOUND');
          if (req.method === 'GET' && !mtMatch[2]) return send(res, 200, moveView(m));
          if (req.method === 'POST' && mtMatch[2]) {
            if (!need('capital.manage')) return;
            if (m.status === 'void')
              return err(res, 409, 'Already void', 'METHOD_TRANSFER_ALREADY_VOID');
            if (!body.reason || body.reason.trim().length < 3)
              return err(res, 400, 'A reason is required', 'REASON_REQUIRED', 'reason');
            if (fundControl === 'block' && methodPocket(m.toMethod) < Number(m.amount))
              return insufficient(m.toMethod);
            m.status = 'void';
            m.voidedAt = new Date().toISOString();
            m.voidReason = body.reason.trim();
            m.voidedBy = { id: me.user.id, name: me.user.name };
            return send(res, 200, moveView(m));
          }
        }
        if (rest === 'fund-transfers' && req.method === 'GET') {
          if (!need('capital.view')) return;
          return send(res, 200, pageOf([], page));
        }
        if (rest === 'fund-transfers' && req.method === 'POST') {
          if (!need('capital.manage')) return;
          return err(res, 404, 'Not found', 'COUNTERPART_BUSINESS_NOT_FOUND', 'toBusinessSlug');
        }
        if (/^fund-transfers\//.test(rest)) {
          if (!need('capital.view')) return;
          return err(res, 404, 'Not found', 'FUND_TRANSFER_NOT_FOUND');
        }
        const fundBalance = () => {
          const active = capitalEntries.filter((c) => c.status === 'active');
          const sum = (kind) =>
            active.filter((c) => c.kind === kind).reduce((a, c) => a + Number(c.amount), 0);
          return sum('investment') - sum('withdrawal');
        };
        if (rest === 'fund/settings' && req.method === 'GET') {
          if (!need('capital.view')) return;
          return send(res, 200, { fundControl, fundBalance: fixed(fundBalance()) });
        }
        if (rest === 'fund/settings' && req.method === 'PATCH') {
          if (!need('capital.manage')) return;
          if (!['off', 'block'].includes(body.fundControl))
            return err(res, 400, 'Invalid', 'VALIDATION_FAILED', 'fundControl');
          fundControl = body.fundControl;
          return send(res, 200, { fundControl, fundBalance: fixed(fundBalance()) });
        }
        if (rest === 'fund/inter-business' && req.method === 'GET') {
          if (!need('capital.view')) return;
          return send(res, 200, { items: [], receivable: '0.00', payable: '0.00' });
        }
        if (rest === 'fund/position' && req.method === 'GET') {
          if (!need('capital.view')) return;
          const active = capitalEntries.filter((c) => c.status === 'active');
          const sum = (kind) =>
            active.filter((c) => c.kind === kind).reduce((a, c) => a + Number(c.amount), 0);
          const fund = fundBalance();
          const pocket = (method) => {
            const mine = active.filter((c) => c.method === method);
            const moves = methodTransfers.filter((m) => m.status === 'active');
            const inAmt =
              mine
                .filter((c) => c.kind === 'investment')
                .reduce((a, c) => a + Number(c.amount), 0) +
              moves.filter((m) => m.toMethod === method).reduce((a, m) => a + Number(m.amount), 0);
            const outAmt =
              mine
                .filter((c) => c.kind === 'withdrawal')
                .reduce((a, c) => a + Number(c.amount), 0) +
              moves
                .filter((m) => m.fromMethod === method)
                .reduce((a, m) => a + Number(m.amount), 0);
            return {
              method,
              in: fixed(inAmt),
              out: fixed(outAmt),
              net: fixed(inAmt - outAmt),
              available: fixed(inAmt - outAmt),
            };
          };
          return send(res, 200, {
            asOf: today(),
            fundControl,
            fund: {
              total: fixed(fund),
              ledgerNet: fixed(fund),
              openingMonthsNet: '0.00',
              byMethod: [...new Set([...EXPENSE_METHODS, ...active.map((c) => c.method)])].map(
                pocket,
              ),
            },
            capital: {
              invested: fixed(sum('investment')),
              withdrawn: fixed(sum('withdrawal')),
              transferredIn: '0.00',
              transferredOut: '0.00',
              net: fixed(fund),
            },
            stock: { value: '0.00', uncostedQuantity: '0.000', costComplete: true },
            assets: {
              fund: fixed(fund),
              stock: '0.00',
              customerReceivable: '0.00',
              supplierAdvance: '0.00',
              interBusinessReceivable: '0.00',
              total: fixed(fund),
            },
            liabilities: {
              supplierPayable: '0.00',
              customerAdvance: '0.00',
              interBusinessPayable: '0.00',
              bankLoan: '0.00',
              bankOverdraft: '0.00',
              total: '0.00',
            },
            bankOverdraftDetail: null,
            netWorth: fixed(fund),
            retained: '0.00',
            safeToMove: fixed(fund),
            profitCheck:
              url.searchParams.get('check') === 'true'
                ? {
                    netProfit: '0.00',
                    manualNet: '0.00',
                    customerOpeningBalances: '0.00',
                    supplierOpeningBalances: '0.00',
                    openingMonthsCreditSales: '0.00',
                    expectedRetained: '0.00',
                    retained: '0.00',
                    difference: '0.00',
                    balanced: true,
                  }
                : null,
          });
        }
      }

      // ---- Accounts ----
      if (rest === 'accounts/summary' && req.method === 'GET') {
        if (!need('ledger.view')) return;
        return send(res, 200, {
          from: url.searchParams.get('from') || '2025-01-01',
          to: url.searchParams.get('to') || '2025-01-31',
          totalIn: '250000.00',
          totalOut: '180000.00',
          net: '70000.00',
          totalDue: '45000.00',
          totalAdvance: '12000.00',
          byType: [
            { type: 'collection', in: '200000.00', out: '0.00' },
            { type: 'expense', in: '0.00', out: '50000.00' },
            { type: 'purchase', in: '0.00', out: '120000.00' },
            { type: 'manual', in: '50000.00', out: '10000.00' },
            { type: 'opening_balance', in: '0.00', out: '0.00' },
          ],
        });
      }
      if (rest === 'accounts/ledger' && req.method === 'GET') {
        if (!need('ledger.view')) return;
        const typeFilter = url.searchParams.get('type');
        let items = [
          {
            id: 'le-1',
            type: 'collection',
            direction: 'in',
            amount: '50000.00',
            method: 'cash',
            referenceType: 'collection',
            referenceId: 'col-1',
            entryDate: '2025-01-15',
            note: 'Monthly collection',
            status: 'active',
            createdBy: { id: 'u1', name: 'Admin' },
            createdAt: '2025-01-15T10:00:00Z',
          },
          {
            id: 'le-2',
            type: 'expense',
            direction: 'out',
            amount: '10000.00',
            method: 'bkash',
            referenceType: 'expense',
            referenceId: 'exp-1',
            entryDate: '2025-01-16',
            note: null,
            status: 'active',
            createdBy: { id: 'u1', name: 'Admin' },
            createdAt: '2025-01-16T11:00:00Z',
          },
          {
            id: 'le-3',
            type: 'manual',
            direction: 'in',
            amount: '5000.00',
            method: null,
            referenceType: null,
            referenceId: null,
            entryDate: '2025-01-17',
            note: 'Misc income',
            status: 'void',
            createdBy: { id: 'u1', name: 'Admin' },
            createdAt: '2025-01-17T09:00:00Z',
          },
        ];
        if (typeFilter) items = items.filter((e) => e.type === typeFilter);
        return send(res, 200, { items, page: page || 1, pageSize: 10, total: items.length });
      }
      if (rest === 'accounts/entries' && req.method === 'POST') {
        if (!need('ledger.entry.create')) return;
        const ik = req.headers['idempotency-key'];
        if (!ik) return err(res, 400, 'Idempotency key required', 'IDEMPOTENCY_KEY_REQUIRED');
        return send(res, 201, {
          id: 'le-new-' + Date.now(),
          type: 'manual',
          direction: body.direction || 'in',
          amount: body.amount || '0.00',
          method: body.method || null,
          referenceType: null,
          referenceId: null,
          entryDate: body.entryDate || '2025-01-20',
          note: body.note || null,
          status: 'active',
          createdBy: { id: 'u1', name: 'Admin' },
          createdAt: new Date().toISOString(),
        });
      }
      // Turned off in jesan-api (2026-12-09): a purchase already records the money paid.
      if (rest === 'accounts/payments' && req.method === 'POST') {
        if (!need('payment.create')) return;
        return err(
          res,
          403,
          'Supplier payments are turned off: a purchase already records the money paid',
          'SUPPLIER_PAYMENT_NOT_ALLOWED',
        );
      }

      // ---- Opening balances: the months before the platform (docs/API.md §১৪-খ) ----
      if (rest === 'opening-balances' && req.method === 'GET') {
        if (!perms.includes('opening.balance.view') && !perms.includes('opening.balance.manage'))
          return err(res, 403, 'Access denied');
        const fy = url.searchParams.get('fiscalYear');
        let items = openingBalances;
        if (fy) items = items.filter((o) => o.fiscalYear === Number(fy));
        items = [...items].sort(
          (a, b) => b.fiscalYear * 100 + b.month - (a.fiscalYear * 100 + a.month),
        );
        const shown = items.map((o) => hide(perms, o, ['purchaseAmount'], 'product.cost.view'));
        const shown2 = shown.map((o) => hide(perms, o, ['commissionAmount'], 'commission.view'));
        const shown3 = shown2.map((o) => hide(perms, o, ['dueAmount'], 'customer.due.view'));
        return send(res, 200, pageOf(shown3, page));
      }
      if (rest === 'opening-balances' && req.method === 'POST') {
        if (!need('opening.balance.manage')) return;
        if (openingBalances.some((o) => o.fiscalYear === body.fiscalYear && o.month === body.month))
          return err(
            res,
            409,
            'A row for this fiscal year and month already exists.',
            'OPENING_BALANCE_DUPLICATE',
          );
        const row = {
          id: 'ob-' + Date.now(),
          fiscalYear: body.fiscalYear,
          month: body.month,
          purchaseAmount: body.purchaseAmount || '0.00',
          purchaseQuantity: body.purchaseQuantity || '0',
          salesAmount: body.salesAmount || '0.00',
          salesQuantity: body.salesQuantity || '0',
          commissionAmount: body.commissionAmount || '0.00',
          expenseAmount: body.expenseAmount || '0.00',
          // dueAmount is never accepted from the body: computed below.
          dueAmount: '0.00',
          collectionAmount: body.collectionAmount || '0.00',
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        openingBalances.push(row);
        recomputeOpeningDue();
        return send(res, 201, row);
      }
      r = rest.match(/^opening-balances\/([^/]+)$/);
      if (r && req.method === 'PATCH') {
        if (!need('opening.balance.manage')) return;
        const row = openingBalances.find((o) => o.id === r[1]);
        if (!row) return err(res, 404, 'Not found', 'OPENING_BALANCE_NOT_FOUND');
        if (!body.reason || String(body.reason).trim().length < 3)
          return invalid(res, [
            { field: 'reason', code: 'REASON_REQUIRED', message: 'Reason required' },
          ]);
        const fields = [
          'purchaseAmount',
          'purchaseQuantity',
          'salesAmount',
          'salesQuantity',
          'commissionAmount',
          'expenseAmount',
          'collectionAmount',
        ];
        let changed = false;
        for (const f of fields) {
          if (body[f] !== undefined && body[f] !== row[f]) {
            row[f] = body[f];
            changed = true;
          }
        }
        if (!changed) return err(res, 400, 'Nothing to change', 'NOTHING_TO_CHANGE');
        row.version += 1;
        row.updatedAt = new Date().toISOString();
        recomputeOpeningDue();
        return send(res, 200, row);
      }

      // ---- Yearly update, July to June (docs/API.md §১৪-খ, GET reports/fiscal-year) ----
      if (rest === 'reports/fiscal-year' && req.method === 'GET') {
        if (!need('report.view')) return;
        const fiscalYear = Number(url.searchParams.get('fiscalYear')) || 2024;
        const monthsOf = (fiscalYear) =>
          [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6].map((month) => {
            const row = openingBalances.find(
              (o) => o.fiscalYear === fiscalYear && o.month === month,
            );
            const calendarYear = month >= 7 ? fiscalYear : fiscalYear + 1;
            return {
              period: calendarYear * 100 + month,
              fiscalYear,
              month,
              source: row ? 'opening' : 'missing',
              purchaseAmount: row?.purchaseAmount ?? '0.00',
              purchaseQuantity: row?.purchaseQuantity ?? '0',
              salesAmount: row?.salesAmount ?? '0.00',
              salesQuantity: row?.salesQuantity ?? '0',
              collectionAmount: row?.collectionAmount ?? '0.00',
              expenseAmount: row?.expenseAmount ?? '0.00',
              commissionAmount: row?.commissionAmount ?? '0.00',
              dueAtEnd: row ? row.dueAmount : null,
              // The owner types only the due: a typed month has no advance figure.
              advanceAtEnd: null,
              // 0 + 140000 - 118000 - 22000: the seeded month adds up.
              dueCheck: null,
            };
          });
        const months = monthsOf(fiscalYear);
        const shown = months.map((m) => {
          let v = hide(perms, m, ['purchaseAmount'], 'product.cost.view');
          v = hide(perms, v, ['purchaseQuantity'], 'purchase.view');
          v = hide(perms, v, ['commissionAmount'], 'commission.view');
          return hide(perms, v, ['dueAtEnd', 'advanceAtEnd', 'dueCheck'], 'customer.due.view');
        });
        const sum = (key) => months.reduce((t, m) => t + Number(m[key]), 0);
        const money = (n) => n.toFixed(2);
        const typed = months.filter((m) => m.dueAtEnd !== null);
        let totals = {
          purchaseAmount: money(sum('purchaseAmount')),
          purchaseQuantity: String(sum('purchaseQuantity')),
          salesAmount: money(sum('salesAmount')),
          salesQuantity: String(sum('salesQuantity')),
          collectionAmount: money(sum('collectionAmount')),
          expenseAmount: money(sum('expenseAmount')),
          commissionAmount: money(sum('commissionAmount')),
          dueAtEnd: typed.length ? typed[typed.length - 1].dueAtEnd : null,
          advanceAtEnd: null,
        };
        totals = hide(perms, totals, ['purchaseAmount'], 'product.cost.view');
        totals = hide(perms, totals, ['purchaseQuantity'], 'purchase.view');
        totals = hide(perms, totals, ['commissionAmount'], 'commission.view');
        totals = hide(perms, totals, ['dueAtEnd', 'advanceAtEnd'], 'customer.due.view');
        const before = monthsOf(fiscalYear - 1);
        const sumBefore = (key) => before.reduce((t, m) => t + Number(m[key]), 0);
        let previousTotals = {
          purchaseAmount: money(sumBefore('purchaseAmount')),
          purchaseQuantity: String(sumBefore('purchaseQuantity')),
          salesAmount: money(sumBefore('salesAmount')),
          salesQuantity: String(sumBefore('salesQuantity')),
          collectionAmount: money(sumBefore('collectionAmount')),
          expenseAmount: money(sumBefore('expenseAmount')),
          commissionAmount: money(sumBefore('commissionAmount')),
        };
        previousTotals = hide(perms, previousTotals, ['purchaseAmount'], 'product.cost.view');
        previousTotals = hide(perms, previousTotals, ['purchaseQuantity'], 'purchase.view');
        previousTotals = hide(perms, previousTotals, ['commissionAmount'], 'commission.view');
        const { change } = comparisonOf(totals, {}, previousTotals);
        const body = {
          fiscalYear,
          from: `${fiscalYear}-07-01`,
          to: `${fiscalYear + 1}-06-30`,
          months: shown,
          totals,
          previousTotals: {
            fiscalYear: fiscalYear - 1,
            from: `${fiscalYear - 1}-07-01`,
            to: `${fiscalYear}-06-30`,
            ...previousTotals,
          },
          change,
        };
        if (typed.length && perms.includes('customer.due.view')) {
          const last = typed[typed.length - 1];
          const softwareDue = 20500;
          body.goLiveCheck = {
            fiscalYear: last.fiscalYear,
            month: last.month,
            typedDue: last.dueAtEnd,
            softwareDue: softwareDue.toFixed(2),
            softwareAdvance: '4000.00',
            difference: (Number(last.dueAtEnd) - softwareDue).toFixed(2),
          };
        }
        return send(res, 200, body);
      }

      return err(res, 404, 'Not Found', 'ROUTE_NOT_FOUND');
    });
  })
  .listen(PORT, () => console.log(`mock jesan-api on ${PORT}`));

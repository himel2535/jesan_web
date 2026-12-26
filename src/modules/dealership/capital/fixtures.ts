/** Test fixtures for the capital, transfer and fund pages. No real business's data lives here. */
import type {
  CapitalEntry,
  FundPosition,
  FundTransfer,
  InterBusiness,
  Investor,
  InvestorPage,
  MethodTransfer,
} from './types';

export { B, BID, page } from '../expenses/fixtures';

const who = { id: 'u1', name: 'Example Owner' };

export const capitalEntry = (overrides: Partial<CapitalEntry> = {}): CapitalEntry => ({
  id: 'cap1',
  code: 'CAP-0001',
  kind: 'investment',
  investor: { id: 'inv1', code: 'INV-0001', name: 'Example Investor' },
  entryDate: '2026-12-01',
  method: 'bank',
  amount: '500000.00',
  reference: 'Slip 77',
  note: 'First capital',
  status: 'active',
  version: 1,
  createdBy: who,
  createdAt: '2026-12-01T10:00:00.000Z',
  voidedAt: null,
  voidReason: null,
  voidedBy: null,
  ...overrides,
});

export const fundTransfer = (overrides: Partial<FundTransfer> = {}): FundTransfer => ({
  id: 'ftr1',
  code: 'FTR-0001',
  pairId: 'pair1',
  side: 'out',
  counterpart: { slug: 'second-business', nameEn: 'Second Business', nameBn: 'দ্বিতীয় ব্যবসা' },
  kind: 'loan',
  entryDate: '2026-12-02',
  method: 'bank',
  amount: '100000.00',
  note: null,
  status: 'active',
  version: 1,
  createdBy: who,
  createdAt: '2026-12-02T10:00:00.000Z',
  voidedAt: null,
  voidReason: null,
  voidedBy: null,
  ...overrides,
});

export const interBusiness = (overrides: Partial<InterBusiness> = {}): InterBusiness => ({
  items: [],
  receivable: '0.00',
  payable: '0.00',
  ...overrides,
});

export const fundPosition = (overrides: Partial<FundPosition> = {}): FundPosition => ({
  asOf: '2026-12-10',
  fundControl: 'off',
  fund: {
    total: '420000.00',
    ledgerNet: '420000.00',
    openingMonthsNet: '0.00',
    byMethod: [
      {
        method: 'bank',
        in: '500000.00',
        out: '80000.00',
        net: '420000.00',
        available: '420000.00',
      },
      { method: 'cash', in: '0.00', out: '0.00', net: '0.00', available: '0.00' },
    ],
  },
  capital: {
    invested: '500000.00',
    withdrawn: '0.00',
    transferredIn: '0.00',
    transferredOut: '0.00',
    net: '500000.00',
  },
  stock: { value: '60000.00', uncostedQuantity: '0.000', costComplete: true },
  assets: {
    fund: '420000.00',
    stock: '60000.00',
    customerReceivable: '30000.00',
    supplierAdvance: '0.00',
    interBusinessReceivable: '0.00',
    total: '510000.00',
  },
  liabilities: {
    supplierPayable: '20000.00',
    customerAdvance: '0.00',
    interBusinessPayable: '0.00',
    bankLoan: '0.00',
    bankOverdraft: '0.00',
    total: '20000.00',
  },
  bankOverdraftDetail: null,
  netWorth: '490000.00',
  retained: '-10000.00',
  safeToMove: '400000.00',
  profitCheck: null,
  ...overrides,
});

export const methodTransfer = (overrides: Partial<MethodTransfer> = {}): MethodTransfer => ({
  id: 'mt1',
  code: 'MTR-0001',
  entryDate: '2026-12-10',
  fromMethod: 'bank',
  toMethod: 'cash',
  amount: '200000.00',
  reference: null,
  note: null,
  status: 'active',
  version: 1,
  createdBy: { id: 'u1', name: 'Example Owner' },
  createdAt: '2026-12-10T08:00:00.000Z',
  voidedAt: null,
  voidReason: null,
  voidedBy: null,
  ...overrides,
});

export const investor = (overrides: Partial<Investor> = {}): Investor => ({
  type: 'person',
  id: 'inv1',
  code: 'INV-0001',
  name: 'Example Investor',
  business: null,
  phone: '+8801700000001',
  address: 'Example Road',
  note: null,
  isActive: true,
  version: 1,
  timesInvested: 3,
  totalInvested: '175000.00',
  timesWithdrawn: 1,
  totalWithdrawn: '10000.00',
  net: '165000.00',
  capitalNet: null,
  loanNet: null,
  lastEntryDate: '2026-12-05',
  createdAt: '2026-12-01T10:00:00.000Z',
  ...overrides,
});

/** Another business that sent money here: no id of its own, split into capital and loan. */
export const businessInvestor = (overrides: Partial<Investor> = {}): Investor =>
  investor({
    type: 'business',
    id: null,
    code: null,
    name: 'Second Business',
    business: { slug: 'second-business', nameEn: 'Second Business', nameBn: 'দ্বিতীয় ব্যবসা' },
    phone: null,
    address: null,
    version: null,
    timesInvested: 2,
    totalInvested: '700000.00',
    timesWithdrawn: 1,
    totalWithdrawn: '100000.00',
    net: '600000.00',
    capitalNet: '400000.00',
    loanNet: '200000.00',
    createdAt: null,
    ...overrides,
  });

export const investorPage = (
  items: Investor[],
  overrides: Partial<InvestorPage> = {},
): InvestorPage => ({
  items,
  summary: {
    investorCount: items.filter((i) => i.type === 'person').length,
    businessCount: items.filter((i) => i.type === 'business').length,
    totalInvested: '875000.00',
    totalWithdrawn: '110000.00',
    net: '765000.00',
    capitalNet: '565000.00',
    loanNet: '200000.00',
  },
  page: 1,
  pageSize: 10,
  total: items.length,
  ...overrides,
});

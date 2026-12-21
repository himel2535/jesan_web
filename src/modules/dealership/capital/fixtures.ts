/** Test fixtures for the capital, transfer and fund pages. No real business's data lives here. */
import type { CapitalEntry, FundPosition, FundTransfer, InterBusiness } from './types';

export { B, BID, page } from '../expenses/fixtures';

const who = { id: 'u1', name: 'Example Owner' };

export const capitalEntry = (overrides: Partial<CapitalEntry> = {}): CapitalEntry => ({
  id: 'cap1',
  code: 'CAP-0001',
  kind: 'investment',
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
    byMethod: [{ method: 'bank', in: '500000.00', out: '80000.00', net: '420000.00' }],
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
    total: '20000.00',
  },
  netWorth: '490000.00',
  retained: '-10000.00',
  safeToMove: '400000.00',
  profitCheck: null,
  ...overrides,
});

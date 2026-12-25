import type { BalanceLines, BalanceSnapshot } from './types';

export const lines = (cash: string, total: string): BalanceLines => ({
  assets: {
    cash,
    bankMobile: '0.00',
    stock: '0.00',
    customerReceivable: '0.00',
    supplierAdvance: '0.00',
    interBusinessReceivable: '0.00',
    total,
  },
  liabilities: {
    supplierPayable: '0.00',
    customerAdvance: '0.00',
    interBusinessPayable: '0.00',
    bankLoan: '0.00',
    bankOverdraft: '0.00',
    total: '0.00',
  },
  equity: { capital: '0.00', retained: total, total },
  liabilitiesAndEquity: total,
});

export const snapshot = (date: string, cash: string, check = {}): BalanceSnapshot => ({
  date,
  ...lines(cash, cash),
  check: { expectedRetained: cash, difference: '0.00', balanced: true, ...check },
  costComplete: true,
});

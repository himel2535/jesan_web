import type { AccountRef } from './types';

/** "DBBL ••7890": the bank (or the wallet's holder) and the last four digits. */
export function accountText(account: AccountRef): string {
  return `${account.bankName ?? account.accountName} ••${account.numberLast4}`;
}

/** The channel a payment method goes through; a cheque is paid into a bank account. */
export const channelOf = (method: string) => (method === 'cheque' ? 'bank' : method);

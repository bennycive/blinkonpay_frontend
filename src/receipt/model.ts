// What a receipt says. The screen and the PDF both draw from this, so they cannot differ.
import { dateTime, money, words } from '../ui';

export interface SlipData {
  receipt_no: string;
  type: 'COLLECTION' | 'WITHDRAWAL';
  amount: string;
  currency: string;
  at: string;
  merchant: string;
  description?: string | null;
  reference?: string | null;
  method?: string | null;
  payer_phone?: string | null;
  /** the payout account of a withdrawal */
  destination?: string | null;
  account_holder?: string | null;
  /** only on the business's own copy */
  fee?: string | number | null;
  verify_url: string;
}

export type Pair = [string, string];

export function slipOf(d: SlipData) {
  const collection = d.type === 'COLLECTION';
  const pairs = (list: [string, string | null | undefined][]) => list.filter((p): p is Pair => !!p[1]);
  return {
    title: collection ? 'PAYMENT RECEIPT' : 'WITHDRAWAL RECEIPT',
    subtitle: 'SANDBOX: NO REAL MONEY MOVED',
    head: pairs([
      ['RECEIPT NO', d.receipt_no], ['DATE', dateTime(d.at)], [collection ? 'MERCHANT' : 'ACCOUNT', d.merchant],
      ['REFERENCE', d.reference],
    ]),
    item: [(collection && d.description) || (collection ? 'Payment' : 'Withdrawal'), money(d.amount, d.currency)] as Pair,
    total: [collection ? 'TOTAL PAID' : 'TOTAL SENT', money(d.amount, d.currency)] as Pair,
    details: pairs([
      ['METHOD', d.method && words(d.method)],
      ['PAID FROM', d.payer_phone],
      ['SENT TO', d.destination],
      ['HOLDER', d.account_holder],
      ['FEE', collection && d.fee != null ? money(d.fee, d.currency) : null],
      ['RECEIVED', collection && d.fee != null ? money(Number(d.amount) - Number(d.fee), d.currency) : null],
      ['STATUS', collection ? 'PAID' : 'SENT'],
    ]),
    scan: 'Scan to verify this receipt',
    thanks: 'THANK YOU',
    end: '*** END OF RECEIPT ***',
  };
}
export type Slip = ReturnType<typeof slipOf>;

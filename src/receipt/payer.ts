import type { CheckoutInfo } from '../api';
import type { SlipData } from './model';

/** The payer's copy, once the payment has succeeded. It does not show the business's fee. */
export const payerReceipt = (p: CheckoutInfo): SlipData | undefined => (p.receipt_no && p.verify_url ? {
  receipt_no: p.receipt_no, type: 'COLLECTION', amount: p.amount, currency: p.currency, at: p.paid_at!,
  merchant: p.merchant, description: p.description, reference: p.reference, method: p.method,
  payer_phone: p.payer_phone, verify_url: p.verify_url,
} : undefined);

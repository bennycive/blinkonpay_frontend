import { tracked } from './net';

export type Uid = string;
export interface Membership { tenant_id: Uid; tenant_name: string; role: string; account_type?: string }
export interface Staff { role: string; permissions: string[] }
export type Me =
  /** email is what the person signs in with: for some, a phone number */
  | { status: 'SIGNED_IN'; email: string; phone: string | null; full_name: string; csrf_token: string; memberships: Membership[]; staff: Staff | null }
  | { status: 'MFA_REQUIRED' | 'MFA_ENROLMENT_REQUIRED'; email: string; csrf_token: string };

export type Kind = 'INDIVIDUAL' | 'BUSINESS' | 'DEVELOPER';
export interface Balance { available: string; held: string }
export interface PayDocument { id?: Uid; doc_type: string; media_type: string; size_bytes: number; uploaded_at: string }
export interface Summary {
  profile: null | { kind: Kind; status: string; display_name: string; review_note: string | null; verified_name: string | null };
  details: Record<string, string> | null;
  fields: string[]; required_documents: string[]; optional_documents: string[]; documents: PayDocument[];
  balance: Balance;
  /** max_payment is set only for developer accounts */
  /** missing when the backend is older than this website */
  limits?: { currency: string; max_payment: number | null };
  totals: { paid_count: number; collected: string; fees: string; open_count: number; withdrawal_count: number };
}
export interface Payment {
  id: Uid; amount: string; fee: string; net: string; currency: string; description: string; reference: string | null;
  status: string; receipt_no: string | null; checkout_url: string; created_at: string; paid_at?: string | null;
}
export interface PayoutAccount {
  id: Uid; kind: 'MOBILE_MONEY' | 'BANK'; provider_name: string; number_last4: string; holder_name: string; status: string;
  review_note: string | null; sandbox_code?: string;
}
export interface Withdrawal {
  id: Uid; amount: string; currency: string; status: string; note: string | null; receipt_no: string | null;
  created_at: string; provider_name: string; number_last4: string;
}
export interface Receipt {
  receipt_no: string; type: 'COLLECTION' | 'WITHDRAWAL'; amount: string; fee: string | number; currency: string;
  detail: string; party: string | null; reference: string | null; at: string; display_name?: string; verify_url: string;
}
export interface Transaction {
  id: Uid; subject: 'PAYMENT' | 'WITHDRAWAL'; transaction_id: Uid; status: string; amount: string; currency: string;
  method: string | null; note: string | null; receipt_no: string | null; at: string | null; detail: string; reference: string | null;
}
export interface PaymentStep { id: Uid; status: string; method: string | null; note: string | null; at: string | null }
export type VerifyAnswer = { valid: false } | {
  valid: true;
  receipt: {
    receipt_no: string; type: 'COLLECTION' | 'WITHDRAWAL'; amount: string; currency: string; at: string; merchant: string;
    description: string | null; reference: string | null; payer_phone: string | null; destination: string | null;
  };
};
export interface Notice {
  id: Uid; kind: string; created_at: string; read: boolean; display_name?: string;
  detail: { count?: number; amount?: string; currency?: string; name?: string };
}
export interface CheckoutInfo {
  merchant: string; merchant_verified: boolean; amount: string; currency: string; description: string;
  reference: string | null; status: string; method: string | null; payer_phone: string | null;
  failure_reason: string | null; receipt_no: string | null; paid_at: string | null; return_url: string | null;
  expires_at: string; server_time: string; verify_url: string | null; history: PaymentStep[];
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function read<T>(response: Response): Promise<T> {
  const text = await response.text();
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    body = undefined;
  }
  if (!response.ok) {
    const error = (body as { error?: { code: string; message: string } } | undefined)?.error;
    throw new ApiError(response.status, error?.code ?? 'UNAVAILABLE',
      error?.message ?? 'The server is not responding. Check that the Pay backend is running.');
  }
  return body as T;
}

let csrfToken = '';
export const setCsrfToken = (token: string) => { csrfToken = token; };

let askToConfirm: (() => Promise<boolean>) | undefined;
/** The page registers how to ask the person to prove it is still them. */
export const onConfirmNeeded = (ask: () => Promise<boolean>) => {
  askToConfirm = ask;
  return () => { askToConfirm = undefined; };
};

/** Sends once, and once more if the person had to confirm who they are. */
async function guarded<T>(send: () => Promise<T>): Promise<T> {
  try {
    return await send();
  } catch (e) {
    // the server refused before doing anything, so it is safe to send the request again once
    if (e instanceof ApiError && e.code === 'REAUTHENTICATION_REQUIRED' && askToConfirm && await askToConfirm()) {
      return send();
    }
    throw e;
  }
}

/** Console calls: session cookie plus CSRF token. */
export function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  return guarded(() => {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET') headers['X-CSRF-Token'] = csrfToken;
    return tracked(fetch(`/dashboard-api/v1${path}`, {
      method, headers, credentials: 'same-origin', body: body === undefined ? undefined : JSON.stringify(body),
    }).then((response) => read<T>(response)));
  });
}

/** One verification document, sent as the file itself. */
export function upload(path: string, file: File): Promise<void> {
  return tracked(fetch(`/dashboard-api/v1${path}`, {
    method: 'PUT', credentials: 'same-origin', body: file,
    headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-CSRF-Token': csrfToken },
  }).then((response) => read<void>(response)));
}

/** Saves a document to the computer. It is never shown inside the page. */
export async function download(path: string, name: string) {
  const response = await tracked(fetch(`/dashboard-api/v1${path}`, { credentials: 'same-origin' }));
  if (!response.ok) await read(response);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The payer's calls: no account and no cookie. */
export function publicCall<T>(path: string, body?: unknown): Promise<T> {
  return tracked(fetch(`/public/v1${path}`, {
    method: body === undefined ? 'GET' : 'POST', credentials: 'omit',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then((response) => read<T>(response)));
}

// The rules for a new password. Staff set them; the server enforces them; this shows them.
import { useEffect, useState } from 'react';
import { api } from './api';

export interface Policy {
  min_length: number; require_upper: boolean; require_lower: boolean; require_digit: boolean; require_symbol: boolean;
  min_age_hours: number;
}
const FALLBACK: Policy = { min_length: 12, require_upper: false, require_lower: false, require_digit: false, require_symbol: false, min_age_hours: 0 };

export function usePolicy() {
  const [policy, setPolicy] = useState<Policy>(FALLBACK);
  useEffect(() => { api<Policy>('/auth/password-policy').then(setPolicy).catch(() => undefined); }, []);
  return policy;
}

// the same tests as the server's, which has the last word
const rules = (p: Policy): { text: string; ok: (password: string) => boolean }[] => [
  { text: `At least ${p.min_length} characters`, ok: (v) => v.length >= p.min_length },
  ...(p.require_upper ? [{ text: 'An uppercase letter', ok: (v: string) => /\p{Lu}/u.test(v) }] : []),
  ...(p.require_lower ? [{ text: 'A lowercase letter', ok: (v: string) => /\p{Ll}/u.test(v) }] : []),
  ...(p.require_digit ? [{ text: 'A number', ok: (v: string) => /\d/.test(v) }] : []),
  ...(p.require_symbol ? [{ text: 'A symbol such as ! or -', ok: (v: string) => /[^\p{L}\p{N}\s]/u.test(v) }] : []),
];

/** What the password still lacks, as a sentence, or '' when it is allowed. */
export const lacking = (p: Policy, password: string) => {
  const missing = rules(p).filter((r) => !r.ok(password)).map((r) => r.text.toLowerCase());
  return missing.length ? `The password needs: ${missing.join(', ')}.` : '';
};

/** A checklist that follows what is typed. */
export function PasswordHints({ policy, value }: { policy: Policy; value: string }) {
  return (
    <ul className="pw-hints" aria-label="Password rules">
      {rules(policy).map((r) => (
        <li key={r.text} className={value && r.ok(value) ? 'met' : ''}>{r.text}</li>
      ))}
    </ul>
  );
}

export const waitText = (hours: number) => (hours >= 48 ? `${Math.round(hours / 24)} days` : hours === 1 ? '1 hour' : `${hours} hours`);

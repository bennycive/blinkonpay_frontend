// Business registration: the business, then the person authorised to act for it.
// Individuals fill in the same facts about themselves. A developer account needs none of it.
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, upload, type Kind } from '../api';
import { PageTitle, Problem, Status, money, words, useWork } from '../ui';
import { usePay } from './App';
import { STATE_TEXT } from './Overview';

const LABELS: Record<string, Record<string, string>> = {
  INDIVIDUAL: {
    legal_name: 'Legal name', date_of_birth: 'Date of birth', id_type: 'Type of ID', id_number: 'ID number',
    phone: 'Phone number', email: 'Email address', industry: 'Industry', address: 'Address',
  },
  BUSINESS: {
    legal_name: 'Business registered name', business_type: 'Business type', industry: 'Industry',
    address: 'Business location', registration_number: 'Registration number', tin: 'Tax number (TIN)',
    phone: 'Business phone number', director_name: 'Full name', director_id_number: 'National ID number (NIDA)',
    director_phone: 'Phone number', director_email: 'Email address',
  },
};
export const fieldLabel = (kind: string, field: string) => LABELS[kind]?.[field] ?? field;
export const DOCUMENT_LABELS: Record<string, string> = {
  ID_DOCUMENT: 'Photo of your ID', SELFIE: 'Photo of you holding the ID', PROOF_OF_ADDRESS: 'Proof of address',
  REGISTRATION_CERTIFICATE: 'Registration certificate', TIN_CERTIFICATE: 'TIN certificate',
  DIRECTOR_ID: 'ID of the authorised person', BUSINESS_LICENCE: 'Business licence',
};
const INDUSTRIES: Record<string, string> = {
  RETAIL_WHOLESALE: 'Retail and wholesale', AGRICULTURE: 'Agriculture', EDUCATION: 'Education', HEALTH: 'Health',
  HOSPITALITY: 'Hotels, food and drink', TRANSPORT_LOGISTICS: 'Transport and logistics', CONSTRUCTION: 'Construction',
  MANUFACTURING: 'Manufacturing', TECHNOLOGY: 'Technology and software', FINANCE: 'Finance and microfinance',
  REAL_ESTATE: 'Real estate', ENERGY_UTILITIES: 'Energy and utilities', MEDIA_ENTERTAINMENT: 'Media and entertainment',
  RELIGIOUS_NONPROFIT: 'Religious and non-profit', PROFESSIONAL_SERVICES: 'Professional services',
  GOVERNMENT: 'Government', OTHER: 'Other',
};
const CHOICES: Record<string, string[]> = {
  id_type: ['NIDA', 'PASSPORT', 'DRIVING_LICENCE', 'VOTER_ID'],
  business_type: ['COMPANY', 'SOLE_PROPRIETOR', 'PARTNERSHIP', 'NGO', 'SCHOOL', 'RELIGIOUS', 'GOVERNMENT', 'OTHER'],
  industry: Object.keys(INDUSTRIES),
};
export const choiceLabel = (value: string) => INDUSTRIES[value] ?? (value === 'NIDA' || value === 'NGO' ? value : words(value));
const MAX_BYTES = 2 * 1024 * 1024;

// the fields of a business, in the two parts of the form
const BUSINESS_PART = ['legal_name', 'business_type', 'industry', 'address', 'registration_number', 'tin', 'phone'];
const PERSON_PART = ['director_name', 'director_id_number', 'director_phone', 'director_email'];
const PHONES = ['phone', 'director_phone'];
const PHONE_HINT = { pattern: '\\+[1-9][0-9]{7,14}', title: 'A phone number with its country code, such as +255712345678' };
const HINTS: Record<string, { pattern: string; title: string }> = {
  phone: PHONE_HINT,
  director_phone: PHONE_HINT,
  director_id_number: { pattern: '(?:[0-9][ \\-]?){19}[0-9]', title: 'The 20 digits of the NIDA number' },
};

export function Verification() {
  const { summary, root, reload, tenant, me } = usePay();
  const { profile, fields, required_documents: required, optional_documents: optional, documents } = summary;
  const kind = profile.kind as Kind;
  const kyc = kind === 'INDIVIDUAL';
  const mayEdit = ['OWNER', 'ADMIN'].includes(tenant.role);
  const open = mayEdit && ['NOT_SUBMITTED', 'REJECTED'].includes(profile.status);
  // what is already known is filled in; the person can change it
  const email = me.email.includes('@') ? me.email : '';
  const [details, setDetails] = useState<Record<string, string>>(() => summary.details ?? (kyc
    ? { legal_name: me.full_name, ...(me.phone && { phone: me.phone }), ...(email && { email }) }
    : { director_name: me.full_name, ...(me.phone && { director_phone: me.phone }), ...(email && { director_email: email }) }));
  const { busy, error, work } = useWork();
  const have = new Map(documents.map((d) => [d.doc_type, d]));
  const missing = required.filter((d) => !have.has(d));

  if (kind === 'DEVELOPER') {
    return (
      <>
        <PageTitle title="Developer account" />
        <div className="banner verified">
          <div><b>No registration needed</b>
            <span>A developer account is free and is for testing. Each payment can be at most {money(summary.limits?.max_payment ?? 0, summary.limits?.currency)}, and it cannot withdraw.</span></div>
        </div>
        <p className="empty">To collect larger payments or withdraw, create an individual or organisation account.
          Start with your <Link to="/app/developers">API key</Link>.</p>
      </>
    );
  }

  const send = (doc: string, file: File | undefined) => file && void work(doc, async () => {
    if (file.size > MAX_BYTES) throw new Error('The file is larger than 2 MB. Choose a smaller one.');
    await upload(`${root}/documents/${doc}`, file);
    await reload();
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void work('submit', async () => {
      await api(`${root}/verification`, 'POST',
        { details: Object.fromEntries(fields.map((f) => [f, details[f] ?? (f === 'industry' ? '' : CHOICES[f]?.[0] || '')])) });
      await reload();
      window.scrollTo(0, 0);
    });
  };

  const field = (f: string) => (
    <label key={f} className={f === 'address' ? 'wide' : undefined}>{fieldLabel(kind, f)}
      {CHOICES[f] ? (
        <select required value={details[f] ?? (f === 'industry' ? '' : CHOICES[f][0])} onChange={(e) => setDetails({ ...details, [f]: e.target.value })}>
          {f === 'industry' && <option value="" disabled>Select your industry</option>}
          {CHOICES[f].map((c) => <option key={c} value={c}>{choiceLabel(c)}</option>)}
        </select>
      ) : (
        <input required maxLength={200} type={f === 'date_of_birth' ? 'date' : PHONES.includes(f) ? 'tel' : f.endsWith('email') ? 'email' : 'text'}
          placeholder={PHONES.includes(f) ? '+255712345678' : undefined} {...HINTS[f]}
          value={details[f] ?? ''} onChange={(e) => setDetails({ ...details, [f]: e.target.value })} />
      )}
    </label>
  );
  const part = (names: string[]) => names.filter((f) => fields.includes(f)).map(field);

  return (
    <>
      <PageTitle title={kyc ? 'Registration and identity (KYC)' : 'Business registration (KYB)'}>
        <Status value={profile.status} />
      </PageTitle>
      {profile.status === 'VERIFIED' ? (
        <div className="banner verified"><div><b>Your account is verified</b>
          <span>Verified name: {profile.verified_name}. Payout accounts should be in this name.</span></div></div>
      ) : (
        <div className={`banner ${profile.status.toLowerCase()}`}><div><b>{STATE_TEXT[profile.status].title}</b>
          <span>{STATE_TEXT[profile.status].text} {profile.review_note}</span></div></div>
      )}
      {!mayEdit && <p className="empty">Only an owner or admin of this account can change the registration.</p>}
      <p className="notice-sandbox">This is a sandbox. Do not upload real identity documents: use test files.</p>

      {open && (
        <>
          <section className="panel">
            <h2>1. Documents</h2>
            <p className="empty">JPG, PNG or PDF, at most 2 MB each. Files are stored encrypted.</p>
            <ul className="documents">
              {[...required, ...optional].map((doc) => {
                const d = have.get(doc);
                return (
                  <li key={doc}>
                    <div>
                      <b>{DOCUMENT_LABELS[doc] ?? doc}</b>
                      <small>{d ? `Uploaded, ${Math.ceil(d.size_bytes / 1024)} KB` : required.includes(doc) ? 'Required' : 'Optional'}</small>
                    </div>
                    <label className={`file ${d ? 'has' : ''}`}>
                      {busy === doc ? 'Uploading…' : d ? 'Replace' : 'Choose file'}
                      <input type="file" accept="image/jpeg,image/png,application/pdf" disabled={busy !== ''}
                        onChange={(e) => { send(doc, e.target.files?.[0]); e.target.value = ''; }} />
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
          <form className="plain" onSubmit={submit}>
            {kyc ? (
              <section className="panel">
                <h2>2. Your details</h2>
                <div className="fields">{part(fields)}</div>
              </section>
            ) : (
              <>
                <section className="panel">
                  <h2>2. Business information</h2>
                  <div className="fields">{part(BUSINESS_PART)}</div>
                </section>
                <section className="panel">
                  <h2>3. Authorised personnel information</h2>
                  <p className="empty">The person who may act for the business.</p>
                  <div className="fields">{part(PERSON_PART)}</div>
                </section>
              </>
            )}
            <Problem message={error} />
            <button disabled={busy !== '' || missing.length > 0} aria-busy={busy === 'submit'}>Send for review</button>
            {missing.length > 0 && <small>Upload first: {missing.map((d) => DOCUMENT_LABELS[d]).join(', ')}</small>}
          </form>
        </>
      )}

      {!open && summary.details && (
        <section className="panel">
          <h2>What you sent</h2>
          <dl className="facts">
            {fields.map((f) => (
              <div key={f}><dt>{fieldLabel(kind, f)}</dt>
                <dd>{summary.details![f] === undefined ? '—' : CHOICES[f] ? choiceLabel(summary.details![f]) : summary.details![f]}</dd></div>
            ))}
          </dl>
        </section>
      )}
    </>
  );
}

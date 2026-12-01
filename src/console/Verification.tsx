// KYC for an individual, KYB for an organisation.
import { useState, type FormEvent } from 'react';
import { api, upload } from '../api';
import { PageTitle, Problem, Status, words, useWork } from '../ui';
import { usePay } from './App';
import { STATE_TEXT } from './Overview';

export const FIELD_LABELS: Record<string, string> = {
  legal_name: 'Legal name', date_of_birth: 'Date of birth', id_type: 'Type of ID', id_number: 'ID number',
  phone: 'Phone number', address: 'Address', business_type: 'Type of organisation',
  registration_number: 'Registration number', tin: 'Tax number (TIN)', director_name: 'Director or owner: full name',
  director_id_number: 'Director or owner: ID number',
};
export const DOCUMENT_LABELS: Record<string, string> = {
  ID_DOCUMENT: 'Photo of your ID', SELFIE: 'Photo of you holding the ID', PROOF_OF_ADDRESS: 'Proof of address',
  REGISTRATION_CERTIFICATE: 'Registration certificate', TIN_CERTIFICATE: 'TIN certificate',
  DIRECTOR_ID: 'ID of a director or owner', BUSINESS_LICENCE: 'Business licence',
};
const CHOICES: Record<string, string[]> = {
  id_type: ['NIDA', 'PASSPORT', 'DRIVING_LICENCE', 'VOTER_ID'],
  business_type: ['COMPANY', 'SOLE_PROPRIETOR', 'PARTNERSHIP', 'NGO', 'SCHOOL', 'RELIGIOUS', 'GOVERNMENT', 'OTHER'],
};
export const choiceLabel = (value: string) => (value === 'NIDA' || value === 'NGO' ? value : words(value));
const MAX_BYTES = 2 * 1024 * 1024;

export function Verification() {
  const { summary, root, reload, tenant } = usePay();
  const { profile, fields, required_documents: required, optional_documents: optional, documents } = summary;
  const kyc = profile.kind === 'INDIVIDUAL';
  const mayEdit = ['OWNER', 'ADMIN'].includes(tenant.role);
  const open = mayEdit && ['NOT_SUBMITTED', 'REJECTED'].includes(profile.status);
  const [details, setDetails] = useState<Record<string, string>>(() => summary.details ?? {});
  const { busy, error, work } = useWork();
  const have = new Map(documents.map((d) => [d.doc_type, d]));
  const missing = required.filter((d) => !have.has(d));

  const send = (doc: string, file: File | undefined) => file && void work(doc, async () => {
    if (file.size > MAX_BYTES) throw new Error('The file is larger than 2 MB. Choose a smaller one.');
    await upload(`${root}/documents/${doc}`, file);
    await reload();
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void work('submit', async () => {
      await api(`${root}/verification`, 'POST',
        { details: Object.fromEntries(fields.map((f) => [f, details[f] ?? (CHOICES[f]?.[0] || '')])) });
      await reload();
      window.scrollTo(0, 0);
    });
  };

  return (
    <>
      <PageTitle title={kyc ? 'Identity verification (KYC)' : 'Organisation verification (KYB)'}>
        <Status value={profile.status} />
      </PageTitle>
      {profile.status === 'VERIFIED' ? (
        <div className="banner verified"><div><b>Your account is verified</b>
          <span>Verified name: {profile.verified_name}. Payout accounts should be in this name.</span></div></div>
      ) : (
        <div className={`banner ${profile.status.toLowerCase()}`}><div><b>{STATE_TEXT[profile.status].title}</b>
          <span>{STATE_TEXT[profile.status].text} {profile.review_note}</span></div></div>
      )}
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
          <section className="panel">
            <h2>2. {kyc ? 'Your details' : 'Organisation details'}</h2>
            <form className="plain" onSubmit={submit}>
              <div className="fields">
                {fields.map((f) => (
                  <label key={f} className={f === 'address' ? 'wide' : undefined}>{FIELD_LABELS[f] ?? f}
                    {CHOICES[f] ? (
                      <select value={details[f] ?? CHOICES[f][0]} onChange={(e) => setDetails({ ...details, [f]: e.target.value })}>
                        {CHOICES[f].map((c) => <option key={c} value={c}>{choiceLabel(c)}</option>)}
                      </select>
                    ) : (
                      <input required maxLength={200} type={f === 'date_of_birth' ? 'date' : f === 'phone' ? 'tel' : 'text'}
                        placeholder={f === 'phone' ? '+255…' : undefined}
                        value={details[f] ?? ''} onChange={(e) => setDetails({ ...details, [f]: e.target.value })} />
                    )}
                  </label>
                ))}
              </div>
              <Problem message={error} />
              <button disabled={busy !== '' || missing.length > 0} aria-busy={busy === 'submit'}>Send for review</button>
              {missing.length > 0 && <small>Upload first: {missing.map((d) => DOCUMENT_LABELS[d]).join(', ')}</small>}
            </form>
          </section>
        </>
      )}

      {!open && summary.details && (
        <section className="panel">
          <h2>What you sent</h2>
          <dl className="facts">
            {fields.map((f) => <div key={f}><dt>{FIELD_LABELS[f] ?? f}</dt><dd>{CHOICES[f] ? choiceLabel(summary.details![f]) : summary.details![f]}</dd></div>)}
          </dl>
        </section>
      )}
    </>
  );
}

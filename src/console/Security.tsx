// Changing your own password. The rules and the waiting time are set by staff.
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { PasswordHints, lacking, usePolicy, waitText } from '../passwordPolicy';
import { Loading, PageTitle, Problem, dateTime, useLoad, useWork } from '../ui';

export function Security() {
  const policy = usePolicy();
  const info = useLoad(() => api<{ changed_at: string; min_age_hours: number; can_change_at: string | null }>('/me/password'), []);
  const [form, setForm] = useState({ current: '', next: '', again: '' });
  const [done, setDone] = useState(false);
  const { busy, error, work } = useWork();
  const set = (name: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm({ ...form, [name]: e.target.value });
    setDone(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void work('change', async () => {
      if (form.next !== form.again) throw new Error('The two new passwords are not the same.');
      const missing = lacking(policy, form.next);
      if (missing) throw new Error(missing);
      await api('/me/password', 'POST', { current_password: form.current, new_password: form.next });
      setForm({ current: '', next: '', again: '' });
      setDone(true);
      await info.reload();
    });
  };

  if (!info.data) return <Loading error={info.error} />;
  const waiting = info.data.can_change_at !== null;
  return (
    <>
      <PageTitle title="Security" />
      <section className="panel narrow-block">
        <h2>Change your password</h2>
        <p className="empty">Last set on {dateTime(info.data.changed_at)}.
          {policy.min_age_hours > 0 && ` After a change, you can change it again only after ${waitText(policy.min_age_hours)}.`}</p>
        {waiting && (
          <p className="notice-sandbox" role="status">You can change your password again after {dateTime(info.data.can_change_at!)}.
            If you have forgotten it, use <b>Forgot password?</b> on the sign-in form.</p>
        )}
        <form className="plain" onSubmit={submit}>
          <label>Current password
            <input required type="password" autoComplete="current-password" maxLength={128} value={form.current} onChange={set('current')} />
          </label>
          <label>New password
            <input required type="password" autoComplete="new-password" minLength={policy.min_length} maxLength={128} value={form.next} onChange={set('next')} />
          </label>
          <PasswordHints policy={policy} value={form.next} />
          <label>New password again
            <input required type="password" autoComplete="new-password" maxLength={128} value={form.again} onChange={set('again')} />
          </label>
          <Problem message={error} />
          {done && <p className="ok" role="status">Your password was changed. Other devices were signed out.</p>}
          <button disabled={busy !== '' || waiting} aria-busy={busy === 'change'}>Change password</button>
        </form>
      </section>
    </>
  );
}

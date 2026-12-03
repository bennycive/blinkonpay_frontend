// The bell in the top bar. The database writes the notices; here they are shown.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ico, type IconName } from './Ico';
import { PushSwitch } from './PushSwitch';
import { api, type Notice } from './api';
import { dateTime, money, useLoad } from './ui';
import './notifications.css';

type Tone = 'info' | 'good' | 'warn' | 'bad';
const KINDS: Record<string, { title: string; icon: IconName; tone: Tone; to: string }> = {
  PAY_RECEIVED: { title: 'Payment received', icon: 'collect', tone: 'good', to: '/app/payments' },
  PAY_VERIFICATION_VERIFIED: { title: 'Your account is verified', icon: 'shield', tone: 'good', to: '/app/verification' },
  PAY_VERIFICATION_REJECTED: { title: 'Verification was rejected', icon: 'shield', tone: 'bad', to: '/app/verification' },
  PAY_VERIFICATION_SUSPENDED: { title: 'BlinqOn Pay is suspended', icon: 'shield', tone: 'bad', to: '/app' },
  PAY_ACCOUNT_VERIFIED: { title: 'Payout account verified', icon: 'bank', tone: 'good', to: '/app/withdraw' },
  PAY_ACCOUNT_REJECTED: { title: 'Payout account rejected', icon: 'bank', tone: 'bad', to: '/app/withdraw' },
  PAY_WITHDRAWAL_PAID: { title: 'Withdrawal sent', icon: 'payout', tone: 'good', to: '/app/withdraw' },
  PAY_WITHDRAWAL_REJECTED: { title: 'Withdrawal rejected', icon: 'payout', tone: 'bad', to: '/app/withdraw' },
  PAY_WITHDRAWAL_FAILED: { title: 'Withdrawal failed', icon: 'payout', tone: 'bad', to: '/app/withdraw' },
};

export const noticeTitle = (n: Notice) => KINDS[n.kind]?.title ?? n.kind;
export const noticeDetail = (n: Notice) =>
  (n.detail.amount ? money(n.detail.amount, n.detail.currency) : n.detail.name ?? '');

export function Notifications({ tenantId }: { tenantId: string }) {
  const path = `/tenants/${tenantId}/notifications`;
  const list = useLoad(() => api<{ items: Notice[]; unread: number }>(path), [path], 6000);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  if (!list.data) return null;
  const { items, unread } = list.data;
  const markRead = async (id?: string) => {
    await api(`${path}/read`, 'POST', id ? { id } : {}).catch(() => undefined);
    await list.reload();
  };

  return (
    <div className="notifications" ref={root}>
      <button type="button" className="bell" aria-expanded={open} aria-haspopup="true"
        aria-label={unread ? `Notifications: ${unread} unread` : 'Notifications'} onClick={() => setOpen(!open)}>
        <Ico name="bell" />
        {unread > 0 && <span className="bell-count" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="notice-panel">
          <div className="notice-head">
            <h2>Notifications</h2>
            {unread > 0 && <button type="button" className="link" onClick={() => void markRead()}>Mark all as read</button>}
          </div>
          {items.length === 0 ? <p className="empty">Nothing yet.</p> : (
            <ul>
              {items.map((n) => (
                <li key={n.id}>
                  <button type="button" className="notice" onClick={() => {
                    setOpen(false);
                    if (!n.read) void markRead(n.id);
                    navigate(KINDS[n.kind]?.to ?? '/app');
                  }}>
                    <span className={`notice-icon ${KINDS[n.kind]?.tone ?? 'info'}`}><Ico name={KINDS[n.kind]?.icon ?? 'bell'} /></span>
                    <span className="notice-text">
                      <b>{noticeTitle(n)}{(n.detail.count ?? 1) > 1 ? ` (${n.detail.count})` : ''}</b>
                      <span>{noticeDetail(n)}</span>
                      <small>{dateTime(n.created_at)}</small>
                    </span>
                    {!n.read && <span className="notice-dot"><span className="sr-only">Unread</span></span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <PushSwitch />
        </div>
      )}
    </div>
  );
}

// The public documentation: a sidebar of grouped pages, a dark title band, and cards.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, NavLink, useNavigate, useParams } from 'react-router-dom';
import { Ico, Lockup, type IconName } from '../Ico';
import { LanguageProvider } from './kit';
import { FLAT, NAV } from './pages';
import './docs.css';

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// an icon for each page, like the list on the left of a developer portal
const ICONS: Record<string, IconName> = {
  'start/overview': 'overview', 'start/authentication': 'shield', 'start/quickstart': 'arrow', 'start/sandbox': 'code',
  'payments/overview': 'collect', 'payments/create': 'payout', 'payments/retrieve': 'list', 'payments/balance': 'wallet',
  'payments/statuses': 'check', 'payments/checkout': 'link',
  'ipn/overview': 'bell', 'ipn/verify': 'shield', 'ipn/events': 'list',
  'receipts/receipts': 'receipt', 'receipts/records': 'list',
  'reference/errors': 'info', 'reference/idempotency': 'check', 'reference/testing': 'code',
};

/** The headings of the page, shown under it in the list. Follows the reader's place. */
function useHeadings(key: string) {
  const [headings, setHeadings] = useState<{ id: string; text: string }[]>([]);
  const [active, setActive] = useState('');
  useEffect(() => {
    const found = [...document.querySelectorAll<HTMLHeadingElement>('.dx-article h2')];
    found.forEach((h) => { h.id = slug(h.textContent ?? ''); });
    setHeadings(found.map((h) => ({ id: h.id, text: h.textContent ?? '' })));
    setActive(found[0]?.id ?? '');
    if (!found.length) return;
    const observer = new IntersectionObserver((entries) => {
      const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (seen) setActive(seen.target.id);
    }, { rootMargin: '-20px 0px -65% 0px' });
    found.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [key]);
  return { headings, active };
}

function Search({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  useEffect(() => { dialog.current!.showModal(); }, []);
  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const score = (e: (typeof FLAT)[number]) => {
      const title = e.page.title.toLowerCase();
      const rest = `${e.page.summary} ${e.page.keywords ?? ''} ${e.section.title}`.toLowerCase();
      return words.reduce((sum, w) => sum + (title.includes(w) ? 3 : rest.includes(w) ? 1 : -100), 0);
    };
    return (words.length ? FLAT.filter((e) => score(e) > 0).sort((a, b) => score(b) - score(a)) : FLAT).slice(0, 8);
  }, [q]);
  const go = (path: string) => { dialog.current!.close(); navigate(path); };
  return (
    <dialog ref={dialog} className="dx-search" aria-label="Search the documentation" onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
      <input autoFocus value={q} placeholder="Search the documentation…" aria-label="Search" onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) go(results[0].path); }} />
      <ul>
        {results.map((r) => (
          <li key={r.path}><button type="button" onClick={() => go(r.path)}>
            <small>{r.section.title}</small><b>{r.page.title}</b><span>{r.page.summary}</span></button></li>
        ))}
        {!results.length && <li className="dx-none">Nothing found for “{q}”.</li>}
      </ul>
    </dialog>
  );
}

export function Docs() {
  const { section: sectionSlug, page: pageSlug } = useParams();
  const [searching, setSearching] = useState(false);
  const [menu, setMenu] = useState(false);
  const section = NAV.find((s) => s.slug === sectionSlug);
  const page = section?.pages.find((p) => p.slug === pageSlug);
  const at = FLAT.findIndex((e) => e.page === page && e.section === section);
  const key = `${sectionSlug}/${pageSlug}`;
  const { headings, active } = useHeadings(key);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    document.title = page ? `${page.title} | BlinqOn Pay docs` : 'Documentation | BlinqOn Pay';
    window.scrollTo(0, 0);
    setMenu(false);
  }, [key, page]);

  if (!section || !page) return <Navigate to="/docs/start/overview" replace />;
  const before = FLAT[at - 1];
  const after = FLAT[at + 1];

  return (
    <LanguageProvider>
      <div className="docs">
        <button type="button" className="dx-burger" aria-expanded={menu} aria-controls="dx-side" onClick={() => setMenu(!menu)}>
          {menu ? 'Close' : 'Menu'}
        </button>
        <aside id="dx-side" className={menu ? 'dx-side open' : 'dx-side'} aria-label="Documentation pages">
          <div className="dx-logo">
            <Link to="/docs" aria-label="BlinqOn Pay documentation"><Lockup size={26} /><span className="dx-tag">Docs</span></Link>
          </div>
          <button type="button" className="dx-find" onClick={() => setSearching(true)} aria-label="Search the documentation">
            <span>Search…</span><kbd>Ctrl K</kbd>
          </button>
          <nav aria-label="Pages">
            {NAV.map((s) => (
              <div className="dx-group" key={s.slug}>
                <p className="dx-label">{s.title}</p>
                <ul>
                  {s.pages.map((p) => {
                    const here = s === section && p === page;
                    return (
                      <li key={p.slug}>
                        <NavLink to={`/docs/${s.slug}/${p.slug}`} className={here ? 'active' : ''}>
                          <Ico name={ICONS[`${s.slug}/${p.slug}`] ?? 'list'} />{p.title}
                        </NavLink>
                        {here && headings.length > 0 && (
                          <ul className="dx-sub">
                            {headings.map((h) => (
                              <li key={h.id}><a href={`#${h.id}`} className={h.id === active ? 'on' : ''}
                                onClick={(e) => { e.preventDefault(); document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth' }); }}>{h.text}</a></li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
          <div className="dx-account">
            <Link to="/app">Console</Link>
            <Link className="dx-cta" to="/?auth=register">Open account</Link>
          </div>
        </aside>

        <main className="dx-main">
          <header className="dx-hero">
            <p className="dx-kicker">{section.title}</p>
            <h1>{page.title}</h1>
            <p>{page.summary}</p>
          </header>
          <div className="dx-content">
            <article className="dx-article" key={key}>
              {page.body()}
            </article>
            <nav className="dx-pager" aria-label="Previous and next page">
              {before ? <Link to={before.path}><small>Previous</small>{before.page.title}</Link> : <span />}
              {after ? <Link to={after.path} className="next"><small>Next</small>{after.page.title}</Link> : <span />}
            </nav>
            <footer className="dx-foot">
              <p>Sandbox only: no real money moves. Something unclear or wrong? Tell us from your <Link to="/app">console</Link>.</p>
            </footer>
          </div>
        </main>
        {searching && <Search onClose={() => setSearching(false)} />}
      </div>
    </LanguageProvider>
  );
}

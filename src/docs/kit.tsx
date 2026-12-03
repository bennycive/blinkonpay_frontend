// Building blocks of the documentation pages: notices, steps, tables, code panels.
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Ico } from '../Ico';
import { LANGUAGES, samples, type Language, type Sample } from './samples';

// ---------------------------------------------------------------- the chosen language
const KEY = 'pay-docs-language';
const Language_ = createContext<{ language: Language; choose: (l: Language) => void }>(null!);
export const useLanguage = () => useContext(Language_);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => LANGUAGES.find((l) => l.id === localStorage.getItem(KEY))?.id ?? 'node');
  const choose = (l: Language) => { localStorage.setItem(KEY, l); setLanguage(l); };
  return <Language_.Provider value={{ language, choose }}>{children}</Language_.Provider>;
}

export const ORIGIN = window.location.origin;

// ---------------------------------------------------------------- writing
type Tone = 'info' | 'warn' | 'good';
export const Note = ({ tone = 'info', title, children }: { tone?: Tone; title?: string; children: ReactNode }) => (
  <aside className={`dx-note ${tone}`} role="note">
    <Ico name={tone === 'warn' ? 'shield' : tone === 'good' ? 'check' : 'info'} />
    <div>{title && <b>{title}</b>}<div>{children}</div></div>
  </aside>
);

/** Numbered steps, like "How it works". */
export const Steps = ({ items }: { items: { title: string; text: ReactNode; code?: ReactNode }[] }) => (
  <ol className="dx-steps">
    {items.map((s) => (
      <li key={s.title}><h3>{s.title}</h3><p>{s.text}</p>{s.code}</li>
    ))}
  </ol>
);

export const Table = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) => (
  <div className="dx-table">
    <table>
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
    </table>
  </div>
);

/** A field of a request or an answer. */
export const Fields = ({ rows }: { rows: [name: string, type: string, text: ReactNode, required?: boolean][] }) => (
  <dl className="dx-fields">
    {rows.map(([name, type, text, required]) => (
      <div key={name}>
        <dt><code>{name}</code><span>{type}</span><em className={required ? 'req' : 'opt'}>{required ? 'Required' : 'Optional'}</em></dt>
        <dd>{text}</dd>
      </div>
    ))}
  </dl>
);

// ---------------------------------------------------------------- code
const copy = (text: string, done: () => void) => void navigator.clipboard.writeText(text).then(done);

export function Code({ title, children }: { title?: string; children: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <figure className="dx-code">
      <figcaption><span>{title ?? ''}</span>
        <button type="button" onClick={() => copy(children, () => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>
          {copied ? 'Copied' : 'Copy'}</button></figcaption>
      <pre><code>{children}</code></pre>
    </figure>
  );
}

/** One example in the language the reader chose, with the other languages one click away. */
export function Example({ name, title }: { name: Sample; title?: string }) {
  const { language, choose } = useLanguage();
  const code = samples(ORIGIN)[name][language];
  return (
    <div className="dx-example">
      <div className="dx-langs" role="tablist" aria-label="Language">
        {LANGUAGES.map((l) => (
          <button key={l.id} type="button" role="tab" aria-selected={l.id === language} onClick={() => choose(l.id)}>{l.label}</button>
        ))}
      </div>
      <Code title={title}>{code}</Code>
    </div>
  );
}

/** A page about one address: the words on the left, the examples beside them. */
export function Endpoint({ method, path, scope, left, right }: {
  method: 'GET' | 'POST'; path: string; scope: string; left: ReactNode; right: ReactNode;
}) {
  return (
    <div className="dx-endpoint">
      <div className="dx-left">
        <p className="dx-route"><b className={method}>{method}</b><code>{path}</code></p>
        <p className="dx-scope">Needs the scope <code>{scope}</code></p>
        {left}
      </div>
      <div className="dx-right">{right}</div>
    </div>
  );
}

export const Json = ({ title, children }: { title: string; children: string }) => <Code title={title}>{children}</Code>;

// Simple line icons on a 24 x 24 grid, in the same style as BlinqOn Gate's.
const PATHS = {
  overview: 'M4 4h7v7H4V4Zm9 0h7v4h-7V4Zm0 7h7v9h-7v-9ZM4 14h7v6H4v-6Z',
  shield: 'M12 3 5 6v6c0 4.500 3 7.500 7 9 4-1.500 7-4.500 7-9V6l-7-3Zm-3 9 2 2 4-4',
  collect: 'M12 3v11m-4-4 4 4 4-4M4 15v5h16v-5',
  payout: 'M12 14V3M8 7l4-4 4 4M4 15v5h16v-5',
  wallet: 'M4 7h14v3M4 7v12h16v-9H6a2 2 0 0 1-2-3Zm12 7.500h.01',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6',
  code: 'm8 7-5 5 5 5m8-10 5 5-5 5M14 5l-4 14',
  link: 'M10 14a4 4 0 0 0 6 .500l3-3a4 4 0 0 0-6-6l-1 1m2 7.500a4 4 0 0 0-6-.500l-3 3a4 4 0 0 0 6 6l1-1',
  bell: 'M6 16V10a6 6 0 0 1 12 0v6l2 2H4l2-2Zm4 5h4',
  person: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10a7 7 0 0 1 14 0',
  building: 'M5 21V4h10v17M15 9h4v12M3 21h18M8 8h3m-3 4h3m-3 4h3',
  bank: 'm3 9 9-5 9 5H3Zm3 3v6m4-6v6m4-6v6m4-6v6M3 21h18',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0m1-15.600a3.500 3.500 0 0 1 0 6.200M17 14.500a6 6 0 0 1 4 5.500',
  percent: 'M19 5 5 19M7.500 9.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm9 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  book: 'M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4V5Zm16 0h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6V5Z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-9v5m0-8.500h.010',
  check: 'm5 12 5 5L20 7',
  arrow: 'M5 12h14m-5-5 5 5-5 5',
  signOut: 'M10 4H5v16h5m4-12 4 4-4 4m4-4H9',
};
export type IconName = keyof typeof PATHS;

export const Ico = ({ name }: { name: IconName }) => (
  <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

/** BlinqOn is the ecosystem, Pay the product. */
export const Lockup = ({ size = 30 }: { size?: number }) => (
  <span className="lockup"><img src="/blinqon-wordmark.svg" alt="BlinqOn" height={size} style={{ height: size }} /><span>Pay</span></span>
);

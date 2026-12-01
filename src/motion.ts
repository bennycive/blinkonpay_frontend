// Scroll effects for Pay's public page. Each kind of block has its own transition (see
// motion.css). The page stays fully visible if this does not run, or if the visitor asked
// for less motion.
import { useLayoutEffect } from 'react';
import './motion.css';

type Effect = 'wipe' | 'flip' | 'swing-left' | 'swing-right' | 'focus' | 'unroll' | 'pop';

const TARGETS: [selector: string, effect: Effect][] = [
  ['.landing section h2', 'wipe'],
  // the steps are a sequence: they turn up one after another
  ['#how .cards > li', 'flip'],
  // the two kinds of account open towards each other
  ['#accounts article:first-child', 'swing-left'],
  ['#accounts article:last-child', 'swing-right'],
  ['.integrate > div > p', 'focus'],
  ['.integrate > div > button', 'focus'],
  ['.integrate > pre', 'unroll'],
  ['#safety .cards > li', 'pop'],
  ['.land-foot .wrap > *', 'focus'],
];
const STAGGER_MS = 130;

export function useScrollEffects() {
  // before the browser paints, so that nothing flashes and then disappears
  useLayoutEffect(() => {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const found: [HTMLElement, Effect][] = [];
    const finish = (element: HTMLElement, effect: string) => {
      element.classList.remove('fx', 'fx-on', `fx-${effect}`);
      element.style.removeProperty('--delay');
      delete element.dataset.fx;
    };
    // afterwards the element is ordinary again
    const ended = (event: AnimationEvent) => {
      const element = event.currentTarget as HTMLElement;
      if (event.target === element && element.dataset.fx) finish(element, element.dataset.fx);
    };
    const observer = new IntersectionObserver((entries) => {
      // things that come into view together follow one another
      entries.filter((e) => e.isIntersecting).forEach((entry, order) => {
        const element = entry.target as HTMLElement;
        element.style.setProperty('--delay', `${Math.min(order, 5) * STAGGER_MS}ms`);
        element.classList.add('fx-on');
        observer.unobserve(element);
      });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.12 });

    for (const [selector, effect] of TARGETS) {
      document.querySelectorAll<HTMLElement>(selector).forEach((element) => {
        element.dataset.fx = effect;
        element.classList.add('fx', `fx-${effect}`);
        element.addEventListener('animationend', ended);
        observer.observe(element);
        found.push([element, effect]);
      });
    }
    return () => {
      observer.disconnect();
      found.forEach(([element, effect]) => {
        element.removeEventListener('animationend', ended);
        finish(element, effect);
      });
    };
  }, []);
}

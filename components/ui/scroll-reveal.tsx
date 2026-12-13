'use client';

import { useEffect } from 'react';

/**
 * Fades elements marked with `data-reveal` in as they scroll into view.
 * Optional `style={{ '--reveal-delay': '120ms' }}` staggers siblings.
 * Once revealed, the marker is removed so hover styles behave normally.
 * Content stays visible when JavaScript or IntersectionObserver is unavailable.
 */
export function ScrollReveal() {
  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));

    if (targets.length === 0) return;

    const finish = (element: HTMLElement) => {
      element.removeAttribute('data-reveal');
      element.classList.remove('is-visible');
      element.style.removeProperty('--reveal-delay');
    };

    // Automated and AI browsers read or screenshot the page without scrolling, so show everything at once for them.
    if (typeof IntersectionObserver === 'undefined' || navigator.webdriver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      targets.forEach(finish);
      return;
    }

    const timers: number[] = [];
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          const element = entry.target as HTMLElement;

          observer.unobserve(element);
          element.classList.add('is-visible');
          timers.push(window.setTimeout(() => finish(element), 1600));
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );

    targets.forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
      targets.forEach(finish);
    };
  }, []);

  return null;
}

'use client';

import { useEffect, useRef, useState } from 'react';

/** Counts a number up from 0 when it scrolls into view. Renders the final value without JavaScript or with reduced motion. */
export function CountUp({ value, duration = 1100, suffix = '' }: { value: number; duration?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const element = ref.current;

    if (!element || typeof IntersectionObserver === 'undefined' || navigator.webdriver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frame = 0;

    setShown(0);

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;

      observer.disconnect();

      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);

        setShown(Math.round(value * eased));

        if (progress < 1) frame = requestAnimationFrame(tick);
      };

      frame = requestAnimationFrame(tick);
    }, { threshold: 0.4 });

    observer.observe(element);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, duration]);

  return <span ref={ref}>{shown}{suffix}</span>;
}

'use client';

import { useLayoutEffect } from 'react';
import { usePathname } from 'next/navigation';

export default function MotionEnhancer() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (sections.length === 0) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      sections.forEach((section) => section.setAttribute('data-reveal', 'visible'));
      return;
    }

    const windowHeight = window.innerHeight || 800;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute('data-reveal', 'visible');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '50px 0px 0px 0px', threshold: 0.01 }
    );

    sections.forEach((section) => {
      const rect = section.getBoundingClientRect();
      // If already visible in the viewport on initial page load, reveal immediately!
      if (rect.top < windowHeight * 1.15) {
        section.setAttribute('data-reveal', 'visible');
      } else {
        section.setAttribute('data-reveal', 'pending');
        observer.observe(section);
      }
    });

    return () => observer.disconnect();
  }, [pathname]);

  return null;
}

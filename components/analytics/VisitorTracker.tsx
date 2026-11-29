'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

export default function VisitorTracker() {
  const pathname = usePathname();
  const lastTrackedPathRef = useRef<string>('');

  useEffect(() => {
    // Never track admin pages as customer visits
    if (!pathname || pathname.startsWith('/admin')) {
      return;
    }

    if (lastTrackedPathRef.current === pathname) {
      return;
    }
    lastTrackedPathRef.current = pathname;

    try {
      // 1. Get or create persistent visitor ID
      let visitorId = localStorage.getItem('ar_visitor_id');
      if (!visitorId) {
        visitorId = `vis_${Math.random().toString(36).substring(2, 11)}_${Date.now().toString(36)}`;
        localStorage.setItem('ar_visitor_id', visitorId);
      }

      // 2. Throttle same-session repeat hits on same path (5 minutes)
      const sessionKey = `ar_visit_logged_${pathname}`;
      const lastLogged = sessionStorage.getItem(sessionKey);
      const now = Date.now();
      if (lastLogged && now - Number(lastLogged) < 5 * 60 * 1000) {
        return;
      }
      sessionStorage.setItem(sessionKey, String(now));

      // 3. Send non-blocking beacon
      const payload = {
        visitorId,
        path: pathname,
        referrer: typeof document !== 'undefined' ? document.referrer : '',
      };

      if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
        const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
        navigator.sendBeacon('/api/analytics/visitors', blob);
      } else {
        fetch('/api/analytics/visitors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          keepalive: true,
        }).catch(() => {});
      }
    } catch {}
  }, [pathname]);

  return null;
}

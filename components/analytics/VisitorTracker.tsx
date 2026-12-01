'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

const STORAGE_KEY = 'ar_visitor_id';
const THROTTLE_MS = 5 * 60 * 1000;

let fallbackMemoryVisitorId = '';
const fallbackMemoryPathTimestamps = new Map<string, number>();

function generateVisitorId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `vis_${crypto.randomUUID()}`;
  }
  return `vis_${Math.random().toString(36).substring(2, 11)}_${Date.now().toString(36)}`;
}

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing) return existing;
    const created = generateVisitorId();
    window.localStorage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    if (!fallbackMemoryVisitorId) {
      fallbackMemoryVisitorId = generateVisitorId();
    }
    return fallbackMemoryVisitorId;
  }
}

function shouldThrottlePath(pathname: string): boolean {
  const now = Date.now();
  const sessionKey = `ar_visit_logged_${pathname}`;

  try {
    const lastLogged = window.sessionStorage.getItem(sessionKey);
    if (lastLogged && now - Number(lastLogged) < THROTTLE_MS) {
      return true;
    }
    window.sessionStorage.setItem(sessionKey, String(now));
    return false;
  } catch {
    const lastMem = fallbackMemoryPathTimestamps.get(pathname);
    if (lastMem && now - lastMem < THROTTLE_MS) {
      return true;
    }
    fallbackMemoryPathTimestamps.set(pathname, now);
    return false;
  }
}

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

    if (shouldThrottlePath(pathname)) {
      return;
    }

    const visitorId = getOrCreateVisitorId();
    const payload = JSON.stringify({
      visitorId,
      path: pathname,
      referrer: typeof document !== 'undefined' ? document.referrer : '',
    });

    fetch('/api/site-visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
      cache: 'no-store',
    }).catch(() => {
      // Fallback to sendBeacon if fetch fails during quick navigation
      try {
        if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
          const blob = new Blob([payload], { type: 'application/json' });
          navigator.sendBeacon('/api/site-visit', blob);
        }
      } catch {}
    });
  }, [pathname]);

  return null;
}

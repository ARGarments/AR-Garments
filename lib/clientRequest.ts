const pendingRequests = new Map<string, Promise<unknown>>();
const clientCache = new Map<string, { data: unknown; expiry: number }>();

export async function fetchJson<T>(url: string, options?: { ttlMs?: number; bypassCache?: boolean }): Promise<T> {
  const ttlMs = options?.ttlMs ?? 15000; // default 15s cache
  const bypassCache = options?.bypassCache ?? false;

  if (!bypassCache && ttlMs > 0) {
    const cached = clientCache.get(url);
    if (cached && cached.expiry > Date.now()) {
      return cached.data as T;
    }
  }

  const pending = pendingRequests.get(url);
  if (pending) {
    return pending as Promise<T>;
  }

  const request = fetch(url, bypassCache ? { cache: 'no-store' } : undefined)
    .then(async (response) => {
      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Request failed for ${url} (${response.status}): ${body}`);
      }
      const data = await response.json();
      if (ttlMs > 0) {
        clientCache.set(url, { data, expiry: Date.now() + ttlMs });
      }
      return data as T;
    })
    .finally(() => {
      pendingRequests.delete(url);
    });

  pendingRequests.set(url, request);
  return request;
}

export function clearClientRequestCache(urlPrefix?: string) {
  if (!urlPrefix) {
    clientCache.clear();
  } else {
    clientCache.forEach((_, key) => {
      if (key.startsWith(urlPrefix)) {
        clientCache.delete(key);
      }
    });
  }
}

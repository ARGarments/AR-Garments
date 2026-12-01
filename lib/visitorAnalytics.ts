import { NextRequest, NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase';
import fs from 'fs';
import path from 'path';

const VISITS_FILE = path.join(process.cwd(), 'data', 'website_visits.json');
const PAGE_SIZE = 1000;
const MAX_PAGES = 100;

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

const BOT_USER_AGENT_REGEX =
  /googlebot|bingbot|yandexbot|baiduspider|duckduckbot|slurp|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|applebot|headlesschrome|lighthouse/i;

interface LocalVisitsData {
  totalVisits: number;
  uniqueVisitors: string[];
  lastUpdated: string;
}

function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key);
}

function readLocalVisits(): LocalVisitsData {
  try {
    if (fs.existsSync(VISITS_FILE)) {
      const raw = fs.readFileSync(VISITS_FILE, 'utf8');
      const data = JSON.parse(raw);
      return {
        totalVisits: Number(data.totalVisits) || 0,
        uniqueVisitors: Array.isArray(data.uniqueVisitors) ? data.uniqueVisitors : [],
        lastUpdated: data.lastUpdated || new Date().toISOString(),
      };
    }
  } catch {}
  return { totalVisits: 0, uniqueVisitors: [], lastUpdated: new Date().toISOString() };
}

function writeLocalVisits(data: LocalVisitsData) {
  try {
    const dir = path.dirname(VISITS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(VISITS_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {}
}

function getTodayStartIso(): string {
  // Use IST (UTC+5:30) day boundary for consistent store analytics in production
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  istNow.setUTCHours(0, 0, 0, 0);
  return new Date(istNow.getTime() - istOffsetMs).toISOString();
}

export async function handleGetVisitors(): Promise<NextResponse> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getServiceSupabase();
      const todayStartIso = getTodayStartIso();

      // 1. Fast path: PostgreSQL aggregation RPC (handles unlimited rows cleanly)
      const { data: rpcData, error: rpcError } = await supabase.rpc('get_website_visitor_stats', {
        p_today_start: todayStartIso,
      });

      if (!rpcError && rpcData) {
        const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
        if (row) {
          return NextResponse.json(
            {
              totalVisits: Number(row.total_visits) || 0,
              uniqueVisitors: Number(row.unique_visitors) || 0,
              todayVisitors: Number(row.today_unique_visitors) || 0,
              source: 'supabase-rpc',
            },
            { headers: NO_CACHE_HEADERS }
          );
        }
      }

      // 2. Fallback path: paginated Supabase query (avoids PostgREST 1,000-row cap)
      const uniqueSet = new Set<string>();
      const todayUnique = new Set<string>();
      const todayStartMs = new Date(todayStartIso).getTime();
      let totalCountFromDb: number | null = null;
      let totalFetched = 0;

      for (let page = 0; page < MAX_PAGES; page++) {
        const from = page * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;

        const { data, count, error } = await supabase
          .from('website_visits')
          .select('visitor_id, visited_at', page === 0 ? { count: 'exact' } : undefined)
          .order('visited_at', { ascending: false })
          .range(from, to);

        if (error) {
          throw new Error(error.message);
        }

        if (page === 0 && typeof count === 'number') {
          totalCountFromDb = count;
        }

        const rows = Array.isArray(data) ? data : [];
        totalFetched += rows.length;

        for (const r of rows) {
          const vid = String(r.visitor_id || '').trim();
          if (!vid) continue;
          uniqueSet.add(vid);
          if (r.visited_at && new Date(r.visited_at).getTime() >= todayStartMs) {
            todayUnique.add(vid);
          }
        }

        if (rows.length < PAGE_SIZE) {
          break;
        }
      }

      return NextResponse.json(
        {
          totalVisits: totalCountFromDb ?? totalFetched,
          uniqueVisitors: uniqueSet.size,
          todayVisitors: todayUnique.size,
          source: 'supabase',
        },
        { headers: NO_CACHE_HEADERS }
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      console.error('[GET visitors] Supabase query failed:', msg);
    }
  }

  // Fallback only when Supabase is unconfigured or unavailable
  const local = readLocalVisits();
  return NextResponse.json(
    {
      totalVisits: local.totalVisits,
      uniqueVisitors: local.uniqueVisitors.length,
      todayVisitors: 0,
      source: 'local',
    },
    { headers: NO_CACHE_HEADERS }
  );
}

export async function handlePostVisit(request: NextRequest): Promise<NextResponse> {
  try {
    const rawText = await request.text();
    let body: Record<string, unknown> = {};
    if (rawText) {
      try {
        body = JSON.parse(rawText);
      } catch {
        body = {};
      }
    }

    const visitorId = String(body.visitorId || '').trim().slice(0, 128);
    const currentPath = String(body.path || '/').trim().slice(0, 500);
    const referrer = String(body.referrer || '').trim().slice(0, 500);

    // Do not count internal admin views or invalid payloads as public customer visits
    if (!visitorId || currentPath.startsWith('/admin')) {
      return NextResponse.json({ ignored: true }, { headers: NO_CACHE_HEADERS });
    }

    const userAgent = request.headers.get('user-agent') || '';
    if (BOT_USER_AGENT_REGEX.test(userAgent)) {
      return NextResponse.json({ ignored: true, reason: 'bot' }, { headers: NO_CACHE_HEADERS });
    }

    const now = new Date().toISOString();

    if (isSupabaseConfigured()) {
      const supabase = getServiceSupabase();
      const { error } = await supabase.from('website_visits').insert([
        {
          visitor_id: visitorId,
          path: currentPath || '/',
          referrer,
          user_agent: userAgent.slice(0, 255),
          visited_at: now,
        },
      ]);

      if (!error) {
        return NextResponse.json(
          { success: true, source: 'supabase' },
          { headers: NO_CACHE_HEADERS }
        );
      }

      console.error('[POST visitors] Supabase insert error:', error.message);
      if (process.env.NODE_ENV === 'production') {
        return NextResponse.json(
          { error: 'Failed to persist visit to database' },
          { status: 500, headers: NO_CACHE_HEADERS }
        );
      }
    }

    // Local file fallback only for offline dev without Supabase
    const local = readLocalVisits();
    local.totalVisits += 1;
    if (!local.uniqueVisitors.includes(visitorId)) {
      local.uniqueVisitors.push(visitorId);
    }
    local.lastUpdated = now;
    writeLocalVisits(local);

    return NextResponse.json(
      {
        success: true,
        source: 'local',
        totalVisits: local.totalVisits,
        uniqueVisitors: local.uniqueVisitors.length,
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (error: unknown) {
    console.error('[POST visitors] Unexpected error:', error);
    return NextResponse.json(
      { error: 'Failed to record visit' },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const VISITS_FILE = path.join(process.cwd(), 'data', 'website_visits.json');

function readLocalVisits(): { totalVisits: number; uniqueVisitors: string[]; lastUpdated: string } {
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

function writeLocalVisits(data: { totalVisits: number; uniqueVisitors: string[]; lastUpdated: string }) {
  try {
    const dir = path.dirname(VISITS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(VISITS_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {}
}

// GET /api/analytics/visitors — Returns real-time visitor stats
export async function GET(): Promise<NextResponse> {
  try {
    const supabase = getServiceSupabase();

    // 1. Try querying Supabase
    const { data, count, error } = await supabase
      .from('website_visits')
      .select('visitor_id, visited_at', { count: 'exact' });

    if (!error && Array.isArray(data)) {
      const uniqueSet = new Set(data.map((r) => String(r.visitor_id || '')));
      uniqueSet.delete('');

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const todayVisits = data.filter((r) => {
        if (!r.visited_at) return false;
        return new Date(r.visited_at).getTime() >= todayStart.getTime();
      });
      const todayUnique = new Set(todayVisits.map((r) => String(r.visitor_id || '')));
      todayUnique.delete('');

      const totalVisitsCount = count ?? data.length;
      const uniqueCount = uniqueSet.size;

      // Sync to local file
      const local = readLocalVisits();
      if (uniqueCount > local.uniqueVisitors.length) {
        writeLocalVisits({
          totalVisits: totalVisitsCount,
          uniqueVisitors: Array.from(uniqueSet),
          lastUpdated: new Date().toISOString(),
        });
      }

      return NextResponse.json(
        {
          totalVisits: Math.max(totalVisitsCount, local.totalVisits),
          uniqueVisitors: Math.max(uniqueCount, local.uniqueVisitors.length),
          todayVisitors: Math.max(todayUnique.size, 1),
          source: 'supabase',
        },
        {
          headers: {
            'Cache-Control': 'no-store, max-age=0',
          },
        }
      );
    }
  } catch {}

  // Fallback to local storage file
  const local = readLocalVisits();
  return NextResponse.json(
    {
      totalVisits: local.totalVisits,
      uniqueVisitors: local.uniqueVisitors.length,
      todayVisitors: Math.max(1, Math.min(local.uniqueVisitors.length, 5)),
      source: 'local',
    },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    }
  );
}

// POST /api/analytics/visitors — Records a visitor page hit
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json().catch(() => ({}));
    const visitorId = String(body.visitorId || '').trim();
    const currentPath = String(body.path || '/').trim();
    const referrer = String(body.referrer || '').trim();

    // Do not count internal admin views as public customer visits
    if (!visitorId || currentPath.startsWith('/admin')) {
      return NextResponse.json({ ignored: true });
    }

    const userAgent = request.headers.get('user-agent') || '';
    const now = new Date().toISOString();

    // 1. Update local file
    const local = readLocalVisits();
    local.totalVisits += 1;
    if (!local.uniqueVisitors.includes(visitorId)) {
      local.uniqueVisitors.push(visitorId);
    }
    local.lastUpdated = now;
    writeLocalVisits(local);

    // 2. Persist to Supabase
    try {
      const supabase = getServiceSupabase();
      await supabase.from('website_visits').insert([
        {
          visitor_id: visitorId,
          path: currentPath,
          referrer,
          user_agent: userAgent.slice(0, 255),
          visited_at: now,
        },
      ]);
    } catch {}

    return NextResponse.json({
      success: true,
      totalVisits: local.totalVisits,
      uniqueVisitors: local.uniqueVisitors.length,
    });
  } catch (error: unknown) {
    return NextResponse.json({ error: 'Failed to record visit' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase';
import fs from 'fs';
import path from 'path';

const VISITS_FILE = path.join(process.cwd(), 'data', 'website_visits.json');
const PAGE_SIZE = 1000;
const MAX_PAGES = 100;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const HISTORY_MONTHS_BEFORE = 6; // Last 6 months + current month = 7 months window

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

const BOT_USER_AGENT_REGEX =
  /googlebot|bingbot|yandexbot|baiduspider|duckduckbot|slurp|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|applebot|headlesschrome|lighthouse/i;

const MONTH_NAMES_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

interface LocalVisitsData {
  totalVisits: number;
  uniqueVisitors: string[];
  lastUpdated: string;
}

export interface MonthlyVisitorStat {
  month: string; // YYYY-MM
  label: string; // December 2026
  shortLabel: string; // Dec 2026
  uniqueVisitors: number;
  totalVisits: number;
  isCurrentMonth: boolean;
  isLastMonth: boolean;
  isPeak: boolean;
}

export interface YearlyMonthStat {
  month: string; // YYYY-MM
  monthName: string; // Jan..Dec
  fullMonthName: string; // January..December
  uniqueVisitors: number;
}

export interface DailyVisitorStat {
  isoDate: string; // YYYY-MM-DD
  date: string; // 03 Dec 2026 (Date only, no time)
  uniqueVisitors: number;
  totalVisits: number;
}

export interface VisitorDateRow {
  visitorId: string;
  date: string; // 03 Dec 2026 (Date only, no time)
  isoDate: string;
  visitsCount: number;
  lastPath: string;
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

/** Convert an ISO timestamp into IST calendar parts (YYYY-MM, YYYY-MM-DD, formatted date without time). */
function getIstParts(isoOrDate: string | Date): {
  monthKey: string;
  isoDate: string;
  displayDate: string;
  year: number;
  monthIndex: number; // 0-11
} {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const monthIndex = ist.getUTCMonth();
  const day = ist.getUTCDate();

  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');

  return {
    monthKey: `${year}-${mm}`,
    isoDate: `${year}-${mm}-${dd}`,
    displayDate: `${dd} ${MONTH_NAMES_SHORT[monthIndex]} ${year}`,
    year,
    monthIndex,
  };
}

function buildMonthMetadata(monthKey: string): { label: string; shortLabel: string } {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const mIdx = Number(mStr) - 1;
  if (!Number.isFinite(year) || mIdx < 0 || mIdx > 11) {
    return { label: monthKey, shortLabel: monthKey };
  }
  return {
    label: `${MONTH_NAMES_FULL[mIdx]} ${year}`,
    shortLabel: `${MONTH_NAMES_SHORT[mIdx]} ${year}`,
  };
}

/** Build ordered list of month keys from 6 months ago up to current month (7 entries). */
function getMonthWindowKeys(now = new Date()): {
  windowKeys: string[];
  currentMonthKey: string;
  lastMonthKey: string;
  windowStartIso: string;
} {
  const nowIst = getIstParts(now);
  const windowKeys: string[] = [];

  for (let offset = HISTORY_MONTHS_BEFORE; offset >= 0; offset--) {
    const d = new Date(Date.UTC(nowIst.year, nowIst.monthIndex - offset, 1));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    windowKeys.push(`${y}-${m}`);
  }

  const oldestDateUtc = new Date(Date.UTC(nowIst.year, nowIst.monthIndex - HISTORY_MONTHS_BEFORE, 1, 0, 0, 0, 0));
  const windowStartIso = new Date(oldestDateUtc.getTime() - IST_OFFSET_MS).toISOString();

  return {
    windowKeys,
    currentMonthKey: windowKeys[windowKeys.length - 1],
    lastMonthKey: windowKeys[windowKeys.length - 2],
    windowStartIso,
  };
}

export async function handleGetVisitors(request?: NextRequest): Promise<NextResponse> {
  const requestedMonthParam = request?.nextUrl?.searchParams?.get('month')?.trim() || '';
  const requestedYearParam = request?.nextUrl?.searchParams?.get('year')?.trim() || '';
  const nowIst = getIstParts(new Date());
  const currentYear = nowIst.year;
  const availableYears = [currentYear, currentYear - 1];
  const parsedYear = Number(requestedYearParam);
  const selectedYear =
    Number.isInteger(parsedYear) && parsedYear >= currentYear - 5 && parsedYear <= currentYear
      ? parsedYear
      : currentYear;

  const yearlyKeys = Array.from({ length: 12 }, (_, idx) => {
    const mm = String(idx + 1).padStart(2, '0');
    return `${selectedYear}-${mm}`;
  });
  const yearStartIso = new Date(Date.UTC(selectedYear, 0, 1, 0, 0, 0, 0) - IST_OFFSET_MS).toISOString();

  const { windowKeys, currentMonthKey, lastMonthKey, windowStartIso } = getMonthWindowKeys();
  const queryStartIso = yearStartIso < windowStartIso ? yearStartIso : windowStartIso;

  const validSelectableKeys = new Set([...windowKeys, ...yearlyKeys]);
  const selectedMonthKey =
    /^\d{4}-\d{2}$/.test(requestedMonthParam) && validSelectableKeys.has(requestedMonthParam)
      ? requestedMonthParam
      : currentMonthKey;

  if (isSupabaseConfigured()) {
    try {
      const supabase = getServiceSupabase();

      // Fetch visits covering both the 6-month rolling window and the selected Jan–Dec year
      const rowsInWindow: Array<{ visitor_id: string; path: string; visited_at: string }> = [];

      for (let page = 0; page < MAX_PAGES; page++) {
        const from = page * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;

        const { data, error } = await supabase
          .from('website_visits')
          .select('visitor_id, path, visited_at')
          .gte('visited_at', queryStartIso)
          .order('visited_at', { ascending: false })
          .range(from, to);

        if (error) {
          throw new Error(error.message);
        }

        const batch = Array.isArray(data) ? data : [];
        for (const r of batch) {
          rowsInWindow.push({
            visitor_id: String(r.visitor_id || '').trim(),
            path: String(r.path || '/').trim() || '/',
            visited_at: String(r.visited_at || ''),
          });
        }

        if (batch.length < PAGE_SIZE) {
          break;
        }
      }

      // Aggregate per month (keeping each month strictly isolated)
      const monthBuckets = new Map<string, { unique: Set<string>; total: number }>();
      for (const mk of windowKeys) {
        monthBuckets.set(mk, { unique: new Set<string>(), total: 0 });
      }
      const yearlyBuckets = new Map<string, Set<string>>();
      for (const mk of yearlyKeys) {
        yearlyBuckets.set(mk, new Set<string>());
      }

      // Daily & visitor-date aggregation for selectedMonthKey (date only, no time)
      const dailyBuckets = new Map<string, { displayDate: string; unique: Set<string>; total: number }>();
      const visitorDateMap = new Map<string, VisitorDateRow>();
      const todayIsoDate = getIstParts(new Date()).isoDate;
      const todayUniqueSet = new Set<string>();

      for (const row of rowsInWindow) {
        if (!row.visitor_id || !row.visited_at) continue;
        const parts = getIstParts(row.visited_at);

        if (parts.isoDate === todayIsoDate) {
          todayUniqueSet.add(row.visitor_id);
        }

        const bucket = monthBuckets.get(parts.monthKey);
        if (bucket) {
          bucket.total += 1;
          bucket.unique.add(row.visitor_id);
        }

        const yearlySet = yearlyBuckets.get(parts.monthKey);
        if (yearlySet) {
          yearlySet.add(row.visitor_id);
        }

        if (parts.monthKey === selectedMonthKey) {
          let dayBucket = dailyBuckets.get(parts.isoDate);
          if (!dayBucket) {
            dayBucket = { displayDate: parts.displayDate, unique: new Set<string>(), total: 0 };
            dailyBuckets.set(parts.isoDate, dayBucket);
          }
          dayBucket.total += 1;
          dayBucket.unique.add(row.visitor_id);

          const vdKey = `${parts.isoDate}::${row.visitor_id}`;
          const existingVd = visitorDateMap.get(vdKey);
          if (existingVd) {
            existingVd.visitsCount += 1;
          } else {
            // Rows are ordered newest-first, so the first seen path is the latest path on that date
            visitorDateMap.set(vdKey, {
              visitorId: row.visitor_id,
              date: parts.displayDate,
              isoDate: parts.isoDate,
              visitsCount: 1,
              lastPath: row.path,
            });
          }
        }
      }

      // Determine peak month across the 7-month window (6 prior months + current month)
      let peakMonthKey = currentMonthKey;
      let peakUnique = -1;
      let peakTotal = -1;

      for (const mk of windowKeys) {
        const b = monthBuckets.get(mk)!;
        if (b.unique.size > peakUnique || (b.unique.size === peakUnique && b.total > peakTotal)) {
          peakUnique = b.unique.size;
          peakTotal = b.total;
          peakMonthKey = mk;
        }
      }

      const monthlyHistory: MonthlyVisitorStat[] = windowKeys.map((mk) => {
        const meta = buildMonthMetadata(mk);
        const b = monthBuckets.get(mk)!;
        return {
          month: mk,
          label: meta.label,
          shortLabel: meta.shortLabel,
          uniqueVisitors: b.unique.size,
          totalVisits: b.total,
          isCurrentMonth: mk === currentMonthKey,
          isLastMonth: mk === lastMonthKey,
          isPeak: peakUnique > 0 && mk === peakMonthKey,
        };
      });

      const yearlyMonths: YearlyMonthStat[] = yearlyKeys.map((mk, idx) => ({
        month: mk,
        monthName: MONTH_NAMES_SHORT[idx],
        fullMonthName: MONTH_NAMES_FULL[idx],
        uniqueVisitors: yearlyBuckets.get(mk)?.size || 0,
      }));

      const currentMonthStat = monthlyHistory.find((m) => m.month === currentMonthKey)!;
      const lastMonthStat = monthlyHistory.find((m) => m.month === lastMonthKey)!;
      const peakMonthStat = monthlyHistory.find((m) => m.month === peakMonthKey)!;
      const selectedMonthMeta = buildMonthMetadata(selectedMonthKey);
      const selectedMonthStat =
        monthlyHistory.find((m) => m.month === selectedMonthKey) || {
          month: selectedMonthKey,
          label: selectedMonthMeta.label,
          shortLabel: selectedMonthMeta.shortLabel,
          uniqueVisitors: yearlyBuckets.get(selectedMonthKey)?.size || 0,
          totalVisits: 0,
          isCurrentMonth: selectedMonthKey === currentMonthKey,
          isLastMonth: selectedMonthKey === lastMonthKey,
          isPeak: false,
        };

      const dailyBreakdown: DailyVisitorStat[] = Array.from(dailyBuckets.entries())
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([isoDate, val]) => ({
          isoDate,
          date: val.displayDate,
          uniqueVisitors: val.unique.size,
          totalVisits: val.total,
        }));

      const visitorActivity: VisitorDateRow[] = Array.from(visitorDateMap.values())
        .sort((a, b) => b.isoDate.localeCompare(a.isoDate))
        .slice(0, 200);

      return NextResponse.json(
        {
          // Top-level stats strictly reflect CURRENT MONTH ONLY (resets naturally each new month)
          uniqueVisitors: currentMonthStat.uniqueVisitors,
          totalVisits: currentMonthStat.totalVisits,
          todayVisitors: todayUniqueSet.size,
          selectedYear,
          availableYears,
          yearlyMonths,
          currentMonth: currentMonthStat,
          lastMonth: lastMonthStat,
          peakMonth: peakMonthStat,
          selectedMonth: selectedMonthStat,
          monthlyHistory,
          dailyBreakdown,
          visitorActivity,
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
  const monthlyHistory: MonthlyVisitorStat[] = windowKeys.map((mk) => {
    const meta = buildMonthMetadata(mk);
    const isCurrent = mk === currentMonthKey;
    return {
      month: mk,
      label: meta.label,
      shortLabel: meta.shortLabel,
      uniqueVisitors: isCurrent ? local.uniqueVisitors.length : 0,
      totalVisits: isCurrent ? local.totalVisits : 0,
      isCurrentMonth: isCurrent,
      isLastMonth: mk === lastMonthKey,
      isPeak: isCurrent && local.uniqueVisitors.length > 0,
    };
  });
  const yearlyMonths: YearlyMonthStat[] = yearlyKeys.map((mk, idx) => ({
    month: mk,
    monthName: MONTH_NAMES_SHORT[idx],
    fullMonthName: MONTH_NAMES_FULL[idx],
    uniqueVisitors: mk === currentMonthKey ? local.uniqueVisitors.length : 0,
  }));
  const currentMonthStat = monthlyHistory[monthlyHistory.length - 1];
  const lastMonthStat = monthlyHistory[monthlyHistory.length - 2];

  return NextResponse.json(
    {
      uniqueVisitors: local.uniqueVisitors.length,
      totalVisits: local.totalVisits,
      todayVisitors: 0,
      selectedYear,
      availableYears,
      yearlyMonths,
      currentMonth: currentMonthStat,
      lastMonth: lastMonthStat,
      peakMonth: currentMonthStat,
      selectedMonth: currentMonthStat,
      monthlyHistory,
      dailyBreakdown: [],
      visitorActivity: [],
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

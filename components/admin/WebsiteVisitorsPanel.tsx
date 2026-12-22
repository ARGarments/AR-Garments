'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Users,
  Calendar,
  TrendingUp,
  Trophy,
  RefreshCw,
  Loader2,
  X,
  Eye,
  BarChart3,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';

interface MonthlyVisitorStat {
  month: string;
  label: string;
  shortLabel: string;
  uniqueVisitors: number;
  totalVisits: number;
  isCurrentMonth: boolean;
  isLastMonth: boolean;
  isPeak: boolean;
}

interface YearlyMonthStat {
  month: string;
  monthName: string;
  fullMonthName: string;
  uniqueVisitors: number;
}

interface DailyVisitorStat {
  isoDate: string;
  date: string;
  uniqueVisitors: number;
  totalVisits: number;
}

interface VisitorDateRow {
  visitorId: string;
  date: string;
  isoDate: string;
  visitsCount: number;
  lastPath: string;
}

interface VisitorAnalyticsPayload {
  uniqueVisitors: number;
  totalVisits: number;
  todayVisitors: number;
  selectedYear?: number;
  availableYears?: number[];
  yearlyMonths?: YearlyMonthStat[];
  currentMonth: MonthlyVisitorStat;
  lastMonth: MonthlyVisitorStat;
  peakMonth: MonthlyVisitorStat;
  selectedMonth: MonthlyVisitorStat;
  monthlyHistory: MonthlyVisitorStat[];
  dailyBreakdown: DailyVisitorStat[];
  visitorActivity: VisitorDateRow[];
  source: string;
}

interface WebsiteVisitorsPanelProps {
  onClose: () => void;
}

export default function WebsiteVisitorsPanel({ onClose }: WebsiteVisitorsPanelProps) {
  const [data, setData] = useState<VisitorAnalyticsPayload | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (monthParam?: string, yearParam?: number) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (monthParam) params.set('month', monthParam);
      if (yearParam) params.set('year', String(yearParam));
      params.set('_t', String(Date.now()));
      const res = await fetch(`/api/site-visit?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load visitor analytics');
      const json: VisitorAnalyticsPayload = await res.json();
      setData(json);
      if (!monthParam && json.selectedMonth?.month) {
        setSelectedMonth(json.selectedMonth.month);
      }
      if (!yearParam && json.selectedYear) {
        setSelectedYear(json.selectedYear);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to fetch visitor stats');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(selectedMonth || undefined, selectedYear);
  }, [selectedMonth, selectedYear, loadAnalytics]);

  const current = data?.currentMonth;
  const last = data?.lastMonth;
  const peak = data?.peakMonth;
  const history = data?.monthlyHistory || [];
  const maxVisitorsInWindow = Math.max(1, ...history.map((m) => m.uniqueVisitors));

  // Month-over-month % comparison (Current vs Last Month)
  let momPercent: number | null = null;
  if (current && last) {
    if (last.uniqueVisitors > 0) {
      momPercent = Math.round(((current.uniqueVisitors - last.uniqueVisitors) / last.uniqueVisitors) * 100);
    } else if (current.uniqueVisitors > 0) {
      momPercent = 100;
    } else {
      momPercent = 0;
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden animate-in fade-in duration-200">
      {/* Header Bar */}
      <div className="bg-[#083028] text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
            <BarChart3 size={19} className="text-emerald-300" />
            Website Visitors Analytics
          </h2>
          <p className="text-xs text-white/75 mt-0.5">
            Current month traffic (isolated per month) with Last Month &amp; 6-Month historical comparison.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadAnalytics(selectedMonth || undefined, selectedYear)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white transition"
          >
            <X size={14} /> Close
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-5 sm:p-6 space-y-6">
        {loading && !data ? (
          <div className="py-12 text-center">
            <Loader2 size={28} className="animate-spin text-[#083028] mx-auto mb-2" />
            <p className="text-xs font-semibold text-gray-600">Loading monthly visitor analytics...</p>
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {error}
          </div>
        ) : data ? (
          <>
            {/* ── Top 3 KPI Summary Cards ─────────────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. Current Month Only */}
              <div className="rounded-2xl p-5 bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-white/90">
                    Current Month Only
                  </span>
                  <span className="text-[10px] font-bold bg-black/20 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                    {current?.label}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="text-3xl font-black tracking-tight">
                    {(current?.uniqueVisitors ?? 0).toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-semibold text-white/90">visitors</span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs text-white/90">
                  <span className="flex items-center gap-1 font-semibold">
                    <Eye size={13} /> {(current?.totalVisits ?? 0).toLocaleString('en-IN')} page views
                  </span>
                  <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full font-bold">
                    Today: {data.todayVisitors}
                  </span>
                </div>
              </div>

              {/* 2. Last Month Visitors */}
              <div className="rounded-2xl p-5 bg-white border border-gray-200 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Last Month
                  </span>
                  <span className="text-[11px] font-bold text-[#083028] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    {last?.label}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="text-3xl font-black text-gray-900 tracking-tight">
                    {(last?.uniqueVisitors ?? 0).toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-semibold text-gray-500">visitors</span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs">
                  <span className="text-gray-600 font-medium">
                    {(last?.totalVisits ?? 0).toLocaleString('en-IN')} page views
                  </span>
                  {momPercent !== null && (
                    <span
                      className={`inline-flex items-center gap-0.5 font-bold px-2 py-0.5 rounded-full text-[11px] ${
                        momPercent >= 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {momPercent >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                      {momPercent >= 0 ? `+${momPercent}%` : `${momPercent}%`} this month
                    </span>
                  )}
                </div>
              </div>

              {/* 3. Highest Traffic Month (Last 6 Months Comparison) */}
              <div className="rounded-2xl p-5 bg-[#F5F1E8] border border-[#E5DEC9] shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#8A6414] flex items-center gap-1">
                    <Trophy size={13} /> Highest Traffic Month
                  </span>
                  <span className="text-[11px] font-bold text-[#8A6414] bg-white px-2.5 py-0.5 rounded-full border border-[#E5DEC9]">
                    6-Month Peak
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-black text-gray-900 tracking-tight">
                    {peak && peak.uniqueVisitors > 0 ? peak.label : 'No data yet'}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#E5DEC9] flex items-center justify-between text-xs text-gray-700">
                  <span className="font-bold flex items-center gap-1">
                    <Users size={13} className="text-[#083028]" />
                    {(peak?.uniqueVisitors ?? 0).toLocaleString('en-IN')} visitors
                  </span>
                  <span className="font-semibold text-gray-600">
                    {(peak?.totalVisits ?? 0).toLocaleString('en-IN')} views
                  </span>
                </div>
              </div>
            </div>

            {/* ── 1-Year Jan–Dec Monthly Traffic (Numbers Only) ───────────────── */}
            {Array.isArray(data.yearlyMonths) && data.yearlyMonths.length > 0 && (
              <div className="rounded-2xl border border-gray-200 p-5 bg-white space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                      <Calendar size={16} className="text-[#083028]" />
                      1-Year Monthly Visitor Traffic (Jan – Dec {data.selectedYear || selectedYear})
                    </h3>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Monthly visitor count from January to December (number only). Click any month to view details below.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 self-start sm:self-auto">
                    {(data.availableYears || [selectedYear]).map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setSelectedYear(yr)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                          (data.selectedYear || selectedYear) === yr
                            ? 'bg-[#083028] text-white border-[#083028]'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 gap-2">
                  {data.yearlyMonths.map((ym) => {
                    const isSelected = ym.month === (data.selectedMonth?.month || selectedMonth);
                    return (
                      <button
                        key={ym.month}
                        type="button"
                        onClick={() => setSelectedMonth(ym.month)}
                        className={`rounded-xl px-2.5 py-3 border text-center transition-all ${
                          isSelected
                            ? 'bg-[#083028] text-white border-[#083028] shadow-xs'
                            : 'bg-gray-50/70 text-gray-900 border-gray-200 hover:border-[#083028]/50 hover:bg-white'
                        }`}
                      >
                        <span
                          className={`block text-[11px] font-bold uppercase tracking-wider ${
                            isSelected ? 'text-emerald-200' : 'text-gray-500'
                          }`}
                        >
                          {ym.monthName}
                        </span>
                        <span
                          className={`block mt-1 text-lg font-black leading-none tabular-nums ${
                            isSelected ? 'text-white' : 'text-[#083028]'
                          }`}
                        >
                          {ym.uniqueVisitors.toLocaleString('en-IN')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── 6 Months Before + Current Month Comparison ──────────────────── */}
            <div className="rounded-2xl border border-gray-200 p-5 bg-gray-50/50 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <TrendingUp size={16} className="text-[#083028]" />
                    6-Month Visitor Comparison
                  </h3>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Click any month below to inspect its date-wise visitor breakdown (previous months are always saved in DB).
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-gray-600 bg-white border border-gray-200 px-3 py-1 rounded-lg self-start">
                  Showing: {data.selectedMonth?.label}
                </span>
              </div>

              {/* Visual Bar Chart + Selectable Month Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                {history.map((m) => {
                  const isSelected = m.month === (data.selectedMonth?.month || selectedMonth);
                  const heightPercent =
                    m.uniqueVisitors > 0
                      ? Math.max(12, Math.round((m.uniqueVisitors / maxVisitorsInWindow) * 100))
                      : 4;

                  return (
                    <button
                      key={m.month}
                      type="button"
                      onClick={() => setSelectedMonth(m.month)}
                      className={`text-left rounded-xl p-3 border transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'bg-[#083028] text-white border-[#083028] shadow-sm'
                          : 'bg-white text-gray-800 border-gray-200 hover:border-[#083028]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-[11px] font-bold ${isSelected ? 'text-white' : 'text-gray-700'}`}>
                          {m.shortLabel}
                        </span>
                        {m.isPeak && (
                          <span
                            title="Peak Month"
                            className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${
                              isSelected ? 'bg-amber-400 text-gray-950' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            Peak
                          </span>
                        )}
                        {!m.isPeak && m.isCurrentMonth && (
                          <span
                            className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${
                              isSelected ? 'bg-emerald-400 text-gray-950' : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            Now
                          </span>
                        )}
                      </div>

                      {/* Bar indicator */}
                      <div className="h-14 flex items-end my-2.5">
                        <div
                          style={{ height: `${heightPercent}%` }}
                          className={`w-full rounded-md transition-all ${
                            m.uniqueVisitors === 0
                              ? isSelected
                                ? 'bg-white/15'
                                : 'bg-gray-100'
                              : m.isPeak
                              ? 'bg-[#F97316]'
                              : isSelected
                              ? 'bg-emerald-400'
                              : 'bg-[#083028]/80'
                          }`}
                        />
                      </div>

                      <div>
                        <p className={`text-base font-black leading-none ${isSelected ? 'text-white' : 'text-gray-900'}`}>
                          {m.uniqueVisitors.toLocaleString('en-IN')}
                        </p>
                        <p className={`text-[10px] mt-1 ${isSelected ? 'text-white/75' : 'text-gray-500'}`}>
                          {m.totalVisits.toLocaleString('en-IN')} views
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── Date-Only Tables for Selected Month (NO Time Shown) ─────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Daily Summary (Date Only) */}
              <div className="rounded-2xl border border-gray-200 overflow-hidden bg-white">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                  <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar size={14} className="text-[#083028]" />
                    Daily Visitors — {data.selectedMonth?.label}
                  </h4>
                  <span className="text-[11px] text-gray-500 font-medium">Date only</span>
                </div>

                {data.dailyBreakdown.length === 0 ? (
                  <div className="p-8 text-center text-xs text-gray-500">
                    No visitor records recorded in {data.selectedMonth?.label}.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-100/70 border-b border-gray-200 text-[10px] font-bold text-gray-600 uppercase sticky top-0">
                        <tr>
                          <th className="px-4 py-2.5">Visit Date</th>
                          <th className="px-4 py-2.5 text-right">Unique Visitors</th>
                          <th className="px-4 py-2.5 text-right">Total Views</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {data.dailyBreakdown.map((day) => (
                          <tr key={day.isoDate} className="hover:bg-gray-50">
                            <td className="px-4 py-2.5 font-semibold text-gray-800">{day.date}</td>
                            <td className="px-4 py-2.5 text-right font-bold text-[#083028]">
                              {day.uniqueVisitors.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-2.5 text-right text-gray-600">
                              {day.totalVisits.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Visitor Activity Log (Date Only, No Time) */}
              <div className="rounded-2xl border border-gray-200 overflow-hidden bg-white">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                  <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Users size={14} className="text-[#083028]" />
                    Visitor Activity — {data.selectedMonth?.label}
                  </h4>
                  <span className="text-[11px] text-gray-500 font-medium">
                    {data.visitorActivity.length} entries
                  </span>
                </div>

                {data.visitorActivity.length === 0 ? (
                  <div className="p-8 text-center text-xs text-gray-500">
                    No individual visitor activity in {data.selectedMonth?.label}.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-100/70 border-b border-gray-200 text-[10px] font-bold text-gray-600 uppercase sticky top-0">
                        <tr>
                          <th className="px-4 py-2.5">Date</th>
                          <th className="px-4 py-2.5">Visitor ID</th>
                          <th className="px-4 py-2.5">Page</th>
                          <th className="px-4 py-2.5 text-right">Views</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {data.visitorActivity.map((row, idx) => (
                          <tr key={`${row.isoDate}-${row.visitorId}-${idx}`} className="hover:bg-gray-50">
                            <td className="px-4 py-2.5 font-semibold text-gray-800 whitespace-nowrap">
                              {row.date}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-[11px] text-gray-600 max-w-[130px] truncate" title={row.visitorId}>
                              {row.visitorId}
                            </td>
                            <td className="px-4 py-2.5 text-gray-700 max-w-[120px] truncate" title={row.lastPath}>
                              {row.lastPath}
                            </td>
                            <td className="px-4 py-2.5 text-right font-bold text-gray-900">
                              {row.visitsCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

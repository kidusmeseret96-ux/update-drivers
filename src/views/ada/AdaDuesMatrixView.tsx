import React, {useMemo, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  FileSpreadsheet,
  MessageSquare,
  Search,
} from 'lucide-react';
import {ReminderActionsModal} from '../../components/ReminderActionsModal';
import {translate} from '../../i18n/translations';
import type {
  AdaMember,
  AdaPayment,
  AdaSettings,
  LanguageCode,
} from '../../types/ada';
import {
  buildDuesMatrixForYear,
  buildMultiMonthArrearsReminderText,
  type MemberDuesYearRow,
} from '../../utils/adaCalculations';
import {
  EC_MONTHS_EN,
  EC_MONTHS_GEZ,
  GC_MONTHS_SHORT,
  toEthiopianDate,
} from '../../utils/ethiopianCalendar';
import {downloadCsv, formatCurrency, todayIsoDate} from '../../utils/formatters';

interface AdaDuesMatrixViewProps {
  settings: AdaSettings;
  members: AdaMember[];
  payments: AdaPayment[];
  onCollectMonths: (
    memberId: string,
    monthsGc: string[],
    amount: number,
    note: string
  ) => void;
  onOpenMemberStatement?: (member: AdaMember) => void;
}

export const AdaDuesMatrixView: React.FC<AdaDuesMatrixViewProps> = ({
  settings,
  members,
  payments,
  onCollectMonths,
  onOpenMemberStatement,
}) => {
  const lang = settings.language;
  const [calendar, setCalendar] = useState<'ethiopian' | 'gregorian'>(
    settings.showEthiopianCalendar !== false ? 'ethiopian' : 'gregorian'
  );
  const currentEcYear = toEthiopianDate(todayIsoDate())?.year ?? 2018;
  const currentGcYear = new Date().getFullYear();

  const [ecYear, setEcYear] = useState<number>(currentEcYear);
  const [gcYear, setGcYear] = useState<number>(currentGcYear);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'All' | 'Arrears' | 'Cleared'>('All');
  const [reminderRow, setReminderRow] = useState<MemberDuesYearRow | null>(null);

  const activeYear = calendar === 'ethiopian' ? ecYear : gcYear;
  const setYear = (delta: number) => {
    if (calendar === 'ethiopian') setEcYear((y) => y + delta);
    else setGcYear((y) => y + delta);
  };

  const handleToggleCalendar = (nextCal: 'ethiopian' | 'gregorian') => {
    setCalendar(nextCal);
  };

  const rows = useMemo(
    () => buildDuesMatrixForYear(members, payments, settings, activeYear, calendar),
    [members, payments, settings, activeYear, calendar]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (filterMode === 'Arrears' && r.allUnpaidSinceJoinGc.length === 0) return false;
        if (filterMode === 'Cleared' && r.allUnpaidSinceJoinGc.length > 0) return false;
        if (!q) return true;
        return (
          r.member.fullName.toLowerCase().includes(q) ||
          r.member.memberId.toLowerCase().includes(q) ||
          r.member.vehiclePlate.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.member.memberId.localeCompare(b.member.memberId));
  }, [rows, searchQuery, filterMode]);

  const summary = useMemo(() => {
    const withArrears = rows.filter((r) => r.allUnpaidSinceJoinGc.length > 0).length;
    const totalUnpaidMonths = rows.reduce((s, r) => s + r.allUnpaidSinceJoinGc.length, 0);
    const totalArrearsEtb = rows.reduce((s, r) => s + r.arrearsAmount, 0);
    return {
      totalActive: rows.length,
      cleared: rows.length - withArrears,
      withArrears,
      totalUnpaidMonths,
      totalArrearsEtb,
    };
  }, [rows]);

  const isGezLang = lang === 'am' || lang === 'ti';
  const monthHeaders = useMemo(() => {
    if (calendar === 'ethiopian') {
      return Array.from({length: 12}, (_, i) =>
        isGezLang ? EC_MONTHS_GEZ[i] : EC_MONTHS_EN[i].slice(0, 4)
      );
    }
    return [...GC_MONTHS_SHORT];
  }, [calendar, isGezLang]);

  const handleExportCsv = () => {
    downloadCsv(
      `ada-dues-matrix-${calendar}-${activeYear}.csv`,
      [
        'Member ID',
        'Member Name',
        'Vehicle Plate',
        ...monthHeaders.map((h) => `${h} ${activeYear}`),
        'Paid in Year',
        'Total Unpaid Months (Since Join)',
        'Total Arrears (ETB)',
      ],
      filtered.map((r) => [
        r.member.memberId,
        r.member.fullName,
        r.member.vehiclePlate,
        ...r.cells.map((c) => c.status),
        r.paidInYearCount,
        r.allUnpaidSinceJoinGc.length,
        r.arrearsAmount,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {translate(lang, 'duesMatrix')}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Month-by-month dues tracking &amp; multi-month arrears since join date across Ethiopian and Gregorian calendars
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => handleToggleCalendar('ethiopian')}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                calendar === 'ethiopian'
                  ? 'bg-[#0B2C5D] text-white dark:bg-[#034EA2]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              Ethiopian (E.C.)
            </button>
            <button
              type="button"
              onClick={() => handleToggleCalendar('gregorian')}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                calendar === 'gregorian'
                  ? 'bg-[#0B2C5D] text-white dark:bg-[#034EA2]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              Gregorian (G.C.)
            </button>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setYear(-1)}
              aria-label="Previous year"
              className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
              {activeYear} {calendar === 'ethiopian' ? 'E.C.' : 'G.C.'}
            </span>
            <button
              type="button"
              onClick={() => setYear(1)}
              aria-label="Next year"
              className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            {translate(lang, 'exportCsv')}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Active Members</span>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100">
            {summary.totalActive}
          </p>
        </div>
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Up to Date (No Arrears)</span>
          <p className="mt-1 font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400">
            {summary.cleared}
          </p>
        </div>
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Members With Arrears</span>
          <p className="mt-1 font-mono text-xl font-bold text-amber-700 dark:text-amber-400">
            {summary.withArrears} ({summary.totalUnpaidMonths} mo)
          </p>
        </div>
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Total Multi-Month Arrears</span>
          <p className="mt-1 font-mono text-xl font-bold text-red-700 dark:text-red-400">
            {formatCurrency(summary.totalArrearsEtb, settings.currency)}
          </p>
        </div>
      </div>

      {/* Filters + Legend */}
      <div className="ada-surface flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={translate(lang, 'membersSearchPlaceholder')}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
            {([
              ['All', 'All'],
              ['Arrears', 'Has Arrears'],
              ['Cleared', 'Up to Date'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterMode(key)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  filterMode === key
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Paid
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Pending
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-red-500" /> Owed / Overdue
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-300 dark:bg-slate-700" /> Upcoming / N/A
          </span>
        </div>
      </div>

      {/* 12-Month Matrix Table */}
      <div className="ada-surface overflow-hidden rounded-xl border">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#EBF2FA] text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
                <th className="sticky left-0 z-10 bg-[#EBF2FA] px-4 py-3 font-semibold dark:bg-slate-900">
                  {translate(lang, 'member')}
                </th>
                {monthHeaders.map((mh, idx) => (
                  <th key={idx} className="px-1.5 py-3 text-center font-mono text-[11px] font-semibold">
                    {mh}
                  </th>
                ))}
                <th className="px-3 py-3 text-right font-semibold">Paid/12</th>
                <th className="px-3 py-3 text-right font-semibold">All Arrears</th>
                <th className="px-4 py-3 text-right font-semibold">{translate(lang, 'actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={16} className="px-6 py-12 text-center text-slate-500">
                    {translate(lang, 'noMembersMatch')}
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr
                    key={row.member.id}
                    className="transition-colors hover:bg-sky-50/40 dark:hover:bg-slate-800/40"
                  >
                    <td className="sticky left-0 z-10 bg-white/95 px-4 py-2.5 dark:bg-slate-900/95">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {row.member.fullName}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500 whitespace-nowrap">
                        {row.member.memberId} · {row.member.vehiclePlate || '—'}
                      </div>
                    </td>
                    {row.cells.map((cell) => {
                      const badge =
                        cell.status === 'paid'
                          ? {text: '✓', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'}
                          : cell.status === 'pending'
                            ? {text: '…', cls: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'}
                            : cell.status === 'overdue'
                              ? {text: '!', cls: 'bg-red-100 text-red-700 border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800'}
                              : cell.status === 'not-joined'
                                ? {text: '—', cls: 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800/60 dark:text-slate-600 dark:border-slate-800'}
                                : {text: '·', cls: 'bg-slate-50 text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-800'};

                      const clickableOwe = cell.status === 'overdue' && Boolean(cell.gcKey);
                      return (
                        <td key={cell.monthKey} className="px-1 py-2 text-center">
                          {clickableOwe ? (
                            <button
                              type="button"
                              title={`Collect ${cell.monthKey}`}
                              onClick={() =>
                                onCollectMonths(
                                  row.member.id,
                                  [cell.gcKey],
                                  settings.monthlyDueAmount,
                                  `Monthly dues (${cell.monthKey})`
                                )
                              }
                              className={`inline-flex h-6 w-7 items-center justify-center rounded border font-mono text-[11px] font-bold transition-transform hover:scale-105 ${badge.cls}`}
                            >
                              {badge.text}
                            </button>
                          ) : (
                            <span
                              title={`${cell.monthKey}: ${cell.status}`}
                              className={`inline-flex h-6 w-7 items-center justify-center rounded border font-mono text-[11px] font-bold ${badge.cls}`}
                            >
                              {badge.text}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {row.paidInYearCount}/12
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">
                      {row.allUnpaidSinceJoinGc.length > 0 ? (
                        <div>
                          <span className="font-bold text-red-700 dark:text-red-400">
                            {formatCurrency(row.arrearsAmount, settings.currency)}
                          </span>
                          <div className="text-[10px] text-slate-500">
                            {row.allUnpaidSinceJoinGc.length} mo owed
                          </div>
                        </div>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          Cleared
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {onOpenMemberStatement && (
                          <button
                            type="button"
                            onClick={() => onOpenMemberStatement(row.member)}
                            title="Open Financial Statement"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <FileSpreadsheet className="h-3 w-3" />
                            Statement
                          </button>
                        )}
                        {row.allUnpaidSinceJoinGc.length > 0 && (
                          <>
                            <button
                              type="button"
                              onClick={() => setReminderRow(row)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              <MessageSquare className="h-3 w-3 text-[#034EA2] dark:text-sky-400" />
                              Remind
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onCollectMonths(
                                  row.member.id,
                                  row.allUnpaidSinceJoinGc,
                                  row.arrearsAmount,
                                  `Multi-month arrears (${row.allUnpaidSinceJoinGc.length} months)`
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-[#0B2C5D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#034EA2] dark:bg-[#034EA2]"
                            >
                              <CreditCard className="h-3 w-3 text-amber-300" />
                              Collect ({row.allUnpaidSinceJoinGc.length})
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReminderActionsModal
        isOpen={Boolean(reminderRow)}
        onClose={() => setReminderRow(null)}
        title="Send Multi-Month Dues Reminder"
        recipientName={reminderRow?.member.fullName ?? ''}
        phone={reminderRow?.member.phone}
        defaultMessage={
          reminderRow
            ? buildMultiMonthArrearsReminderText(
                reminderRow.member,
                reminderRow.allUnpaidSinceJoinGc,
                reminderRow.arrearsAmount,
                settings,
                lang,
                calendar
              )
            : ''
        }
        language={lang}
        onBuildMessageForLang={(l: LanguageCode) =>
          reminderRow
            ? buildMultiMonthArrearsReminderText(
                reminderRow.member,
                reminderRow.allUnpaidSinceJoinGc,
                reminderRow.arrearsAmount,
                settings,
                l,
                calendar
              )
            : ''
        }
      />
    </div>
  );
};

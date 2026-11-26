import React, {useMemo, useState} from 'react';
import {Download, History, Search} from 'lucide-react';
import {translate} from '../../i18n/translations';
import type {
  AdaAuditLogEntry,
  AdaSettings,
  AuditAction,
  AuditEntityType,
} from '../../types/ada';
import {formatEthiopianDate} from '../../utils/ethiopianCalendar';
import {
  compareDateAndTimeDesc,
  downloadCsv,
  formatDate,
  formatTime12h,
  todayIsoDate,
} from '../../utils/formatters';

interface AdaAuditLogViewProps {
  settings: AdaSettings;
  auditLogs: AdaAuditLogEntry[];
}

const ACTION_OPTIONS: ('All' | AuditAction)[] = [
  'All',
  'Create',
  'Update',
  'Approve',
  'Reject',
  'Mark Paid',
  'Complete',
  'Settle',
  'Bulk Import',
  'Archive',
  'Restore',
  'Reset PIN',
  'Settings',
  'Backup Restore',
];

const ENTITY_OPTIONS: ('All' | AuditEntityType)[] = [
  'All',
  'Member',
  'Payment',
  'Penalty',
  'Expense',
  'Trip',
  'Mutual Aid',
  'Incident',
  'Meeting',
  'Settings',
];

export const AdaAuditLogView: React.FC<AdaAuditLogViewProps> = ({settings, auditLogs}) => {
  const lang = settings.language;
  const showEc = settings.showEthiopianCalendar !== false;
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<'All' | AuditAction>('All');
  const [entityFilter, setEntityFilter] = useState<'All' | AuditEntityType>('All');

  const today = todayIsoDate();

  const kpis = useMemo(() => {
    const todayCount = auditLogs.filter((l) => l.date === today).length;
    const approvals = auditLogs.filter(
      (l) => l.action === 'Approve' || l.action === 'Reject' || l.action === 'Mark Paid'
    ).length;
    const bulkCount = auditLogs.filter((l) => l.action === 'Bulk Import').length;
    return {total: auditLogs.length, todayCount, approvals, bulkCount};
  }, [auditLogs, today]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return auditLogs
      .filter((entry) => {
        if (actionFilter !== 'All' && entry.action !== actionFilter) return false;
        if (entityFilter !== 'All' && entry.entityType !== entityFilter) return false;
        if (!q) return true;
        return (
          entry.actor.toLowerCase().includes(q) ||
          entry.entityId.toLowerCase().includes(q) ||
          entry.summary.toLowerCase().includes(q) ||
          (entry.details?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => compareDateAndTimeDesc(a.date, a.time, b.date, b.time));
  }, [auditLogs, actionFilter, entityFilter, searchQuery]);

  const handleExportCsv = () => {
    downloadCsv(
      `ada-audit-trail-${todayIsoDate()}.csv`,
      ['Date', 'Time', 'Staff User', 'Action', 'Module', 'Record Ref', 'Summary', 'Details'],
      filtered.map((l) => [
        l.date,
        l.time,
        l.actor,
        l.action,
        l.entityType,
        l.entityId,
        l.summary,
        l.details ?? '',
      ])
    );
  };

  const actionTone = (action: AuditAction) => {
    if (action === 'Approve' || action === 'Mark Paid' || action === 'Complete' || action === 'Settle') {
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    }
    if (action === 'Reject' || action === 'Archive') {
      return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800';
    }
    if (action === 'Bulk Import' || action === 'Backup Restore') {
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
    }
    return 'bg-[#EFF6FF] text-[#034EA2] border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {translate(lang, 'auditLogNav')}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Immutable staff activity history tracking who recorded, backdated, approved, or imported records
          </p>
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

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Total Logged Actions</span>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100">
            {kpis.total}
          </p>
        </div>
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Today&apos;s Activity</span>
          <p className="mt-1 font-mono text-xl font-bold text-[#034EA2] dark:text-sky-400">
            {kpis.todayCount}
          </p>
        </div>
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Approvals &amp; Settlements</span>
          <p className="mt-1 font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400">
            {kpis.approvals}
          </p>
        </div>
        <div className="ada-surface rounded-xl border p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">Bulk Imports</span>
          <p className="mt-1 font-mono text-xl font-bold text-amber-700 dark:text-amber-400">
            {kpis.bulkCount}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="ada-surface flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search staff user, reference code, or action details..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value as 'All' | AuditEntityType)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            {ENTITY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'All' ? 'All Modules' : opt}
              </option>
            ))}
          </select>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value as 'All' | AuditAction)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'All' ? 'All Actions' : opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Audit Table */}
      <div className="ada-surface overflow-hidden rounded-xl border">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#EBF2FA] text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
                <th className="px-5 py-3 font-semibold">When</th>
                <th className="px-4 py-3 font-semibold">Staff User</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Module &amp; Ref</th>
                <th className="px-5 py-3 font-semibold">Activity Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    <History className="mx-auto mb-2 h-5 w-5 text-slate-400" />
                    No audit entries match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr
                    key={entry.id}
                    className="transition-colors hover:bg-sky-50/40 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3 font-mono whitespace-nowrap">
                      <div className="text-slate-800 dark:text-slate-200">
                        {formatDate(entry.date)}
                        {entry.time ? ` · ${formatTime12h(entry.time)}` : ''}
                      </div>
                      {showEc && entry.date && (
                        <div className="text-[10px] text-[#034EA2] dark:text-sky-400">
                          {formatEthiopianDate(entry.date, lang)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {entry.actor}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${actionTone(entry.action)}`}
                      >
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-700 dark:text-slate-300">
                        {entry.entityType}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">{entry.entityId}</div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="text-slate-800 dark:text-slate-200">{entry.summary}</div>
                      {entry.details && (
                        <div className="mt-0.5 text-[11px] text-slate-500">{entry.details}</div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

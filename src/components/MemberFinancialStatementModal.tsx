import React, {useEffect, useMemo} from 'react';
import {Download, Printer, X} from 'lucide-react';
import {translate, translateMethod, translateRole, translateStatus} from '../i18n/translations';
import type {
  AdaIncidentAdvance,
  AdaMeeting,
  AdaMember,
  AdaMutualAidPayout,
  AdaPayment,
  AdaPenalty,
  AdaSettings,
} from '../types/ada';
import {buildDuesMatrixForYear} from '../utils/adaCalculations';
import {
  formatCoveredMonthsSummary,
  formatEthiopianDate,
  formatMonthKeyList,
  toEthiopianDate,
  toEthiopianMonthKey,
} from '../utils/ethiopianCalendar';
import {
  compareDateAndTimeDesc,
  downloadCsv,
  formatCurrency,
  formatDate,
  formatDateTime,
  todayIsoDate,
} from '../utils/formatters';
import {ASSOCIATION_LOGO_PATH} from '../utils/idCardExport';
import {acquireModalPrintLock, releaseModalPrintLock} from './ModalShell';

interface MemberFinancialStatementModalProps {
  isOpen: boolean;
  member: AdaMember | null;
  allMembers: AdaMember[];
  payments: AdaPayment[];
  penalties: AdaPenalty[];
  incidents: AdaIncidentAdvance[];
  mutualAid: AdaMutualAidPayout[];
  meetings?: AdaMeeting[];
  settings: AdaSettings;
  onClose: () => void;
}

export const MemberFinancialStatementModal: React.FC<MemberFinancialStatementModalProps> = ({
  isOpen,
  member,
  allMembers,
  payments,
  penalties,
  incidents,
  mutualAid,
  meetings = [],
  settings,
  onClose,
}) => {
  const lang = settings.language;
  const showEc = settings.showEthiopianCalendar !== false;

  useEffect(() => {
    if (!isOpen || !member) return;
    acquireModalPrintLock();
    return () => {
      releaseModalPrintLock();
    };
  }, [isOpen, member?.id]);

  const memberPayments = useMemo(() => {
    if (!member) return [];
    return payments
      .filter((p) => p.memberId === member.id)
      .sort((a, b) => compareDateAndTimeDesc(a.date, a.time, b.date, b.time));
  }, [member, payments]);

  const memberPenalties = useMemo(() => {
    if (!member) return [];
    return penalties
      .filter((p) => p.memberId === member.id)
      .sort((a, b) => compareDateAndTimeDesc(a.date, a.time, b.date, b.time));
  }, [member, penalties]);

  const memberIncidents = useMemo(() => {
    if (!member) return [];
    return incidents
      .filter((i) => i.memberId === member.id)
      .sort((a, b) => compareDateAndTimeDesc(a.date, a.time, b.date, b.time));
  }, [member, incidents]);

  const memberAid = useMemo(() => {
    if (!member) return [];
    return mutualAid
      .filter((a) => a.memberId === member.id)
      .sort((a, b) => compareDateAndTimeDesc(a.date, a.time, b.date, b.time));
  }, [member, mutualAid]);

  const attendanceRecords = useMemo(() => {
    if (!member) return [];
    return meetings
      .map((mtg) => {
        const entry = mtg.attendees.find((a) => a.memberId === member.id);
        return entry ? {meeting: mtg, entry} : null;
      })
      .filter((x): x is {meeting: AdaMeeting; entry: AdaMeeting['attendees'][number]} => Boolean(x))
      .sort((a, b) =>
        compareDateAndTimeDesc(a.meeting.date, a.meeting.time, b.meeting.date, b.meeting.time)
      );
  }, [member, meetings]);

  const arrearsInfo = useMemo(() => {
    if (!member) return {unpaidMonthsGc: [] as string[], arrearsAmount: 0};
    const nowEc = toEthiopianDate(todayIsoDate());
    const year = showEc && nowEc ? nowEc.year : new Date().getFullYear();
    const rows = buildDuesMatrixForYear(
      allMembers.length > 0 ? allMembers : [member],
      payments,
      settings,
      year,
      showEc ? 'ethiopian' : 'gregorian'
    );
    const match = rows.find((r) => r.member.id === member.id);
    return {
      unpaidMonthsGc: match?.allUnpaidSinceJoinGc ?? [],
      arrearsAmount: match?.arrearsAmount ?? 0,
    };
  }, [member, allMembers, payments, settings, showEc]);

  if (!isOpen || !member) return null;

  const totalApprovedPaid = memberPayments
    .filter((p) => p.status === 'Approved')
    .reduce((s, p) => s + p.amount, 0);
  const unpaidPenaltiesTotal = memberPenalties
    .filter((p) => p.status === 'Unpaid')
    .reduce((s, p) => s + p.amount, 0);
  const openAdvancesTotal = memberIncidents
    .filter((i) => i.status === 'Open')
    .reduce((s, i) => s + i.amount, 0);
  const paidAidTotal = memberAid
    .filter((a) => a.status === 'Paid')
    .reduce((s, a) => s + a.amount, 0);
  const totalBalanceDue =
    arrearsInfo.arrearsAmount + unpaidPenaltiesTotal + openAdvancesTotal;

  const unpaidMonthsSummary =
    arrearsInfo.unpaidMonthsGc.length > 0
      ? showEc
        ? formatMonthKeyList(
            arrearsInfo.unpaidMonthsGc
              .map((g) => toEthiopianMonthKey(g))
              .filter(Boolean),
            'ethiopian',
            lang
          )
        : formatMonthKeyList(arrearsInfo.unpaidMonthsGc, 'gregorian', lang)
      : 'None';

  const handleExportCsv = () => {
    const rows: (string | number)[][] = [];
    memberPayments.forEach((p) => {
      rows.push([
        'Payment',
        p.date,
        p.time ?? '',
        p.reference,
        p.categoryName,
        formatCoveredMonthsSummary(
          p.coveredMonths,
          p.coveredMonthsEc,
          p.coveredCalendar ?? (showEc ? 'ethiopian' : 'gregorian'),
          lang
        ).primary || '-',
        p.status,
        p.amount,
      ]);
    });
    memberPenalties.forEach((p) => {
      rows.push(['Penalty', p.date, p.time ?? '', p.id, p.reason, '-', p.status, -p.amount]);
    });
    memberIncidents.forEach((i) => {
      rows.push(['Incident Advance', i.date, i.time ?? '', i.refCode, i.kind, '-', i.status, -i.amount]);
    });
    memberAid.forEach((a) => {
      rows.push(['Mutual Aid', a.date, a.time ?? '', a.voucherRef, a.aidType, '-', a.status, a.amount]);
    });

    downloadCsv(
      `ada-statement-${member.memberId}-${todayIsoDate()}.csv`,
      ['Record Type', 'Date', 'Time', 'Reference', 'Category / Description', 'Months Covered', 'Status', 'Amount (ETB)'],
      rows
    );
  };

  return (
    <div
      className="modal-print-backdrop fixed inset-0 z-[60] overflow-y-auto bg-slate-950/75 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div className="flex min-h-full items-start justify-center py-2">
        <div
          onClick={(e) => e.stopPropagation()}
          className="modal-print-dialog flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        >
          {/* Action Header */}
          <div className="no-print shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Member Financial Statement &amp; Clearance Sheet
              </h2>
              <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {member.memberId} · {member.fullName}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" />
                {translate(lang, 'exportCsv')}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2C5D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#034EA2] dark:bg-[#034EA2]"
              >
                <Printer className="h-3.5 w-3.5 text-amber-300" />
                Print Statement
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={translate(lang, 'close')}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Printable Document Body */}
          <div className="modal-print-scroll flex-1 overflow-y-auto p-6 sm:p-8 text-slate-900 dark:text-slate-100 space-y-6">
            {/* Official Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#0B2C5D] pb-4 dark:border-sky-500">
              <div className="flex items-center gap-3.5">
                <img
                  src={settings.logoDataUrl || ASSOCIATION_LOGO_PATH}
                  alt={settings.associationName}
                  className="h-14 w-14 rounded-full border-2 border-[#0B2C5D] object-cover"
                />
                <div>
                  <p className="font-display text-base font-bold uppercase tracking-wide text-[#0B2C5D] dark:text-sky-300">
                    {settings.associationName}
                  </p>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    OFFICIAL MEMBER FINANCIAL STATEMENT &amp; CLEARANCE REPORT
                  </p>
                  <p className="font-mono text-[11px] text-slate-500">
                    Issued: {formatDate(todayIsoDate())}
                    {showEc ? ` · ${formatEthiopianDate(todayIsoDate(), lang)}` : ''}
                  </p>
                </div>
              </div>
              <div
                className={`rounded-lg border px-3.5 py-2 text-right ${
                  totalBalanceDue === 0
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                }`}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider">Clearance Status</p>
                <p className="font-mono text-sm font-bold">
                  {totalBalanceDue === 0
                    ? 'CLEARED · NO BALANCE DUE'
                    : `BALANCE DUE: ${formatCurrency(totalBalanceDue, settings.currency)}`}
                </p>
              </div>
            </div>

            {/* Member Profile Strip */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-950/50">
              <div>
                <p className="text-[10px] uppercase text-slate-500">Member ID &amp; Name</p>
                <p className="font-semibold">{member.fullName}</p>
                <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  {member.memberId} · {translateRole(lang, member.role)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-500">Vehicle &amp; Phone</p>
                <p className="font-mono font-semibold">{member.vehiclePlate || '—'}</p>
                <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  {member.phone || '—'}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-500">Join Date</p>
                <p className="font-mono font-semibold">
                  {formatDateTime(member.joinDate, member.joinTime)}
                </p>
                {showEc && member.joinDate && (
                  <p className="font-mono text-[11px] text-[#034EA2] dark:text-sky-400">
                    {formatEthiopianDate(member.joinDate, lang)}
                  </p>
                )}
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-500">Status</p>
                <p className="font-semibold">{translateStatus(lang, member.status)}</p>
                <p className="text-[11px] text-slate-500">{member.location || '—'}</p>
              </div>
            </div>

            {/* 4 Financial KPIs */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Total Approved Paid</p>
                <p className="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(totalApprovedPaid, settings.currency)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">
                  Dues Arrears ({arrearsInfo.unpaidMonthsGc.length} mo)
                </p>
                <p className="mt-1 font-mono text-base font-bold text-red-700 dark:text-red-400">
                  {formatCurrency(arrearsInfo.arrearsAmount, settings.currency)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Unpaid Penalties &amp; Advances</p>
                <p className="mt-1 font-mono text-base font-bold text-amber-700 dark:text-amber-400">
                  {formatCurrency(unpaidPenaltiesTotal + openAdvancesTotal, settings.currency)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Mutual Aid Received</p>
                <p className="mt-1 font-mono text-base font-bold text-[#034EA2] dark:text-sky-400">
                  {formatCurrency(paidAidTotal, settings.currency)}
                </p>
              </div>
            </div>

            {arrearsInfo.unpaidMonthsGc.length > 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <strong>Unpaid Months Since Join Date:</strong> {unpaidMonthsSummary}
              </div>
            )}

            {/* Payments History */}
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Payments &amp; Dues History ({memberPayments.length})
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
                      <th className="px-3 py-2 font-semibold">Date &amp; Time</th>
                      <th className="px-3 py-2 font-semibold">Ref</th>
                      <th className="px-3 py-2 font-semibold">Category / Months</th>
                      <th className="px-3 py-2 font-semibold">Method</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {memberPayments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-4 text-center text-slate-500">
                          No payments recorded.
                        </td>
                      </tr>
                    ) : (
                      memberPayments.map((p) => {
                        const covered = formatCoveredMonthsSummary(
                          p.coveredMonths,
                          p.coveredMonthsEc,
                          p.coveredCalendar ?? (showEc ? 'ethiopian' : 'gregorian'),
                          lang
                        );
                        return (
                          <tr key={p.id}>
                            <td className="px-3 py-2 font-mono whitespace-nowrap">
                              {formatDateTime(p.date, p.time)}
                            </td>
                            <td className="px-3 py-2 font-mono">{p.reference}</td>
                            <td className="px-3 py-2">
                              <div className="font-medium">{p.categoryName}</div>
                              {covered.primary && (
                                <div className="font-mono text-[10px] text-[#034EA2] dark:text-sky-400">
                                  {covered.primary}
                                  {covered.secondary ? ` (${covered.secondary})` : ''}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2">{translateMethod(lang, p.method)}</td>
                            <td className="px-3 py-2">{translateStatus(lang, p.status)}</td>
                            <td className="px-3 py-2 text-right font-mono font-semibold">
                              {formatCurrency(p.amount, settings.currency)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Penalties, Advances & Attendance */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Penalties ({memberPenalties.length}) &amp; Advances ({memberIncidents.length})
                </h4>
                <ul className="space-y-1.5 text-xs">
                  {memberPenalties.map((p) => (
                    <li key={p.id} className="flex justify-between gap-2">
                      <span className="truncate">
                        {formatDate(p.date)} · {p.reason} ({p.status})
                      </span>
                      <span className="font-mono font-semibold">
                        {formatCurrency(p.amount, settings.currency)}
                      </span>
                    </li>
                  ))}
                  {memberIncidents.map((i) => (
                    <li key={i.id} className="flex justify-between gap-2">
                      <span className="truncate">
                        {formatDate(i.date)} · {i.kind} ({i.status})
                      </span>
                      <span className="font-mono font-semibold">
                        {formatCurrency(i.amount, settings.currency)}
                      </span>
                    </li>
                  ))}
                  {memberPenalties.length === 0 && memberIncidents.length === 0 && (
                    <li className="text-slate-500">None recorded.</li>
                  )}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Group Discussion Attendance ({attendanceRecords.length})
                </h4>
                <ul className="space-y-1.5 text-xs">
                  {attendanceRecords.slice(0, 6).map(({meeting, entry}) => (
                    <li key={meeting.id} className="flex justify-between gap-2">
                      <span className="truncate">
                        {formatDate(meeting.date)} · {meeting.title}
                      </span>
                      <span
                        className={`font-semibold ${
                          entry.status === 'Present'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : entry.status === 'Excused'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </li>
                  ))}
                  {attendanceRecords.length === 0 && (
                    <li className="text-slate-500">No recorded meeting roll entries yet.</li>
                  )}
                </ul>
              </div>
            </div>

            {/* Official Signature & Stamp Footer */}
            <div className="flex flex-wrap items-end justify-between gap-6 border-t border-slate-200 pt-6 dark:border-slate-800">
              <div className="text-xs">
                <p className="text-[10px] uppercase text-slate-500">Prepared By</p>
                <p className="mt-1 font-semibold">{settings.currentUserName}</p>
                <div className="mt-6 w-44 border-t border-slate-400 pt-1 text-[10px] text-slate-500">
                  Accountant / Treasurer Signature
                </div>
              </div>
              <div className="flex items-center gap-4">
                {settings.officialStampDataUrl && (
                  <img
                    src={settings.officialStampDataUrl}
                    alt="Official Stamp"
                    className="h-16 w-16 object-contain opacity-90"
                  />
                )}
                {settings.chairmanSignatureDataUrl && (
                  <div className="text-center">
                    <img
                      src={settings.chairmanSignatureDataUrl}
                      alt="Chairman Signature"
                      className="mx-auto h-10 object-contain"
                    />
                    <div className="mt-1 w-40 border-t border-slate-400 pt-1 text-[10px] text-slate-500">
                      Chairman Approval
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

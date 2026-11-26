import React, {useMemo, useState} from 'react';
import {AlertTriangle, CheckCircle2, Download, Upload} from 'lucide-react';
import {translate} from '../i18n/translations';
import type {
  AdaExpense,
  AdaMember,
  AdaPayment,
  AdaPenalty,
  AdaSettings,
  AdaTrip,
  PaymentApprovalStatus,
  PaymentMethod,
  PenaltyStatus,
  TripStatus,
} from '../types/ada';
import {
  ethiopianMonthToGregorianMonthKey,
  ethiopianToGregorian,
  toEthiopianMonthKey,
} from '../utils/ethiopianCalendar';
import {
  createId,
  downloadText,
  nextSequentialCode,
  parseCsvText,
  todayIsoDate,
} from '../utils/formatters';
import {ModalShell} from './ModalShell';

export type BulkImportKind = 'payments' | 'expenses' | 'penalties' | 'trips';

interface BulkHistoricalCsvModalProps {
  isOpen: boolean;
  kind: BulkImportKind;
  settings: AdaSettings;
  members: AdaMember[];
  existingPayments?: AdaPayment[];
  existingTrips?: AdaTrip[];
  onClose: () => void;
  onImportPayments?: (items: AdaPayment[]) => Promise<void>;
  onImportExpenses?: (items: AdaExpense[]) => Promise<void>;
  onImportPenalties?: (items: AdaPenalty[]) => Promise<void>;
  onImportTrips?: (items: AdaTrip[]) => Promise<void>;
}

const VALID_METHODS: PaymentMethod[] = [
  'Cash',
  'Telebirr',
  'CBE Birr',
  'E-Birr',
  'Abyssinia Bank',
  'Awash Bank',
  'Dashen Bank',
  'Sinqee Bank',
  'Cooperative Bank of Oromia',
];

function matchMethod(raw: string): PaymentMethod {
  const norm = raw.trim().toLowerCase();
  if (!norm) return 'Cash';
  const found = VALID_METHODS.find((m) => m.toLowerCase() === norm);
  if (found) return found;
  if (norm.includes('tele')) return 'Telebirr';
  if (norm.includes('cbe')) return 'CBE Birr';
  if (norm.includes('ebir') || norm.includes('e-bir')) return 'E-Birr';
  if (norm.includes('abys')) return 'Abyssinia Bank';
  if (norm.includes('awash')) return 'Awash Bank';
  if (norm.includes('dash')) return 'Dashen Bank';
  if (norm.includes('sinq')) return 'Sinqee Bank';
  if (norm.includes('coop') || norm.includes('orom')) return 'Cooperative Bank of Oromia';
  return 'Cash';
}

function normalizeDateFromInput(
  raw: string,
  csvCalendar: 'gregorian' | 'ethiopian'
): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return todayIsoDate();

  let forceEc = csvCalendar === 'ethiopian';
  let cleaned = trimmed;
  if (/^ec:/i.test(cleaned) || /e\.?c\.?$/i.test(cleaned)) {
    forceEc = true;
    cleaned = cleaned.replace(/^ec:/i, '').replace(/e\.?c\.?$/i, '').trim();
  } else if (/^gc:/i.test(cleaned) || /g\.?c\.?$/i.test(cleaned)) {
    forceEc = false;
    cleaned = cleaned.replace(/^gc:/i, '').replace(/g\.?c\.?$/i, '').trim();
  }

  const parts = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (!parts) return todayIsoDate();
  const y = Number(parts[1]);
  const m = Number(parts[2]);
  const d = Number(parts[3]);
  if (!y || !m || !d) return todayIsoDate();

  // If year <= 2020 and user didn't explicitly write GC:, treat as Ethiopian if ec calendar selected
  if (forceEc) {
    return ethiopianToGregorian(y, m, d);
  }
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function parseCoveredMonths(
  raw: string,
  csvCalendar: 'gregorian' | 'ethiopian'
): {gc: string[]; ec: string[]} {
  if (!raw.trim()) return {gc: [], ec: []};
  const tokens = raw
    .split(/[;|]+/)
    .map((t) => t.trim())
    .filter((t) => /^\d{4}[-/]\d{1,2}$/.test(t));

  const gcSet = new Set<string>();
  const ecSet = new Set<string>();

  for (const tok of tokens) {
    const [yStr, mStr] = tok.split(/[-/]/);
    const key = `${yStr.padStart(4, '0')}-${mStr.padStart(2, '0')}`;
    if (csvCalendar === 'ethiopian') {
      ecSet.add(key);
      const gc = ethiopianMonthToGregorianMonthKey(key);
      if (gc) gcSet.add(gc);
    } else {
      gcSet.add(key);
      const ec = toEthiopianMonthKey(key);
      if (ec) ecSet.add(ec);
    }
  }

  return {gc: [...gcSet].sort(), ec: [...ecSet].sort()};
}

function normalizeTime(raw: string): string | undefined {
  const m = (raw || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return undefined;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export const BulkHistoricalCsvModal: React.FC<BulkHistoricalCsvModalProps> = ({
  isOpen,
  kind,
  settings,
  members,
  existingPayments = [],
  existingTrips = [],
  onClose,
  onImportPayments,
  onImportExpenses,
  onImportPenalties,
  onImportTrips,
}) => {
  const lang = settings.language;
  const [csvCalendar, setCsvCalendar] = useState<'ethiopian' | 'gregorian'>(
    settings.showEthiopianCalendar !== false ? 'ethiopian' : 'gregorian'
  );
  const [csvText, setCsvText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const memberLookup = useMemo(() => {
    const active = members.filter((m) => !m.deletedAt);
    const byIdCode = new Map<string, AdaMember>();
    const byName = new Map<string, AdaMember>();
    const byPlate = new Map<string, AdaMember>();
    for (const m of active) {
      byIdCode.set(m.memberId.trim().toUpperCase(), m);
      byName.set(m.fullName.trim().toLowerCase(), m);
      if (m.vehiclePlate) {
        byPlate.set(m.vehiclePlate.trim().toUpperCase().replace(/[\s-]+/g, ''), m);
      }
    }
    const resolve = (token: string): AdaMember | undefined => {
      const clean = token.trim();
      if (!clean) return undefined;
      return (
        byIdCode.get(clean.toUpperCase()) ??
        byName.get(clean.toLowerCase()) ??
        byPlate.get(clean.toUpperCase().replace(/[\s-]+/g, ''))
      );
    };
    return {resolve};
  }, [members]);

  const templateInfo = useMemo(() => {
    const ecSample = csvCalendar === 'ethiopian';
    if (kind === 'payments') {
      return {
        title: 'Bulk Import Historical Payments (CSV)',
        help: 'Include columns for Member ID (or Name/Plate), Amount, Date, Time (optional), Category, Method, Months Covered (semicolon-separated YYYY-MM, e.g. 2018-01;2018-02), Status (Approved/Pending), Note.',
        sample: ecSample
          ? 'member_id,date,time,category,amount,method,months_covered,status,reference,note\nADA-0001,2018-03-05,09:30,Monthly dues,2500,Telebirr,2018-01;2018-02;2018-03;2018-04;2018-05,Approved,PAY-HIST-001,5 months historical arrears\nADA-0002,2018-04-12,14:15,Registration fee,1500,Cash,,Approved,,Joined mid-year'
          : 'member_id,date,time,category,amount,method,months_covered,status,reference,note\nADA-0001,2025-11-15,09:30,Monthly dues,2500,Telebirr,2025-07;2025-08;2025-09;2025-10;2025-11,Approved,PAY-HIST-001,5 months historical arrears\nADA-0002,2025-12-03,14:15,Registration fee,1500,Cash,,Approved,,Joined mid-year',
      };
    }
    if (kind === 'expenses') {
      return {
        title: 'Bulk Import Historical Expenses (CSV)',
        help: 'Include columns for Date, Time (optional), Category, Amount, Method, Description.',
        sample: ecSample
          ? 'date,time,category,amount,method,description\n2018-02-10,10:00,Office rent,4500,Cash,Tikimt office rent settlement\n2018-03-18,15:40,Meetings & training,950,Telebirr,General assembly refreshments'
          : 'date,time,category,amount,method,description\n2025-10-20,10:00,Office rent,4500,Cash,October office rent settlement\n2025-11-27,15:40,Meetings & training,950,Telebirr,General assembly refreshments',
      };
    }
    if (kind === 'penalties') {
      return {
        title: 'Bulk Import Historical Penalties (CSV)',
        help: 'Include columns for Member ID (or Name/Plate), Reason, Amount, Date, Time (optional), Status (Paid/Unpaid), Paid Date, Note.',
        sample: ecSample
          ? 'member_id,reason,amount,date,time,status,paid_date,note\nADA-0001,Late payment,100,2018-01-12,11:20,Paid,2018-01-15,Settled at office\nADA-0003,Missed group discussion,150,2018-02-05,09:00,Unpaid,,Absent without notice'
          : 'member_id,reason,amount,date,time,status,paid_date,note\nADA-0001,Late payment,100,2025-09-22,11:20,Paid,2025-09-25,Settled at office\nADA-0003,Missed group discussion,150,2025-10-15,09:00,Unpaid,,Absent without notice',
      };
    }
    return {
      title: 'Bulk Import Historical Trips (CSV)',
      help: 'Include columns for Member ID (or Name/Plate), Waybill Ref, Route Corridor, Cargo, Tonnage, Dispatch Date, Dispatch Time, Status (Dispatched/Completed/Cancelled), Completed Date, Notes.',
      sample: ecSample
        ? 'member_id,waybill,corridor,cargo,tonnage,dispatch_date,dispatch_time,status,completed_date,notes\nADA-0001,WB-2025-0101,Modjo Dry Port -> Djibouti Port,Steel Rebar,38,2018-02-01,06:30,Completed,2018-02-06,Delivered cleanly'
        : 'member_id,waybill,corridor,cargo,tonnage,dispatch_date,dispatch_time,status,completed_date,notes\nADA-0001,WB-2025-0101,Modjo Dry Port -> Djibouti Port,Steel Rebar,38,2025-10-11,06:30,Completed,2025-10-16,Delivered cleanly',
    };
  }, [kind, csvCalendar]);

  const parsedPreview = useMemo(() => {
    const {headers, rows} = parseCsvText(csvText);
    if (headers.length === 0 || rows.length === 0) {
      return {totalRows: 0, validCount: 0, skippedCount: 0, warnings: [] as string[], previewRows: [] as string[][]};
    }

    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const findCol = (aliases: string[]) =>
      headers.findIndex((h) => aliases.some((a) => norm(h).includes(a)));

    const warnings: string[] = [];
    let validCount = 0;
    let skippedCount = 0;
    const previewRows: string[][] = [];

    const memIdx = findCol(['memberid', 'member', 'driver', 'plate']);
    const dateIdx = findCol(['dispatchdate', 'date']);
    const amtIdx = findCol(['amount', 'total', 'etb']);

    rows.forEach((row, idx) => {
      if (kind !== 'expenses') {
        const memToken = memIdx >= 0 ? row[memIdx] ?? '' : '';
        const matched = memberLookup.resolve(memToken);
        if (!matched) {
          skippedCount++;
          if (warnings.length < 5) {
            warnings.push(`Row ${idx + 2}: Member "${memToken || '(blank)'}" not found.`);
          }
          return;
        }
      }
      if (kind !== 'trips' && amtIdx >= 0) {
        const val = Number(String(row[amtIdx] ?? '').replace(/[^\d.-]/g, ''));
        if (!Number.isFinite(val) || val <= 0) {
          skippedCount++;
          if (warnings.length < 5) {
            warnings.push(`Row ${idx + 2}: Invalid amount "${row[amtIdx] ?? ''}".`);
          }
          return;
        }
      }
      validCount++;
      if (previewRows.length < 5) {
        previewRows.push([
          dateIdx >= 0 ? normalizeDateFromInput(row[dateIdx] ?? '', csvCalendar) : todayIsoDate(),
          row[0] ?? '',
          row[1] ?? '',
          row[2] ?? '',
          row[3] ?? '',
        ]);
      }
    });

    return {totalRows: rows.length, validCount, skippedCount, warnings, previewRows};
  }, [csvText, kind, csvCalendar, memberLookup]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setErrorMsg(null);
      setCsvText(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    const {headers, rows} = parseCsvText(csvText);
    if (headers.length === 0 || rows.length === 0) {
      setErrorMsg(translate(lang, 'csvErrorEmpty'));
      return;
    }

    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const findCol = (aliases: string[]) =>
      headers.findIndex((h) => aliases.some((a) => norm(h).includes(a)));

    setIsImporting(true);
    setErrorMsg(null);

    try {
      if (kind === 'payments' && onImportPayments) {
        const memIdx = findCol(['memberid', 'member', 'driver', 'plate']);
        const dateIdx = findCol(['date']);
        const timeIdx = findCol(['time']);
        const catIdx = findCol(['category', 'reason', 'type']);
        const amtIdx = findCol(['amount', 'etb', 'total']);
        const methodIdx = findCol(['method', 'channel']);
        const monthsIdx = findCol(['month', 'covered']);
        const statusIdx = findCol(['status']);
        const refIdx = findCol(['ref', 'receipt']);
        const noteIdx = findCol(['note', 'remark']);

        const existingRefs = existingPayments.map((p) => p.reference);
        const created: AdaPayment[] = [];
        for (const row of rows) {
          const member = memIdx >= 0 ? memberLookup.resolve(row[memIdx] ?? '') : undefined;
          const amount = Number(String(row[amtIdx] ?? '0').replace(/[^\d.-]/g, ''));
          if (!member || !Number.isFinite(amount) || amount <= 0) continue;

          const isoDate = dateIdx >= 0 ? normalizeDateFromInput(row[dateIdx] ?? '', csvCalendar) : todayIsoDate();
          const hhmm = timeIdx >= 0 ? normalizeTime(row[timeIdx] ?? '') : undefined;
          const catRaw = catIdx >= 0 ? (row[catIdx] ?? '').trim() : 'Monthly dues';
          const matchedCat = settings.incomingCategories.find(
            (c) => c.name.toLowerCase() === catRaw.toLowerCase()
          );
          const categoryId = matchedCat ? matchedCat.id : 'cat_in_monthly';
          const categoryName = matchedCat ? matchedCat.name : catRaw || 'Monthly dues';
          const months = monthsIdx >= 0 ? parseCoveredMonths(row[monthsIdx] ?? '', csvCalendar) : {gc: [], ec: []};
          const rawStatus = statusIdx >= 0 ? (row[statusIdx] ?? '').trim().toLowerCase() : 'approved';
          const status: PaymentApprovalStatus =
            rawStatus === 'pending' ? 'Pending' : rawStatus === 'rejected' ? 'Rejected' : 'Approved';
          const ref =
            (refIdx >= 0 ? (row[refIdx] ?? '').trim() : '') ||
            nextSequentialCode(`PAY-${isoDate.slice(0, 4)}-`, [...existingRefs, ...created.map((c) => c.reference)], 4);

          created.push({
            id: createId('pay'),
            reference: ref,
            memberId: member.id,
            categoryId,
            categoryName,
            amount,
            method: methodIdx >= 0 ? matchMethod(row[methodIdx] ?? '') : 'Cash',
            date: isoDate,
            time: hhmm,
            coveredMonths: months.gc.length > 0 ? months.gc : undefined,
            coveredMonthsEc: months.ec.length > 0 ? months.ec : undefined,
            coveredCalendar: months.gc.length > 0 ? csvCalendar : undefined,
            reviewerRole: settings.reviewerRoles[0] ?? 'Treasurer',
            status,
            note: noteIdx >= 0 ? (row[noteIdx] ?? '').trim() || undefined : undefined,
            recordedBy: settings.currentUserName,
            createdAt: new Date().toISOString(),
          });
        }
        if (created.length === 0) {
          setErrorMsg('No valid payment rows matched active members.');
          return;
        }
        await onImportPayments(created);
      } else if (kind === 'expenses' && onImportExpenses) {
        const dateIdx = findCol(['date']);
        const timeIdx = findCol(['time']);
        const catIdx = findCol(['category', 'type']);
        const amtIdx = findCol(['amount', 'etb', 'total']);
        const methodIdx = findCol(['method', 'channel']);
        const descIdx = findCol(['description', 'desc', 'detail', 'note']);

        const created: AdaExpense[] = [];
        for (const row of rows) {
          const amount = Number(String(row[amtIdx] ?? '0').replace(/[^\d.-]/g, ''));
          if (!Number.isFinite(amount) || amount <= 0) continue;
          const catRaw = catIdx >= 0 ? (row[catIdx] ?? '').trim() : 'Office expense';
          const matchedCat = settings.outgoingCategories.find(
            (c) => c.name.toLowerCase() === catRaw.toLowerCase()
          );
          created.push({
            id: createId('exp'),
            categoryId: matchedCat ? matchedCat.id : 'other',
            categoryName: matchedCat ? matchedCat.name : catRaw || 'Office expense',
            amount,
            method: methodIdx >= 0 ? matchMethod(row[methodIdx] ?? '') : 'Cash',
            date: dateIdx >= 0 ? normalizeDateFromInput(row[dateIdx] ?? '', csvCalendar) : todayIsoDate(),
            time: timeIdx >= 0 ? normalizeTime(row[timeIdx] ?? '') : undefined,
            description: (descIdx >= 0 ? (row[descIdx] ?? '').trim() : '') || catRaw || 'Historical expense',
            recordedBy: settings.currentUserName,
            createdAt: new Date().toISOString(),
          });
        }
        if (created.length === 0) {
          setErrorMsg('No valid expense rows found.');
          return;
        }
        await onImportExpenses(created);
      } else if (kind === 'penalties' && onImportPenalties) {
        const memIdx = findCol(['memberid', 'member', 'driver', 'plate']);
        const reasonIdx = findCol(['reason', 'violation', 'category']);
        const amtIdx = findCol(['amount', 'etb']);
        const dateIdx = findCol(['date']);
        const timeIdx = findCol(['time']);
        const statusIdx = findCol(['status']);
        const paidDateIdx = findCol(['paiddate', 'settleddate']);
        const noteIdx = findCol(['note']);

        const created: AdaPenalty[] = [];
        for (const row of rows) {
          const member = memIdx >= 0 ? memberLookup.resolve(row[memIdx] ?? '') : undefined;
          const amount = Number(String(row[amtIdx] ?? '0').replace(/[^\d.-]/g, ''));
          if (!member || !Number.isFinite(amount) || amount <= 0) continue;
          const rawStatus = statusIdx >= 0 ? (row[statusIdx] ?? '').trim().toLowerCase() : 'unpaid';
          const status: PenaltyStatus = rawStatus === 'paid' ? 'Paid' : 'Unpaid';
          const isoDate = dateIdx >= 0 ? normalizeDateFromInput(row[dateIdx] ?? '', csvCalendar) : todayIsoDate();
          const paidDate =
            status === 'Paid'
              ? paidDateIdx >= 0 && row[paidDateIdx]?.trim()
                ? normalizeDateFromInput(row[paidDateIdx], csvCalendar)
                : isoDate
              : undefined;

          created.push({
            id: createId('pnl'),
            memberId: member.id,
            reason: (reasonIdx >= 0 ? (row[reasonIdx] ?? '').trim() : '') || 'Violation',
            isCustom: true,
            amount,
            date: isoDate,
            time: timeIdx >= 0 ? normalizeTime(row[timeIdx] ?? '') : undefined,
            status,
            paidDate,
            recordedBy: settings.currentUserName,
            note: noteIdx >= 0 ? (row[noteIdx] ?? '').trim() || undefined : undefined,
            createdAt: new Date().toISOString(),
          });
        }
        if (created.length === 0) {
          setErrorMsg('No valid penalty rows matched active members.');
          return;
        }
        await onImportPenalties(created);
      } else if (kind === 'trips' && onImportTrips) {
        const memIdx = findCol(['memberid', 'member', 'driver', 'plate']);
        const waybillIdx = findCol(['waybill', 'ref']);
        const corridorIdx = findCol(['corridor', 'route']);
        const cargoIdx = findCol(['cargo', 'freight', 'load']);
        const tonIdx = findCol(['tonnage', 'tons', 'weight']);
        const dateIdx = findCol(['dispatchdate', 'date']);
        const timeIdx = findCol(['dispatchtime', 'time']);
        const statusIdx = findCol(['status']);
        const compIdx = findCol(['completeddate', 'completed']);
        const noteIdx = findCol(['note']);

        const existingRefs = existingTrips.map((t) => t.waybillRef);
        const created: AdaTrip[] = [];
        for (const row of rows) {
          const member = memIdx >= 0 ? memberLookup.resolve(row[memIdx] ?? '') : undefined;
          if (!member) continue;
          const dispatchDate =
            dateIdx >= 0 ? normalizeDateFromInput(row[dateIdx] ?? '', csvCalendar) : todayIsoDate();
          const rawStatus = statusIdx >= 0 ? (row[statusIdx] ?? '').trim().toLowerCase() : 'completed';
          const status: TripStatus =
            rawStatus === 'dispatched' ? 'Dispatched' : rawStatus === 'cancelled' ? 'Cancelled' : 'Completed';
          const ref =
            (waybillIdx >= 0 ? (row[waybillIdx] ?? '').trim() : '') ||
            nextSequentialCode(`WB-${dispatchDate.slice(0, 4)}-`, [...existingRefs, ...created.map((c) => c.waybillRef)], 4);

          created.push({
            id: createId('trp'),
            waybillRef: ref,
            memberId: member.id,
            vehiclePlate: member.vehiclePlate || 'NO-PLATE',
            routeCorridor: (corridorIdx >= 0 ? (row[corridorIdx] ?? '').trim() : '') || 'Adama–Modjo Corridor',
            cargoDescription: (cargoIdx >= 0 ? (row[cargoIdx] ?? '').trim() : '') || 'General Freight',
            tonnage: Number(String(row[tonIdx] ?? '0').replace(/[^\d.-]/g, '')) || 0,
            dispatchDate,
            dispatchTime: timeIdx >= 0 ? normalizeTime(row[timeIdx] ?? '') : undefined,
            completedDate:
              status === 'Completed'
                ? compIdx >= 0 && row[compIdx]?.trim()
                  ? normalizeDateFromInput(row[compIdx], csvCalendar)
                  : dispatchDate
                : undefined,
            status,
            notes: noteIdx >= 0 ? (row[noteIdx] ?? '').trim() || undefined : undefined,
            recordedBy: settings.currentUserName,
            createdAt: new Date().toISOString(),
          });
        }
        if (created.length === 0) {
          setErrorMsg('No valid trip rows matched active members.');
          return;
        }
        await onImportTrips(created);
      }

      setCsvText('');
      onClose();
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      title={templateInfo.title}
      subtitle="Import past association records in bulk using Ethiopian or Gregorian dates"
      onClose={onClose}
      closeLabel={translate(lang, 'close')}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {templateInfo.help}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              CSV Date &amp; Month Calendar:
            </span>
            <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setCsvCalendar('ethiopian')}
                className={`rounded px-2.5 py-1 transition-colors ${
                  csvCalendar === 'ethiopian'
                    ? 'bg-[#0B2C5D] text-white dark:bg-[#034EA2]'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Ethiopian (E.C.)
              </button>
              <button
                type="button"
                onClick={() => setCsvCalendar('gregorian')}
                className={`rounded px-2.5 py-1 transition-colors ${
                  csvCalendar === 'gregorian'
                    ? 'bg-[#0B2C5D] text-white dark:bg-[#034EA2]'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Gregorian (G.C.)
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadText(`ada-${kind}-template.csv`, templateInfo.sample)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              Download Template
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Upload className="h-3.5 w-3.5" />
              {translate(lang, 'chooseCsvFile')}
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <textarea
          rows={7}
          value={csvText}
          onChange={(e) => {
            setErrorMsg(null);
            setCsvText(e.target.value);
          }}
          placeholder={templateInfo.sample}
          className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-[11px] text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />

        {parsedPreview.totalRows > 0 && (
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60 space-y-2">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Ready to import: {parsedPreview.validCount} row(s)
              </span>
              {parsedPreview.skippedCount > 0 && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Skipped (unmatched/invalid): {parsedPreview.skippedCount}
                </span>
              )}
            </div>
            {parsedPreview.warnings.length > 0 && (
              <ul className="list-disc pl-4 text-[11px] text-amber-700 dark:text-amber-400">
                {parsedPreview.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {errorMsg && <p className="text-xs font-medium text-red-600 dark:text-red-400">{errorMsg}</p>}

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {translate(lang, 'cancel')}
          </button>
          <button
            type="button"
            disabled={isImporting || parsedPreview.validCount === 0}
            onClick={handleImport}
            className="rounded-lg bg-[#0B2C5D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#034EA2] disabled:opacity-50 dark:bg-[#034EA2]"
          >
            {isImporting
              ? 'Importing...'
              : `Import ${parsedPreview.validCount || ''} Record${parsedPreview.validCount === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

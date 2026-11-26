import React, {useMemo, useState} from 'react';
import {CalendarDays, Check, ChevronLeft, ChevronRight, X} from 'lucide-react';
import {translate} from '../i18n/translations';
import type {LanguageCode} from '../types/ada';
import {
  currentEthiopianMonthKey,
  EC_MONTHS_EN,
  EC_MONTHS_GEZ,
  ethiopianMonthToGregorianMonthKey,
  formatEthiopianMonth,
  formatGregorianMonth,
  GC_MONTHS_SHORT,
  toEthiopianMonthKey,
} from '../utils/ethiopianCalendar';
import {currentMonthIso, formatCurrency} from '../utils/formatters';

interface MonthsCoveredPickerProps {
  calendar: 'gregorian' | 'ethiopian';
  onCalendarChange: (cal: 'gregorian' | 'ethiopian') => void;
  selectedGcMonths: string[];
  selectedEcMonths: string[];
  onChangeMonths: (gcMonths: string[], ecMonths: string[]) => void;
  alreadyPaidGcMonths?: Set<string>;
  alreadyPaidEcMonths?: Set<string>;
  monthlyRate: number;
  currency: string;
  autoCalcAmount: boolean;
  onToggleAutoCalc: (val: boolean) => void;
  language: LanguageCode;
}

function addConsecutiveMonths(
  startKey: string,
  count: number,
  maxMonths = 12
): string[] {
  const match = startKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return [];
  let y = Number(match[1]);
  let m = Number(match[2]);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(`${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > maxMonths) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

function nextMonthKey(key: string): string {
  const match = key.match(/^(\d{4})-(\d{2})$/);
  if (!match) return key;
  let y = Number(match[1]);
  let m = Number(match[2]) + 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
}

export const MonthsCoveredPicker: React.FC<MonthsCoveredPickerProps> = ({
  calendar,
  onCalendarChange,
  selectedGcMonths,
  selectedEcMonths,
  onChangeMonths,
  alreadyPaidGcMonths,
  alreadyPaidEcMonths,
  monthlyRate,
  currency,
  autoCalcAmount,
  onToggleAutoCalc,
  language,
}) => {
  const currentGc = currentMonthIso();
  const currentEc = currentEthiopianMonthKey();
  const defaultYear =
    calendar === 'ethiopian'
      ? Number(currentEc.slice(0, 4)) || 2019
      : Number(currentGc.slice(0, 4)) || 2026;

  const [viewYear, setViewYear] = useState<number>(defaultYear);

  const handleSwitchCalendar = (nextCal: 'gregorian' | 'ethiopian') => {
    if (nextCal === calendar) return;
    onCalendarChange(nextCal);
    if (nextCal === 'ethiopian') {
      const refGc = selectedGcMonths[0] || currentGc;
      const refEc = toEthiopianMonthKey(refGc) || currentEc;
      setViewYear(Number(refEc.slice(0, 4)) || 2019);
    } else {
      const refEc = selectedEcMonths[0] || currentEc;
      const refGc = ethiopianMonthToGregorianMonthKey(refEc) || currentGc;
      setViewYear(Number(refGc.slice(0, 4)) || 2026);
    }
  };

  const commitActiveSelection = (activeList: string[], activeCal: 'gregorian' | 'ethiopian') => {
    const clean = [...new Set(activeList)].sort();
    if (activeCal === 'ethiopian') {
      const gc = [
        ...new Set(clean.map(ethiopianMonthToGregorianMonthKey).filter(Boolean)),
      ].sort();
      onChangeMonths(gc, clean);
    } else {
      const ec = [...new Set(clean.map(toEthiopianMonthKey).filter(Boolean))].sort();
      onChangeMonths(clean, ec);
    }
  };

  const activeSelected = calendar === 'ethiopian' ? selectedEcMonths : selectedGcMonths;
  const activeSelectedSet = useMemo(() => new Set(activeSelected), [activeSelected]);

  const toggleMonthKey = (key: string) => {
    if (activeSelectedSet.has(key)) {
      commitActiveSelection(
        activeSelected.filter((k) => k !== key),
        calendar
      );
    } else {
      commitActiveSelection([...activeSelected, key], calendar);
    }
  };

  const handleThisMonth = () => {
    const target = calendar === 'ethiopian' ? currentEc : currentGc;
    if (!target) return;
    setViewYear(Number(target.slice(0, 4)));
    if (!activeSelectedSet.has(target)) {
      commitActiveSelection([...activeSelected, target], calendar);
    }
  };

  const handleAddBatch = (count: number) => {
    const currentKey = calendar === 'ethiopian' ? currentEc : currentGc;
    const isCurrentYear = viewYear === Number(currentKey.slice(0, 4));
    const startKey =
      activeSelected.length > 0
        ? nextMonthKey(activeSelected[activeSelected.length - 1])
        : isCurrentYear
          ? currentKey
          : `${String(viewYear).padStart(4, '0')}-01`;
    const added = addConsecutiveMonths(startKey, count, 12);
    if (added.length > 0) {
      setViewYear(Number(added[added.length - 1].slice(0, 4)));
    }
    commitActiveSelection([...activeSelected, ...added], calendar);
  };

  const handleFullYear = () => {
    const all12 = Array.from(
      {length: 12},
      (_, i) => `${String(viewYear).padStart(4, '0')}-${String(i + 1).padStart(2, '0')}`
    );
    commitActiveSelection([...activeSelected, ...all12], calendar);
  };

  const handleClear = () => {
    onChangeMonths([], []);
  };

  const isGezLang = language === 'am' || language === 'ti';
  const count = activeSelected.length;

  return (
    <div className="rounded-xl border border-[#034EA2]/25 bg-[#F4F8FE] p-3.5 dark:border-sky-900/60 dark:bg-slate-900/70 space-y-3">
      {/* Header & Calendar Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#034EA2] dark:text-sky-400" />
          <div>
            <p className="text-xs font-bold text-[#0B2C5D] dark:text-sky-200">
              {translate(language, 'monthsCoveredTitle')}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {translate(language, 'selectMonthsHint')}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => handleSwitchCalendar('ethiopian')}
            className={`rounded-md px-2 py-1 transition-colors ${
              calendar === 'ethiopian'
                ? 'bg-[#0B2C5D] text-white dark:bg-[#034EA2]'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            {translate(language, 'ethiopianCalShort')}
          </button>
          <button
            type="button"
            onClick={() => handleSwitchCalendar('gregorian')}
            className={`rounded-md px-2 py-1 transition-colors ${
              calendar === 'gregorian'
                ? 'bg-[#0B2C5D] text-white dark:bg-[#034EA2]'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            {translate(language, 'gregorianCalShort')}
          </button>
        </div>
      </div>

      {/* Year Navigator + Quick Batch Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-1 py-0.5 dark:border-slate-700 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setViewYear((y) => Math.max(1990, y - 1))}
            aria-label="Previous year"
            className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[82px] text-center font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
            {viewYear} {calendar === 'ethiopian' ? 'E.C.' : 'G.C.'}
          </span>
          <button
            type="button"
            onClick={() => setViewYear((y) => Math.min(2100, y + 1))}
            aria-label="Next year"
            className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={handleThisMonth}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            {translate(language, 'thisMonthBtn')}
          </button>
          <button
            type="button"
            onClick={() => handleAddBatch(3)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-[#034EA2] hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-950 dark:text-sky-400"
          >
            +{translate(language, 'next3MonthsBtn')}
          </button>
          <button
            type="button"
            onClick={() => handleAddBatch(6)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-[#034EA2] hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-950 dark:text-sky-400"
          >
            +{translate(language, 'next6MonthsBtn')}
          </button>
          <button
            type="button"
            onClick={handleFullYear}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            {translate(language, 'fullYearBtn')}
          </button>
          {count > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="rounded-md border border-red-200 bg-white px-2 py-1 text-[10px] font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-950 dark:text-red-400"
            >
              {translate(language, 'clearMonthsBtn')}
            </button>
          )}
        </div>
      </div>

      {/* 12-Month Grid */}
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
        {Array.from({length: 12}, (_, idx) => {
          const mNum = idx + 1;
          const key = `${String(viewYear).padStart(4, '0')}-${String(mNum).padStart(2, '0')}`;
          const isSelected = activeSelectedSet.has(key);
          const isAlreadyPaid =
            calendar === 'ethiopian'
              ? Boolean(alreadyPaidEcMonths?.has(key))
              : Boolean(alreadyPaidGcMonths?.has(key));
          const isCurrent =
            calendar === 'ethiopian' ? key === currentEc : key === currentGc;

          const primaryName =
            calendar === 'ethiopian'
              ? isGezLang
                ? EC_MONTHS_GEZ[idx]
                : EC_MONTHS_EN[idx]
              : GC_MONTHS_SHORT[idx];

          const equivKey =
            calendar === 'ethiopian'
              ? ethiopianMonthToGregorianMonthKey(key)
              : toEthiopianMonthKey(key);
          const secondaryName =
            calendar === 'ethiopian'
              ? formatGregorianMonth(equivKey, true)
              : formatEthiopianMonth(equivKey, language, false);

          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleMonthKey(key)}
              className={`relative flex flex-col items-start rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                isSelected
                  ? 'border-[#0B2C5D] bg-[#0B2C5D] text-white shadow-xs dark:border-sky-400 dark:bg-[#034EA2]'
                  : isAlreadyPaid
                    ? 'border-emerald-300 bg-emerald-50/80 text-emerald-950 hover:border-emerald-500 dark:border-emerald-800/70 dark:bg-emerald-950/30 dark:text-emerald-200'
                    : isCurrent
                      ? 'border-[#034EA2]/50 bg-white text-slate-900 hover:border-[#034EA2] dark:border-sky-700 dark:bg-slate-950 dark:text-slate-100'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="truncate text-[11px] font-bold">{primaryName}</span>
                {isSelected ? (
                  <Check className="h-3 w-3 shrink-0 text-amber-300" />
                ) : isAlreadyPaid ? (
                  <span className="rounded bg-emerald-600/15 px-1 text-[9px] font-bold text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-300">
                    {translate(language, 'alreadyPaidBadge')}
                  </span>
                ) : null}
              </div>
              <span
                className={`mt-0.5 truncate font-mono text-[10px] ${
                  isSelected ? 'text-sky-200' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {secondaryName}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Chips & Auto-Calc Footer */}
      <div className="flex flex-col gap-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            {translate(language, 'monthsSelectedCount', {count})}
          </span>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#0B2C5D] dark:text-sky-300">
            <input
              type="checkbox"
              checked={autoCalcAmount}
              onChange={(e) => onToggleAutoCalc(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300"
            />
            {translate(language, 'autoCalcMonthsLabel', {
              count,
              rate: formatCurrency(monthlyRate, currency),
            })}
          </label>
        </div>

        {count > 0 && (
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {activeSelected.map((k) => {
              const chipLabel =
                calendar === 'ethiopian'
                  ? `${formatEthiopianMonth(k, language, true)} (${formatGregorianMonth(
                      ethiopianMonthToGregorianMonthKey(k),
                      true
                    )})`
                  : `${formatGregorianMonth(k, true)} (${formatEthiopianMonth(
                      toEthiopianMonthKey(k),
                      language,
                      true
                    )})`;
              return (
                <span
                  key={k}
                  className="inline-flex items-center gap-1 rounded-md border border-[#034EA2]/30 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-800 dark:border-sky-800 dark:bg-slate-950 dark:text-slate-200"
                >
                  {chipLabel}
                  <button
                    type="button"
                    onClick={() => toggleMonthKey(k)}
                    aria-label={`Remove ${chipLabel}`}
                    className="text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

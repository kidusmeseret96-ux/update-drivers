import React, {useEffect, useState} from 'react';
import {Calendar, Clock} from 'lucide-react';
import {translate} from '../i18n/translations';
import type {LanguageCode} from '../types/ada';
import {
  EC_MONTHS_EN,
  EC_MONTHS_GEZ,
  ethiopianToGregorian,
  formatEthiopianDate,
  getEthiopianDaysInMonth,
  toEthiopianDate,
} from '../utils/ethiopianCalendar';
import {currentTimeHHmm, formatDate, formatTime12h, todayIsoDate} from '../utils/formatters';

interface OccurredAtPickerProps {
  label: string;
  date: string;
  time?: string;
  onChangeDate: (isoDate: string) => void;
  onChangeTime?: (hhmm: string) => void;
  showTime?: boolean;
  defaultCalendar?: 'ethiopian' | 'gregorian';
  language?: LanguageCode;
  required?: boolean;
  hint?: string;
  compact?: boolean;
}

export const OccurredAtPicker: React.FC<OccurredAtPickerProps> = ({
  label,
  date,
  time = '',
  onChangeDate,
  onChangeTime,
  showTime = true,
  defaultCalendar = 'ethiopian',
  language = 'en',
  required = false,
  hint,
  compact = false,
}) => {
  const [calendar, setCalendar] = useState<'ethiopian' | 'gregorian'>(defaultCalendar);

  const parsedEc = toEthiopianDate(date);
  const todayEc = toEthiopianDate(todayIsoDate())!;

  const [ecYearText, setEcYearText] = useState<string>(
    parsedEc ? String(parsedEc.year) : ''
  );
  const [ecMonth, setEcMonth] = useState<number>(parsedEc ? parsedEc.month : 0);
  const [ecDay, setEcDay] = useState<number>(parsedEc ? parsedEc.day : 0);

  useEffect(() => {
    const ec = toEthiopianDate(date);
    if (ec) {
      setEcYearText(String(ec.year));
      setEcMonth(ec.month);
      setEcDay(ec.day);
    } else if (!date) {
      setEcYearText('');
      setEcMonth(0);
      setEcDay(0);
    }
  }, [date]);

  const effectiveEcYear =
    ecYearText && /^\d{4}$/.test(ecYearText) ? Number(ecYearText) : todayEc.year;
  const effectiveEcMonth = ecMonth >= 1 && ecMonth <= 13 ? ecMonth : todayEc.month;
  const maxDaysInEcMonth = getEthiopianDaysInMonth(effectiveEcYear, effectiveEcMonth);

  const commitEcParts = (nextYStr: string, nextM: number, nextD: number) => {
    const yNum = Number(nextYStr);
    if (!/^\d{4}$/.test(nextYStr) || yNum < 1900 || yNum > 2200) return;
    if (nextM < 1 || nextM > 13 || nextD < 1) return;
    const clampedD = Math.min(nextD, getEthiopianDaysInMonth(yNum, nextM));
    const iso = ethiopianToGregorian(yNum, nextM, clampedD);
    onChangeDate(iso);
  };

  const handleEcYearChange = (val: string) => {
    setEcYearText(val);
    if (/^\d{4}$/.test(val)) {
      const m = ecMonth || 1;
      const d = ecDay || 1;
      setEcMonth(m);
      setEcDay(d);
      commitEcParts(val, m, d);
    }
  };

  const handleEcMonthChange = (m: number) => {
    if (!m) {
      setEcMonth(0);
      if (!required) onChangeDate('');
      return;
    }
    const yStr = /^\d{4}$/.test(ecYearText) ? ecYearText : String(todayEc.year);
    const d = ecDay || 1;
    setEcYearText(yStr);
    setEcMonth(m);
    setEcDay(Math.min(d, getEthiopianDaysInMonth(Number(yStr), m)));
    commitEcParts(yStr, m, d);
  };

  const handleEcDayChange = (d: number) => {
    if (!d) {
      setEcDay(0);
      if (!required) onChangeDate('');
      return;
    }
    const yStr = /^\d{4}$/.test(ecYearText) ? ecYearText : String(todayEc.year);
    const m = ecMonth || 1;
    setEcYearText(yStr);
    setEcMonth(m);
    setEcDay(d);
    commitEcParts(yStr, m, d);
  };

  const handleNow = () => {
    onChangeDate(todayIsoDate());
    if (showTime && onChangeTime) {
      onChangeTime(currentTimeHHmm());
    }
  };

  const handleClear = () => {
    onChangeDate('');
    if (showTime && onChangeTime) {
      onChangeTime('');
    }
  };

  const isGezLang = language === 'am' || language === 'ti';
  const ecFormatted = date ? formatEthiopianDate(date, language) : '';
  const gcFormatted = date ? formatDate(date) : '';
  const timeFormatted = showTime && time ? formatTime12h(time) : '';

  return (
    <div
      className={`rounded-lg border border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/60 ${
        compact ? 'p-2.5' : 'p-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <Calendar className="h-3.5 w-3.5 text-[#034EA2] dark:text-sky-400" />
          <span>
            {label}
            {required ? ' *' : ''}
          </span>
        </label>

        <div className="flex items-center gap-1">
          <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setCalendar('ethiopian')}
              className={`rounded px-1.5 py-0.5 transition-colors ${
                calendar === 'ethiopian'
                  ? 'bg-[#0B2C5D] text-white dark:bg-[#034EA2]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              {translate(language, 'ethiopianCalShort')}
            </button>
            <button
              type="button"
              onClick={() => setCalendar('gregorian')}
              className={`rounded px-1.5 py-0.5 transition-colors ${
                calendar === 'gregorian'
                  ? 'bg-[#0B2C5D] text-white dark:bg-[#034EA2]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              {translate(language, 'gregorianCalShort')}
            </button>
          </div>

          <button
            type="button"
            onClick={handleNow}
            className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#034EA2] hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-950 dark:text-sky-400 dark:hover:bg-slate-800"
          >
            {translate(language, 'nowQuickBtn')}
          </button>

          {!required && date && (
            <button
              type="button"
              onClick={handleClear}
              className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:bg-slate-950 dark:text-red-400"
            >
              {translate(language, 'clearDateBtn')}
            </button>
          )}
        </div>
      </div>

      <div className={`mt-2 flex flex-wrap items-center gap-2`}>
        {calendar === 'gregorian' ? (
          <input
            type="date"
            required={required}
            value={date}
            onChange={(e) => onChangeDate(e.target.value)}
            className="min-w-[140px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        ) : (
          <div className="flex min-w-[200px] flex-1 items-center gap-1.5">
            <select
              aria-label="Ethiopian month"
              required={required}
              value={ecMonth || ''}
              onChange={(e) => handleEcMonthChange(Number(e.target.value) || 0)}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">— Month —</option>
              {EC_MONTHS_EN.map((nameEn, idx) => {
                const mNum = idx + 1;
                const nameGez = EC_MONTHS_GEZ[idx];
                return (
                  <option key={mNum} value={mNum}>
                    {isGezLang ? `${nameGez} (${nameEn})` : `${nameEn} · ${nameGez}`}
                  </option>
                );
              })}
            </select>

            <select
              aria-label="Ethiopian day"
              required={required}
              value={ecDay || ''}
              onChange={(e) => handleEcDayChange(Number(e.target.value) || 0)}
              className="w-16 rounded-lg border border-slate-300 bg-white px-1.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Day</option>
              {Array.from({length: maxDaysInEcMonth}, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <input
              type="number"
              aria-label="Ethiopian year"
              required={required}
              min={1900}
              max={2200}
              placeholder={String(todayEc.year)}
              value={ecYearText}
              onChange={(e) => handleEcYearChange(e.target.value)}
              className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        )}

        {showTime && onChangeTime && (
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              type="time"
              aria-label={translate(language, 'timeLabel')}
              value={time}
              onChange={(e) => onChangeTime(e.target.value)}
              className="w-[110px] rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        )}
      </div>

      {/* Live Dual-Calendar Equivalence Readout */}
      {(date || hint) && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px]">
          {date ? (
            <span className="font-mono text-slate-600 dark:text-slate-400">
              {calendar === 'ethiopian' ? (
                <>
                  G.C.: <strong className="text-slate-800 dark:text-slate-200">{gcFormatted}</strong>
                  {ecFormatted ? ` (${ecFormatted})` : ''}
                </>
              ) : (
                <>
                  E.C.: <strong className="text-[#034EA2] dark:text-sky-400">{ecFormatted}</strong>
                </>
              )}
              {timeFormatted ? ` · ${timeFormatted}` : ''}
            </span>
          ) : (
            <span className="text-slate-400">—</span>
          )}
          {hint && <span className="text-[10px] text-slate-500 dark:text-slate-400">{hint}</span>}
        </div>
      )}
    </div>
  );
};

import type {LanguageCode} from '../types/ada';

export interface EthiopianDateParts {
  year: number;
  month: number; // 1-13
  day: number; // 1-30
  monthNameEn: string;
  monthNameGez: string;
}

export const EC_MONTHS_EN = [
  'Meskerem',
  'Tikimt',
  'Hidar',
  'Tahsas',
  'Tir',
  'Yekatit',
  'Megabit',
  'Miazia',
  'Ginbot',
  'Sene',
  'Hamle',
  'Nehase',
  'Pagume',
] as const;

export const EC_MONTHS_GEZ = [
  'መስከረም',
  'ጥቅምት',
  'ኅዳር',
  'ታኅሣሥ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሐምሌ',
  'ነሐሴ',
  'ጳጉሜ',
] as const;

export const EC_MONTHS_OM = [
  'Maskaram',
  'Xiqimti',
  'Hidaar',
  'Taahisaas',
  'Xir',
  'Yakaatit',
  'Magaabit',
  'Miyaaziyaa',
  'Ginboot',
  'Sane',
  'Hamle',
  'Nahaase',
  'Phaagumee',
] as const;

export const GC_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const GC_MONTHS_GEZ = [
  'ጃንዋሪ',
  'ፌብሩዋሪ',
  'ማርች',
  'ኤፕሪል',
  'ሜይ',
  'ጁን',
  'ጁላይ',
  'ኦገስት',
  'ሴፕቴምበር',
  'ኦክቶበር',
  'ኖቬምበር',
  'ዲሴምበር',
] as const;

export const GC_MONTHS_OM_SHORT = [
  'Ama',
  'Gur',
  'Bit',
  'Ebl',
  'Caa',
  'Wax',
  'Ado',
  'Hag',
  'Fuu',
  'Onk',
  'Sad',
  'Mud',
] as const;

export const GC_MONTHS_OM = [
  'Amajjii',
  'Guraandhala',
  'Bitooteessa',
  'Ebla',
  'Caamsaa',
  'Waxabajjii',
  'Adoolessa',
  'Hagayya',
  'Fuulbana',
  'Onkololeessa',
  'Sadaasa',
  'Muddee',
] as const;

export function getEthiopianMonthName(month1to13: number, lang: LanguageCode = 'en'): string {
  const idx = Math.max(0, Math.min(12, month1to13 - 1));
  if (lang === 'am' || lang === 'ti') return EC_MONTHS_GEZ[idx];
  if (lang === 'om') return EC_MONTHS_OM[idx];
  return EC_MONTHS_EN[idx];
}

export function getGregorianMonthName(
  month1to12: number,
  lang: LanguageCode = 'en',
  short = true
): string {
  const idx = Math.max(0, Math.min(11, month1to12 - 1));
  if (lang === 'am' || lang === 'ti') return GC_MONTHS_GEZ[idx];
  if (lang === 'om') return short ? GC_MONTHS_OM_SHORT[idx] : GC_MONTHS_OM[idx];
  return GC_MONTHS_SHORT[idx];
}

function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

function jdnToGregorian(jdn: number): {year: number; month: number; day: number} {
  let l = jdn + 68569;
  const n = Math.floor((4 * l) / 146097);
  l = l - Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (l + 1)) / 1461001);
  l = l - Math.floor((1461 * i) / 4) + 31;
  const j = Math.floor((80 * l) / 2447);
  const day = l - Math.floor((2447 * j) / 80);
  l = Math.floor(j / 11);
  const month = j + 2 - 12 * l;
  const year = 100 * (n - 49) + i + l;
  return {year, month, day};
}

export function getEthiopianDaysInMonth(year: number, month: number): number {
  if (month < 13) return 30;
  // In the Ethiopian calendar, Pagume has 6 days when (year % 4 === 3)
  return ((year % 4) + 4) % 4 === 3 ? 6 : 5;
}

/**
 * Converts a Gregorian YYYY-MM-DD date string into Ethiopian Calendar components.
 * Uses standard Ethiopian Era JDN epoch.
 */
export function toEthiopianDate(isoDate?: string): EthiopianDateParts | null {
  if (!isoDate) return null;
  const clean = isoDate.slice(0, 10);
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const gy = Number(match[1]);
  const gm = Number(match[2]);
  const gd = Number(match[3]);
  if (!gy || gm < 1 || gm > 12 || gd < 1 || gd > 31) return null;

  const jdn = gregorianToJdn(gy, gm, gd);
  const r = (jdn - 1723856) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - 1723856) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;

  const safeMonth = Math.max(1, Math.min(13, month));
  return {
    year,
    month: safeMonth,
    day,
    monthNameEn: EC_MONTHS_EN[safeMonth - 1] ?? '',
    monthNameGez: EC_MONTHS_GEZ[safeMonth - 1] ?? '',
  };
}

/**
 * Converts Ethiopian Calendar (year, month 1-13, day 1-30) into Gregorian YYYY-MM-DD.
 */
export function ethiopianToGregorian(year: number, month: number, day: number): string {
  const safeYear = Math.max(1900, Math.min(2200, Math.floor(year)));
  const safeMonth = Math.max(1, Math.min(13, Math.floor(month)));
  const maxDay = getEthiopianDaysInMonth(safeYear, safeMonth);
  const safeDay = Math.max(1, Math.min(maxDay, Math.floor(day)));
  const jdn =
    1723856 +
    365 * safeYear +
    Math.floor(safeYear / 4) +
    30 * (safeMonth - 1) +
    safeDay -
    1;
  const g = jdnToGregorian(jdn);
  return `${String(g.year).padStart(4, '0')}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`;
}

export function formatEthiopianDate(
  isoDate?: string,
  lang: LanguageCode = 'en'
): string {
  const ec = toEthiopianDate(isoDate);
  if (!ec) return '';
  if (lang === 'am' || lang === 'ti') {
    return `${ec.monthNameGez} ${ec.day}, ${ec.year} ዓ.ም`;
  }
  if (lang === 'om') {
    return `${EC_MONTHS_OM[ec.month - 1]} ${ec.day}, ${ec.year} B.I.`;
  }
  return `${ec.monthNameEn} ${ec.day}, ${ec.year} E.C.`;
}

export function toEthiopianMonthKey(gregorianYYYYMM: string): string {
  const match = gregorianYYYYMM.match(/^(\d{4})-(\d{2})$/);
  if (!match) return '';
  const ec = toEthiopianDate(`${match[1]}-${match[2]}-15`);
  if (!ec) return '';
  const safeMonth = Math.min(12, Math.max(1, ec.month));
  return `${String(ec.year).padStart(4, '0')}-${String(safeMonth).padStart(2, '0')}`;
}

export function ethiopianMonthToGregorianMonthKey(ecYYYYMM: string): string {
  const match = ecYYYYMM.match(/^(\d{4})-(\d{2})$/);
  if (!match) return '';
  const y = Number(match[1]);
  const m = Math.min(12, Math.max(1, Number(match[2])));
  const iso = ethiopianToGregorian(y, m, 15);
  return iso.slice(0, 7);
}

export function currentEthiopianMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const ec = toEthiopianDate(`${y}-${m}-${d}`);
  if (!ec) return '';
  const safeMonth = Math.min(12, Math.max(1, ec.month));
  return `${String(ec.year).padStart(4, '0')}-${String(safeMonth).padStart(2, '0')}`;
}

export function formatEthiopianMonth(
  ecYYYYMM: string,
  lang: LanguageCode = 'en',
  includeYear = true
): string {
  const match = ecYYYYMM.match(/^(\d{4})-(\d{2})$/);
  if (!match) return ecYYYYMM;
  const y = Number(match[1]);
  const m = Number(match[2]);
  if (m < 1 || m > 13) return ecYYYYMM;
  const name = getEthiopianMonthName(m, lang);
  if (!includeYear) return name;
  if (lang === 'am' || lang === 'ti') return `${name} ${y} ዓ.ም`;
  if (lang === 'om') return `${name} ${y}`;
  return `${name} ${y}`;
}

export function formatGregorianMonth(
  gcYYYYMM: string,
  includeYear = true,
  lang: LanguageCode = 'en',
  short = true
): string {
  const match = gcYYYYMM.match(/^(\d{4})-(\d{2})$/);
  if (!match) return gcYYYYMM;
  const y = Number(match[1]);
  const m = Number(match[2]);
  if (m < 1 || m > 12) return gcYYYYMM;
  const name = getGregorianMonthName(m, lang, short);
  return includeYear ? `${name} ${y}` : name;
}

function isConsecutiveMonthList(sortedKeys: string[], monthsPerYear: number): boolean {
  if (sortedKeys.length <= 1) return false;
  for (let i = 1; i < sortedKeys.length; i++) {
    const [py, pm] = sortedKeys[i - 1].split('-').map(Number);
    const [cy, cm] = sortedKeys[i].split('-').map(Number);
    const prevIdx = py * monthsPerYear + (pm - 1);
    const currIdx = cy * monthsPerYear + (cm - 1);
    if (currIdx - prevIdx !== 1) return false;
  }
  return true;
}

export function formatMonthKeyList(
  keys: string[],
  calendar: 'gregorian' | 'ethiopian',
  lang: LanguageCode = 'en'
): string {
  const clean = [...new Set(keys)].sort();
  if (clean.length === 0) return '';
  const fmt = (k: string, withYear = true) =>
    calendar === 'ethiopian'
      ? formatEthiopianMonth(k, lang, withYear)
      : formatGregorianMonth(k, withYear, lang, true);

  if (clean.length === 1) {
    return fmt(clean[0], true);
  }
  if (isConsecutiveMonthList(clean, 12)) {
    const first = clean[0];
    const last = clean[clean.length - 1];
    const sameYear = first.slice(0, 4) === last.slice(0, 4);
    return `${fmt(first, !sameYear)} – ${fmt(last, true)} (${clean.length})`;
  }
  if (clean.length <= 3) {
    return clean.map((k) => fmt(k, true)).join(', ');
  }
  return `${fmt(clean[0], true)}, ${fmt(clean[1], true)} +${clean.length - 2} (${clean.length})`;
}

export function formatCoveredMonthsSummary(
  coveredMonths?: string[],
  coveredMonthsEc?: string[],
  preferredCalendar: 'gregorian' | 'ethiopian' = 'ethiopian',
  lang: LanguageCode = 'en'
): {primary: string; secondary: string} {
  const gc =
    coveredMonths && coveredMonths.length > 0
      ? [...coveredMonths].sort()
      : (coveredMonthsEc ?? []).map(ethiopianMonthToGregorianMonthKey).filter(Boolean).sort();
  const ec =
    coveredMonthsEc && coveredMonthsEc.length > 0
      ? [...coveredMonthsEc].sort()
      : gc.map(toEthiopianMonthKey).filter(Boolean).sort();

  const gcStr = formatMonthKeyList(gc, 'gregorian', lang);
  const ecStr = formatMonthKeyList(ec, 'ethiopian', lang);

  if (preferredCalendar === 'gregorian') {
    return {primary: gcStr, secondary: ecStr};
  }
  return {primary: ecStr, secondary: gcStr};
}

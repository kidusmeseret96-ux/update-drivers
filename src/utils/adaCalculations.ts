import type {AdaExpense, AdaMember, AdaPayment, AdaSettings, LanguageCode} from '../types/ada';
import {
  currentEthiopianMonthKey,
  ethiopianMonthToGregorianMonthKey,
  formatGregorianMonth,
  formatMonthKeyList,
  toEthiopianMonthKey,
} from './ethiopianCalendar';
import {currentMonthIso, daysUntil, formatCurrency, formatDate} from './formatters';

export function isMonthlyDuesCategory(categoryId: string, categoryName = ''): boolean {
  return (
    categoryId === 'cat_in_monthly' ||
    categoryName.trim().toLowerCase() === 'monthly dues' ||
    categoryName.trim().toLowerCase().includes('monthly due')
  );
}

export function calculateAgeFromDob(dob: string): number | '' {
  if (!dob) return '';
  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : '';
}

export interface OverdueAccountRow {
  member: AdaMember;
  monthlyDues: number;
  dueDate: string;
  daysLate: number;
  dailyCharge: number;
  lateCharges: number;
  totalDue: number;
}

export function calculateOverdueAccounts(
  members: AdaMember[],
  payments: AdaPayment[],
  settings: AdaSettings
): {
  rows: OverdueAccountRow[];
  totalLateCharges: number;
  totalOutstanding: number;
  currentDueDateStr: string;
} {
  const now = new Date();
  const currentMonth = currentMonthIso();
  const currentEcMonth = currentEthiopianMonthKey();
  const dueDay = Math.max(1, Math.min(28, settings.monthlyDueDay));
  const dueDateStr = `${currentMonth}-${String(dueDay).padStart(2, '0')}`;
  const todayDay = now.getDate();
  const daysLate = todayDay > dueDay ? todayDay - dueDay : 0;

  const activeMembers = members.filter((m) => !m.deletedAt && m.status === 'Active');

  const paidMonthlySet = new Set<string>();
  for (const p of payments) {
    if (p.status !== 'Approved' || !isMonthlyDuesCategory(p.categoryId, p.categoryName)) {
      continue;
    }
    const hasGc = Array.isArray(p.coveredMonths) && p.coveredMonths.length > 0;
    const hasEc = Array.isArray(p.coveredMonthsEc) && p.coveredMonthsEc.length > 0;
    const coversThisMonth =
      hasGc || hasEc
        ? (hasGc && p.coveredMonths!.includes(currentMonth)) ||
          (hasEc && currentEcMonth !== '' && p.coveredMonthsEc!.includes(currentEcMonth))
        : p.date.startsWith(currentMonth);

    if (coversThisMonth) {
      paidMonthlySet.add(p.memberId);
    }
  }

  const rows: OverdueAccountRow[] = [];

  if (daysLate > 0) {
    for (const member of activeMembers) {
      if (paidMonthlySet.has(member.id)) continue;
      const lateCharges = daysLate * settings.dailyLateCharge;
      const totalDue = settings.monthlyDueAmount + lateCharges;
      rows.push({
        member,
        monthlyDues: settings.monthlyDueAmount,
        dueDate: dueDateStr,
        daysLate,
        dailyCharge: settings.dailyLateCharge,
        lateCharges,
        totalDue,
      });
    }
  }

  const totalLateCharges = rows.reduce((s, r) => s + r.lateCharges, 0);
  const totalOutstanding = rows.reduce((s, r) => s + r.totalDue, 0);

  return {
    rows,
    totalLateCharges,
    totalOutstanding,
    currentDueDateStr: dueDateStr,
  };
}

export function getExpiringDriverLicences(
  members: AdaMember[],
  withinDays = 30
): {member: AdaMember; daysLeft: number}[] {
  const results: {member: AdaMember; daysLeft: number}[] = [];
  for (const m of members) {
    if (m.deletedAt || m.status !== 'Active' || !m.licenseExpiry) continue;
    const d = daysUntil(m.licenseExpiry);
    if (d !== null && d <= withinDays) {
      results.push({member: m, daysLeft: d});
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function getExpiringInsurance(
  members: AdaMember[],
  withinDays = 30
): {member: AdaMember; daysLeft: number}[] {
  const results: {member: AdaMember; daysLeft: number}[] = [];
  for (const m of members) {
    if (m.deletedAt || m.status !== 'Active' || !m.insuranceExpiry) continue;
    const d = daysUntil(m.insuranceExpiry);
    if (d !== null && d <= withinDays) {
      results.push({member: m, daysLeft: d});
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function getExpiringBolo(
  members: AdaMember[],
  withinDays = 30
): {member: AdaMember; daysLeft: number}[] {
  const results: {member: AdaMember; daysLeft: number}[] = [];
  for (const m of members) {
    if (m.deletedAt || m.status !== 'Active' || !m.boloExpiry) continue;
    const d = daysUntil(m.boloExpiry);
    if (d !== null && d <= withinDays) {
      results.push({member: m, daysLeft: d});
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function getExpiringMedical(
  members: AdaMember[],
  withinDays = 30
): {member: AdaMember; daysLeft: number}[] {
  const results: {member: AdaMember; daysLeft: number}[] = [];
  for (const m of members) {
    if (m.deletedAt || m.status !== 'Active' || !m.medicalExpiry) continue;
    const d = daysUntil(m.medicalExpiry);
    if (d !== null && d <= withinDays) {
      results.push({member: m, daysLeft: d});
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function getExpiringHighwayClearance(
  members: AdaMember[],
  withinDays = 30
): {member: AdaMember; daysLeft: number}[] {
  const results: {member: AdaMember; daysLeft: number}[] = [];
  for (const m of members) {
    if (m.deletedAt || m.status !== 'Active' || !m.highwayClearanceExpiry) continue;
    const d = daysUntil(m.highwayClearanceExpiry);
    if (d !== null && d <= withinDays) {
      results.push({member: m, daysLeft: d});
    }
  }
  return results.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function buildOverdueReminderText(
  row: OverdueAccountRow,
  settings: AdaSettings,
  lang: LanguageCode
): string {
  const assoc = settings.associationName;
  const totalStr = formatCurrency(row.totalDue, settings.currency);
  const baseStr = formatCurrency(row.monthlyDues, settings.currency);
  const lateStr = formatCurrency(row.lateCharges, settings.currency);
  const plateStr = row.member.vehiclePlate || '—';
  const dueStr = formatDate(row.dueDate);

  switch (lang) {
    case 'am':
      return `ሰላም ${row.member.fullName} (${row.member.memberId} / ሰሌዳ ${plateStr})፡ የ${assoc} ወርሃዊ መዋጮ (${dueStr}) በ${row.daysLate} ቀናት ዘግይቷል። መደበኛ: ${baseStr} + የዘገየ ቅጣት: ${lateStr} = ጠቅላላ ${totalStr}። እባክዎ በአፋጣኝ ይክፈሉ።`;
    case 'om':
      return `Akkam ${row.member.fullName} (${row.member.memberId} / Gabatee ${plateStr}): Kaffaltiin ji'aa ${assoc} (${dueStr}) guyyaa ${row.daysLate} dabarsee jira. Idilee: ${baseStr} + adabbii: ${lateStr} = Waliigala ${totalStr}. Maaloo dafaa kaffalaa.`;
    case 'ti':
      return `ሰላም ${row.member.fullName} (${row.member.memberId} / ሰሌዳ ${plateStr})፡ ወርሓዊ ክፍሊት ${assoc} (${dueStr}) ብ${row.daysLate} መዓልታት ደንጒዩ። ስሩዕ: ${baseStr} + መቕጻዕቲ: ${lateStr} = ጠቕላላ ${totalStr}። በጃኹም ብቕልጡፍ ክፈሉ።`;
    case 'so':
      return `Salaan ${row.member.fullName} (${row.member.memberId} / Taargo ${plateStr}): Qaaraanka bisha ee ${assoc} (${dueStr}) waxa uu dib u dhacay ${row.daysLate} maalmood. Asal: ${baseStr} + ganaax: ${lateStr} = Wadarta ${totalStr}. Fadlan si degdeg ah u bixi.`;
    case 'aa':
      return `Salaam ${row.member.fullName} (${row.member.memberId} / Targa ${plateStr}): ${assoc} alsak mekla (${dueStr}) ${row.daysLate} ayro raagte. Madqa: ${baseStr} + digala: ${lateStr} = Inkih ${totalStr}. Sissikuk mekla aba.`;
    default:
      return `Hello ${row.member.fullName} (${row.member.memberId}, Plate ${plateStr}): Your ${assoc} monthly dues (due ${dueStr}) are ${row.daysLate} days overdue. Base: ${baseStr} + Late charges: ${lateStr} = Total due: ${totalStr}. Please settle via Cash, Telebirr, or Bank transfer.`;
  }
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  income: number;
  monthlyDues: number;
  expenses: number;
}

export function buildMonthlySeries(
  payments: AdaPayment[],
  expenses: AdaExpense[],
  monthsBack = 6,
  lang: LanguageCode = 'en'
): MonthlyTrendPoint[] {
  const now = new Date();
  const points: MonthlyTrendPoint[] = [];

  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const monthKey = `${y}-${m}`;
    const shortYear = String(y).slice(-2);
    const label = `${formatGregorianMonth(monthKey, false, lang, true)} ${shortYear}`;

    const approvedInMonth = payments.filter(
      (p) => p.status === 'Approved' && p.date.startsWith(monthKey)
    );
    const income = approvedInMonth.reduce((sum, p) => sum + p.amount, 0);
    const monthlyDues = approvedInMonth
      .filter(
        (p) => p.categoryId === 'cat_in_monthly' || p.categoryName.toLowerCase() === 'monthly dues'
      )
      .reduce((sum, p) => sum + p.amount, 0);

    const monthExpenses = expenses
      .filter((e) => e.date.startsWith(monthKey))
      .reduce((sum, e) => sum + e.amount, 0);

    points.push({monthKey, label, income, monthlyDues, expenses: monthExpenses});
  }

  return points;
}

export function buildBarcodeBars(value: string): {x: number; width: number}[] {
  const bars: {x: number; width: number}[] = [];
  let cursor = 2;
  const seed = value || 'ADA-0000';
  bars.push({x: cursor, width: 2});
  cursor += 4;
  bars.push({x: cursor, width: 1});
  cursor += 3;

  for (let i = 0; i < seed.length; i++) {
    const code = seed.charCodeAt(i);
    const w1 = (code % 3) + 1;
    const g1 = ((code >> 2) % 2) + 1;
    const w2 = ((code >> 4) % 2) + 1;
    bars.push({x: cursor, width: w1});
    cursor += w1 + g1;
    bars.push({x: cursor, width: w2});
    cursor += w2 + 2;
  }

  bars.push({x: cursor, width: 1});
  cursor += 3;
  bars.push({x: cursor, width: 2});
  return bars;
}

export type MonthDuesCellStatus = 'not-joined' | 'paid' | 'pending' | 'overdue' | 'upcoming';

export interface MemberCoveredMonthsResult {
  approvedGc: Set<string>;
  approvedEc: Set<string>;
  pendingGc: Set<string>;
  pendingEc: Set<string>;
}

export function getMemberCoveredMonths(
  memberId: string,
  payments: AdaPayment[]
): MemberCoveredMonthsResult {
  const approvedGc = new Set<string>();
  const approvedEc = new Set<string>();
  const pendingGc = new Set<string>();
  const pendingEc = new Set<string>();

  for (const p of payments) {
    if (
      p.memberId !== memberId ||
      p.status === 'Rejected' ||
      !isMonthlyDuesCategory(p.categoryId, p.categoryName)
    ) {
      continue;
    }

    const targetGc = p.status === 'Approved' ? approvedGc : pendingGc;
    const targetEc = p.status === 'Approved' ? approvedEc : pendingEc;

    const hasExplicitGc = Array.isArray(p.coveredMonths) && p.coveredMonths.length > 0;
    const hasExplicitEc = Array.isArray(p.coveredMonthsEc) && p.coveredMonthsEc.length > 0;

    if (hasExplicitGc || hasExplicitEc) {
      p.coveredMonths?.forEach((m) => {
        targetGc.add(m);
        const ec = toEthiopianMonthKey(m);
        if (ec) targetEc.add(ec);
      });
      p.coveredMonthsEc?.forEach((mEc) => {
        targetEc.add(mEc);
        const gc = ethiopianMonthToGregorianMonthKey(mEc);
        if (gc) targetGc.add(gc);
      });
    } else if (p.date && p.date.length >= 7) {
      const gKey = p.date.slice(0, 7);
      targetGc.add(gKey);
      const eKey = toEthiopianMonthKey(gKey);
      if (eKey) targetEc.add(eKey);
    }
  }

  return {approvedGc, approvedEc, pendingGc, pendingEc};
}

export interface MemberDuesYearRow {
  member: AdaMember;
  cells: {
    monthKey: string; // YYYY-MM in active calendar
    gcKey: string;
    ecKey: string;
    status: MonthDuesCellStatus;
  }[];
  paidInYearCount: number;
  owedInYearKeysGc: string[];
  allUnpaidSinceJoinGc: string[];
  arrearsAmount: number;
}

export function buildDuesMatrixForYear(
  members: AdaMember[],
  payments: AdaPayment[],
  settings: AdaSettings,
  year: number,
  calendar: 'ethiopian' | 'gregorian'
): MemberDuesYearRow[] {
  const activeMembers = members.filter((m) => !m.deletedAt && m.status === 'Active');
  const currentGcMonth = currentMonthIso();
  const currentEcMonth = currentEthiopianMonthKey() || toEthiopianMonthKey(currentGcMonth);
  const nowDay = new Date().getDate();
  const dueDay = Math.max(1, Math.min(28, settings.monthlyDueDay));

  return activeMembers.map((member) => {
    const covered = getMemberCoveredMonths(member.id, payments);
    const joinGc = (member.joinDate || currentGcMonth).slice(0, 7);
    const joinEc = toEthiopianMonthKey(joinGc) || currentEcMonth;

    const cells: MemberDuesYearRow['cells'] = [];
    let paidInYearCount = 0;
    const owedInYearKeysGc: string[] = [];

    for (let m = 1; m <= 12; m++) {
      const mStr = String(m).padStart(2, '0');
      const key = `${year}-${mStr}`;
      const gcKey = calendar === 'gregorian' ? key : ethiopianMonthToGregorianMonthKey(key);
      const ecKey = calendar === 'ethiopian' ? key : toEthiopianMonthKey(key);

      const isPaid =
        calendar === 'gregorian'
          ? covered.approvedGc.has(key)
          : covered.approvedEc.has(key);
      const isPending =
        !isPaid &&
        (calendar === 'gregorian'
          ? covered.pendingGc.has(key)
          : covered.pendingEc.has(key));

      const minJoin = calendar === 'gregorian' ? joinGc : joinEc;
      const curKey = calendar === 'gregorian' ? currentGcMonth : currentEcMonth;

      let status: MonthDuesCellStatus;
      if (isPaid) {
        status = 'paid';
        paidInYearCount++;
      } else if (isPending) {
        status = 'pending';
      } else if (minJoin && key < minJoin) {
        status = 'not-joined';
      } else if (key < curKey) {
        status = 'overdue';
        if (gcKey) owedInYearKeysGc.push(gcKey);
      } else if (key === curKey) {
        if (calendar === 'gregorian' ? nowDay > dueDay : true) {
          status = nowDay > dueDay || calendar === 'ethiopian' ? 'overdue' : 'upcoming';
          if (status === 'overdue' && gcKey) owedInYearKeysGc.push(gcKey);
        } else {
          status = 'upcoming';
        }
      } else {
        status = 'upcoming';
      }

      cells.push({monthKey: key, gcKey, ecKey, status});
    }

    // Calculate all unpaid months from joinDate up to current month (capped at 36 months back for safety)
    const allUnpaidSinceJoinGc: string[] = [];
    if (joinGc && /^\d{4}-\d{2}$/.test(joinGc)) {
      const [jy, jm] = joinGc.split('-').map(Number);
      const [cy, cm] = currentGcMonth.split('-').map(Number);
      const startTotal = jy * 12 + (jm - 1);
      const endTotal = cy * 12 + (cm - 1);
      const effectiveStart = Math.max(startTotal, endTotal - 35);
      for (let idx = effectiveStart; idx <= endTotal; idx++) {
        const y = Math.floor(idx / 12);
        const mo = (idx % 12) + 1;
        const gKey = `${y}-${String(mo).padStart(2, '0')}`;
        const isCurrent = gKey === currentGcMonth;
        if (isCurrent && nowDay <= dueDay) continue;
        if (!covered.approvedGc.has(gKey) && !covered.pendingGc.has(gKey)) {
          allUnpaidSinceJoinGc.push(gKey);
        }
      }
    }

    return {
      member,
      cells,
      paidInYearCount,
      owedInYearKeysGc,
      allUnpaidSinceJoinGc,
      arrearsAmount: allUnpaidSinceJoinGc.length * settings.monthlyDueAmount,
    };
  });
}

export type ComplianceDocKind =
  | 'Insurance'
  | 'Bolo'
  | 'Licence'
  | 'Medical'
  | 'Highway Clearance';

const DOC_KIND_NAMES: Record<LanguageCode, Record<ComplianceDocKind, string>> = {
  en: {
    Insurance: 'Insurance',
    Bolo: 'Bolo Inspection',
    Licence: 'Driver Licence',
    Medical: 'Medical Fitness',
    'Highway Clearance': 'Highway Clearance',
  },
  am: {
    Insurance: 'የኢንሹራንስ ፖሊሲ',
    Bolo: 'የቦሎ ምርመራ',
    Licence: 'መንጃ ፈቃድ',
    Medical: 'የጤና ብቃት ማረጋገጫ',
    'Highway Clearance': 'የመንገድ ክሊራንስ',
  },
  om: {
    Insurance: 'Inshuraansii',
    Bolo: 'Bolo',
    Licence: 'Hayyama Konkolaachisaa',
    Medical: 'Qorannoo Fayyaa',
    'Highway Clearance': 'Hayyama Daandii',
  },
  ti: {
    Insurance: 'ኢንሹራንስ',
    Bolo: 'ቦሎ',
    Licence: 'ፍቓድ መዘወሪ',
    Medical: 'ናይ ጥዕና ብቕዓት',
    'Highway Clearance': 'ናይ መንገዲ ክሊራንስ',
  },
  so: {
    Insurance: 'Caymis',
    Bolo: 'Bolo',
    Licence: 'Shatiga Darawalnimada',
    Medical: 'Caafimaadka',
    'Highway Clearance': 'Oggolaanshaha Waddada',
  },
  aa: {
    Insurance: 'Inshuraans',
    Bolo: 'Bolo',
    Licence: 'Izin',
    Medical: 'Qaafiyat',
    'Highway Clearance': 'Gita Izin',
  },
};

export function buildExpiryReminderText(
  member: AdaMember,
  docKind: ComplianceDocKind,
  expiryIso: string,
  daysLeft: number,
  settings: AdaSettings,
  lang: LanguageCode
): string {
  const assoc = settings.associationName;
  const plate = member.vehiclePlate || '—';
  const expStr = formatDate(expiryIso);
  const absDays = Math.abs(daysLeft);
  const localizedDoc = DOC_KIND_NAMES[lang]?.[docKind] ?? docKind;

  if (lang === 'am') {
    const statusText =
      daysLeft < 0 ? `ከ${absDays} ቀናት በፊት አልፎበታል` : `በ${daysLeft} ቀናት ውስጥ ያበቃል`;
    return `ሰላም ${member.fullName} (${member.memberId} / ሰሌዳ ${plate})፡ የ${assoc} አባል ${localizedDoc} ማስረጃ (${expStr}) ${statusText}። እባክዎ ሳይዘገይ ያድሱ።`;
  }
  if (lang === 'om') {
    const statusText =
      daysLeft < 0 ? `guyyaa ${absDays} dura yeroon isaa darbeera` : `guyyaa ${daysLeft} keessatti xumurama`;
    return `Akkam ${member.fullName} (${member.memberId} / Gabatee ${plate}): Sanadni ${localizedDoc} (${expStr}) kan ${assoc} ${statusText}. Maaloo dafaa haaromsaa.`;
  }
  if (lang === 'ti') {
    const statusText =
      daysLeft < 0 ? `ቅድሚ ${absDays} መዓልታት ግዜኡ ሓሊፉ` : `ኣብ ውሽጢ ${daysLeft} መዓልታት የብቅዕ`;
    return `ሰላም ${member.fullName} (${member.memberId} / ሰሌዳ ${plate})፡ ሰነድ ${localizedDoc} (${expStr}) ናይ ${assoc} ${statusText}። በጃኹም ኣሐድሱ።`;
  }
  if (lang === 'so') {
    const statusText =
      daysLeft < 0 ? `wuu dhacay ${absDays} maalmood kahor` : `wuxuu dhacayaa ${daysLeft} maalmood gudahood`;
    return `Salaan ${member.fullName} (${member.memberId} / Taargo ${plate}): Dukumeentiga ${localizedDoc} (${expStr}) ee ${assoc} ${statusText}. Fadlan cusbooneysii.`;
  }
  if (lang === 'aa') {
    const statusText =
      daysLeft < 0 ? `${absDays} ayro naharal tamoorre` : `${daysLeft} ayro addat tamoorre`;
    return `Salaam ${member.fullName} (${member.memberId} / Targa ${plate}): ${assoc} ${localizedDoc} warkat (${expStr}) ${statusText}. Cusubsisiyya aba.`;
  }

  const engStatus =
    daysLeft < 0
      ? `EXPIRED ${absDays} day(s) ago (${expStr})`
      : `expiring in ${daysLeft} day(s) (${expStr})`;
  return `Hello ${member.fullName} (${member.memberId}, Plate ${plate}): Your ${localizedDoc} compliance document on file with ${assoc} is ${engStatus}. Please renew and submit the updated copy to the office.`;
}

export function buildMultiMonthArrearsReminderText(
  member: AdaMember,
  unpaidGcKeys: string[],
  totalAmount: number,
  settings: AdaSettings,
  lang: LanguageCode,
  calendar: 'ethiopian' | 'gregorian'
): string {
  const ecKeys = unpaidGcKeys
    .map((g) => toEthiopianMonthKey(g))
    .filter((k): k is string => Boolean(k));
  const monthsStr =
    calendar === 'ethiopian' && ecKeys.length > 0
      ? formatMonthKeyList(ecKeys, 'ethiopian', lang)
      : formatMonthKeyList(unpaidGcKeys, 'gregorian', lang);
  const amtStr = formatCurrency(totalAmount, settings.currency);
  const plate = member.vehiclePlate || '—';

  if (lang === 'am') {
    return `ሰላም ${member.fullName} (${member.memberId} / ሰሌዳ ${plate})፡ በ${settings.associationName} ያልተከፈሉ የ${unpaidGcKeys.length} ወራት መዋጮዎች (${monthsStr}) ጠቅላላ ${amtStr} ይፈለግብዎታል። እባክዎ በአፋጣኝ ይክፈሉ።`;
  }
  if (lang === 'om') {
    return `Akkam ${member.fullName} (${member.memberId} / Gabatee ${plate}): Kaffaltiin ji'oota ${unpaidGcKeys.length} (${monthsStr}) kan ${settings.associationName} waliigala ${amtStr} isin irra jira. Maaloo kaffalaa.`;
  }
  if (lang === 'ti') {
    return `ሰላም ${member.fullName} (${member.memberId} / ሰሌዳ ${plate})፡ ኣብ ${settings.associationName} ዘይተኸፈለ ናይ ${unpaidGcKeys.length} ኣዋርሕ ክፍሊት (${monthsStr}) ጠቕላላ ${amtStr} ኣለኩም። በጃኹም ክፈሉ።`;
  }
  if (lang === 'so') {
    return `Salaan ${member.fullName} (${member.memberId} / Taargo ${plate}): Waxaad ku leedahay ${unpaidGcKeys.length} bilood oo qaaraan ah (${monthsStr}) oo wadartoodu tahay ${amtStr} ururka ${settings.associationName}. Fadlan degdeg u bixi.`;
  }
  if (lang === 'aa') {
    return `Salaam ${member.fullName} (${member.memberId} / Targa ${plate}): ${settings.associationName} addat ${unpaidGcKeys.length} alsah mekla (${monthsStr}) inkih ${amtStr} kol tan. Sissikuk mekla aba.`;
  }
  return `Hello ${member.fullName} (${member.memberId}, Plate ${plate}): You have ${unpaidGcKeys.length} unpaid monthly dues (${monthsStr}) totaling ${amtStr} with ${settings.associationName}. Please settle at the office or via Telebirr / Bank transfer.`;
}

export function normalizePhoneForWhatsApp(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits.slice(1);
  if (digits.startsWith('09') || digits.startsWith('07')) return `251${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  const normalized = normalizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildSmsUrl(phone: string | undefined, message: string): string {
  const cleanPhone = (phone || '').replace(/[^\d+]/g, '');
  const encoded = encodeURIComponent(message);
  return cleanPhone ? `sms:${cleanPhone}?body=${encoded}` : `sms:?body=${encoded}`;
}

export function buildTelegramShareUrl(message: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(message)}`;
}

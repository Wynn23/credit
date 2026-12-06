export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(isoDate: string): Date {
  const parts = isoDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return new Date();
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function formatLocalDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addMonthsClamped(baseIsoDate: string, monthsToAdd: number, targetDay?: number): string {
  const base = parseLocalDate(baseIsoDate);
  const desiredDay = targetDay ?? base.getDate();
  const targetYear = base.getFullYear();
  const targetMonth = base.getMonth() + monthsToAdd;
  const firstOfTarget = new Date(targetYear, targetMonth, 1);
  const lastDayOfTargetMonth = new Date(
    firstOfTarget.getFullYear(),
    firstOfTarget.getMonth() + 1,
    0,
  ).getDate();
  const finalDay = Math.min(Math.max(1, desiredDay), lastDayOfTargetMonth);
  return formatLocalDateISO(
    new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth(), finalDay),
  );
}

export function diffDaysISO(targetIso: string, fromIso: string = getTodayISO()): number {
  const target = parseLocalDate(targetIso);
  const from = parseLocalDate(fromIso);
  const msPerDay = 86_400_000;
  return Math.round((target.getTime() - from.getTime()) / msPerDay);
}

const MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatDateID(isoDate: string | null | undefined): string {
  if (!isoDate) return '-';
  const d = parseLocalDate(isoDate);
  return `${d.getDate()} ${MONTH_NAMES_ID[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatMonthYearID(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  if (!y || !m) return yyyyMm;
  return `${MONTH_NAMES_ID[m - 1]} ${String(y).slice(-2)}`;
}

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat('id-ID').format(Math.abs(rounded));
  return rounded < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${(abs / 1_000).toFixed(0)}rb`;
  }
  return formatRupiah(amount);
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function parseNumericInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

export function formatInputThousands(value: number | string): string {
  const num = typeof value === 'number' ? Math.round(value) : parseNumericInput(value);
  if (!num) return '';
  return new Intl.NumberFormat('id-ID').format(num);
}

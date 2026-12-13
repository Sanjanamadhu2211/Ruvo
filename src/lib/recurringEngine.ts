import type { RecurringFrequency, RecurringTransaction } from '../storage/types';

/**
 * Calculates the next due date `intervalCount` frequency units after the current
 * due date, with month-end day pinning and leap-year clamping.
 */
export function calculateNextDueDate(
  currentDueDate: string,
  frequency: RecurringFrequency,
  intervalCount = 1
): string {
  const parts = currentDueDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) {
    throw new Error(`Invalid date format for nextDueDate: ${currentDueDate}`);
  }

  const [year, month, day] = parts; // month is 1-indexed

  if (frequency === 'daily' || frequency === 'weekly') {
    const d = new Date(Date.UTC(year, month - 1, day));
    d.setUTCDate(d.getUTCDate() + intervalCount * (frequency === 'weekly' ? 7 : 1));
    return d.toISOString().split('T')[0];
  }

  if (frequency === 'monthly' || frequency === 'yearly') {
    const monthIndex = year * 12 + (month - 1) + intervalCount * (frequency === 'yearly' ? 12 : 1);
    const nextYear = Math.floor(monthIndex / 12);
    const nextMonth = (monthIndex % 12) + 1;

    // Day 0 of the following month is the last day of nextMonth (1-indexed).
    const daysInTargetMonth = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
    const clampedDay = Math.min(day, daysInTargetMonth);

    const pad = (n: number) => String(n).padStart(2, '0');
    return `${nextYear}-${pad(nextMonth)}-${pad(clampedDay)}`;
  }

  throw new Error(`Unsupported recurring frequency: ${frequency}`);
}

/**
 * Filters active recurring transactions that are due on or before asOfDate.
 */
export function findDueRecurringTransactions(
  schedules: RecurringTransaction[],
  asOfDate: string
): RecurringTransaction[] {
  return schedules.filter((s) => s.isActive && s.nextDueDate <= asOfDate);
}

/**
 * Human-readable display label for frequency.
 */
export function formatFrequency(freq: RecurringFrequency): string {
  switch (freq) {
    case 'daily':
      return 'Daily';
    case 'weekly':
      return 'Weekly';
    case 'monthly':
      return 'Monthly';
    case 'yearly':
      return 'Yearly';
    default:
      return freq;
  }
}

const UNIT_NOUNS: Record<RecurringFrequency, string> = {
  daily: 'day',
  weekly: 'week',
  monthly: 'month',
  yearly: 'year',
};

/**
 * Label for a schedule's cadence, e.g. "Monthly" or "Every 3 months".
 */
export function formatRecurrence(freq: RecurringFrequency, intervalCount: number): string {
  if (intervalCount === 1) return formatFrequency(freq);
  return `Every ${intervalCount} ${UNIT_NOUNS[freq]}s`;
}

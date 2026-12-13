import { parseAmountToMinorUnits } from './money';
import { isValidCalendarDate, MAX_RECURRING_INTERVAL_COUNT } from '../storage/validation';
import type { NewRecurringInput, RecurringFrequency, TransactionType } from '../storage/types';

export type RecurringFormValues = {
  type: TransactionType;
  amount: string;
  categoryId: number | null;
  frequency: RecurringFrequency;
  intervalCount: string;
  nextDueDate: string;
  description: string;
};

export type RecurringFormValidation =
  | { ok: true; input: NewRecurringInput }
  | { ok: false; field: 'amount' | 'category' | 'description' | 'intervalCount' | 'nextDueDate'; message: string };

function parseIntervalCount(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value >= 1 && value <= MAX_RECURRING_INTERVAL_COUNT ? value : null;
}

export function validateRecurringForm(values: RecurringFormValues): RecurringFormValidation {
  const parsed = parseAmountToMinorUnits(values.amount);
  if (!parsed.ok) return { ok: false, field: 'amount', message: parsed.error };

  if (values.categoryId === null) return { ok: false, field: 'category', message: 'Choose a category.' };

  const description = values.description.trim();
  if (!description) return { ok: false, field: 'description', message: 'Enter a description.' };

  const intervalCount = parseIntervalCount(values.intervalCount);
  if (intervalCount === null) {
    return { ok: false, field: 'intervalCount', message: `Repeat every must be a whole number from 1 to ${MAX_RECURRING_INTERVAL_COUNT}.` };
  }

  if (!isValidCalendarDate(values.nextDueDate)) {
    return { ok: false, field: 'nextDueDate', message: 'Enter a valid due date (YYYY-MM-DD).' };
  }

  return {
    ok: true,
    input: {
      amountMinor: parsed.amountMinor,
      type: values.type,
      categoryId: values.categoryId,
      description,
      frequency: values.frequency,
      intervalCount,
      nextDueDate: values.nextDueDate,
      isActive: true,
    },
  };
}

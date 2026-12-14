import { parseAmountToMinorUnits } from './money';
import { isValidCalendarDate, MAX_KIND_LABEL_LENGTH } from '../storage/validation';
import type { Account, AccountKind, NewAccountInput } from '../storage/types';

export const ACCOUNT_KINDS: readonly AccountKind[] = ['liquid', 'investment', 'credit', 'cash', 'reserve'];

/** `kindLabel` is null for a built-in type; otherwise it is the custom name, possibly blank while typing. */
export type AccountFormValues = { name: string; institution: string; kind: AccountKind; kindLabel: string | null; openingBalance: string; openingDate: string; creditLimit: string; dueDate: string; subtitle: string; autoDebit: boolean };

export function customKindLabels(accounts: readonly Pick<Account, 'kindLabel'>[]): string[] {
  return [...new Set(accounts.flatMap((a) => (a.kindLabel ? [a.kindLabel] : [])))];
}

export function validateKindLabel(raw: string, existingLabels: readonly string[]): string {
  const label = raw.trim();
  if (!label) throw new Error('Enter a name for the account type.');
  if (label.length > MAX_KIND_LABEL_LENGTH) throw new Error(`Account type name must be ${MAX_KIND_LABEL_LENGTH} characters or fewer.`);
  const key = label.toLowerCase();
  if ((ACCOUNT_KINDS as readonly string[]).includes(key)) throw new Error('That name is already a built-in account type.');
  if (existingLabels.some((existing) => existing.toLowerCase() === key)) throw new Error('That account type already exists. Pick it from the list.');
  return label;
}

function amount(raw: string, signed = false): number {
  const text = raw.trim();
  const negative = signed && text.startsWith('-');
  const unsigned = negative ? text.slice(1) : text;
  if (/^0+(?:\.0{1,2})?$/.test(unsigned)) return 0;
  const parsed = parseAmountToMinorUnits(unsigned);
  if (!parsed.ok) throw new Error(parsed.error);
  return negative ? -parsed.amountMinor : parsed.amountMinor;
}

/** Retyping the saved name with other case or spacing is still that name, so it keeps the saved spelling. */
export function keepSavedKindLabel(typed: string, savedKindLabel: string | null): string | null {
  return savedKindLabel !== null && savedKindLabel.toLowerCase() === typed.trim().toLowerCase() ? savedKindLabel : null;
}

/** A custom name already saved on this account is not checked again, so editing other fields never trips the duplicate check. */
export function accountFormInput(form: AccountFormValues, existingLabels: readonly string[], savedKindLabel: string | null): NewAccountInput {
  if (!form.name.trim()) throw new Error('Account name is required.');
  if (!isValidCalendarDate(form.openingDate)) throw new Error('Enter a valid opening date (YYYY-MM-DD).');
  if (form.dueDate && !isValidCalendarDate(form.dueDate)) throw new Error('Enter a valid due date (YYYY-MM-DD).');
  const kindLabel = form.kindLabel === null ? null : keepSavedKindLabel(form.kindLabel, savedKindLabel) ?? validateKindLabel(form.kindLabel, existingLabels);
  return { name: form.name.trim(), institution: form.institution.trim(), kind: form.kind, kindLabel,
    openingBalanceMinor: amount(form.openingBalance, true), openingDate: form.openingDate,
    creditLimitMinor: form.creditLimit.trim() ? amount(form.creditLimit) : null,
    dueDate: form.dueDate || null,
    subtitle: form.subtitle.trim() || null, autoDebit: form.autoDebit };
}

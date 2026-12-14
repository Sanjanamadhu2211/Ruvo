import type { Category, MinorUnits, Transaction, TransactionType } from '../storage';
import { formatMinorUnits } from './money';

export interface MonthScope {
  year: number;
  month: number; // 1-12
  label: string;
  dateFrom: string;
  dateTo: string;
}

export interface CategorySpendingBreakdown {
  categoryId: number;
  name: string;
  type: TransactionType;
  amountMinor: MinorUnits;
  percentage: number;
}

export interface MonthlyTrendDataPoint {
  year: number;
  month: number;
  label: string;
  incomeMinor: MinorUnits;
  expenseMinor: MinorUnits;
  netMinor: MinorUnits;
}

export interface MonthAnalytics {
  scope: MonthScope;
  totalIncomeMinor: MinorUnits;
  totalExpenseMinor: MinorUnits;
  netBalanceMinor: MinorUnits;
  dailyAverageExpenseMinor: MinorUnits;
  categoryBreakdown: CategorySpendingBreakdown[];
  topExpenseCategory: CategorySpendingBreakdown | null;
  /** Percentage of income saved; negative on a deficit, null when income is zero. */
  savingsRate: number | null;
  transactionCount: number;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_SHORT_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export interface MonthBucket {
  transactionCount: number;
  incomeMinor: number;
  expenseMinor: number;
  expenseByCategory: Map<number, number>;
}

/** Totals keyed by `YYYY-MM`, built once per transaction list. */
export type MonthIndex = Map<string, MonthBucket>;

const EMPTY_BUCKET: MonthBucket = {
  transactionCount: 0,
  incomeMinor: 0,
  expenseMinor: 0,
  expenseByCategory: new Map(),
};

export function getMonthScope(date: Date = new Date()): MonthScope {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const daysInMonth = new Date(year, month, 0).getDate();
  const monthPadded = String(month).padStart(2, '0');
  const label = `${MONTH_NAMES[month - 1]} ${year}`;

  return {
    year,
    month,
    label,
    dateFrom: `${year}-${monthPadded}-01`,
    dateTo: `${year}-${monthPadded}-${String(daysInMonth).padStart(2, '0')}`,
  };
}

export function shiftMonth(scope: MonthScope, offsetMonths: number): MonthScope {
  const shiftedDate = new Date(scope.year, scope.month - 1 + offsetMonths, 1);
  return getMonthScope(shiftedDate);
}

export function isCurrentMonth(scope: MonthScope, now: Date = new Date()): boolean {
  return scope.year === now.getFullYear() && scope.month === now.getMonth() + 1;
}

export function hasTrendData(trends: MonthlyTrendDataPoint[]): boolean {
  return trends.some((point) => point.incomeMinor > 0 || point.expenseMinor > 0);
}

export function hasCategoryData(breakdown: CategorySpendingBreakdown[]): boolean {
  return breakdown.some((item) => item.amountMinor > 0);
}

export function formatNetCashFlow(netMinor: MinorUnits): string {
  const sign = netMinor > 0 ? '+' : netMinor < 0 ? '−' : '';
  return `${sign}${formatMinorUnits(Math.abs(netMinor))}`;
}

export function indexTransactionsByMonth(transactions: Transaction[]): MonthIndex {
  const index: MonthIndex = new Map();
  for (const tx of transactions) {
    const key = tx.date.slice(0, 7);
    let bucket = index.get(key);
    if (!bucket) {
      bucket = { transactionCount: 0, incomeMinor: 0, expenseMinor: 0, expenseByCategory: new Map() };
      index.set(key, bucket);
    }
    bucket.transactionCount += 1;
    if (tx.type === 'income') {
      bucket.incomeMinor += tx.amountMinor;
    } else if (tx.type === 'expense') {
      bucket.expenseMinor += tx.amountMinor;
      const current = bucket.expenseByCategory.get(tx.categoryId) ?? 0;
      bucket.expenseByCategory.set(tx.categoryId, current + tx.amountMinor);
    }
  }
  return index;
}

export function calculateMonthAnalytics(
  index: MonthIndex,
  categoryMap: ReadonlyMap<number, Category>,
  scope: MonthScope,
  now: Date = new Date()
): MonthAnalytics {
  const bucket = index.get(scope.dateFrom.slice(0, 7)) ?? EMPTY_BUCKET;
  const totalIncomeMinor = bucket.incomeMinor;
  const totalExpenseMinor = bucket.expenseMinor;

  const netBalanceMinor = totalIncomeMinor - totalExpenseMinor;
  const daysInMonth = parseInt(scope.dateTo.split('-')[2], 10);
  const divisorDays = isCurrentMonth(scope, now) ? Math.max(1, now.getDate()) : daysInMonth;
  const dailyAverageExpenseMinor =
    totalExpenseMinor > 0 ? Math.round(totalExpenseMinor / divisorDays) : 0;

  const categoryBreakdown: CategorySpendingBreakdown[] = [];
  for (const [categoryId, amountMinor] of bucket.expenseByCategory) {
    const cat = categoryMap.get(categoryId);
    const percentage =
      totalExpenseMinor > 0 ? Math.round((amountMinor / totalExpenseMinor) * 100) : 0;
    categoryBreakdown.push({
      categoryId,
      name: cat?.name ?? 'Other',
      type: 'expense',
      amountMinor,
      percentage,
    });
  }

  // Sort largest expense category first
  categoryBreakdown.sort((a, b) => b.amountMinor - a.amountMinor);

  const topExpenseCategory = categoryBreakdown.length > 0 ? categoryBreakdown[0] : null;

  const savingsRate =
    totalIncomeMinor > 0
      ? Math.round(((totalIncomeMinor - totalExpenseMinor) / totalIncomeMinor) * 100)
      : null;

  return {
    scope,
    totalIncomeMinor,
    totalExpenseMinor,
    netBalanceMinor,
    dailyAverageExpenseMinor,
    categoryBreakdown,
    topExpenseCategory,
    savingsRate,
    transactionCount: bucket.transactionCount,
  };
}

export function calculateMultiMonthTrends(
  index: MonthIndex,
  monthsCount: number = 6,
  referenceDate: Date = new Date()
): MonthlyTrendDataPoint[] {
  const result: MonthlyTrendDataPoint[] = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    const bucket = index.get(monthKey) ?? EMPTY_BUCKET;
    const incomeMinor = bucket.incomeMinor;
    const expenseMinor = bucket.expenseMinor;

    result.push({
      year,
      month,
      label: MONTH_SHORT_NAMES[month - 1],
      incomeMinor,
      expenseMinor,
      netMinor: incomeMinor - expenseMinor,
    });
  }

  return result;
}

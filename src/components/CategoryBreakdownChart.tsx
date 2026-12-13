import { StyleSheet, Text, View } from 'react-native';

import type { CategorySpendingBreakdown } from '../lib/analytics';
import { formatMinorUnits } from '../lib/money';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

export function getBreakdownPalette(
  colors: ThemeColors,
  isDark: boolean
): string[] {
  const extras = isDark
    ? ['#A89CC8', '#68A8C4', '#D99166', '#9E9EA8']
    : ['#5C5470', '#2E6278', '#9A5430', '#5E5E5A'];
  return [
    colors.primary,
    colors.income,
    colors.warning,
    colors.expense,
    ...extras,
  ];
}

export interface CategoryBreakdownChartProps {
  breakdown: CategorySpendingBreakdown[];
  totalExpenseMinor: number;
}

export function formatCategoryAccessibilityLabel(
  item: CategorySpendingBreakdown
): string {
  return `${item.name}: ${item.percentage} percent of expenses, ${formatMinorUnits(
    item.amountMinor
  )}`;
}

export function formatBreakdownSummaryLabel(
  breakdown: CategorySpendingBreakdown[]
): string {
  return `Spending distribution across ${breakdown.length} categories. Exact amounts are listed below.`;
}

export default function CategoryBreakdownChart({
  breakdown,
  totalExpenseMinor,
}: CategoryBreakdownChartProps) {
  const styles = useThemedStyles(createStyles);
  const { colors, isDark } = useTheme();
  const palette = getBreakdownPalette(colors, Boolean(isDark));

  if (breakdown.length === 0 || totalExpenseMinor === 0) {
    return (
      <View
        style={styles.emptyContainer}
        accessible
        accessibilityRole="text"
        accessibilityLabel="No expenses recorded for this period"
      >
        <Text style={styles.emptyText}>No expenses recorded for this month</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View
        style={styles.segmentedBar}
        accessible
        accessibilityRole="image"
        accessibilityLabel={formatBreakdownSummaryLabel(breakdown)}
      >
        {breakdown.map((item, index) => {
          const color = palette[index % palette.length];
          const flex = Math.max(item.percentage, 2);
          return (
            <View
              key={item.categoryId}
              style={[styles.segment, { backgroundColor: color, flex }]}
            />
          );
        })}
      </View>

      <View style={styles.list}>
        {breakdown.map((item, index) => {
          const color = palette[index % palette.length];
          return (
            <View
              key={item.categoryId}
              style={[
                styles.categoryRow,
                index > 0 ? styles.rowDivider : null,
              ]}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={formatCategoryAccessibilityLabel(item)}
            >
              <View style={styles.categoryLeft}>
                <View style={[styles.dot, { backgroundColor: color }]} />
                <Text style={styles.categoryName} numberOfLines={1}>
                  {item.name}
                </Text>
              </View>

              <View style={styles.categoryRight}>
                <Text style={styles.percentageText}>{item.percentage}%</Text>
                <Text
                  style={styles.amountText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatMinorUnits(item.amountMinor)}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      gap: spacing.md,
    },
    segmentedBar: {
      height: 10,
      flexDirection: 'row',
      gap: 2,
      borderRadius: radius.pill,
      overflow: 'hidden',
      backgroundColor: colors.surfaceElevated,
    },
    segment: {
      height: '100%',
    },
    list: {},
    categoryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm + 2,
      minHeight: 44,
    },
    rowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    categoryLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      minWidth: 0,
      marginRight: spacing.sm,
      gap: spacing.sm,
    },
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    categoryName: {
      ...typography.bodyMedium,
      fontSize: 14,
      color: colors.textPrimary,
      flexShrink: 1,
    },
    categoryRight: {
      flexDirection: 'row',
      flexShrink: 1,
      minWidth: 0,
      alignItems: 'center',
      gap: spacing.md,
    },
    percentageText: {
      ...typography.caption,
      fontVariant: ['tabular-nums'],
      color: colors.textSecondary,
      minWidth: 34,
      textAlign: 'right',
    },
    amountText: {
      ...typography.amount,
      fontSize: 14,
      flexShrink: 1,
      color: colors.textPrimary,
      minWidth: 78,
      textAlign: 'right',
    },
    emptyContainer: {
      paddingVertical: spacing.lg,
      alignItems: 'center',
    },
    emptyText: {
      ...typography.body,
      color: colors.textSecondary,
    },
  });

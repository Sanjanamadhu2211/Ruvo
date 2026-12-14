import { Pressable, StyleSheet, Text, View } from 'react-native';

import { hasTrendData, type MonthlyTrendDataPoint } from '../lib/analytics';
import { formatMinorUnits } from '../lib/money';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

export interface MonthlyTrendChartProps {
  trends: MonthlyTrendDataPoint[];
  onSelectMonth?: (point: MonthlyTrendDataPoint) => void;
  selectedMonth?: number;
  selectedYear?: number;
}

const BAR_MAX_HEIGHT = 100;

export interface TrendScale {
  maxMinor: number;
  label: string;
}

export function getTrendScale(trends: MonthlyTrendDataPoint[]): TrendScale {
  const peak = trends.reduce(
    (highest, point) =>
      Math.max(highest, point.incomeMinor, point.expenseMinor),
    0
  );

  if (peak <= 0) {
    return { maxMinor: 0, label: '' };
  }

  const magnitude = 10 ** Math.floor(Math.log10(peak));
  const normalized = peak / magnitude;
  const step =
    normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  const maxMinor = Math.round(step * magnitude);

  return {
    maxMinor,
    label: `Scale: ${formatMinorUnits(0)} – ${formatMinorUnits(maxMinor)}`,
  };
}

export function getBarHeight(amountMinor: number, scale: TrendScale): number {
  if (amountMinor <= 0 || scale.maxMinor <= 0) return 0;
  return Math.min(
    BAR_MAX_HEIGHT,
    Math.round((amountMinor / scale.maxMinor) * BAR_MAX_HEIGHT)
  );
}

export function formatTrendAccessibilityLabel(
  point: MonthlyTrendDataPoint
): string {
  return `${point.label}: Income ${formatMinorUnits(
    point.incomeMinor
  )}, Expenses ${formatMinorUnits(point.expenseMinor)}, Net ${formatMinorUnits(
    point.netMinor
  )}`;
}

export default function MonthlyTrendChart({
  trends,
  onSelectMonth,
  selectedMonth,
  selectedYear,
}: MonthlyTrendChartProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();

  if (trends.length === 0) {
    return (
      <View
        style={styles.emptyContainer}
        accessible
        accessibilityRole="text"
        accessibilityLabel="No monthly history available yet"
      >
        <Text style={styles.emptyText}>No monthly history available yet</Text>
      </View>
    );
  }

  const hasData = hasTrendData(trends);
  const scale = getTrendScale(trends);

  return (
    <View style={styles.container}>
      {hasData ? (
        <View style={styles.topRow}>
          <Text style={styles.scaleText} accessibilityRole="text">
            {scale.label}
          </Text>
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: colors.income }]}
              />
              <Text style={styles.legendText}>In</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: colors.expense }]}
              />
              <Text style={styles.legendText}>Out</Text>
            </View>
          </View>
        </View>
      ) : null}

      <View style={[styles.chartCanvas, hasData ? styles.chartCanvasWithBars : null]}>
        {trends.map((point) => {
          const isSelected =
            selectedMonth === point.month && selectedYear === point.year;
          const incomeHeight = getBarHeight(point.incomeMinor, scale);
          const expenseHeight = getBarHeight(point.expenseMinor, scale);

          return (
            <Pressable
              key={`${point.year}-${point.month}`}
              onPress={() => onSelectMonth?.(point)}
              disabled={!onSelectMonth}
              accessible
              accessibilityRole="button"
              accessibilityLabel={formatTrendAccessibilityLabel(point)}
              accessibilityHint={
                onSelectMonth
                  ? 'Shows this month in the summary below'
                  : undefined
              }
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [
                styles.monthColumn,
                isSelected && styles.monthColumnSelected,
                pressed && onSelectMonth ? styles.monthColumnPressed : null,
              ]}
            >
              {hasData ? (
                <View style={styles.barsContainer}>
                  <View
                    style={[
                      styles.bar,
                      styles.incomeBar,
                      { height: incomeHeight, opacity: isSelected ? 1 : 0.45 },
                    ]}
                  />
                  <View
                    style={[
                      styles.bar,
                      styles.expenseBar,
                      { height: expenseHeight, opacity: isSelected ? 1 : 0.45 },
                    ]}
                  />
                </View>
              ) : null}
              <Text
                style={[
                  styles.monthLabel,
                  isSelected && styles.monthLabelSelected,
                ]}
              >
                {point.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      gap: spacing.sm,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    legend: {
      flexDirection: 'row',
      gap: spacing.md,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    legendDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    legendText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    scaleText: {
      ...typography.caption,
      color: colors.textSecondary,
      flexShrink: 1,
    },
    chartCanvas: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
      paddingTop: spacing.xs,
      gap: 4,
    },
    chartCanvasWithBars: {
      height: BAR_MAX_HEIGHT + 40,
    },
    monthColumn: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'flex-end',
      paddingVertical: spacing.xs,
      minHeight: 48,
      minWidth: 44,
      borderRadius: radius.md,
    },
    monthColumnSelected: {
      backgroundColor: colors.surfaceElevated,
    },
    monthColumnPressed: {
      opacity: 0.72,
    },
    barsContainer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'center',
      height: BAR_MAX_HEIGHT,
      gap: 3,
      width: '100%',
    },
    bar: {
      width: 10,
      borderRadius: radius.pill,
      minHeight: 0,
    },
    incomeBar: {
      backgroundColor: colors.income,
    },
    expenseBar: {
      backgroundColor: colors.expense,
    },
    monthLabel: {
      ...typography.caption,
      marginTop: spacing.xs + 2,
      color: colors.textSecondary,
    },
    monthLabelSelected: {
      color: colors.textPrimary,
      fontFamily: 'Inter-700',
    },
    emptyContainer: {
      paddingVertical: spacing.lg,
      alignItems: 'center',
    },
    emptyText: {
      ...typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
    },
  });

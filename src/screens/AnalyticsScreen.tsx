import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CategoryBreakdownChart from '../components/CategoryBreakdownChart';
import { Icon } from '../components/Icon';
import MonthlyTrendChart from '../components/MonthlyTrendChart';
import {
  SurfaceCard,
  TopBar,
  TopBarIconButton,
} from '../components/ui/Primitives';
import {
  calculateMonthAnalytics,
  calculateMultiMonthTrends,
  formatNetCashFlow,
  getMonthScope,
  hasCategoryData,
  indexTransactionsByMonth,
  isCurrentMonth,
  shiftMonth,
  type MonthScope,
} from '../lib/analytics';
import { todayISO } from '../lib/dates';
import { formatMinorUnits } from '../lib/money';
import type { RootStackParamList } from '../navigation/types';
import { useTransactions } from '../state/TransactionsContext';
import {
  responsivePageContentStyle,
  responsivePageWidthStyle,
  touchTargetStyle,
} from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Analytics'>;

export default function AnalyticsScreen({ navigation, route }: Props) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { transactions, categories } = useTransactions();

  const todayKey = todayISO();
  const currentScope = useMemo(() => getMonthScope(new Date()), [todayKey]);
  const [scope, setScope] = useState<MonthScope>(
    () => route.params?.initialScope ?? currentScope
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories]
  );
  const monthIndex = useMemo(() => indexTransactionsByMonth(transactions), [transactions]);
  const analytics = useMemo(
    () => calculateMonthAnalytics(monthIndex, categoryMap, scope, new Date()),
    [monthIndex, categoryMap, scope, todayKey]
  );
  const trends = useMemo(
    () =>
      calculateMultiMonthTrends(
        monthIndex,
        6,
        new Date(scope.year, scope.month - 1, 1)
      ),
    [monthIndex, scope]
  );

  const onCurrentMonth = isCurrentMonth(scope);

  return (
    <View style={styles.screen}>
      <View
        style={[styles.headerWrap, { paddingTop: insets.top + spacing.sm }]}
      >
        <TopBar
          title="Analytics"
          onBack={() => navigation.goBack()}
          backLabel="Back to previous screen"
          right={
            onCurrentMonth ? null : (
              <TopBarIconButton
                icon="calendar_today"
                label="Jump to current month"
                onPress={() => setScope(currentScope)}
              />
            )
          }
        />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          responsivePageContentStyle,
          {
            paddingHorizontal: spacing.lg,
            paddingBottom: Math.max(insets.bottom, spacing.xl) + spacing.lg,
            gap: spacing.lg,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.netBlock}>
          <Text style={styles.overline}>NET CASH FLOW</Text>
          <Text
            style={styles.netAmount}
            numberOfLines={1}
            adjustsFontSizeToFit
            accessible
            accessibilityLabel={`Net cash flow ${formatNetCashFlow(analytics.netBalanceMinor)}`}
          >
            {formatNetCashFlow(analytics.netBalanceMinor)}
          </Text>
        </View>

        {/* Month Switcher */}
        <SurfaceCard style={styles.monthNavCard} padded={false}>
          <Pressable
            onPress={() => setScope((prev) => shiftMonth(prev, -1))}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            accessibilityHint="Navigates to the previous calendar month"
            style={({ pressed }) => [
              styles.navButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Icon name="arrow_back" size={20} color={colors.textPrimary} />
          </Pressable>

          <View style={styles.monthCenter}>
            <Text style={styles.monthLabel}>{scope.label}</Text>
          </View>

          <Pressable
            onPress={() => setScope((prev) => shiftMonth(prev, 1))}
            disabled={onCurrentMonth}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Next month"
            accessibilityHint={
              onCurrentMonth
                ? 'Disabled, currently on latest month'
                : 'Navigates to the next calendar month'
            }
            style={({ pressed }) => [
              styles.navButton,
              onCurrentMonth && styles.navDisabled,
              pressed && !onCurrentMonth ? styles.pressed : null,
            ]}
          >
            <Icon
              name="arrow_forward"
              size={20}
              color={onCurrentMonth ? colors.textSecondary : colors.textPrimary}
            />
          </Pressable>
        </SurfaceCard>

        {/* Income vs Expense Summary */}
        <SurfaceCard>
          <Text style={styles.overline}>CASH FLOW</Text>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Income</Text>
              <Text
                style={[styles.summaryAmount, styles.incomeColor]}
                numberOfLines={1}
                adjustsFontSizeToFit
                accessible
                accessibilityLabel={`Total income ${formatMinorUnits(analytics.totalIncomeMinor)}`}
              >
                +{formatMinorUnits(analytics.totalIncomeMinor)}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Expenses</Text>
              <Text
                style={[styles.summaryAmount, styles.expenseColor]}
                numberOfLines={1}
                adjustsFontSizeToFit
                accessible
                accessibilityLabel={`Total expenses ${formatMinorUnits(analytics.totalExpenseMinor)}`}
              >
                −{formatMinorUnits(analytics.totalExpenseMinor)}
              </Text>
            </View>
          </View>

          <View style={styles.statsStrip}>
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>Daily avg</Text>
              <Text
                style={styles.statValue}
                numberOfLines={1}
                adjustsFontSizeToFit
                accessible
                accessibilityLabel={`Daily average spend ${formatMinorUnits(analytics.dailyAverageExpenseMinor)}`}
              >
                {formatMinorUnits(analytics.dailyAverageExpenseMinor)}
              </Text>
            </View>
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>Saved</Text>
              <Text
                style={styles.statValue}
                accessible
                accessibilityLabel={`Savings rate ${analytics.savingsRate === null ? 'Not available' : `${analytics.savingsRate} percent`}`}
              >
                {analytics.savingsRate === null
                  ? '—'
                  : `${analytics.savingsRate}%`}
              </Text>
            </View>
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>Top spend</Text>
              <Text
                style={styles.statValue}
                numberOfLines={1}
                accessible
                accessibilityLabel={`Top expense category ${analytics.topExpenseCategory ? analytics.topExpenseCategory.name : 'none'}`}
              >
                {analytics.topExpenseCategory
                  ? analytics.topExpenseCategory.name
                  : '—'}
              </Text>
            </View>
          </View>
        </SurfaceCard>

        {/* 6-Month Trend */}
        <SurfaceCard style={styles.chartCard}>
          <Text style={styles.cardTitle}>6-month trend</Text>
          <MonthlyTrendChart
            trends={trends}
            selectedMonth={scope.month}
            selectedYear={scope.year}
            onSelectMonth={(point) => {
              setScope(getMonthScope(new Date(point.year, point.month - 1, 1)));
            }}
          />
        </SurfaceCard>

        {/* Category Breakdown */}
        <SurfaceCard style={styles.chartCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>By category</Text>
            {hasCategoryData(analytics.categoryBreakdown) ? (
              <Text
                style={styles.cardTotal}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatMinorUnits(analytics.totalExpenseMinor)}
              </Text>
            ) : null}
          </View>
          <CategoryBreakdownChart
            breakdown={analytics.categoryBreakdown}
            totalExpenseMinor={analytics.totalExpenseMinor}
          />
        </SurfaceCard>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    headerWrap: {
      ...responsivePageWidthStyle,
      paddingHorizontal: spacing.lg,
    },
    scroll: {
      flex: 1,
    },
    monthNavCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: spacing.xs,
    },
    navButton: {
      ...touchTargetStyle,
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
    },
    navDisabled: {
      opacity: 0.32,
    },
    monthCenter: {
      alignItems: 'center',
      flex: 1,
    },
    monthLabel: {
      ...typography.bodyMedium,
      fontSize: 16,
      color: colors.textPrimary,
    },
    netBlock: {
      alignItems: 'center',
    },
    netAmount: {
      ...typography.metric,
      color: colors.textPrimary,
      alignSelf: 'stretch',
      textAlign: 'center',
    },
    overline: {
      ...typography.overline,
      color: colors.textSecondary,
      marginBottom: spacing.sm,
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    summaryItem: {
      flex: 1,
      minWidth: 0,
    },
    summaryDivider: {
      width: 1,
      height: 36,
      backgroundColor: colors.borderSubtle,
      marginHorizontal: spacing.md,
    },
    summaryLabel: {
      ...typography.caption,
      color: colors.textSecondary,
      marginBottom: 4,
    },
    summaryAmount: {
      ...typography.metricMedium,
      fontSize: 20,
    },
    incomeColor: {
      color: colors.income,
    },
    expenseColor: {
      color: colors.expense,
    },
    statsStrip: {
      flexDirection: 'row',
      marginTop: spacing.lg,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
      gap: spacing.sm,
    },
    statCol: {
      flex: 1,
      minWidth: 0,
    },
    statLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    statValue: {
      ...typography.amount,
      fontSize: 14,
      color: colors.textPrimary,
      marginTop: 2,
    },
    chartCard: {
      gap: spacing.sm,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    cardTitle: {
      ...typography.section,
      flexShrink: 0,
      color: colors.textPrimary,
    },
    cardTotal: {
      ...typography.amount,
      flexShrink: 1,
      color: colors.textSecondary,
    },
    pressed: {
      opacity: 0.72,
    },
  });

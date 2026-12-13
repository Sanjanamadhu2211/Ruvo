import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  type CompositeNavigationProp,
  useNavigation,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import RecurringReviewBanner from '../components/RecurringReviewBanner';
import { ErrorBanner, ErrorView, LoadingView } from '../components/StateViews';
import {
  AmountText,
  FloatingAddButton,
  IconBadge,
  PillBadge,
  ProgressBar,
  SectionHeader,
  SurfaceCard,
  TopBar,
  TopBarIconButton,
} from '../components/ui/Primitives';
import { getCategoryVisual } from '../lib/categoryVisuals';
import { dashboardSpending } from '../lib/dashboard';
import { formatDisplayDate } from '../lib/dates';
import { formatMinorUnits } from '../lib/money';
import type { RootStackParamList, RootTabParamList } from '../navigation/types';
import { useTransactions } from '../state/TransactionsContext';
import { responsivePageContentStyle, touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

type Navigation = CompositeNavigationProp<
  BottomTabNavigationProp<RootTabParamList, 'Dashboard'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export default function DashboardScreen() {
  const navigation = useNavigation<Navigation>();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const {
    transactions,
    categories,
    accounts,
    accountSummary,
    budgets,
    status,
    error,
    refresh,
  } = useTransactions();
  const [refreshing, setRefreshing] = useState(false);

  const now = new Date();
  const cap = budgets.find((b) => b.categoryId === null)?.amountMinor ?? null;

  let spend: ReturnType<typeof dashboardSpending>;
  try {
    spend = dashboardSpending(transactions, now, cap);
  } catch (cause) {
    return (
      <ErrorView
        message={
          cause instanceof Error ? cause.message : 'Unable to calculate spending.'
        }
        onRetry={() => void refresh()}
      />
    );
  }

  const recent = [...transactions]
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt - a.createdAt || b.id - a.id
    )
    .slice(0, 5);

  const delta = accountSummary.netWorthDelta30d;
  const deltaPositive = delta.deltaMinor >= 0;
  const monthName = now.toLocaleDateString('en-US', { month: 'long' });
  const spendRatio = spend.percent === null ? 0 : spend.percent / 100;
  const spendBarColor =
    spend.percent !== null && spend.percent >= 100
      ? colors.expense
      : spend.percent !== null && spend.percent >= 80
        ? colors.warning
        : colors.primary;

  const paceNote =
    spend.pacingPercent === null
      ? null
      : spend.pacingPercent === 0
        ? 'On pace with last month'
        : `${Math.abs(spend.pacingPercent)}% ${spend.pacingPercent > 0 ? 'higher' : 'lower'} than this point last month`;

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          responsivePageContentStyle,
          {
            paddingHorizontal: spacing.lg,
            paddingTop: insets.top + spacing.sm,
            paddingBottom: 96,
            gap: spacing.lg,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void refresh().finally(() => setRefreshing(false));
            }}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        <TopBar
          title="Home"
          right={
            <>
              <TopBarIconButton
                icon="insights"
                label="View analytics"
                onPress={() => navigation.navigate('Analytics')}
              />
              <TopBarIconButton
                icon="tune"
                label="Open settings"
                onPress={() => navigation.navigate('Settings')}
              />
            </>
          }
        />

        {status === 'loading' ? <LoadingView /> : null}
        {status === 'error' ? (
          <ErrorView
            message={error ?? 'Unknown error.'}
            onRetry={() => void refresh()}
          />
        ) : null}

        {status === 'ready' ? (
          <>
            {error ? <ErrorBanner message={error} /> : null}

            {/* Net Worth Hero — breathes directly on the canvas */}
            <View style={styles.heroBlock}>
              <View style={styles.rowBetween}>
                <Text style={styles.overline}>NET WORTH</Text>
                {delta.percent !== null || delta.deltaMinor !== 0 ? (
                  <PillBadge tone={deltaPositive ? 'income' : 'expense'}>
                    {delta.percent !== null
                      ? `${delta.percent >= 0 ? '+' : ''}${delta.percent.toFixed(1)}% · 30d`
                      : `${deltaPositive ? '+' : ''}${formatMinorUnits(delta.deltaMinor)} · 30d`}
                  </PillBadge>
                ) : null}
              </View>

              <AmountText
                amountMinor={accountSummary.netWorth}
                style={styles.heroAmount}
              />

              <Pressable
                onPress={() => navigation.navigate('Accounts')}
                accessibilityRole="button"
                accessibilityLabel="View accounts"
                style={({ pressed }) => [
                  styles.liquidLink,
                  pressed ? styles.pressed : null,
                ]}
              >
                <View style={styles.liquidInfo}>
                  <Text style={styles.liquidText}>
                    {formatMinorUnits(accountSummary.groupTotals.liquid)} liquid
                    {accounts.length > 0
                      ? ` · ${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'}`
                      : ' · Add an account'}
                  </Text>
                </View>
                <Icon
                  name="chevron_right"
                  size={18}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>

            {/* Due Recurring Bills Banner (renders only when bills are due) */}
            <RecurringReviewBanner
              onReview={() => navigation.navigate('RecurringTransactions')}
            />

            {/* Monthly Spend & Pace */}
            <SurfaceCard style={styles.spendCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.overline}>
                  {monthName.toUpperCase()} SPENDING
                </Text>
                {spend.percent !== null ? (
                  <PillBadge
                    tone={
                      spend.percent >= 100
                        ? 'expense'
                        : spend.percent >= 80
                          ? 'warning'
                          : 'neutral'
                    }
                  >
                    {spend.percent}% of limit
                  </PillBadge>
                ) : (
                  <Pressable
                    onPress={() => navigation.navigate('Budgets')}
                    accessibilityRole="button"
                    accessibilityLabel="Set a monthly budget limit"
                    style={({ pressed }) => [
                      styles.inlineLink,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text style={styles.inlineLinkText}>Set limit</Text>
                  </Pressable>
                )}
              </View>

              <View style={styles.spendValueRow}>
                <Text style={styles.spendMetric}>
                  {formatMinorUnits(spend.spent)}
                </Text>
                {cap !== null ? (
                  <Text style={styles.spendCap}>
                    of {formatMinorUnits(cap)}
                  </Text>
                ) : null}
              </View>

              {cap !== null ? (
                <ProgressBar
                  value={spendRatio}
                  color={spendBarColor}
                  height={7}
                />
              ) : null}

              <View style={styles.spendFooter}>
                <Text style={styles.metaText}>
                  {spend.safePerDay !== null
                    ? `${formatMinorUnits(spend.safePerDay)}/day safe spend`
                    : cap === null
                      ? 'Set a budget to see daily safe spend'
                      : 'Month complete'}
                </Text>
                <Text style={[styles.metaText, styles.daysLeftText]}>
                  {spend.daysLeft} {spend.daysLeft === 1 ? 'day' : 'days'} left
                </Text>
              </View>

              {paceNote ? (
                <View style={styles.paceStrip}>
                  <Icon
                    name={
                      (spend.pacingPercent ?? 0) > 0
                        ? 'trending_up'
                        : 'trending_down'
                    }
                    size={16}
                    color={
                      (spend.pacingPercent ?? 0) > 0
                        ? colors.warning
                        : colors.income
                    }
                  />
                  <Text style={styles.paceText}>{paceNote}</Text>
                </View>
              ) : null}
            </SurfaceCard>

            {/* Recent Activity */}
            <View>
              <SectionHeader
                title="Recent activity"
                action={recent.length > 0 ? 'See all' : undefined}
                onAction={() => navigation.navigate('History')}
              />
              <SurfaceCard padded={false}>
                {recent.length === 0 ? (
                  <View style={styles.emptyActivity}>
                    <Text style={[styles.emptyTitle, styles.centeredText]}>
                      No transactions yet
                    </Text>
                    <Text style={[styles.metaText, styles.centeredText]}>
                      Tap + to record your first income or expense.
                    </Text>
                  </View>
                ) : (
                  recent.map((tx, index) => {
                    const category = categories.find(
                      (c) => c.id === tx.categoryId
                    );
                    const visual = getCategoryVisual(
                      category?.name,
                      tx.type,
                      isDark
                    );
                    const isIncome = tx.type === 'income';
                    return (
                      <Pressable
                        key={tx.id}
                        accessibilityRole="button"
                        accessibilityLabel={`View ${tx.description || category?.name || 'transaction'} details`}
                        onPress={() =>
                          navigation.navigate('TransactionDetail', {
                            transactionId: tx.id,
                          })
                        }
                        style={({ pressed }) => [
                          styles.txRow,
                          index > 0 ? styles.txRowDivider : null,
                          pressed ? styles.rowPressed : null,
                        ]}
                      >
                        <IconBadge
                          name={visual.icon}
                          color={visual.fg}
                          backgroundColor={visual.bg}
                          size={40}
                        />
                        <View style={styles.txInfo}>
                          <Text numberOfLines={1} style={styles.txTitle}>
                            {tx.description || category?.name || 'Transaction'}
                          </Text>
                          <Text numberOfLines={1} style={styles.txMeta}>
                            {category?.name ?? 'Other'} ·{' '}
                            {formatDisplayDate(tx.date)}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.txAmount,
                            isIncome ? styles.incomeText : null,
                          ]}
                        >
                          {isIncome ? '+' : '−'}
                          {formatMinorUnits(tx.amountMinor)}
                        </Text>
                      </Pressable>
                    );
                  })
                )}
              </SurfaceCard>
            </View>
          </>
        ) : null}
      </ScrollView>

      <FloatingAddButton
        onPress={() => navigation.navigate('AddTransaction')}
        label="Add transaction"
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scroll: {
      flex: 1,
    },
    heroBlock: {
      paddingTop: spacing.xs,
      paddingBottom: spacing.xs,
    },
    spendCard: {
      gap: spacing.md,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    overline: {
      ...typography.overline,
      flexShrink: 1,
      color: colors.textSecondary,
    },
    heroAmount: {
      marginTop: spacing.sm,
    },
    liquidLink: {
      ...touchTargetStyle,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    liquidInfo: {
      flex: 1,
    },
    liquidText: {
      ...typography.meta,
      color: colors.textSecondary,
    },
    inlineLink: {
      ...touchTargetStyle,
      justifyContent: 'center',
      alignItems: 'flex-end',
      paddingLeft: spacing.sm,
    },
    inlineLinkText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.primary,
    },
    spendValueRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    spendMetric: {
      ...typography.metricMedium,
      fontSize: 24,
      flexShrink: 0,
      color: colors.textPrimary,
    },
    spendCap: {
      ...typography.meta,
      flexShrink: 1,
      color: colors.textSecondary,
    },
    spendFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    metaText: {
      ...typography.caption,
      flexShrink: 1,
      color: colors.textSecondary,
    },
    daysLeftText: {
      flexShrink: 0,
    },
    centeredText: {
      textAlign: 'center',
    },
    paceStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.surfaceElevated,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
    },
    paceText: {
      ...typography.caption,
      color: colors.textPrimary,
      flex: 1,
    },
    emptyActivity: {
      padding: spacing.xl,
      alignItems: 'center',
      gap: spacing.xs,
    },
    emptyTitle: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    txRow: {
      ...touchTargetStyle,
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    txRowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    rowPressed: {
      backgroundColor: colors.surfaceElevated,
    },
    txInfo: {
      flex: 1,
      minWidth: 0,
    },
    txTitle: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    txMeta: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    txAmount: {
      ...typography.amount,
      flexShrink: 0,
      color: colors.textPrimary,
    },
    incomeText: {
      color: colors.income,
    },
    pressed: {
      opacity: 0.72,
    },
  });

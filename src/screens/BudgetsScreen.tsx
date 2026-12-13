import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  type CompositeNavigationProp,
  useNavigation,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import BudgetForm from '../components/BudgetForm';
import { Icon } from '../components/Icon';
import { ErrorBanner, ErrorView, LoadingView } from '../components/StateViews';
import {
  AmountText,
  BottomSheetModal,
  IconBadge,
  PillBadge,
  ProgressBar,
  SectionHeader,
  SurfaceCard,
  TopBar,
  TopBarIconButton,
} from '../components/ui/Primitives';
import { budgetHorizon, budgetSummary } from '../lib/budgetHorizon';
import {
  calculateBudgetProgress,
  getBudgetThreshold,
  type BudgetProgress,
} from '../lib/budgetProgress';
import { getCategoryVisual } from '../lib/categoryVisuals';
import { currentMonthBounds, currentMonthLabel, todayISO } from '../lib/dates';
import { formatMinorUnits } from '../lib/money';
import type { RootStackParamList, RootTabParamList } from '../navigation/types';
import { useTransactions } from '../state/TransactionsContext';
import type { Budget, NewBudgetInput } from '../storage';
import { responsivePageContentStyle, touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

type Navigation = CompositeNavigationProp<
  BottomTabNavigationProp<RootTabParamList, 'Budgets'>,
  NativeStackNavigationProp<RootStackParamList>
>;

function toMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Please try again.';
}

interface EditingScope {
  key: string;
  categoryId: number | null;
  budget?: Budget;
}

export default function BudgetsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<Navigation>();
  const {
    budgets,
    transactions,
    categories,
    goals,
    recurring,
    status,
    error,
    refresh,
    saveBudget,
    deleteBudget,
  } = useTransactions();

  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<EditingScope | null>(null);

  const expenseCategories = useMemo(
    () =>
      categories.filter(
        (category) =>
          category.type === 'expense' &&
          (!category.isArchived ||
            budgets.some((budget) => budget.categoryId === category.id))
      ),
    [categories, budgets]
  );

  const overallBudget = budgets.find((budget) => budget.categoryId === null);
  const categoryBudgets = useMemo(() => {
    const byCategory = new Map<number, Budget>();
    for (const budget of budgets) {
      if (budget.categoryId !== null) byCategory.set(budget.categoryId, budget);
    }
    return byCategory;
  }, [budgets]);

  const now = new Date();
  const bounds = currentMonthBounds(now);
  const { progress, progressError } = useMemo<{
    progress: BudgetProgress[];
    progressError: string | null;
  }>(() => {
    try {
      return {
        progress: calculateBudgetProgress(
          budgets,
          transactions,
          bounds.dateFrom,
          bounds.dateTo
        ),
        progressError: null,
      };
    } catch (cause) {
      return { progress: [], progressError: toMessage(cause) };
    }
  }, [budgets, transactions, bounds.dateFrom, bounds.dateTo]);

  const progressById = useMemo(
    () => new Map(progress.map((entry) => [entry.id, entry])),
    [progress]
  );
  const overallProgress = overallBudget
    ? progressById.get(overallBudget.id)
    : undefined;
  const overallThreshold = overallProgress
    ? getBudgetThreshold(overallProgress)
    : undefined;

  const activeCategoryEntries = useMemo(
    () =>
      expenseCategories
        .map((category) => {
          const budget = categoryBudgets.get(category.id);
          const entry = budget ? progressById.get(budget.id) : undefined;
          return { category, budget, entry };
        })
        .filter((item) => item.budget !== undefined),
    [expenseCategories, categoryBudgets, progressById]
  );

  const firstUnsetCategoryId = useMemo(
    () =>
      expenseCategories.find((cat) => !categoryBudgets.has(cat.id))?.id ?? null,
    [expenseCategories, categoryBudgets]
  );

  const activeGoals = goals.filter((goal) => goal.status === 'active');
  const upcomingBills = recurring
    .filter(
      (item) =>
        item.isActive &&
        item.type === 'expense' &&
        item.nextDueDate >= todayISO() &&
        item.nextDueDate <= bounds.dateTo
    )
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));

  let summary: ReturnType<typeof budgetSummary> | null = null;
  try {
    summary = budgetSummary(recurring, goals);
  } catch {
    // Keep the screen usable if totals overflow.
  }

  const horizon = budgetHorizon(now, overallProgress?.remainingMinor ?? 0);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSave = async (input: NewBudgetInput) => {
    await saveBudget(input);
  };

  const handleDeleteBudget = (budget: Budget): Promise<boolean> => {
    const label =
      budget.categoryId === null
        ? 'overall'
        : (categories.find((category) => category.id === budget.categoryId)
            ?.name ?? 'category');
    return new Promise((resolve, reject) => {
      let settled = false;
      let removalStarted = false;
      const finish = (removed: boolean) => {
        if (settled) return;
        settled = true;
        resolve(removed);
      };

      Alert.alert(
        'Remove budget',
        `Remove the ${label} monthly limit? This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => finish(false) },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: async () => {
              removalStarted = true;
              try {
                await deleteBudget(budget.id);
                finish(true);
              } catch (cause) {
                settled = true;
                reject(cause);
              }
            },
          },
        ],
        {
          cancelable: true,
          onDismiss: () => {
            if (!removalStarted) finish(false);
          },
        }
      );
    });
  };

  const openCreate = (categoryId: number | null) => {
    setEditing({ key: `create-${categoryId ?? 'overall'}`, categoryId });
  };

  const openEdit = (budget: Budget) => {
    setEditing({
      key: `edit-${budget.id}`,
      categoryId: budget.categoryId,
      budget,
    });
  };

  const formBudget = editing?.budget;

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          responsivePageContentStyle,
          {
            paddingTop: insets.top + spacing.sm,
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.xxl,
            gap: spacing.lg,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        <TopBar
          title="Budgets"
          subtitle={currentMonthLabel(now)}
          right={
            <>
              <TopBarIconButton
                icon="add"
                label="Add monthly limit"
                onPress={() => openCreate(firstUnsetCategoryId)}
              />
              <TopBarIconButton
                icon="person"
                label="Open settings"
                onPress={() => navigation.navigate('Settings')}
              />
            </>
          }
        />

        {status === 'loading' ? <LoadingView subject="budgets" /> : null}
        {status === 'error' ? (
          <ErrorView
            message={error ?? 'Unknown error.'}
            onRetry={() => void refresh()}
            subject="budgets"
          />
        ) : null}

        {status === 'ready' ? (
          <>
            {error ? <ErrorBanner message={error} /> : null}
            {progressError ? <ErrorBanner message={progressError} /> : null}
            {!summary ? (
              <ErrorBanner message="Budget summary totals exceed the supported range." />
            ) : null}

            {/* Overall Monthly Budget Hero */}
            <SurfaceCard style={styles.heroCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.overline}>MONTHLY LIMIT</Text>
                {overallProgress && overallBudget ? (
                  <View style={styles.heroActions}>
                    <PillBadge
                      tone={
                        overallProgress.remainingMinor < 0
                          ? 'expense'
                          : overallThreshold?.status === 'warning'
                            ? 'warning'
                            : 'income'
                      }
                    >
                      {overallProgress.remainingMinor < 0
                        ? 'Over budget'
                        : overallThreshold?.status === 'warning'
                          ? 'Near limit'
                          : 'On track'}
                    </PillBadge>
                    <Pressable
                      onPress={() => openEdit(overallBudget)}
                      accessibilityRole="button"
                      accessibilityLabel="Edit overall limit"
                      style={({ pressed }) => [
                        styles.editPillBtn,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <Text style={styles.editPillText}>Edit</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>

              {overallProgress && overallBudget && overallThreshold ? (
                <>
                  <View style={styles.heroMetricRow}>
                    <AmountText
                      style={styles.heroMetricAmount}
                      amountMinor={Math.abs(overallProgress.remainingMinor)}
                    />
                    <Text style={styles.heroMetricSub}>
                      {overallProgress.remainingMinor < 0
                        ? 'over'
                        : 'left'}
                    </Text>
                  </View>

                  <Text style={styles.metaText}>
                    {formatMinorUnits(overallProgress.spentMinor)} spent of{' '}
                    {formatMinorUnits(overallProgress.budgetMinor)} (
                    {overallThreshold.percentUsed}%)
                  </Text>

                  <View style={styles.barWrap}>
                    <ProgressBar
                      value={
                        overallProgress.spentMinor / overallProgress.budgetMinor
                      }
                      color={
                        overallThreshold.status === 'danger'
                          ? colors.expense
                          : overallThreshold.status === 'warning'
                            ? colors.warning
                            : colors.primary
                      }
                      height={8}
                    />
                  </View>

                  <View style={styles.safeStrip}>
                    <Icon name="speed" size={16} color={colors.primary} />
                    <Text style={styles.safeStripText}>
                      {formatMinorUnits(horizon.safePerDayMinor)}/day safe spend
                    </Text>
                    <Text style={[styles.metaText, styles.safeStripDays]}>
                      {horizon.daysLeft}d left
                    </Text>
                  </View>
                </>
              ) : (
                <View style={styles.emptyOverall}>
                  <Text style={styles.emptyOverallText}>
                    Set an overall monthly cap to track daily safe spend.
                  </Text>
                  <Pressable
                    onPress={() => openCreate(null)}
                    accessibilityRole="button"
                    accessibilityLabel="Set overall limit"
                    style={({ pressed }) => [
                      styles.primaryCta,
                      pressed ? styles.primaryCtaPressed : null,
                    ]}
                  >
                    <Text style={styles.primaryCtaText}>
                      Set monthly limit
                    </Text>
                  </Pressable>
                </View>
              )}
            </SurfaceCard>

            {/* Category Limits */}
            <View>
              <SectionHeader
                title="Category limits"
                meta={
                  categoryBudgets.size > 0
                    ? `${categoryBudgets.size} active`
                    : undefined
                }
                action={firstUnsetCategoryId !== null ? '+ Add' : undefined}
                onAction={
                  firstUnsetCategoryId !== null
                    ? () => openCreate(firstUnsetCategoryId)
                    : undefined
                }
              />

              <SurfaceCard padded={false}>
                {activeCategoryEntries.length === 0 ? (
                  <View style={styles.emptyCategoryBox}>
                    <Text style={[styles.metaText, styles.centeredText]}>
                      {expenseCategories.length === 0
                        ? 'Add an expense category first to set category limits.'
                        : 'No category limits set yet.'}
                    </Text>
                    {firstUnsetCategoryId !== null ? (
                      <Pressable
                        onPress={() => openCreate(firstUnsetCategoryId)}
                        accessibilityRole="button"
                        accessibilityLabel="Add a category limit"
                        style={({ pressed }) => [
                          styles.secondaryBtn,
                          pressed ? styles.pressed : null,
                        ]}
                      >
                        <Text style={styles.secondaryBtnText}>
                          Add category limit
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : (
                  activeCategoryEntries.map(
                    ({ category, budget, entry }, index) => {
                      if (!budget || !entry) return null;
                      const threshold = getBudgetThreshold(entry);
                      const visual = getCategoryVisual(
                        category.name,
                        'expense',
                        isDark
                      );
                      const barColor =
                        threshold.status === 'danger'
                          ? colors.expense
                          : threshold.status === 'warning'
                            ? colors.warning
                            : colors.primary;

                      return (
                        <Pressable
                          key={category.id}
                          onPress={() => openEdit(budget)}
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${category.name} limit`}
                          accessibilityHint={`${formatMinorUnits(entry.spentMinor)} spent of ${formatMinorUnits(entry.budgetMinor)} this month`}
                          style={({ pressed }) => [
                            styles.categoryRow,
                            index > 0 ? styles.rowDivider : null,
                            pressed ? styles.rowPressed : null,
                          ]}
                        >
                          <View style={styles.categoryTop}>
                            <IconBadge
                              name={visual.icon}
                              color={visual.fg}
                              backgroundColor={visual.bg}
                              size={36}
                            />
                            <View style={styles.categoryInfo}>
                              <Text
                                numberOfLines={1}
                                style={styles.categoryName}
                              >
                                {category.name}
                              </Text>
                              <Text style={styles.metaText}>
                                {formatMinorUnits(entry.spentMinor)} of{' '}
                                {formatMinorUnits(entry.budgetMinor)}
                              </Text>
                            </View>
                            <View style={styles.categoryRight}>
                              <Text style={styles.percentText}>
                                {threshold.percentUsed}%
                              </Text>
                              <Text
                                style={[
                                  styles.remainingSmall,
                                  threshold.overspentMinor
                                    ? styles.expenseText
                                    : styles.incomeText,
                                ]}
                              >
                                {threshold.overspentMinor
                                  ? `${formatMinorUnits(threshold.overspentMinor)} over`
                                  : `${formatMinorUnits(entry.remainingMinor)} left`}
                              </Text>
                            </View>
                          </View>
                          <ProgressBar
                            value={entry.spentMinor / entry.budgetMinor}
                            color={barColor}
                            height={5}
                          />
                        </Pressable>
                      );
                    }
                  )
                )}
              </SurfaceCard>
            </View>

            {/* Planning Shortcuts: Goals & Recurring */}
            <View>
              <SectionHeader title="Planning" />
              <SurfaceCard padded={false}>
                <Pressable
                  onPress={() => navigation.navigate('FinancialGoals')}
                  accessibilityRole="button"
                  accessibilityLabel={`Savings goals${activeGoals.length ? `: ${activeGoals.length} active` : ''}`}
                  accessibilityHint="Opens savings goals with targets and contributions"
                  style={({ pressed }) => [
                    styles.linkRow,
                    pressed ? styles.rowPressed : null,
                  ]}
                >
                  <IconBadge
                    name="savings"
                    size={38}
                    color={colors.textPrimary}
                    backgroundColor={colors.surfaceElevated}
                  />
                  <View style={styles.categoryInfo}>
                    <Text style={styles.categoryName}>Savings goals</Text>
                    <Text style={styles.metaText}>
                      {activeGoals.length > 0 && summary
                        ? `${activeGoals.length} active · ${formatMinorUnits(summary.savingsMinor)} saved`
                        : 'Track targets like an emergency fund'}
                    </Text>
                  </View>
                  <Icon
                    name="chevron_right"
                    size={20}
                    color={colors.textSecondary}
                  />
                </Pressable>

                <Pressable
                  onPress={() => navigation.navigate('RecurringTransactions')}
                  accessibilityRole="button"
                  accessibilityLabel="Recurring schedules"
                  accessibilityHint="Manage rent, bills, subscriptions, and salary reminders"
                  style={({ pressed }) => [
                    styles.linkRow,
                    styles.rowDivider,
                    pressed ? styles.rowPressed : null,
                  ]}
                >
                  <IconBadge
                    name="autorenew"
                    size={38}
                    color={colors.textPrimary}
                    backgroundColor={colors.surfaceElevated}
                  />
                  <View style={styles.categoryInfo}>
                    <Text style={styles.categoryName}>Recurring bills</Text>
                    <Text style={styles.metaText}>
                      {summary && summary.fixedOutflowMinor > 0
                        ? `${formatMinorUnits(summary.fixedOutflowMinor)}/mo · ${upcomingBills.length} due this month`
                        : 'Automate rent, bills, and salaries'}
                    </Text>
                  </View>
                  <Icon
                    name="chevron_right"
                    size={20}
                    color={colors.textSecondary}
                  />
                </Pressable>
              </SurfaceCard>
            </View>
          </>
        ) : null}
      </ScrollView>

      <BottomSheetModal
        visible={editing !== null}
        title={formBudget ? 'Edit monthly limit' : 'Set monthly limit'}
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <BudgetForm
            key={editing.key}
            categories={expenseCategories}
            initialCategoryId={editing.categoryId}
            initialValues={
              formBudget
                ? {
                    categoryId: formBudget.categoryId,
                    amountMinor: formBudget.amountMinor,
                  }
                : undefined
            }
            onSave={handleSave}
            onDelete={
              formBudget ? () => handleDeleteBudget(formBudget) : undefined
            }
            onCancel={() => setEditing(null)}
          />
        ) : null}
      </BottomSheetModal>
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
    heroCard: {
      gap: spacing.xs,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    overline: {
      ...typography.overline,
      flexShrink: 0,
      color: colors.textSecondary,
    },
    heroActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: spacing.xs,
      flexShrink: 1,
    },
    editPillBtn: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.sm,
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: radius.pill,
    },
    editPillText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.primary,
    },
    heroMetricRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.xs + 2,
      marginTop: spacing.xs,
    },
    heroMetricAmount: {
      flexShrink: 1,
    },
    heroMetricSub: {
      ...typography.meta,
      flexShrink: 0,
      color: colors.textSecondary,
    },
    centeredText: {
      textAlign: 'center',
    },
    metaText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    barWrap: {
      marginTop: spacing.sm,
    },
    safeStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.md,
      backgroundColor: colors.surfaceElevated,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
    },
    safeStripText: {
      ...typography.caption,
      fontFamily: 'Inter-600',
      color: colors.textPrimary,
      flex: 1,
      minWidth: 0,
    },
    safeStripDays: {
      flexShrink: 0,
    },
    emptyOverall: {
      marginTop: spacing.sm,
      gap: spacing.md,
      alignItems: 'center',
    },
    emptyOverallText: {
      ...typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    primaryCta: {
      ...touchTargetStyle,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    primaryCtaPressed: {
      backgroundColor: colors.primaryDark,
    },
    primaryCtaText: {
      ...typography.bodyMedium,
      color: colors.onPrimary,
    },
    emptyCategoryBox: {
      padding: spacing.lg,
      alignItems: 'center',
      gap: spacing.md,
    },
    secondaryBtn: {
      ...touchTargetStyle,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceElevated,
      paddingHorizontal: spacing.md,
      justifyContent: 'center',
      alignItems: 'center',
    },
    secondaryBtnText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textPrimary,
    },
    categoryRow: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      gap: spacing.sm + 2,
    },
    rowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    rowPressed: {
      backgroundColor: colors.surfaceElevated,
    },
    categoryTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    categoryInfo: {
      flex: 1,
      minWidth: 0,
    },
    categoryName: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    categoryRight: {
      flexShrink: 0,
      alignItems: 'flex-end',
    },
    percentText: {
      ...typography.amount,
      color: colors.textPrimary,
    },
    remainingSmall: {
      ...typography.caption,
      fontSize: 11,
      fontFamily: 'Inter-600',
      marginTop: 1,
    },
    incomeText: {
      color: colors.income,
    },
    expenseText: {
      color: colors.expense,
    },
    linkRow: {
      ...touchTargetStyle,
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    pressed: {
      opacity: 0.72,
    },
  });

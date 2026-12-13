import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import GoalCard from '../components/GoalCard';
import { ErrorBanner, ErrorView, LoadingView } from '../components/StateViews';
import {
  BottomSheetModal,
  SectionHeader,
  SurfaceCard,
  TopBar,
  TopBarIconButton,
} from '../components/ui/Primitives';
import { calculateGoalProgress } from '../lib/goalCalculations';
import { formatMinorUnits, parseAmountToMinorUnits } from '../lib/money';
import type { RootStackParamList } from '../navigation/types';
import { useTransactions } from '../state/TransactionsContext';
import type { FinancialGoal } from '../storage/types';
import { responsivePageContentStyle, touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'FinancialGoals'>;

interface ContributionTarget {
  goal: FinancialGoal;
  mode: 'deposit' | 'withdraw';
}

function toMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Please try again.';
}

export default function FinancialGoalsScreen({ navigation }: Props) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const {
    goals,
    status,
    error,
    refresh,
    addGoal,
    deleteGoal,
    contributeToGoal,
  } = useTransactions();

  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [contribution, setContribution] = useState<ContributionTarget | null>(
    null
  );
  const [title, setTitle] = useState('');
  const [targetRupees, setTargetRupees] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { activeGoals, completedGoals } = useMemo(() => {
    const visible = goals.filter((goal) => goal.status !== 'cancelled');
    return {
      activeGoals: visible.filter((goal) => goal.status === 'active'),
      completedGoals: visible.filter((goal) => goal.status === 'completed'),
    };
  }, [goals]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  const openCreateModal = () => {
    setTitle('');
    setTargetRupees('');
    setTargetDate('');
    setFormError(null);
    setShowCreateModal(true);
  };

  const openContribution = (
    goal: FinancialGoal,
    mode: 'deposit' | 'withdraw'
  ) => {
    setContribution({ goal, mode });
    setAmountRupees('');
    setFormError(null);
  };

  const handleCreate = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Enter a goal title.');
      return;
    }
    if (trimmedTitle.length > 60) {
      setFormError('Goal titles are limited to 60 characters.');
      return;
    }

    const parsed = parseAmountToMinorUnits(targetRupees);
    if (!parsed.ok) {
      setFormError(parsed.error);
      return;
    }

    const trimmedDate = targetDate.trim();
    if (trimmedDate && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      setFormError('Enter the target date as YYYY-MM-DD, or leave it blank.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      await addGoal({
        title: trimmedTitle,
        targetAmountMinor: parsed.amountMinor,
        targetDate: trimmedDate || null,
      });
      setShowCreateModal(false);
    } catch (cause) {
      setFormError(toMessage(cause));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitContribution = async () => {
    if (!contribution) return;

    const parsed = parseAmountToMinorUnits(amountRupees);
    if (!parsed.ok) {
      setFormError(parsed.error);
      return;
    }
    if (
      contribution.mode === 'withdraw' &&
      parsed.amountMinor > contribution.goal.currentSavedMinor
    ) {
      setFormError(
        `You can withdraw up to ${formatMinorUnits(contribution.goal.currentSavedMinor)}.`
      );
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      const deltaMinor =
        contribution.mode === 'deposit'
          ? parsed.amountMinor
          : -parsed.amountMinor;
      await contributeToGoal(contribution.goal.id, deltaMinor);
      setContribution(null);
    } catch (cause) {
      setFormError(toMessage(cause));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (goal: FinancialGoal) => {
    Alert.alert(
      'Delete goal',
      `Delete "${goal.title}"? Its saved progress will be removed and cannot be recovered.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteGoal(goal.id);
            } catch (cause) {
              Alert.alert('Delete failed', toMessage(cause));
            }
          },
        },
      ]
    );
  };

  const renderGoal = (goal: FinancialGoal) => (
    <GoalCard
      key={goal.id}
      goal={goal}
      progress={calculateGoalProgress(goal)}
      onAddSavings={(target) => openContribution(target, 'deposit')}
      onWithdraw={(target) => openContribution(target, 'withdraw')}
      onDelete={handleDelete}
    />
  );

  const hasVisibleGoals = activeGoals.length > 0 || completedGoals.length > 0;

  return (
    <ScrollView
      style={styles.screen}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        responsivePageContentStyle,
        {
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.sm,
          paddingBottom: Math.max(insets.bottom, spacing.xl) + spacing.lg,
          gap: spacing.md,
        },
      ]}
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
        title="Savings Goals"
        onBack={() => navigation.goBack()}
        backLabel="Back to previous screen"
        right={
          <TopBarIconButton
            icon="add"
            label="Create a new savings goal"
            accent
            onPress={openCreateModal}
          />
        }
      />

      {status === 'loading' ? <LoadingView subject="savings goals" /> : null}
      {status === 'error' ? (
        <ErrorView
          message={error ?? 'Unknown error.'}
          onRetry={() => void refresh()}
          subject="savings goals"
        />
      ) : null}

      {status === 'ready' ? (
        <>
          {error ? <ErrorBanner message={error} /> : null}

          {!hasVisibleGoals ? (
            <SurfaceCard style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No savings goals yet</Text>
              <Text style={styles.emptyText}>
                Create a goal such as an emergency fund or a trip, then record
                contributions as you go.
              </Text>
              <Pressable
                onPress={openCreateModal}
                accessibilityRole="button"
                accessibilityLabel="Create a new savings goal"
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed ? styles.primaryBtnPressed : null,
                ]}
              >
                <Text style={styles.primaryBtnText}>Create goal</Text>
              </Pressable>
            </SurfaceCard>
          ) : null}

          {activeGoals.length > 0 ? (
            <View>
              <SectionHeader
                title="Active"
                meta={`${activeGoals.length}`}
              />
              {activeGoals.map(renderGoal)}
            </View>
          ) : null}

          {completedGoals.length > 0 ? (
            <View>
              <SectionHeader
                title="Completed"
                meta={`${completedGoals.length}`}
              />
              {completedGoals.map(renderGoal)}
            </View>
          ) : null}
        </>
      ) : null}

      <BottomSheetModal
        visible={showCreateModal}
        title="New savings goal"
        onClose={() => setShowCreateModal(false)}
        disabled={isSubmitting}
      >
        <View style={styles.sheetForm}>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Emergency fund"
              placeholderTextColor={colors.textSecondary}
              maxLength={60}
              editable={!isSubmitting}
              autoFocus
              accessibilityLabel="Goal title"
              style={styles.input}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Target amount (₹)</Text>
            <TextInput
              value={targetRupees}
              onChangeText={setTargetRupees}
              placeholder="0.00"
              placeholderTextColor={colors.textSecondary}
              keyboardType="decimal-pad"
              maxLength={18}
              editable={!isSubmitting}
              accessibilityLabel="Target amount in rupees"
              accessibilityHint="Enter an amount in rupees and paise, for example 50000 or 50000.50"
              style={styles.input}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Target date (optional)</Text>
            <TextInput
              value={targetDate}
              onChangeText={setTargetDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.textSecondary}
              maxLength={10}
              editable={!isSubmitting}
              accessibilityLabel="Target date"
              accessibilityHint="Enter a target date as year dash month dash day, or leave blank"
              style={styles.input}
            />
          </View>

          {formError ? (
            <Text
              style={styles.errorText}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {formError}
            </Text>
          ) : null}

          <View style={styles.modalActions}>
            <Pressable
              onPress={() => setShowCreateModal(false)}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Cancel new goal"
              accessibilityState={{ disabled: isSubmitting }}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && !isSubmitting ? styles.pressed : null,
              ]}
            >
              <Text style={styles.secondaryBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleCreate()}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Create goal"
              accessibilityState={{ disabled: isSubmitting }}
              style={({ pressed }) => [
                styles.primaryBtn,
                styles.flexBtn,
                pressed && !isSubmitting ? styles.primaryBtnPressed : null,
                isSubmitting ? styles.disabled : null,
              ]}
            >
              <Text style={styles.primaryBtnText}>
                {isSubmitting ? 'Creating…' : 'Create'}
              </Text>
            </Pressable>
          </View>
        </View>
      </BottomSheetModal>

      <BottomSheetModal
        visible={contribution !== null}
        title={
          contribution?.mode === 'withdraw' ? 'Withdraw savings' : 'Add savings'
        }
        subtitle={
          contribution
            ? `${contribution.goal.title} · ${formatMinorUnits(contribution.goal.currentSavedMinor)} of ${formatMinorUnits(contribution.goal.targetAmountMinor)}`
            : undefined
        }
        onClose={() => setContribution(null)}
        disabled={isSubmitting}
      >
        <View style={styles.sheetForm}>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Amount (₹)</Text>
            <TextInput
              value={amountRupees}
              onChangeText={setAmountRupees}
              placeholder="0.00"
              placeholderTextColor={colors.textSecondary}
              keyboardType="decimal-pad"
              maxLength={18}
              editable={!isSubmitting}
              autoFocus
              accessibilityLabel={
                contribution?.mode === 'withdraw'
                  ? 'Withdrawal amount in rupees'
                  : 'Savings amount in rupees'
              }
              style={styles.input}
            />
            {contribution?.mode === 'withdraw' ? (
              <Text style={styles.helperText}>
                Available:{' '}
                {formatMinorUnits(contribution.goal.currentSavedMinor)}
              </Text>
            ) : null}
          </View>

          {formError ? (
            <Text
              style={styles.errorText}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {formError}
            </Text>
          ) : null}

          <View style={styles.modalActions}>
            <Pressable
              onPress={() => setContribution(null)}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Cancel contribution"
              accessibilityState={{ disabled: isSubmitting }}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && !isSubmitting ? styles.pressed : null,
              ]}
            >
              <Text style={styles.secondaryBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleSubmitContribution()}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel={
                contribution?.mode === 'withdraw'
                  ? 'Confirm withdrawal'
                  : 'Confirm savings'
              }
              accessibilityState={{ disabled: isSubmitting }}
              style={({ pressed }) => [
                styles.primaryBtn,
                styles.flexBtn,
                pressed && !isSubmitting ? styles.primaryBtnPressed : null,
                isSubmitting ? styles.disabled : null,
              ]}
            >
              <Text style={styles.primaryBtnText}>
                {isSubmitting
                  ? 'Saving…'
                  : contribution?.mode === 'withdraw'
                    ? 'Withdraw'
                    : 'Add savings'}
              </Text>
            </Pressable>
          </View>
        </View>
      </BottomSheetModal>
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    emptyCard: {
      gap: spacing.sm,
      alignItems: 'center',
    },
    emptyTitle: {
      ...typography.section,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    emptyText: {
      ...typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    sheetForm: {
      gap: spacing.md,
    },
    fieldGroup: {
      gap: spacing.xs + 2,
    },
    fieldLabel: {
      ...typography.overline,
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    input: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.borderControl,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      ...typography.body,
      color: colors.textPrimary,
    },
    helperText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    errorText: {
      ...typography.caption,
      color: colors.danger,
    },
    modalActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    flexBtn: {
      flexGrow: 1,
      minWidth: 140,
    },
    primaryBtn: {
      ...touchTargetStyle,
      minHeight: 50,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    primaryBtnPressed: {
      backgroundColor: colors.primaryDark,
    },
    primaryBtnText: {
      ...typography.bodyMedium,
      color: colors.onPrimary,
    },
    secondaryBtn: {
      ...touchTargetStyle,
      minHeight: 50,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderControl,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    secondaryBtnText: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    pressed: {
      opacity: 0.72,
    },
    disabled: {
      opacity: 0.6,
    },
  });

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatMinorUnits } from '../lib/money';
import type { FinancialGoal, GoalProgress } from '../storage';
import { touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';
import { PillBadge, ProgressBar } from './ui/Primitives';

export interface GoalCardProps {
  goal: FinancialGoal;
  progress: GoalProgress;
  onAddSavings: (goal: FinancialGoal) => void;
  onWithdraw: (goal: FinancialGoal) => void;
  onDelete?: (goal: FinancialGoal) => void;
}

export default function GoalCard({
  goal,
  progress,
  onAddSavings,
  onWithdraw,
  onDelete,
}: GoalCardProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const percent = Math.min(100, Math.max(0, progress.percentage));
  const isCompleted = progress.isCompleted || goal.status === 'completed';
  const canWithdraw = goal.currentSavedMinor > 0;
  const targetLabel = goal.targetDate
    ? `Target ${goal.targetDate}`
    : 'No target date';
  const remainingLabel = isCompleted
    ? 'Target reached'
    : `${formatMinorUnits(progress.remainingMinor)} left`;
  const projectionLabel =
    progress.projectedMonthlySavingsMinor !== undefined
      ? ` · ${formatMinorUnits(progress.projectedMonthlySavingsMinor)}/mo needed`
      : '';
  const accessibilityLabel =
    `${goal.title}. ${formatMinorUnits(goal.currentSavedMinor)} saved of ` +
    `${formatMinorUnits(goal.targetAmountMinor)}. ${percent} percent saved. ` +
    `${remainingLabel}. ${targetLabel}${projectionLabel}`;

  return (
    <View style={styles.card}>
      <View accessible accessibilityLabel={accessibilityLabel}>
        <View style={styles.headerRow}>
          <Text style={styles.title} numberOfLines={2}>
            {goal.title}
          </Text>
          <PillBadge tone={isCompleted ? 'income' : 'neutral'}>
            {isCompleted ? 'Completed' : `${percent}%`}
          </PillBadge>
        </View>

        <View style={styles.amountRow}>
          <Text style={styles.savedText}>
            {formatMinorUnits(goal.currentSavedMinor)}
          </Text>
          <Text style={styles.targetText}>
            of {formatMinorUnits(goal.targetAmountMinor)}
          </Text>
        </View>

        <View style={styles.barWrap}>
          <ProgressBar
            value={percent / 100}
            color={isCompleted ? colors.income : colors.primary}
            height={7}
          />
        </View>

        <Text style={styles.detailText}>
          {remainingLabel} · {targetLabel}
          {projectionLabel}
        </Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => onAddSavings(goal)}
          disabled={isCompleted}
          accessibilityRole="button"
          accessibilityLabel={`Add savings to ${goal.title}`}
          accessibilityState={{ disabled: isCompleted }}
          style={({ pressed }) => [
            styles.action,
            styles.addAction,
            pressed && !isCompleted ? styles.pressed : null,
            isCompleted ? styles.disabled : null,
          ]}
        >
          <Text style={styles.addActionText}>Add savings</Text>
        </Pressable>

        <Pressable
          onPress={() => onWithdraw(goal)}
          disabled={!canWithdraw}
          accessibilityRole="button"
          accessibilityLabel={`Withdraw savings from ${goal.title}`}
          accessibilityState={{ disabled: !canWithdraw }}
          style={({ pressed }) => [
            styles.action,
            styles.withdrawAction,
            pressed && canWithdraw ? styles.pressed : null,
            !canWithdraw ? styles.disabled : null,
          ]}
        >
          <Text style={styles.withdrawActionText}>Withdraw</Text>
        </Pressable>

        {onDelete ? (
          <Pressable
            onPress={() => onDelete(goal)}
            accessibilityRole="button"
            accessibilityLabel={`Delete goal ${goal.title}`}
            style={({ pressed }) => [
              styles.deleteAction,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.deleteActionText}>Delete</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      padding: spacing.lg,
      marginBottom: spacing.md,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    title: {
      ...typography.section,
      flex: 1,
      color: colors.textPrimary,
    },
    amountRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.xs + 2,
      marginTop: spacing.xs + 2,
    },
    savedText: {
      ...typography.metricMedium,
      flexShrink: 0,
      color: colors.textPrimary,
    },
    targetText: {
      ...typography.meta,
      flexShrink: 1,
      color: colors.textSecondary,
    },
    barWrap: {
      marginTop: spacing.md,
    },
    detailText: {
      ...typography.caption,
      marginTop: spacing.sm,
      color: colors.textSecondary,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    action: {
      ...touchTargetStyle,
      flex: 1,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    addAction: {
      backgroundColor: colors.primary,
    },
    addActionText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.onPrimary,
    },
    withdrawAction: {
      backgroundColor: colors.surfaceElevated,
    },
    withdrawActionText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textPrimary,
    },
    deleteAction: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteActionText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.danger,
    },
    pressed: {
      opacity: 0.72,
    },
    disabled: {
      opacity: 0.45,
    },
  });

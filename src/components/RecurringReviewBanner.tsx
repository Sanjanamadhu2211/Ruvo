import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { formatMinorUnits } from '../lib/money';
import { useRecurringSummary } from '../state/TransactionsContext';
import { touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { type ThemeColors, radius, spacing, typography } from '../theme/theme';
import { Icon } from './Icon';
import { IconBadge } from './ui/Primitives';

interface RecurringReviewBannerProps {
  onReview?: () => void;
}

export default function RecurringReviewBanner({
  onReview,
}: RecurringReviewBannerProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { dueRecurring, applyAllDueRecurring } = useRecurringSummary();
  const [isApplying, setIsApplying] = useState(false);
  const [successFeedback, setSuccessFeedback] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  if (dueRecurring.length === 0 && !successFeedback) {
    return null;
  }

  const totalDueMinor = dueRecurring.reduce(
    (sum, item) => sum + item.amountMinor,
    0
  );

  const handleApplyAll = async () => {
    if (isApplying) return;
    setIsApplying(true);
    try {
      const count = await applyAllDueRecurring();
      if (!mountedRef.current) return;
      setSuccessFeedback(
        `Recorded ${count} recurring ${count === 1 ? 'entry' : 'entries'}`
      );
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        if (mountedRef.current) {
          setSuccessFeedback(null);
        }
      }, 3500);
    } catch {
      // Handled through context error
    } finally {
      if (mountedRef.current) {
        setIsApplying(false);
      }
    }
  };

  if (successFeedback) {
    return (
      <View style={[styles.container, styles.successContainer]}>
        <Icon name="check_circle" size={18} color={colors.income} />
        <Text style={styles.successText}>{successFeedback}</Text>
      </View>
    );
  }

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="summary"
      accessibilityLabel={`${dueRecurring.length} recurring transactions due totaling ${formatMinorUnits(totalDueMinor)}`}
    >
      <View style={styles.topRow}>
        <IconBadge
          name="schedule"
          size={36}
          color={colors.warning}
          backgroundColor={colors.subtleWarning}
        />
        <View style={styles.info}>
          <Text style={styles.title}>
            {dueRecurring.length} recurring{' '}
            {dueRecurring.length === 1 ? 'bill' : 'bills'} due
          </Text>
          <Text style={styles.subtitle}>
            Total {formatMinorUnits(totalDueMinor)}
          </Text>
        </View>
        <View style={styles.actions}>
          {onReview ? (
            <Pressable
              onPress={onReview}
              accessibilityRole="button"
              accessibilityLabel="Review recurring transactions"
              style={({ pressed }) => [
                styles.ghostBtn,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.ghostBtnText}>Review</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => void handleApplyAll()}
            disabled={isApplying}
            accessibilityRole="button"
            accessibilityLabel="Apply all due recurring transactions"
            style={({ pressed }) => [
              styles.applyBtn,
              pressed ? styles.pressed : null,
              isApplying ? styles.disabled : null,
            ]}
          >
            {isApplying ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Text style={styles.applyBtnText}>Apply</Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.lg,
      padding: spacing.md,
    },
    successContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.subtleGreen,
      borderColor: colors.income,
    },
    successText: {
      ...typography.bodyMedium,
      fontSize: 14,
      flex: 1,
      color: colors.income,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    info: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      ...typography.bodyMedium,
      fontSize: 14,
      color: colors.textPrimary,
    },
    subtitle: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      flexShrink: 0,
    },
    ghostBtn: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.sm,
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: radius.md,
    },
    ghostBtnText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
    },
    applyBtn: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
    },
    applyBtnText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.onPrimary,
    },
    pressed: {
      opacity: 0.72,
    },
    disabled: {
      opacity: 0.6,
    },
  });

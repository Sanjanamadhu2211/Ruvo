import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';
import { Icon } from './Icon';
import { IconBadge } from './ui/Primitives';

export function LoadingView({
  subject = 'transactions',
}: { subject?: string } = {}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <View
      style={styles.centered}
      accessibilityRole="progressbar"
      accessibilityLabel={`Loading ${subject}`}
    >
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.loadingText}>Loading {subject}…</Text>
    </View>
  );
}

export function ErrorView({
  message,
  onRetry,
  subject = 'transactions',
}: {
  message: string;
  onRetry: () => void;
  subject?: string;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.centered}>
      <IconBadge
        name="report_problem"
        size={56}
        color={colors.expense}
        backgroundColor={colors.subtleRed}
      />
      <Text style={styles.stateTitle} accessibilityRole="header">
        Couldn’t load {subject}
      </Text>
      <Text style={styles.stateText}>{message}</Text>
      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        accessibilityLabel="Try again"
        style={({ pressed }) => [
          styles.button,
          pressed ? styles.buttonPressed : null,
        ]}
      >
        <Text style={styles.buttonText}>Try again</Text>
      </Pressable>
    </View>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <View
      style={styles.banner}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Icon name="report_problem" size={18} color={colors.danger} />
      <Text style={styles.bannerText}>{message}</Text>
    </View>
  );
}

export function EmptyState({ onAdd }: { onAdd: () => void }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.centered}>
      <IconBadge
        name="receipt_long"
        size={56}
        color={colors.textPrimary}
        backgroundColor={colors.surfaceElevated}
      />
      <Text style={styles.stateTitle} accessibilityRole="header">
        No transactions yet
      </Text>
      <Text style={styles.stateText}>
        Add your first income or expense. Everything stays private on this
        device.
      </Text>
      <Pressable
        onPress={onAdd}
        accessibilityRole="button"
        accessibilityLabel="Add your first transaction"
        style={({ pressed }) => [
          styles.button,
          pressed ? styles.buttonPressed : null,
        ]}
      >
        <Text style={styles.buttonText}>Add your first transaction</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.xxl,
    },
    loadingText: {
      ...typography.meta,
      marginTop: spacing.md,
      color: colors.textSecondary,
    },
    stateTitle: {
      ...typography.headline,
      fontSize: 19,
      marginTop: spacing.md,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    stateText: {
      ...typography.body,
      marginTop: spacing.xs,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    button: {
      ...touchTargetStyle,
      marginTop: spacing.lg,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
      paddingHorizontal: spacing.xl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonPressed: {
      backgroundColor: colors.primaryDark,
    },
    buttonText: {
      ...typography.bodyMedium,
      color: colors.onPrimary,
    },
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.errorBackground,
      borderWidth: 1,
      borderColor: colors.danger,
      borderRadius: radius.md,
      padding: spacing.md,
    },
    bannerText: {
      ...typography.caption,
      fontSize: 13,
      color: colors.danger,
      flex: 1,
    },
  });

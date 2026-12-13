import type { ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatCurrencyParts } from '../../lib/money';
import { touchTargetStyle } from '../../theme/layout';
import { useTheme, useThemedStyles } from '../../theme/ThemeContext';
import {
  type ThemeColors,
  elevation,
  radius,
  spacing,
  typography,
} from '../../theme/theme';
import { Icon, type IconName } from '../Icon';

export function TopBar({
  title,
  subtitle,
  onBack,
  backLabel = 'Go back',
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  right?: ReactNode;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();

  return (
    <View style={styles.topBar}>
      <View style={styles.topBarLeft}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            style={({ pressed }) => [
              styles.iconButton,
              styles.backButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Icon name="arrow_back" size={22} color={colors.textPrimary} />
          </Pressable>
        ) : null}
        <View style={styles.topBarTitles}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={onBack ? styles.topBarTitleCompact : styles.topBarTitle}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.topBarSubtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {right ? <View style={styles.topBarRight}>{right}</View> : null}
    </View>
  );
}

export function TopBarIconButton({
  icon,
  label,
  onPress,
  badge,
  accent,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  badge?: number;
  accent?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconButton,
        accent ? styles.iconButtonAccent : styles.iconButtonSubtle,
        pressed ? styles.iconButtonPressed : null,
      ]}
    >
      <Icon
        name={icon}
        size={20}
        color={accent ? colors.onPrimary : colors.textPrimary}
      />
      {badge && badge > 0 ? (
        <View style={styles.badgeDot}>
          <Text style={styles.badgeDotText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function SurfaceCard({
  children,
  style,
  padded = true,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.card, padded ? styles.cardPadded : null, style]}>
      {children}
    </View>
  );
}

export function SectionHeader({
  title,
  action,
  onAction,
  meta,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  meta?: string;
}) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderLeft}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {title}
        </Text>
        {meta ? <Text style={styles.sectionMeta}>{meta}</Text> : null}
      </View>
      {action && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={action}
          style={({ pressed }) => [
            styles.sectionAction,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.sectionActionText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function PillBadge({
  children,
  tone = 'neutral',
  color,
  backgroundColor,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'primary' | 'income' | 'expense' | 'warning';
  color?: string;
  backgroundColor?: string;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();

  const resolvedBg =
    backgroundColor ??
    (tone === 'income'
      ? colors.subtleGreen
      : tone === 'expense'
        ? colors.subtleRed
        : tone === 'warning'
          ? colors.subtleWarning
          : colors.surfaceElevated);
  const resolvedFg =
    color ??
    (tone === 'primary'
      ? colors.textPrimary
      : tone === 'income'
        ? colors.income
        : tone === 'expense'
          ? colors.expense
          : tone === 'warning'
            ? colors.warning
            : colors.textSecondary);

  return (
    <View style={[styles.pill, { backgroundColor: resolvedBg }]}>
      <Text style={[styles.pillText, { color: resolvedFg }]}>{children}</Text>
    </View>
  );
}

export function IconBadge({
  name,
  color,
  backgroundColor,
  size = 40,
  shape = 'rounded',
}: {
  name: IconName;
  color?: string;
  backgroundColor?: string;
  size?: number;
  shape?: 'rounded' | 'circle';
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: shape === 'circle' ? size / 2 : Math.round(size * 0.3),
        backgroundColor: backgroundColor ?? colors.surfaceElevated,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon
        name={name}
        color={color ?? colors.primary}
        size={Math.round(size * 0.52)}
      />
    </View>
  );
}

export function ProgressBar({
  value,
  color,
  segments,
  height = 6,
}: {
  value: number;
  color?: string;
  segments?: { value: number; color: string }[];
  height?: number;
}) {
  const { colors } = useTheme();
  const clamp = (n: number) =>
    Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
  let remaining = 1;
  const parts = (segments ?? [{ value, color: color ?? colors.primary }]).map(
    (part) => {
      const width = Math.min(remaining, clamp(part.value));
      remaining -= width;
      return { ...part, width };
    }
  );

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round((1 - remaining) * 100) }}
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: colors.surfaceElevated,
        overflow: 'hidden',
        flexDirection: 'row',
      }}
    >
      {parts.map((part, index) => (
        <View
          key={index}
          style={{
            width: `${part.width * 100}%`,
            backgroundColor: part.color,
          }}
        />
      ))}
    </View>
  );
}

export function AmountText({
  amountMinor,
  style,
  fractionStyle,
  prefix = '',
}: {
  amountMinor: number;
  style?: StyleProp<TextStyle>;
  fractionStyle?: StyleProp<TextStyle>;
  prefix?: string;
}) {
  const { colors } = useTheme();
  const { whole, fraction } = formatCurrencyParts(amountMinor);
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={[typography.metric, { color: colors.textPrimary }, style]}
    >
      {prefix}
      {whole}
      <Text
        style={[
          { fontSize: 18, color: colors.textSecondary, fontFamily: 'SpaceGrotesk-500' },
          fractionStyle,
        ]}
      >
        {fraction}
      </Text>
    </Text>
  );
}

export function BottomSheetModal({
  visible,
  title,
  subtitle,
  onClose,
  disabled,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!disabled) onClose();
      }}
    >
      <View style={styles.sheetOverlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (!disabled) onClose();
          }}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <View
          style={[
            styles.sheetContainer,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.md },
          ]}
        >
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={styles.sheetTitle}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.sheetSubtitle}>{subtitle}</Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={`Close ${title}`}
              style={({ pressed }) => [
                styles.iconButton,
                styles.iconButtonSubtle,
                pressed ? styles.pressed : null,
              ]}
            >
              <Icon name="close" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.sheetContent}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function FloatingAddButton({
  onPress,
  label = 'Add transaction',
}: {
  onPress: () => void;
  label?: string;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.fab,
        pressed ? styles.fabPressed : null,
      ]}
    >
      <Icon name="add" size={24} color={colors.onPrimary} />
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    topBar: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    topBarLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minWidth: 0,
    },
    topBarTitles: {
      flex: 1,
      minWidth: 0,
    },
    topBarTitle: {
      ...typography.title,
      color: colors.textPrimary,
    },
    topBarTitleCompact: {
      ...typography.headline,
      fontSize: 20,
      color: colors.textPrimary,
    },
    topBarSubtitle: {
      ...typography.meta,
      color: colors.textSecondary,
      marginTop: 2,
    },
    topBarRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      flexShrink: 0,
    },
    backButton: {
      marginLeft: -spacing.xs,
    },
    iconButton: {
      ...touchTargetStyle,
      width: 48,
      height: 48,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconButtonSubtle: {
      backgroundColor: 'transparent',
    },
    iconButtonAccent: {
      backgroundColor: colors.primary,
    },
    iconButtonPressed: {
      backgroundColor: colors.surfaceElevated,
    },
    badgeDot: {
      position: 'absolute',
      top: 6,
      right: 6,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    badgeDotText: {
      fontSize: 10,
      fontFamily: 'Inter-700',
      color: colors.onPrimary,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    cardPadded: {
      padding: spacing.lg,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
      gap: spacing.sm,
    },
    sectionHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.sm,
      flex: 1,
      minWidth: 0,
    },
    sectionTitle: {
      ...typography.section,
      flexShrink: 1,
      color: colors.textPrimary,
    },
    sectionMeta: {
      ...typography.caption,
      flexShrink: 1,
      color: colors.textSecondary,
    },
    sectionAction: {
      ...touchTargetStyle,
      flexShrink: 0,
      justifyContent: 'center',
      alignItems: 'flex-end',
      paddingHorizontal: spacing.xs,
    },
    sectionActionText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.primary,
    },
    pill: {
      alignSelf: 'flex-start',
      flexShrink: 0,
      borderRadius: radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    pillText: {
      ...typography.caption,
      fontSize: 11,
      fontFamily: 'Inter-600',
    },
    sheetOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.52)',
      justifyContent: 'flex-end',
    },
    sheetContainer: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      borderTopWidth: 1,
      borderColor: colors.borderSubtle,
      maxHeight: '90%',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
    },
    sheetHandle: {
      alignSelf: 'center',
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderControl,
      opacity: 0.45,
      marginBottom: spacing.sm,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    sheetTitle: {
      ...typography.headline,
      fontSize: 19,
      color: colors.textPrimary,
    },
    sheetSubtitle: {
      ...typography.meta,
      color: colors.textSecondary,
      marginTop: 2,
    },
    sheetContent: {
      paddingBottom: spacing.md,
    },
    fab: {
      ...touchTargetStyle,
      position: 'absolute',
      right: spacing.lg,
      bottom: spacing.lg,
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      ...elevation,
    },
    fabPressed: {
      backgroundColor: colors.primaryDark,
      transform: [{ scale: 0.96 }],
    },
    pressed: {
      opacity: 0.72,
    },
  });

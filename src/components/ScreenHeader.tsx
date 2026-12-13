import { Pressable, StyleSheet, Text, View } from 'react-native';

import { touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';
import { Icon } from './Icon';

export default function ScreenHeader({
  title,
  subtitle,
  onSettingsPress,
}: {
  title: string;
  subtitle?: string;
  onSettingsPress?: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      <View style={styles.textContainer}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {onSettingsPress ? (
        <Pressable
          onPress={onSettingsPress}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          accessibilityHint="Change appearance and view app information"
          style={({ pressed }) => [
            styles.settingsButton,
            pressed ? styles.settingsButtonPressed : null,
          ]}
        >
          <Icon name="tune" size={20} color={colors.textPrimary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: spacing.lg,
      gap: spacing.sm,
    },
    textContainer: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      ...typography.title,
      color: colors.textPrimary,
    },
    subtitle: {
      ...typography.meta,
      marginTop: spacing.xs,
      color: colors.textSecondary,
    },
    settingsButton: {
      ...touchTargetStyle,
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      backgroundColor: colors.surface,
    },
    settingsButtonPressed: {
      opacity: 0.72,
    },
  });

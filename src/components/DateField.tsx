import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { defaultDatePicker } from '../lib/datePicker';
import { touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { type ThemeColors, radius, spacing, typography } from '../theme/theme';
import { Icon } from './Icon';

type DateFieldProps = {
  label?: string;
  accessibilityLabel: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string;
};

export function DateField({
  label,
  accessibilityLabel,
  value,
  onChange,
  disabled = false,
  error,
}: DateFieldProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [pickError, setPickError] = useState('');
  const message = pickError || error;

  const pick = async () => {
    try {
      setPickError('');
      const picked = await defaultDatePicker.pickDate(value);
      if (picked) onChange(picked);
    } catch (err) {
      setPickError(err instanceof Error ? err.message : 'Could not open the date picker.');
    }
  };

  return (
    <View style={styles.fieldGroup}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View style={styles.inputRow}>
        <TextInput
          style={[styles.input, message ? styles.inputError : null]}
          value={value}
          onChangeText={onChange}
          editable={!disabled}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={accessibilityLabel}
        />
        <Pressable
          disabled={disabled}
          style={({ pressed }) => [styles.pickBtn, pressed ? styles.pressed : null]}
          onPress={() => void pick()}
          accessibilityRole="button"
          accessibilityLabel={`Pick ${accessibilityLabel.toLowerCase()}`}
        >
          <Icon name="calendar_month" size={22} color={colors.primary} />
        </Pressable>
      </View>
      {message ? (
        <Text accessibilityRole="alert" style={styles.errorText}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    fieldGroup: {
      gap: spacing.xs + 2,
    },
    fieldLabel: {
      ...typography.overline,
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    input: {
      flex: 1,
      minWidth: 140,
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.borderControl,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      ...typography.body,
      color: colors.textPrimary,
    },
    inputError: {
      borderColor: colors.danger,
    },
    pickBtn: {
      ...touchTargetStyle,
      width: 48,
      height: 48,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderControl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    errorText: {
      ...typography.caption,
      color: colors.danger,
    },
    pressed: {
      opacity: 0.72,
    },
  });

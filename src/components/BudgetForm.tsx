import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { validateBudgetForm } from '../lib/budgetForm';
import { amountMinorToInput, refreshAmountError } from '../lib/money';
import type { Category, NewBudgetInput } from '../storage';
import { touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

export interface BudgetFormValues {
  categoryId: number | null;
  amountMinor: number;
}

export interface BudgetFormProps {
  categories: Category[];
  initialCategoryId?: number | null;
  initialValues?: BudgetFormValues;
  onSave: (input: NewBudgetInput) => Promise<void>;
  onDelete?: () => Promise<boolean>;
  onCancel: () => void;
}

type FieldErrors = { amountMinor?: string; form?: string };

function toMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Could not update the budget. Please try again.';
}

export default function BudgetForm({
  categories,
  initialCategoryId = null,
  initialValues,
  onSave,
  onDelete,
  onCancel,
}: BudgetFormProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [categoryId, setCategoryId] = useState<number | null>(
    () => initialValues?.categoryId ?? initialCategoryId
  );
  const [amount, setAmount] = useState(() =>
    initialValues ? amountMinorToInput(initialValues.amountMinor) : ''
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const editing = initialValues !== undefined;

  const handleAmountChange = (text: string) => {
    setAmount(text);
    setErrors((prev) => refreshAmountError(prev, text));
  };

  const handleSubmit = async () => {
    if (busyRef.current) return;

    const validation = validateBudgetForm(amount, categoryId, categories);
    if (!validation.ok) {
      setErrors({ [validation.field]: validation.message });
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setErrors({});
    try {
      await onSave(validation.input);
      onCancel();
    } catch (error) {
      setErrors({ form: toMessage(error) });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (busyRef.current || !onDelete) return;

    busyRef.current = true;
    setBusy(true);
    setErrors({});
    try {
      if (await onDelete()) onCancel();
    } catch (error) {
      setErrors({ form: toMessage(error) });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const scopeLabel =
    categoryId === null
      ? 'Overall'
      : (categories.find((category) => category.id === categoryId)?.name ??
        'Selected category');

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Applies to</Text>
      {editing ? (
        <View
          style={styles.lockedScope}
          accessible
          accessibilityLabel={`Budget scope: ${scopeLabel}`}
        >
          <Text style={styles.lockedScopeText}>{scopeLabel}</Text>
        </View>
      ) : (
        <View
          style={styles.scopeOptions}
          accessibilityRole="radiogroup"
          accessibilityLabel="Budget scope"
        >
          <Pressable
            onPress={() => {
              setCategoryId(null);
              setErrors({});
            }}
            disabled={busy}
            accessibilityRole="radio"
            accessibilityLabel="Overall monthly limit"
            accessibilityState={{
              selected: categoryId === null,
              disabled: busy,
            }}
            style={({ pressed }) => [
              styles.option,
              categoryId === null ? styles.optionSelected : null,
              pressed && !busy ? styles.pressed : null,
            ]}
          >
            <Text
              style={[
                styles.optionText,
                categoryId === null ? styles.optionTextSelected : null,
              ]}
            >
              Overall
            </Text>
          </Pressable>
          {categories.map((category) => {
            const selected = categoryId === category.id;
            return (
              <Pressable
                key={category.id}
                onPress={() => {
                  setCategoryId(category.id);
                  setErrors({});
                }}
                disabled={busy}
                accessibilityRole="radio"
                accessibilityLabel={`${category.name} category`}
                accessibilityState={{ selected, disabled: busy }}
                style={({ pressed }) => [
                  styles.option,
                  selected ? styles.optionSelected : null,
                  pressed && !busy ? styles.pressed : null,
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    selected ? styles.optionTextSelected : null,
                  ]}
                >
                  {category.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {!editing && categories.length === 0 ? (
        <Text style={styles.helperText}>
          No expense categories yet. The overall limit is still available.
        </Text>
      ) : null}

      <Text style={[styles.label, styles.labelSpaced]}>Monthly limit (₹)</Text>
      <TextInput
        value={amount}
        onChangeText={handleAmountChange}
        keyboardType="decimal-pad"
        placeholder="0.00"
        placeholderTextColor={colors.textSecondary}
        maxLength={18}
        editable={!busy}
        accessibilityLabel="Monthly limit in rupees"
        accessibilityHint="Enter an amount in rupees and paise, for example 5000 or 5000.50"
        style={[styles.input, errors.amountMinor ? styles.inputError : null]}
      />
      {errors.amountMinor ? (
        <Text
          style={styles.errorText}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {errors.amountMinor}
        </Text>
      ) : (
        <Text style={styles.helperText}>Up to 2 decimals (paise)</Text>
      )}

      {errors.form ? (
        <Text
          style={styles.errorText}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {errors.form}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          onPress={onCancel}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Cancel budget edit"
          accessibilityState={{ disabled: busy }}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed && !busy ? styles.pressed : null,
          ]}
        >
          <Text style={styles.secondaryButtonText}>Cancel</Text>
        </Pressable>
        <Pressable
          onPress={() => void handleSubmit()}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={editing ? 'Save limit' : 'Add limit'}
          accessibilityState={{ disabled: busy }}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && !busy ? styles.primaryButtonPressed : null,
            busy ? styles.disabled : null,
          ]}
        >
          {busy ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.primaryButtonText}>
              {editing ? 'Save limit' : 'Add limit'}
            </Text>
          )}
        </Pressable>
      </View>

      {editing && onDelete ? (
        <Pressable
          onPress={() => void handleDelete()}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Remove limit"
          accessibilityState={{ disabled: busy }}
          style={({ pressed }) => [
            styles.deleteButton,
            pressed && !busy ? styles.pressed : null,
          ]}
        >
          <Text style={styles.deleteButtonText}>Remove limit</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      gap: spacing.xs,
    },
    label: {
      ...typography.overline,
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    labelSpaced: {
      marginTop: spacing.md,
    },
    scopeOptions: {
      marginTop: spacing.xs,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    option: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderControl,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    optionText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
    },
    optionTextSelected: {
      color: colors.onPrimary,
    },
    lockedScope: {
      marginTop: spacing.xs,
      minHeight: 48,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceElevated,
      paddingHorizontal: spacing.md,
      justifyContent: 'center',
    },
    lockedScopeText: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    input: {
      marginTop: spacing.xs,
      minHeight: 52,
      borderWidth: 1,
      borderColor: colors.borderControl,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      ...typography.metricMedium,
      fontSize: 20,
      color: colors.textPrimary,
    },
    inputError: {
      borderColor: colors.danger,
      backgroundColor: colors.errorBackground,
    },
    helperText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    errorText: {
      ...typography.caption,
      color: colors.danger,
      marginTop: spacing.xs,
    },
    actions: {
      marginTop: spacing.lg,
      flexDirection: 'row',
      gap: spacing.sm,
    },
    primaryButton: {
      ...touchTargetStyle,
      flex: 1,
      minHeight: 50,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    primaryButtonPressed: {
      backgroundColor: colors.primaryDark,
    },
    primaryButtonText: {
      ...typography.bodyMedium,
      color: colors.onPrimary,
    },
    secondaryButton: {
      ...touchTargetStyle,
      minHeight: 50,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderControl,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    secondaryButtonText: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    deleteButton: {
      ...touchTargetStyle,
      marginTop: spacing.sm,
      alignSelf: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    deleteButtonText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.danger,
    },
    pressed: {
      opacity: 0.72,
    },
    disabled: {
      opacity: 0.6,
    },
  });

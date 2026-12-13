import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { todayISO } from '../lib/dates';
import {
  amountMinorToInput,
  parseAmountToMinorUnits,
  refreshAmountError,
} from '../lib/money';
import { useTransactions } from '../state/TransactionsContext';
import {
  validateTransactionInput,
  type Category,
  type NewCategoryInput,
  type NewTransactionInput,
  type TransactionType,
  type ValidationField,
} from '../storage';
import { touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';
import CategoryPicker from './CategoryPicker';

type FieldErrors = Partial<Record<ValidationField | 'form', string>>;

export interface TransactionFormValues {
  type: TransactionType;
  amountMinor: number;
  date: string;
  description: string | null;
  categoryId: number;
  accountId?: number | null;
}

export interface TransactionFormProps {
  categories: Category[];
  onSubmit: (input: NewTransactionInput) => Promise<void>;
  onCreateCategory: (input: NewCategoryInput) => Promise<Category>;
  onEditCategories?: (type: TransactionType) => void;
  initialValues?: TransactionFormValues;
  submitLabel?: string;
}

const OPTIONS: Array<{ value: TransactionType; label: string }> = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
];

function yesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Could not save the transaction. Please try again.';
}

export default function TransactionForm({
  categories,
  onSubmit,
  onCreateCategory,
  onEditCategories,
  initialValues,
  submitLabel = 'Save transaction',
}: TransactionFormProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { accounts } = useTransactions();
  const [accountId, setAccountId] = useState<number | null>(
    () => initialValues?.accountId ?? null
  );
  const [accountChanged, setAccountChanged] = useState(false);
  const [type, setType] = useState<TransactionType>(
    () => initialValues?.type ?? 'expense'
  );
  const [amount, setAmount] = useState(() =>
    initialValues ? amountMinorToInput(initialValues.amountMinor) : ''
  );
  const [date, setDate] = useState(() => initialValues?.date ?? todayISO());
  const [description, setDescription] = useState(
    () => initialValues?.description ?? ''
  );
  const [categoryId, setCategoryId] = useState<number | null>(
    () => initialValues?.categoryId ?? null
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const initialSignature = initialValues
    ? `${initialValues.type}|${initialValues.amountMinor}|${initialValues.date}|${initialValues.description ?? ''}|${initialValues.categoryId}|${initialValues.accountId ?? ''}`
    : '';
  useEffect(() => {
    setType(initialValues?.type ?? 'expense');
    setAmount(initialValues ? amountMinorToInput(initialValues.amountMinor) : '');
    setDate(initialValues?.date ?? todayISO());
    setDescription(initialValues?.description ?? '');
    setCategoryId(initialValues?.categoryId ?? null);
    setAccountId(initialValues?.accountId ?? null);
    setAccountChanged(false);
    setErrors({});
    submittingRef.current = false;
    setSubmitting(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSignature]);

  const categoriesForType = categories.filter(
    (category) => category.type === type
  );

  useEffect(() => {
    if (categoryId !== null) return;
    const first = categories.find((category) => category.type === type);
    if (first) setCategoryId(first.id);
  }, [categories, type, categoryId]);

  const handleAmountChange = (text: string) => {
    setAmount(text);
    setErrors((prev) => refreshAmountError(prev, text));
  };

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    setCategoryId((current) => {
      if (current === null) return null;
      const stillValid = categories.some(
        (category) => category.id === current && category.type === next
      );
      return stillValid ? current : null;
    });
    setErrors((prev) => {
      if (!prev.categoryId) return prev;
      const nextErrors = { ...prev };
      delete nextErrors.categoryId;
      return nextErrors;
    });
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;

    const parsedAmount = parseAmountToMinorUnits(amount);
    const validation = validateTransactionInput({
      type,
      amountMinor: parsedAmount.ok ? parsedAmount.amountMinor : undefined,
      date,
      description,
    });

    const nextErrors: FieldErrors = {};
    for (const issue of validation.errors) {
      if (issue.field !== 'amountMinor') nextErrors[issue.field] = issue.message;
    }
    if (!parsedAmount.ok) {
      nextErrors.amountMinor = parsedAmount.error;
    } else {
      const amountIssue = validation.errors.find(
        (issue) => issue.field === 'amountMinor'
      );
      if (amountIssue) nextErrors.amountMinor = amountIssue.message;
    }
    const categoryIsAvailable = categoriesForType.some(
      (category) => category.id === categoryId
    );
    if (!categoryIsAvailable) nextErrors.categoryId = 'Choose a category.';
    setErrors(nextErrors);

    if (
      !validation.ok ||
      !validation.value ||
      !parsedAmount.ok ||
      categoryId === null ||
      !categoryIsAvailable
    ) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit({
        ...validation.value,
        categoryId,
        ...(!initialValues || accountChanged ? { accountId } : {}),
      });
      if (!initialValues) {
        setAmount('');
        setDescription('');
        setDate(todayISO());
        setCategoryId(categoriesForType[0]?.id ?? null);
      }
      setErrors({});
    } catch (error) {
      setErrors({ form: toMessage(error) });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const today = todayISO();
  const yesterday = yesterdayISO();

  return (
    <View style={styles.form}>
      {/* Type Segmented Switch */}
      <View style={styles.segment} accessibilityRole="radiogroup">
        {OPTIONS.map((option) => {
          const selected = type === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => handleTypeChange(option.value)}
              disabled={submitting}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, disabled: submitting }}
              style={[
                styles.segmentOption,
                selected &&
                  (option.value === 'income'
                    ? styles.segmentIncome
                    : styles.segmentExpense),
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  selected &&
                    (option.value === 'income'
                      ? styles.segmentIncomeText
                      : styles.segmentExpenseText),
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Hero Amount Card */}
      <View style={styles.amountCard}>
        <Text style={styles.overline}>AMOUNT</Text>
        <View style={styles.amountInputRow}>
          <Text
            style={[
              styles.currencyPrefix,
              type === 'income' ? styles.incomeAccent : null,
            ]}
          >
            ₹
          </Text>
          <TextInput
            value={amount}
            onChangeText={handleAmountChange}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.textSecondary}
            maxLength={18}
            editable={!submitting}
            accessibilityLabel="Amount in rupees"
            accessibilityHint="Enter an amount in rupees and paise, for example 125 or 125.50"
            style={[
              styles.amountInput,
              errors.amountMinor ? styles.amountInputError : null,
            ]}
          />
        </View>
        {errors.amountMinor ? (
          <Text
            style={styles.errorText}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            {errors.amountMinor}
          </Text>
        ) : null}
      </View>

      {/* Details Card */}
      <View style={styles.sectionCard}>
        <Text style={styles.overline}>CATEGORY</Text>
        <CategoryPicker
          categories={categoriesForType}
          type={type}
          selectedId={categoryId}
          onSelect={(id) => {
            setCategoryId(id);
            setErrors((prev) => {
              if (!prev.categoryId) return prev;
              const nextErrors = { ...prev };
              delete nextErrors.categoryId;
              return nextErrors;
            });
          }}
          onCreateCategory={onCreateCategory}
          onEditCategories={
            onEditCategories ? () => onEditCategories(type) : undefined
          }
          disabled={submitting}
        />
        {errors.categoryId ? (
          <Text
            style={styles.errorText}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            {errors.categoryId}
          </Text>
        ) : null}

        {accounts.length > 0 ? (
          <>
            <Text style={[styles.overline, styles.spacedLabel]}>ACCOUNT</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.accountRow}
              accessibilityRole="radiogroup"
              accessibilityLabel="Account"
            >
              {[{ id: null, name: 'None' }, ...accounts].map((account) => {
                const selected = accountId === account.id;
                return (
                  <Pressable
                    key={account.id ?? 'none'}
                    accessibilityRole="radio"
                    accessibilityLabel={account.name}
                    accessibilityState={{ selected, disabled: submitting }}
                    disabled={submitting}
                    onPress={() => {
                      setAccountId(account.id);
                      setAccountChanged(true);
                    }}
                    style={[
                      styles.accountOption,
                      selected ? styles.accountOptionSelected : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.accountText,
                        selected ? styles.accountTextSelected : null,
                      ]}
                    >
                      {account.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}
        {accountId !== null && !accounts.some((a) => a.id === accountId) ? (
          <Text style={styles.helperText}>
            Previously linked account is unavailable.
          </Text>
        ) : null}

        <Text style={[styles.overline, styles.spacedLabel]}>DATE</Text>
        <View style={styles.dateRow}>
          <Pressable
            onPress={() => setDate(today)}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Set date to today"
            style={[
              styles.datePreset,
              date === today ? styles.datePresetActive : null,
            ]}
          >
            <Text
              style={[
                styles.datePresetText,
                date === today ? styles.datePresetTextActive : null,
              ]}
            >
              Today
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setDate(yesterday)}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Set date to yesterday"
            style={[
              styles.datePreset,
              date === yesterday ? styles.datePresetActive : null,
            ]}
          >
            <Text
              style={[
                styles.datePresetText,
                date === yesterday ? styles.datePresetTextActive : null,
              ]}
            >
              Yesterday
            </Text>
          </Pressable>
          <TextInput
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.textSecondary}
            maxLength={10}
            autoCapitalize="none"
            editable={!submitting}
            accessibilityLabel="Date in YYYY-MM-DD format"
            accessibilityHint="Enter a calendar date, for example 2026-11-21"
            style={[styles.dateInput, errors.date ? styles.inputError : null]}
          />
        </View>
        {errors.date ? (
          <Text
            style={styles.errorText}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            {errors.date}
          </Text>
        ) : null}

        <Text style={[styles.overline, styles.spacedLabel]}>
          NOTE (OPTIONAL)
        </Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="What was this for? (use #tags to group)"
          placeholderTextColor={colors.textSecondary}
          multiline
          maxLength={120}
          editable={!submitting}
          accessibilityLabel="Description, optional"
          style={[
            styles.input,
            styles.multiline,
            errors.description ? styles.inputError : null,
          ]}
        />
        {errors.description ? (
          <Text
            style={styles.errorText}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            {errors.description}
          </Text>
        ) : null}
      </View>

      {errors.form ? (
        <Text
          style={styles.errorText}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {errors.form}
        </Text>
      ) : null}

      <Pressable
        onPress={() => void handleSubmit()}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel={submitLabel}
        accessibilityState={{ disabled: submitting }}
        style={({ pressed }) => [
          styles.submitButton,
          pressed && !submitting ? styles.submitPressed : null,
          submitting ? styles.submitDisabled : null,
        ]}
      >
        {submitting ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={styles.submitText}>{submitLabel}</Text>
        )}
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    form: {
      gap: spacing.md,
    },
    overline: {
      ...typography.overline,
      color: colors.textSecondary,
    },
    spacedLabel: {
      marginTop: spacing.lg,
    },
    segment: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceElevated,
      borderRadius: radius.md,
      padding: 4,
      gap: 4,
    },
    segmentOption: {
      ...touchTargetStyle,
      flex: 1,
      borderRadius: radius.sm + 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segmentExpense: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    segmentIncome: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    segmentText: {
      ...typography.bodyMedium,
      fontSize: 14,
      color: colors.textSecondary,
    },
    segmentExpenseText: {
      color: colors.expense,
    },
    segmentIncomeText: {
      color: colors.income,
    },
    amountCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      padding: spacing.lg,
      gap: spacing.xs,
    },
    amountInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    currencyPrefix: {
      ...typography.metric,
      color: colors.textSecondary,
    },
    incomeAccent: {
      color: colors.income,
    },
    amountInput: {
      flex: 1,
      minHeight: 52,
      ...typography.metric,
      color: colors.textPrimary,
      padding: 0,
    },
    amountInputError: {
      color: colors.danger,
    },
    sectionCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      padding: spacing.lg,
    },
    accountRow: {
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    accountOption: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderControl,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    accountOptionSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    accountText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
    },
    accountTextSelected: {
      color: colors.onPrimary,
    },
    dateRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    datePreset: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderControl,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    datePresetActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    datePresetText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
    },
    datePresetTextActive: {
      color: colors.onPrimary,
    },
    dateInput: {
      flex: 1,
      minWidth: 140,
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.borderControl,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.sm + 2,
      ...typography.body,
      fontSize: 14,
      color: colors.textPrimary,
    },
    input: {
      marginTop: spacing.sm,
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.borderControl,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
      ...typography.body,
      color: colors.textPrimary,
    },
    multiline: {
      minHeight: 76,
      textAlignVertical: 'top',
    },
    inputError: {
      borderColor: colors.danger,
      backgroundColor: colors.errorBackground,
    },
    helperText: {
      ...typography.caption,
      marginTop: spacing.xs,
      color: colors.textSecondary,
    },
    errorText: {
      ...typography.caption,
      marginTop: spacing.xs,
      color: colors.danger,
    },
    submitButton: {
      ...touchTargetStyle,
      minHeight: 54,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      marginTop: spacing.xs,
    },
    submitPressed: {
      backgroundColor: colors.primaryDark,
    },
    submitDisabled: {
      opacity: 0.65,
    },
    submitText: {
      ...typography.bodyMedium,
      fontSize: 16,
      color: colors.onPrimary,
    },
  });

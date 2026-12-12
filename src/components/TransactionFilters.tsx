import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  normalizeDateBounds,
  type TransactionFilters as FilterValues,
} from '../lib/transactionFilters';
import type { Category, TransactionType } from '../storage';
import { touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isPartialDate(value?: string): boolean {
  return !!value && !ISO_DATE_RE.test(value);
}

function hasInvalidRange(dateFrom?: string, dateTo?: string): boolean {
  try {
    normalizeDateBounds(dateFrom, dateTo);
    return false;
  } catch {
    return true;
  }
}

export default function TransactionFiltersBar({
  categories,
  value,
  onChange,
  onClear,
  active,
}: {
  categories: Category[];
  value: FilterValues;
  onChange: (next: FilterValues) => void;
  onClear: () => void;
  active: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const showDateHint =
    isPartialDate(value.dateFrom) ||
    isPartialDate(value.dateTo) ||
    hasInvalidRange(value.dateFrom, value.dateTo);

  const typeOptions: Array<{ label: string; value?: TransactionType }> = [
    { label: 'All' },
    { label: 'Expense', value: 'expense' },
    { label: 'Income', value: 'income' },
  ];

  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel="Transaction filters"
    >
      <View style={styles.header}>
        <Text style={styles.sectionLabel}>Type</Text>
        {active ? (
          <Pressable
            onPress={onClear}
            accessibilityRole="button"
            accessibilityLabel="Clear filters"
            accessibilityHint="Removes all type, category and date filters"
            style={({ pressed }) => [
              styles.clearButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.clearText}>Reset all</Text>
          </Pressable>
        ) : null}
      </View>

      <View
        style={styles.segment}
        accessibilityRole="radiogroup"
        accessibilityLabel="Filter by type"
      >
        {typeOptions.map((option) => {
          const selected = value.type === option.value;
          return (
            <Pressable
              key={option.label}
              onPress={() => onChange({ ...value, type: option.value })}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.segmentOption,
                selected ? styles.segmentSelected : null,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  selected ? styles.segmentTextSelected : null,
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.sectionLabel, styles.spacedLabel]}>Category</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipScroll}
        accessibilityRole="radiogroup"
        accessibilityLabel="Filter by category"
      >
        <Pressable
          onPress={() => onChange({ ...value, categoryId: undefined })}
          accessibilityRole="radio"
          accessibilityLabel="All categories"
          accessibilityState={{ selected: value.categoryId === undefined }}
          style={({ pressed }) => [
            styles.chip,
            value.categoryId === undefined ? styles.chipSelected : null,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text
            style={[
              styles.chipText,
              value.categoryId === undefined ? styles.chipTextSelected : null,
            ]}
          >
            All
          </Text>
        </Pressable>
        {categories.map((category) => {
          const selected = value.categoryId === category.id;
          return (
            <Pressable
              key={category.id}
              onPress={() => onChange({ ...value, categoryId: category.id })}
              accessibilityRole="radio"
              accessibilityLabel={category.name}
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.chip,
                selected ? styles.chipSelected : null,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  selected ? styles.chipTextSelected : null,
                ]}
              >
                {category.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={[styles.sectionLabel, styles.spacedLabel]}>Date range</Text>
      <View style={styles.dateRow}>
        <TextInput
          value={value.dateFrom ?? ''}
          onChangeText={(text) => onChange({ ...value, dateFrom: text })}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="numbers-and-punctuation"
          accessibilityLabel="From date"
          accessibilityHint="Start date in YYYY-MM-DD format; leave blank for no start"
          style={[styles.dateInput, showDateHint ? styles.dateInputHint : null]}
        />
        <Text style={styles.dateSeparator}>to</Text>
        <TextInput
          value={value.dateTo ?? ''}
          onChangeText={(text) => onChange({ ...value, dateTo: text })}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="numbers-and-punctuation"
          accessibilityLabel="To date"
          accessibilityHint="End date in YYYY-MM-DD format; leave blank for no end"
          style={[styles.dateInput, showDateHint ? styles.dateInputHint : null]}
        />
      </View>
      {showDateHint ? (
        <Text
          style={styles.hintText}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          Use complete YYYY-MM-DD dates, with the start on or before the end.
        </Text>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      gap: spacing.xs,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    clearButton: {
      ...touchTargetStyle,
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
    },
    clearText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.primary,
    },
    pressed: {
      opacity: 0.72,
    },
    sectionLabel: {
      ...typography.overline,
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    spacedLabel: {
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    segment: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceElevated,
      borderRadius: radius.md,
      padding: 3,
      gap: 4,
    },
    segmentOption: {
      ...touchTargetStyle,
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm + 2,
    },
    segmentSelected: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    segmentText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
    },
    segmentTextSelected: {
      color: colors.textPrimary,
    },
    chipScroll: {
      gap: spacing.sm,
      paddingRight: spacing.md,
    },
    chip: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderControl,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    chipText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
    },
    chipTextSelected: {
      color: colors.onPrimary,
    },
    dateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    dateInput: {
      flex: 1,
      minWidth: 0,
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.borderControl,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      ...typography.body,
      fontSize: 14,
      color: colors.textPrimary,
    },
    dateInputHint: {
      borderColor: colors.danger,
      backgroundColor: colors.errorBackground,
    },
    dateSeparator: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    hintText: {
      ...typography.caption,
      marginTop: spacing.xs,
      color: colors.danger,
    },
  });

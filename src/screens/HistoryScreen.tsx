import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  type CompositeNavigationProp,
  useNavigation,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import EditTransactionModal from '../components/EditTransactionModal';
import { Icon } from '../components/Icon';
import {
  EmptyState,
  ErrorBanner,
  ErrorView,
  LoadingView,
} from '../components/StateViews';
import TransactionFiltersBar from '../components/TransactionFilters';
import TransactionList from '../components/TransactionList';
import {
  BottomSheetModal,
  FloatingAddButton,
  TopBar,
  TopBarIconButton,
} from '../components/ui/Primitives';
import { currentMonthBounds, formatDisplayDate } from '../lib/dates';
import { formatMinorUnits } from '../lib/money';
import { summarizeTransactions } from '../lib/summaries';
import {
  filterTransactions,
  type TransactionFilters,
} from '../lib/transactionFilters';
import {
  filterTransactionsByQueryAndTags,
  parseTags,
} from '../lib/transactionSearch';
import type { RootStackParamList, RootTabParamList } from '../navigation/types';
import { useTransactions } from '../state/TransactionsContext';
import type { NewTransactionInput, Transaction } from '../storage';
import { responsivePageWidthStyle, touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

type Navigation = CompositeNavigationProp<
  BottomTabNavigationProp<RootTabParamList, 'History'>,
  NativeStackNavigationProp<RootStackParamList>
>;

function toMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Please try again.';
}

function countActiveFilters(filters: TransactionFilters): number {
  let count = 0;
  if (filters.type !== undefined) count += 1;
  if (filters.categoryId !== undefined) count += 1;
  if (filters.dateFrom || filters.dateTo) count += 1;
  return count;
}

function hasActiveFilters(filters: TransactionFilters): boolean {
  return countActiveFilters(filters) > 0;
}

export default function HistoryScreen() {
  const {
    transactions,
    categories,
    status,
    error,
    refresh,
    updateTransaction,
    deleteTransaction,
    addCategory,
  } = useTransactions();
  const navigation = useNavigation<Navigation>();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const [showFilters, setShowFilters] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [filters, setFilters] = useState<TransactionFilters>({});
  const [query, setQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const now = new Date();
  const month = currentMonthBounds(now);
  const monthSummary = useMemo(
    () =>
      summarizeTransactions(
        transactions,
        categories,
        month.dateFrom,
        month.dateTo
      ),
    [transactions, categories, month.dateFrom, month.dateTo]
  );
  const monthOutflow = monthSummary.periodExpenseMinor;
  const previousMonth = currentMonthBounds(
    new Date(now.getFullYear(), now.getMonth() - 1, 1)
  );
  const previousOutflow = useMemo(
    () =>
      summarizeTransactions(
        transactions,
        categories,
        previousMonth.dateFrom,
        previousMonth.dateTo
      ).periodExpenseMinor,
    [transactions, categories, previousMonth.dateFrom, previousMonth.dateTo]
  );
  const change = previousOutflow
    ? Math.round(((monthOutflow - previousOutflow) / previousOutflow) * 100)
    : null;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  const { baseFiltered, filterError } = useMemo(() => {
    try {
      return {
        baseFiltered: filterTransactions(transactions, filters),
        filterError: null,
      };
    } catch (cause) {
      const { dateFrom, dateTo, ...rest } = filters;
      return {
        baseFiltered: filterTransactions(transactions, rest),
        filterError: toMessage(cause),
      };
    }
  }, [transactions, filters]);

  const availableTags = useMemo(() => {
    const seen = new Set<string>();
    const tags: string[] = [];
    for (const transaction of baseFiltered) {
      for (const tag of parseTags(transaction.description)) {
        const key = tag.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        tags.push(tag);
      }
    }
    tags.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
    if (selectedTag !== null && !seen.has(selectedTag.toLowerCase())) {
      tags.unshift(selectedTag);
    }
    return tags;
  }, [baseFiltered, selectedTag]);

  const visible = useMemo(
    () =>
      filterTransactionsByQueryAndTags(
        baseFiltered,
        categories,
        query,
        selectedTag ?? undefined
      ),
    [baseFiltered, categories, query, selectedTag]
  );

  const searching = query.trim() !== '' || selectedTag !== null;
  const activeFilterCount = countActiveFilters(filters);

  const handleDelete = useCallback(
    (transaction: Transaction) => {
      Alert.alert(
        'Delete transaction',
        `Delete this ${transaction.type} of ${formatMinorUnits(
          transaction.amountMinor
        )} on ${formatDisplayDate(transaction.date)}? This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                setActionError(null);
                try {
                  await deleteTransaction(transaction.id);
                } catch (cause) {
                  setActionError(toMessage(cause));
                }
              })();
            },
          },
        ]
      );
    },
    [deleteTransaction]
  );

  const handleEditSubmit = async (input: NewTransactionInput) => {
    if (!editing) return;
    await updateTransaction(editing.id, input);
  };

  const clearFilters = () => setFilters({});
  const clearSearch = () => {
    setQuery('');
    setSelectedTag(null);
  };
  const clearAll = () => {
    clearFilters();
    clearSearch();
  };

  const toggleTag = (tag: string) => {
    setSelectedTag((current) =>
      current !== null && current.toLowerCase() === tag.toLowerCase()
        ? null
        : tag
    );
  };

  const monthShort = now.toLocaleString('en-IN', { month: 'short' });

  const listHeader = (
    <View style={styles.listHeader}>
      {/* Recessed Search Input */}
      <View style={styles.searchBox}>
        <Icon name="search" size={18} color={colors.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={`Search ${transactions.length} transactions`}
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search transactions"
          accessibilityHint="Filters history by description, category name, or amount"
          style={styles.searchInput}
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery('')}
            accessibilityRole="button"
            accessibilityLabel="Clear search text"
            style={({ pressed }) => [
              styles.clearSearchButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Icon name="close" color={colors.textSecondary} size={18} />
          </Pressable>
        ) : null}
      </View>

      {/* Quick Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {[
          {
            label: 'All',
            onPress: () => setFilters({}),
            selected: !hasActiveFilters(filters),
          },
          {
            label: 'This month',
            onPress: () => setFilters(month),
            selected:
              filters.dateFrom === month.dateFrom &&
              filters.dateTo === month.dateTo,
          },
          {
            label: 'Expenses',
            onPress: () => setFilters({ type: 'expense' }),
            selected: filters.type === 'expense',
          },
          {
            label: 'Income',
            onPress: () => setFilters({ type: 'income' }),
            selected: filters.type === 'income',
          },
        ].map((chip) => (
          <Pressable
            key={chip.label}
            onPress={chip.onPress}
            accessibilityRole="button"
            accessibilityState={{ selected: chip.selected }}
            style={({ pressed }) => [
              styles.quickChip,
              chip.selected ? styles.quickChipSelected : null,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text
              style={[
                styles.quickChipText,
                chip.selected ? styles.quickChipTextSelected : null,
              ]}
            >
              {chip.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Optional Hashtag Chips */}
      {availableTags.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          accessibilityRole="radiogroup"
          accessibilityLabel="Filter by hashtag"
        >
          {availableTags.map((tag) => {
            const selected =
              selectedTag !== null &&
              selectedTag.toLowerCase() === tag.toLowerCase();
            return (
              <Pressable
                key={tag}
                onPress={() => toggleTag(tag)}
                accessibilityRole="radio"
                accessibilityLabel={`Filter by ${tag}`}
                accessibilityHint="Toggles this hashtag filter"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.tagChip,
                  selected ? styles.tagChipSelected : null,
                  pressed ? styles.pressed : null,
                ]}
              >
                <Text
                  style={[
                    styles.tagText,
                    selected ? styles.tagTextSelected : null,
                  ]}
                  numberOfLines={1}
                >
                  {tag}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {/* Slim Monthly Summary Strip (replaces bloated 180dp chart card) */}
      <Pressable
        onPress={() => navigation.navigate('Analytics')}
        accessibilityRole="button"
        accessibilityLabel={`${monthShort} outflow ${formatMinorUnits(monthOutflow)}, open analytics`}
        style={({ pressed }) => [
          styles.summaryStrip,
          pressed ? styles.pressed : null,
        ]}
      >
        <View style={styles.summaryStripLeft}>
          <Text style={styles.summaryStripLabel}>{monthShort} spent</Text>
          <Text
            style={styles.summaryStripAmount}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatMinorUnits(monthOutflow)}
          </Text>
          {change !== null ? (
            <Text style={styles.summaryStripDelta}>
              {change > 0 ? '+' : ''}
              {change}% vs last mo
            </Text>
          ) : null}
        </View>
        <View style={styles.summaryStripRight}>
          <Text style={styles.summaryStripLink}>Charts</Text>
          <Icon name="chevron_right" size={16} color={colors.primary} />
        </View>
      </Pressable>

      {/* Filter Bottom Sheet */}
      <BottomSheetModal
        visible={showFilters}
        title="Filter activity"
        onClose={() => setShowFilters(false)}
      >
        <TransactionFiltersBar
          categories={categories}
          value={filters}
          onChange={setFilters}
          onClear={clearFilters}
          active={hasActiveFilters(filters)}
        />
      </BottomSheetModal>
    </View>
  );

  const noMatches = (
    <View
      style={styles.centered}
      accessible
      accessibilityLabel="No transactions match the current search and filters"
    >
      <Icon name="filter_alt_off" size={40} color={colors.textSecondary} />
      <Text style={styles.stateTitle} accessibilityRole="header">
        No matches
      </Text>
      <Text style={styles.stateText}>
        {searching
          ? 'No transactions match this search. Try another term or clear filters.'
          : 'No transactions match these filters.'}
      </Text>
      {filterError ? (
        <Text style={styles.filterError} accessibilityRole="alert">
          {filterError}
        </Text>
      ) : null}
      <Pressable
        onPress={clearAll}
        accessibilityRole="button"
        accessibilityLabel="Clear search and filters"
        style={({ pressed }) => [
          styles.button,
          pressed ? styles.buttonPressed : null,
        ]}
      >
        <Text style={styles.buttonText}>Clear search and filters</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.headerWrap,
          { paddingTop: insets.top + spacing.sm },
        ]}
      >
        <TopBar
          title="Activity"
          right={
            <>
              <TopBarIconButton
                icon="tune"
                label="Filter transactions"
                badge={activeFilterCount}
                onPress={() => setShowFilters(true)}
              />
              <TopBarIconButton
                icon="person"
                label="Open settings"
                onPress={() => navigation.navigate('Settings')}
              />
            </>
          }
        />
      </View>

      {status === 'loading' ? <LoadingView /> : null}
      {status === 'error' ? (
        <ErrorView
          message={error ?? 'Unknown error.'}
          onRetry={() => void refresh()}
        />
      ) : null}
      {status === 'ready' ? (
        <>
          {error ? <ErrorBanner message={error} /> : null}
          {actionError ? <ErrorBanner message={actionError} /> : null}

          {transactions.length === 0 ? (
            <EmptyState onAdd={() => navigation.navigate('AddTransaction')} />
          ) : (
            <TransactionList
              transactions={visible}
              refreshing={refreshing}
              onRefresh={handleRefresh}
              onEdit={setEditing}
              onDelete={handleDelete}
              header={listHeader}
              emptyComponent={noMatches}
            />
          )}
        </>
      ) : null}

      <FloatingAddButton
        onPress={() => navigation.navigate('AddTransaction')}
        label="Add transaction"
      />

      <EditTransactionModal
        transaction={editing}
        categories={categories.filter(
          (category) =>
            !category.isArchived || category.id === editing?.categoryId
        )}
        onClose={() => setEditing(null)}
        onSubmit={(input) => handleEditSubmit(input)}
        onCreateCategory={addCategory}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    headerWrap: {
      ...responsivePageWidthStyle,
      paddingHorizontal: spacing.lg,
    },
    listHeader: {
      gap: spacing.sm + 2,
      marginBottom: spacing.xs,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 48,
      borderRadius: radius.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
    },
    searchInput: {
      flex: 1,
      minHeight: 44,
      ...typography.body,
      color: colors.textPrimary,
    },
    clearSearchButton: {
      ...touchTargetStyle,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.pill,
    },
    chipRow: {
      gap: spacing.sm,
      paddingVertical: 2,
    },
    quickChip: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickChipSelected: {
      backgroundColor: colors.textPrimary,
      borderColor: colors.textPrimary,
    },
    quickChipText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
    },
    quickChipTextSelected: {
      color: colors.background,
    },
    tagChip: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      backgroundColor: colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tagChipSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    tagText: {
      ...typography.caption,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
    },
    tagTextSelected: {
      color: colors.onPrimary,
    },
    summaryStrip: {
      ...touchTargetStyle,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    summaryStripLeft: {
      flexDirection: 'row',
      alignItems: 'baseline',
      flexWrap: 'wrap',
      gap: spacing.xs + 2,
      flex: 1,
    },
    summaryStripLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    summaryStripAmount: {
      ...typography.amount,
      fontSize: 14,
      color: colors.textPrimary,
    },
    summaryStripDelta: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    summaryStripRight: {
      flexDirection: 'row',
      flexShrink: 0,
      alignItems: 'center',
      gap: 2,
    },
    summaryStripLink: {
      ...typography.caption,
      fontFamily: 'Inter-600',
      color: colors.primary,
    },
    pressed: {
      opacity: 0.72,
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.xxl,
    },
    stateTitle: {
      ...typography.headline,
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
    filterError: {
      ...typography.caption,
      marginTop: spacing.sm,
      color: colors.danger,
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
  });

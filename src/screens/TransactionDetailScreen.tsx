import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import EditTransactionModal from '../components/EditTransactionModal';
import {
  IconBadge,
  PillBadge,
  SurfaceCard,
  TopBar,
} from '../components/ui/Primitives';
import { getCategoryVisual } from '../lib/categoryVisuals';
import { formatDisplayDate } from '../lib/dates';
import { formatMinorUnits } from '../lib/money';
import { parseTags } from '../lib/transactionSearch';
import type { RootStackParamList } from '../navigation/types';
import { useTransactions } from '../state/TransactionsContext';
import { responsivePageContentStyle, touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

export default function TransactionDetailScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'TransactionDetail'>) {
  const {
    transactions,
    categories,
    accounts,
    status,
    deleteTransaction,
    updateTransaction,
    addCategory,
  } = useTransactions();
  const { isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const transaction = transactions.find(
    (t) => t.id === route.params.transactionId
  );
  const category = categories.find(
    (item) => item.id === transaction?.categoryId
  );
  const account = accounts.find((item) => item.id === transaction?.accountId);

  const remove = () => {
    if (!transaction) return;
    Alert.alert(
      'Delete transaction',
      'Delete this transaction? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteTransaction(transaction.id)
              .then(() => navigation.goBack())
              .catch((cause) =>
                setError(
                  cause instanceof Error
                    ? cause.message
                    : 'Could not delete transaction.'
                )
              );
          },
        },
      ]
    );
  };

  const visual = getCategoryVisual(
    category?.name,
    transaction?.type ?? 'expense',
    isDark
  );
  const tags = transaction ? parseTags(transaction.description) : [];

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.headerWrap}>
        <TopBar
          title="Transaction"
          onBack={() => navigation.goBack()}
          backLabel="Go back"
        />
      </View>

      {!transaction ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>
            {status === 'loading'
              ? 'Loading transaction…'
              : 'This transaction is no longer available.'}
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            responsivePageContentStyle,
            {
              paddingHorizontal: spacing.lg,
              paddingBottom: Math.max(insets.bottom, spacing.xl) + spacing.lg,
              gap: spacing.lg,
            },
          ]}
        >
          {/* Centered Hero Summary */}
          <SurfaceCard style={styles.heroCard}>
            <IconBadge
              name={visual.icon}
              color={visual.fg}
              backgroundColor={visual.bg}
              size={56}
            />
            <Text style={styles.heroTitle}>
              {transaction.description || category?.name || 'Transaction'}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                styles.heroAmount,
                transaction.type === 'income' ? styles.incomeText : null,
              ]}
            >
              {transaction.type === 'income' ? '+' : '−'}
              {formatMinorUnits(transaction.amountMinor)}
            </Text>
            <Text style={styles.heroDate}>
              {formatDisplayDate(transaction.date)}
            </Text>
          </SurfaceCard>

          {/* Key-Value Details Card */}
          <SurfaceCard padded={false}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Type</Text>
              <PillBadge
                tone={transaction.type === 'income' ? 'income' : 'neutral'}
              >
                {transaction.type === 'income' ? 'Income' : 'Expense'}
              </PillBadge>
            </View>
            <View style={[styles.detailRow, styles.rowDivider]}>
              <Text style={styles.detailLabel}>Category</Text>
              <Text style={styles.detailValue}>
                {category?.name ?? 'Uncategorized'}
              </Text>
            </View>
            <View style={[styles.detailRow, styles.rowDivider]}>
              <Text style={styles.detailLabel}>Account</Text>
              <Text style={styles.detailValue}>
                {account
                  ? `${account.name}${account.maskedNumber ? ` · ••${account.maskedNumber}` : ''}`
                  : 'Unlinked'}
              </Text>
            </View>
            {tags.length > 0 ? (
              <View style={[styles.detailRow, styles.rowDivider]}>
                <Text style={styles.detailLabel}>Tags</Text>
                <View style={styles.tagsWrap}>
                  {tags.map((tag) => (
                    <PillBadge key={tag} tone="primary">
                      {tag}
                    </PillBadge>
                  ))}
                </View>
              </View>
            ) : null}
            {transaction.notes ? (
              <View style={[styles.memoBlock, styles.rowDivider]}>
                <Text style={styles.detailLabel}>Memo</Text>
                <Text style={styles.memoText}>{transaction.notes}</Text>
              </View>
            ) : null}
          </SurfaceCard>

          {error ? (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {error}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              onPress={() => setEditing(true)}
              accessibilityRole="button"
              accessibilityLabel="Edit transaction"
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed ? styles.primaryBtnPressed : null,
              ]}
            >
              <Text style={styles.primaryBtnText}>Edit transaction</Text>
            </Pressable>
            <Pressable
              onPress={remove}
              accessibilityRole="button"
              accessibilityLabel="Delete transaction"
              style={({ pressed }) => [
                styles.dangerBtn,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.dangerBtnText}>Delete transaction</Text>
            </Pressable>
          </View>
        </ScrollView>
      )}

      <EditTransactionModal
        transaction={editing ? (transaction ?? null) : null}
        categories={categories.filter(
          (item) => !item.isArchived || item.id === transaction?.categoryId
        )}
        onClose={() => setEditing(false)}
        onCreateCategory={addCategory}
        onSubmit={async (input) => {
          if (transaction) await updateTransaction(transaction.id, input);
        }}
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
      paddingHorizontal: spacing.lg,
    },
    emptyWrap: {
      padding: spacing.xl,
      alignItems: 'center',
    },
    emptyText: {
      ...typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    heroCard: {
      alignItems: 'center',
      paddingVertical: spacing.xl,
      gap: spacing.sm,
    },
    heroTitle: {
      ...typography.headline,
      fontSize: 20,
      color: colors.textPrimary,
      textAlign: 'center',
      marginTop: spacing.xs,
    },
    heroAmount: {
      ...typography.metric,
      color: colors.textPrimary,
    },
    incomeText: {
      color: colors.income,
    },
    heroDate: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    detailRow: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm + 2,
    },
    rowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    detailLabel: {
      ...typography.meta,
      flexShrink: 0,
      color: colors.textSecondary,
    },
    detailValue: {
      ...typography.bodyMedium,
      fontSize: 14,
      color: colors.textPrimary,
      flexShrink: 1,
      textAlign: 'right',
    },
    tagsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      gap: spacing.xs,
      flex: 1,
    },
    memoBlock: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      gap: spacing.xs,
    },
    memoText: {
      ...typography.body,
      color: colors.textPrimary,
    },
    errorText: {
      ...typography.caption,
      color: colors.danger,
      textAlign: 'center',
    },
    actions: {
      gap: spacing.sm,
    },
    primaryBtn: {
      ...touchTargetStyle,
      minHeight: 52,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnPressed: {
      backgroundColor: colors.primaryDark,
    },
    primaryBtnText: {
      ...typography.bodyMedium,
      color: colors.onPrimary,
    },
    dangerBtn: {
      ...touchTargetStyle,
      minHeight: 50,
      borderRadius: radius.md,
      backgroundColor: colors.subtleRed,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dangerBtnText: {
      ...typography.bodyMedium,
      color: colors.danger,
    },
    pressed: {
      opacity: 0.72,
    },
  });

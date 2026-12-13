import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { ReactElement } from 'react';
import {
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { groupActivityByDate } from '../lib/activity';
import { getCategoryVisual } from '../lib/categoryVisuals';
import { formatDisplayDate, todayISO } from '../lib/dates';
import { formatMinorUnits } from '../lib/money';
import type { RootStackParamList } from '../navigation/types';
import { useTransactions } from '../state/TransactionsContext';
import type { Transaction } from '../storage';
import { responsivePageWidthStyle, touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';
import { IconBadge } from './ui/Primitives';

export default function TransactionList({
  transactions,
  refreshing,
  onRefresh,
  header,
  emptyComponent,
}: {
  transactions: Transaction[];
  refreshing: boolean;
  onRefresh: () => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  header?: ReactElement;
  emptyComponent?: ReactElement;
}) {
  const { isDark, colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { categories, accounts } = useTransactions();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const today = todayISO();

  return (
    <SectionList
      sections={groupActivityByDate(transactions)}
      keyExtractor={(item) => String(item.id)}
      stickySectionHeadersEnabled={false}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        responsivePageWidthStyle,
        {
          flexGrow: 1,
          paddingHorizontal: spacing.lg,
          paddingBottom: 96,
        },
      ]}
      ListHeaderComponent={header}
      ListEmptyComponent={emptyComponent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[colors.primary]}
          tintColor={colors.primary}
        />
      }
      renderSectionHeader={({ section }) => (
        <View style={styles.sectionHeader}>
          <Text accessibilityRole="header" style={styles.sectionDate}>
            {section.date === today ? 'TODAY · ' : ''}
            {formatDisplayDate(section.date).toUpperCase()}
          </Text>
          <Text
            style={[
              styles.sectionTotal,
              section.total >= 0 ? styles.incomeText : null,
            ]}
          >
            {section.total >= 0 ? '+' : '−'}
            {formatMinorUnits(Math.abs(section.total))}
          </Text>
        </View>
      )}
      renderItem={({ item, index, section }) => {
        const category = categories.find((x) => x.id === item.categoryId);
        const account = accounts.find((x) => x.id === item.accountId);
        const visual = getCategoryVisual(category?.name, item.type, isDark);
        const isFirst = index === 0;
        const isLast = index === section.data.length - 1;
        const isIncome = item.type === 'income';
        const subtitle = [category?.name ?? 'Uncategorized', account?.name]
          .filter(Boolean)
          .join(' · ');

        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View ${item.description || category?.name || 'transaction'}, ${formatMinorUnits(item.amountMinor)}`}
            onPress={() =>
              navigation.navigate('TransactionDetail', {
                transactionId: item.id,
              })
            }
            style={({ pressed }) => [
              styles.row,
              isFirst ? styles.rowFirst : styles.rowDivider,
              isLast ? styles.rowLast : null,
              pressed ? styles.rowPressed : null,
            ]}
          >
            <IconBadge
              name={visual.icon}
              color={visual.fg}
              backgroundColor={visual.bg}
              size={40}
            />
            <View style={styles.rowBody}>
              <Text numberOfLines={1} style={styles.rowTitle}>
                {item.description || category?.name || 'Transaction'}
              </Text>
              <Text numberOfLines={1} style={styles.rowMeta}>
                {subtitle}
              </Text>
            </View>
            <Text style={[styles.rowAmount, isIncome ? styles.incomeText : null]}>
              {isIncome ? '+' : '−'}
              {formatMinorUnits(item.amountMinor)}
            </Text>
          </Pressable>
        );
      }}
    />
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.xs,
    },
    sectionDate: {
      ...typography.overline,
      flexShrink: 1,
      color: colors.textSecondary,
    },
    sectionTotal: {
      ...typography.caption,
      flexShrink: 0,
      fontFamily: 'Inter-600',
      fontVariant: ['tabular-nums'],
      color: colors.textSecondary,
    },
    row: {
      ...touchTargetStyle,
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.md + 2,
      paddingVertical: spacing.md,
      backgroundColor: colors.surface,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: colors.borderSubtle,
    },
    rowFirst: {
      borderTopWidth: 1,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
    },
    rowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    rowLast: {
      borderBottomWidth: 1,
      borderBottomLeftRadius: radius.lg,
      borderBottomRightRadius: radius.lg,
    },
    rowPressed: {
      backgroundColor: colors.surfaceElevated,
    },
    rowBody: {
      flex: 1,
      minWidth: 0,
    },
    rowTitle: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    rowMeta: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    rowAmount: {
      ...typography.amount,
      flexShrink: 0,
      color: colors.textPrimary,
    },
    incomeText: {
      color: colors.income,
    },
  });

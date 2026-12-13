import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import {
  IconBadge,
  PillBadge,
  SectionHeader,
  SurfaceCard,
  TopBar,
} from '../components/ui/Primitives';
import { formatTransactionsToCsv } from '../lib/csvExport';
import { getSyncStorage } from '../lib/database';
import { todayISO } from '../lib/dates';
import { defaultFileBridge } from '../lib/fileBridge';
import type { RootStackParamList } from '../navigation/types';
import { useTransactions } from '../state/TransactionsContext';
import { validateBackupPayload } from '../storage/backupValidation';
import type { SyncStorageInfo } from '../storage/types';
import { responsivePageContentStyle, touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

type Navigation = NativeStackNavigationProp<RootStackParamList, 'Data'>;

function formatSyncTimestamp(timestamp: number): string {
  if (!timestamp || timestamp <= 0) return 'No changes recorded yet';
  return new Date(timestamp).toLocaleString();
}

export default function DataManagementScreen() {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const navigation = useNavigation<Navigation>();
  const { transactions, categories, budgets, exportBackup, restoreBackup } =
    useTransactions();

  const [isExporting, setIsExporting] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);
  const [syncInfo, setSyncInfo] = useState<SyncStorageInfo | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const storage = await getSyncStorage();
        const info = await storage.getSyncInfo();
        if (!cancelled) {
          setSyncInfo(info);
          setSyncError(null);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setSyncError(
            err instanceof Error ? err.message : 'Sync status unavailable.'
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const incomeCount = transactions.filter((t) => t.type === 'income').length;
  const expenseCount = transactions.filter((t) => t.type === 'expense').length;
  const customCategoriesCount = categories.filter((c) => !c.isBuiltin).length;

  const handleExport = async () => {
    setIsExporting(true);
    setFeedback(null);
    try {
      const backup = await exportBackup();
      const jsonString = JSON.stringify(backup, null, 2);
      const filename = `ruvo-backup-${todayISO()}.json`;
      const saved = await defaultFileBridge.saveBackupFile(
        filename,
        jsonString
      );
      if (saved) {
        setFeedback({
          message: 'Backup exported and saved successfully.',
          isError: false,
        });
      }
    } catch (err: unknown) {
      setFeedback({
        message:
          err instanceof Error ? err.message : 'Failed to export backup.',
        isError: true,
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportCsv = async () => {
    if (transactions.length === 0) {
      setFeedback({ message: 'No transactions to export.', isError: true });
      return;
    }
    setIsExportingCsv(true);
    setFeedback(null);
    try {
      const csvString = formatTransactionsToCsv(transactions, categories);
      const filename = `ruvo-transactions-${todayISO()}.csv`;
      const saved = await defaultFileBridge.saveBackupFile(
        filename,
        csvString,
        'text/csv'
      );
      if (saved) {
        setFeedback({
          message: `Exported ${transactions.length} transactions as CSV.`,
          isError: false,
        });
      }
    } catch (err: unknown) {
      setFeedback({
        message:
          err instanceof Error ? err.message : 'Failed to export CSV report.',
        isError: true,
      });
    } finally {
      setIsExportingCsv(false);
    }
  };

  const handleRestore = async () => {
    setFeedback(null);
    try {
      const fileContent = await defaultFileBridge.pickBackupFile();
      if (!fileContent) return;

      let validated;
      try {
        validated = validateBackupPayload(fileContent);
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Invalid backup format.';
        setFeedback({ message: `Restore rejected: ${msg}`, isError: true });
        return;
      }

      const txCount = validated.data.transactions.length;
      const catCount = validated.data.categories.length;
      const budgetCount = validated.data.budgets.length;
      const exportDate = new Date(
        validated.meta.exportedAt
      ).toLocaleDateString();

      Alert.alert(
        'Confirm data restore',
        `This backup from ${exportDate} contains:\n• ${txCount} transactions\n• ${catCount} categories\n• ${budgetCount} budgets\n\nRestoring replaces all existing records on this device.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Backup current first',
            onPress: () => {
              void handleExport();
            },
          },
          {
            text: 'Replace & restore',
            style: 'destructive',
            onPress: async () => {
              setIsRestoring(true);
              try {
                const res = await restoreBackup(fileContent);
                setFeedback({
                  message: `Restored ${res.transactionsCount} transactions, ${res.categoriesCount} categories, and ${res.budgetsCount} budgets.`,
                  isError: false,
                });
              } catch (err: unknown) {
                const msg =
                  err instanceof Error ? err.message : 'Restore failed.';
                setFeedback({
                  message: `Restore error: ${msg}`,
                  isError: true,
                });
              } finally {
                setIsRestoring(false);
              }
            },
          },
        ]
      );
    } catch (err: unknown) {
      setFeedback({
        message:
          err instanceof Error ? err.message : 'Failed to pick backup file.',
        isError: true,
      });
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        responsivePageContentStyle,
        {
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.sm,
          paddingBottom: Math.max(insets.bottom, spacing.xl) + spacing.lg,
          gap: spacing.lg,
        },
      ]}
    >
      <TopBar
        title="Data & Backups"
        onBack={() => navigation.goBack()}
        backLabel="Back to Settings"
      />

      {feedback ? (
        <View
          style={[
            styles.banner,
            feedback.isError ? styles.bannerError : styles.bannerSuccess,
          ]}
          accessible
          accessibilityRole="alert"
          accessibilityLabel={feedback.message}
        >
          <Icon
            name={feedback.isError ? 'report_problem' : 'check_circle'}
            size={18}
            color={feedback.isError ? colors.expense : colors.income}
          />
          <Text
            style={[
              styles.bannerText,
              feedback.isError
                ? styles.bannerTextError
                : styles.bannerTextSuccess,
            ]}
          >
            {feedback.message}
          </Text>
        </View>
      ) : null}

      {/* On-Device Storage Summary */}
      <SurfaceCard style={styles.overviewCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.overline}>LOCAL STORAGE</Text>
          <PillBadge tone="income">Offline SQLite</PillBadge>
        </View>
        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{transactions.length}</Text>
            <Text style={styles.statLabel}>Transactions</Text>
            <Text style={styles.statDetail}>
              {incomeCount} in · {expenseCount} out
            </Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{categories.length}</Text>
            <Text style={styles.statLabel}>Categories</Text>
            <Text style={styles.statDetail}>{customCategoriesCount} custom</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{budgets.length}</Text>
            <Text style={styles.statLabel}>Budgets</Text>
            <Text style={styles.statDetail}>active</Text>
          </View>
        </View>
        <View style={styles.syncFooter}>
          <Text style={styles.metaText}>
            {syncError
              ? `Status unavailable: ${syncError}`
              : `Last updated: ${formatSyncTimestamp(syncInfo?.latestUpdatedAt ?? 0)}`}
          </Text>
        </View>
      </SurfaceCard>

      {/* Export & Recovery Actions */}
      <View>
        <SectionHeader title="Backup & export" />
        <SurfaceCard padded={false}>
          <Pressable
            onPress={() => void handleExport()}
            disabled={isExporting}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Export local backup"
            accessibilityHint="Saves a JSON backup file to your device via the file manager"
            style={({ pressed }) => [
              styles.actionRow,
              pressed ? styles.rowPressed : null,
              isExporting ? styles.disabled : null,
            ]}
          >
            <IconBadge
              name="download"
              size={38}
              color={colors.textPrimary}
              backgroundColor={colors.surfaceElevated}
            />
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Export JSON backup</Text>
              <Text style={styles.actionSubtitle}>
                Full portable copy of transactions, categories, and budgets
              </Text>
            </View>
            {isExporting ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Icon
                name="chevron_right"
                size={20}
                color={colors.textSecondary}
              />
            )}
          </Pressable>

          <Pressable
            onPress={() => void handleExportCsv()}
            disabled={isExportingCsv}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Export transactions as CSV"
            accessibilityHint="Saves all transactions to a CSV spreadsheet file on your device"
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowDivider,
              pressed ? styles.rowPressed : null,
              isExportingCsv ? styles.disabled : null,
            ]}
          >
            <IconBadge
              name="receipt_long"
              size={38}
              color={colors.textPrimary}
              backgroundColor={colors.surfaceElevated}
            />
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Export spreadsheet (CSV)</Text>
              <Text style={styles.actionSubtitle}>
                Compatible with Excel, Google Sheets, and accounting tools
              </Text>
            </View>
            {isExportingCsv ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Icon
                name="chevron_right"
                size={20}
                color={colors.textSecondary}
              />
            )}
          </Pressable>

          <Pressable
            onPress={() => void handleRestore()}
            disabled={isRestoring}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Restore backup file"
            accessibilityHint="Selects and restores a previously exported backup file"
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowDivider,
              pressed ? styles.rowPressed : null,
              isRestoring ? styles.disabled : null,
            ]}
          >
            <IconBadge
              name="autorenew"
              size={38}
              color={colors.textPrimary}
              backgroundColor={colors.surfaceElevated}
            />
            <View style={styles.actionInfo}>
              <Text style={styles.actionTitle}>Restore from backup</Text>
              <Text style={styles.actionSubtitle}>
                Validates a JSON backup and replaces data on this device
              </Text>
            </View>
            {isRestoring ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Icon
                name="chevron_right"
                size={20}
                color={colors.textSecondary}
              />
            )}
          </Pressable>
        </SurfaceCard>
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
    },
    bannerSuccess: {
      backgroundColor: colors.subtleGreen,
      borderColor: colors.income,
    },
    bannerError: {
      backgroundColor: colors.errorBackground,
      borderColor: colors.expense,
    },
    bannerText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      flex: 1,
    },
    bannerTextSuccess: {
      color: colors.income,
    },
    bannerTextError: {
      color: colors.expense,
    },
    overviewCard: {
      gap: spacing.md,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    overline: {
      ...typography.overline,
      flexShrink: 0,
      color: colors.textSecondary,
    },
    statsGrid: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    statBox: {
      flex: 1,
      minWidth: 0,
      backgroundColor: colors.surfaceElevated,
      padding: spacing.md,
      borderRadius: radius.md,
      alignItems: 'center',
      gap: 2,
    },
    statValue: {
      ...typography.metricMedium,
      color: colors.textPrimary,
    },
    statLabel: {
      ...typography.caption,
      fontFamily: 'Inter-600',
      color: colors.textPrimary,
      textAlign: 'center',
    },
    statDetail: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    syncFooter: {
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    metaText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    actionRow: {
      ...touchTargetStyle,
      minHeight: 72,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    rowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    rowPressed: {
      backgroundColor: colors.surfaceElevated,
    },
    actionInfo: {
      flex: 1,
      minWidth: 0,
    },
    actionTitle: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    actionSubtitle: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    disabled: {
      opacity: 0.55,
    },
  });

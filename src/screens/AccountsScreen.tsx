import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '../components/DateField';
import { Icon } from '../components/Icon';
import {
  AmountText,
  BottomSheetModal,
  PillBadge,
  ProgressBar,
  SectionHeader,
  SurfaceCard,
  TopBar,
  TopBarIconButton,
} from '../components/ui/Primitives';
import {
  ACCOUNT_KINDS,
  accountFormInput,
  customKindLabels,
  type AccountFormValues,
} from '../lib/accountForm';
import { todayISO } from '../lib/dates';
import { amountMinorToInput, formatMinorUnits } from '../lib/money';
import type { RootStackParamList } from '../navigation/types';
import { useTransactions } from '../state/TransactionsContext';
import type { Account } from '../storage/types';
import { responsivePageContentStyle, touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

function initialForm(account?: Account): AccountFormValues {
  return {
    name: account?.name ?? '',
    institution: account?.institution ?? '',
    kind: account?.kind ?? 'liquid',
    kindLabel: account?.kindLabel ?? null,
    openingBalance: account
      ? amountMinorToInput(account.openingBalanceMinor)
      : '0',
    openingDate: account?.openingDate ?? todayISO(),
    creditLimit:
      account?.creditLimitMinor != null
        ? amountMinorToInput(account.creditLimitMinor)
        : '',
    dueDate: account?.dueDate ?? '',
    subtitle: account?.subtitle ?? '',
    autoDebit: account?.autoDebit ?? false,
  };
}

function AccountFormSheet({
  account,
  onClose,
}: {
  account?: Account;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { accounts, addAccount, updateAccount, deleteAccount } = useTransactions();
  const [form, setForm] = useState(() => initialForm(account));
  const [showAdvanced, setShowAdvanced] = useState(Boolean(account?.subtitle));
  const customLabels = customKindLabels(accounts);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const set = (key: keyof AccountFormValues, value: string | boolean) =>
    setForm((old) => ({ ...old, [key]: value }));

  const save = async () => {
    if (busyRef.current) return;
    try {
      const input = accountFormInput(form, customLabels, account?.kindLabel ?? null);
      busyRef.current = true;
      setBusy(true);
      setError('');
      if (account) await updateAccount(account.id, input);
      else await addAccount(input);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save account.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const remove = () =>
    Alert.alert(
      'Delete account?',
      'Transactions remain, but will no longer be linked to this account.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (busyRef.current || !account) return;
            busyRef.current = true;
            setBusy(true);
            void deleteAccount(account.id)
              .then(onClose)
              .catch((e) =>
                setError(
                  e instanceof Error ? e.message : 'Could not delete account.'
                )
              )
              .finally(() => {
                busyRef.current = false;
                setBusy(false);
              });
          },
        },
      ]
    );

  const renderField = (
    label: string,
    key: keyof AccountFormValues,
    placeholder?: string,
    keyboard: 'default' | 'decimal-pad' = 'default'
  ) => (
    <View key={key} style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={form[key] as string}
        onChangeText={(value) => set(key, value)}
        editable={!busy}
        keyboardType={keyboard}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        style={styles.input}
      />
    </View>
  );

  const renderKindChip = (
    label: string,
    selected: boolean,
    onPress: () => void,
    accessibilityLabel = label
  ) => (
    <Pressable
      key={label}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.kindChip,
        selected ? styles.kindChipSelected : null,
        pressed ? styles.pressed : null,
      ]}
    >
      <Text
        style={[
          styles.kindChipText,
          selected ? styles.kindChipTextSelected : null,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <BottomSheetModal
      visible
      title={account ? 'Edit account' : 'Add account'}
      onClose={onClose}
      disabled={busy}
    >
      <View style={styles.formBody}>
        {renderField('Account name', 'name', 'e.g. HDFC Savings')}
        {renderField('Institution', 'institution', 'e.g. HDFC Bank')}

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Account type</Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Account kind"
            style={styles.kindRow}
          >
            {ACCOUNT_KINDS.map((kind) =>
              renderKindChip(kind, form.kindLabel === null && form.kind === kind, () =>
                setForm((old) => ({ ...old, kind, kindLabel: null }))
              )
            )}
            {customLabels.map((label) =>
              renderKindChip(label, form.kindLabel === label, () =>
                setForm((old) => ({
                  ...old,
                  kindLabel: label,
                  kind: accounts.find((a) => a.kindLabel === label)?.kind ?? old.kind,
                }))
              )
            )}
            {renderKindChip(
              '+',
              form.kindLabel !== null && !customLabels.includes(form.kindLabel),
              () => setForm((old) => ({ ...old, kindLabel: '' })),
              'Add a custom account type'
            )}
          </View>
        </View>

        {form.kindLabel !== null ? (
          <>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Type name</Text>
              <TextInput
                accessibilityLabel="Type name"
                value={form.kindLabel}
                onChangeText={(value) =>
                  setForm((old) => ({ ...old, kindLabel: value }))
                }
                editable={!busy}
                placeholder="e.g. Travel card"
                placeholderTextColor={colors.textSecondary}
                style={styles.input}
              />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Counts as</Text>
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel="Counts as"
                style={styles.kindRow}
              >
                {ACCOUNT_KINDS.map((kind) =>
                  renderKindChip(kind, form.kind === kind, () => set('kind', kind))
                )}
              </View>
            </View>
          </>
        ) : null}

        {renderField(
          'Opening balance (₹ · use - for debt)',
          'openingBalance',
          '0.00'
        )}

        {form.kind === 'credit' ? (
          <>
            {renderField(
              'Credit limit (₹, optional)',
              'creditLimit',
              '200000',
              'decimal-pad'
            )}
            <DateField
              label="Due date (optional)"
              accessibilityLabel="Due date"
              value={form.dueDate}
              onChange={(value) => set('dueDate', value)}
              disabled={busy}
            />
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Auto-debit enabled</Text>
              <Switch
                accessibilityLabel="Auto-debit"
                value={form.autoDebit}
                disabled={busy}
                trackColor={{
                  false: colors.surfaceElevated,
                  true: colors.primary,
                }}
                onValueChange={(value) => set('autoDebit', value)}
              />
            </View>
          </>
        ) : null}

        <Pressable
          onPress={() => setShowAdvanced((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel="Toggle optional account details"
          style={({ pressed }) => [
            styles.advancedToggle,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.advancedToggleText}>
            {showAdvanced ? 'Hide optional details' : 'More details (optional)'}
          </Text>
          <Icon
            name={showAdvanced ? 'close' : 'expand_more'}
            size={18}
            color={colors.textSecondary}
          />
        </Pressable>

        {showAdvanced ? (
          <>
            <DateField
              label="Opening date"
              accessibilityLabel="Opening date"
              value={form.openingDate}
              onChange={(value) => set('openingDate', value)}
              disabled={busy}
            />
            {renderField('Note / subtitle (optional)', 'subtitle', 'Primary salary account')}
          </>
        ) : null}

        {error ? (
          <Text accessibilityRole="alert" style={styles.errorText}>
            {error}
          </Text>
        ) : null}

        <View style={styles.formActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            disabled={busy}
            onPress={onClose}
            style={({ pressed }) => [
              styles.secondaryBtn,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.secondaryBtnText}>Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={account ? 'Save account' : 'Add account'}
            disabled={busy}
            onPress={() => void save()}
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed ? styles.primaryBtnPressed : null,
            ]}
          >
            <Text style={styles.primaryBtnText}>
              {account ? 'Save changes' : 'Add account'}
            </Text>
          </Pressable>
        </View>

        {account ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete account"
            disabled={busy}
            onPress={remove}
            style={({ pressed }) => [
              styles.deleteBtn,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.deleteBtnText}>Delete account</Text>
          </Pressable>
        ) : null}
      </View>
    </BottomSheetModal>
  );
}

export default function AccountsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { accounts, accountSummary: summary } = useTransactions();
  const [editing, setEditing] = useState<Account | null | undefined>(undefined);

  const groups = [
    {
      key: 'liquid' as const,
      title: 'Cash & Bank',
      accounts: accounts.filter((a) =>
        ['liquid', 'cash', 'reserve'].includes(a.kind)
      ),
      total: summary.groupTotals.liquid,
      color: colors.textPrimary,
    },
    {
      key: 'investment' as const,
      title: 'Investments',
      accounts: accounts.filter((a) => a.kind === 'investment'),
      total: summary.groupTotals.investment,
      color: colors.income,
    },
    {
      key: 'credit' as const,
      title: 'Credit & Liabilities',
      accounts: accounts.filter((a) => a.kind === 'credit'),
      total: summary.groupTotals.credit,
      color: colors.expense,
    },
  ];

  const totalScale = summary.grossAssets + Math.abs(summary.totalLiabilities);
  const delta = summary.netWorthDelta30d;

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          responsivePageContentStyle,
          {
            paddingHorizontal: spacing.lg,
            paddingTop: insets.top + spacing.sm,
            paddingBottom: spacing.xxl,
            gap: spacing.lg,
          },
        ]}
      >
        <TopBar
          title="Accounts"
          right={
            <>
              <TopBarIconButton
                icon="add"
                label="Add an account manually"
                onPress={() => setEditing(null)}
              />
              <TopBarIconButton
                icon="person"
                label="Open settings"
                onPress={() => navigation.navigate('Settings')}
              />
            </>
          }
        />

        {/* Net Worth Breakdown */}
        <SurfaceCard style={styles.heroCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.overline}>NET WORTH</Text>
            {delta.percent !== null || delta.deltaMinor !== 0 ? (
              <PillBadge tone={delta.deltaMinor < 0 ? 'expense' : 'income'}>
                {delta.percent !== null
                  ? `${delta.percent >= 0 ? '+' : ''}${delta.percent.toFixed(1)}% · 30d`
                  : `${delta.deltaMinor >= 0 ? '+' : ''}${formatMinorUnits(delta.deltaMinor)} · 30d`}
              </PillBadge>
            ) : null}
          </View>

          <AmountText amountMinor={summary.netWorth} />

          <ProgressBar
            value={1}
            height={7}
            segments={[
              {
                value: totalScale ? summary.grossAssets / totalScale : 0,
                color: colors.primary,
              },
              {
                value: totalScale
                  ? Math.abs(summary.totalLiabilities) / totalScale
                  : 0,
                color: colors.expense,
              },
            ]}
          />

          <View style={styles.splitRow}>
            <View style={styles.splitCol}>
              <Text style={styles.metaText}>Assets</Text>
              <Text
                style={styles.splitValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatMinorUnits(summary.grossAssets)}
              </Text>
            </View>
            <View style={styles.splitDivider} />
            <View style={styles.splitCol}>
              <Text style={styles.metaText}>Liabilities</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.splitValue,
                  summary.totalLiabilities !== 0 ? styles.expenseText : null,
                ]}
              >
                {formatMinorUnits(summary.totalLiabilities)}
              </Text>
            </View>
          </View>
        </SurfaceCard>

        {accounts.length === 0 ? (
          <SurfaceCard style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No accounts yet</Text>
            <Text style={styles.emptyText}>
              Add bank accounts, investments, or credit cards to track net worth
              and link transactions.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add your first account"
              onPress={() => setEditing(null)}
              style={({ pressed }) => [
                styles.primaryBtn,
                styles.emptyCta,
                pressed ? styles.primaryBtnPressed : null,
              ]}
            >
              <Text style={styles.primaryBtnText}>Add account</Text>
            </Pressable>
          </SurfaceCard>
        ) : null}

        {groups
          .filter((group) => group.accounts.length > 0)
          .map((group) => (
            <View key={group.key}>
              <SectionHeader
                title={group.title}
                meta={formatMinorUnits(group.total)}
              />
              <SurfaceCard padded={false}>
                {group.accounts.map((account, index) => {
                  const balance = summary.balances[account.id] ?? 0;
                  const utilisation = account.creditLimitMinor
                    ? Math.max(0, -balance) / account.creditLimitMinor
                    : null;
                  const badgeBg = /^#[0-9a-f]{6}$/i.test(
                    account.institutionColor ?? ''
                  )
                    ? account.institutionColor!
                    : colors.surfaceElevated;
                  const badgeFg = /^#[0-9a-f]{6}$/i.test(
                    account.institutionColor ?? ''
                  )
                    ? '#FFFFFF'
                    : colors.textPrimary;
                  const initials = (
                    account.institutionInitials ||
                    account.institution.slice(0, 3) ||
                    account.name.slice(0, 2)
                  ).toUpperCase();
                  const subtitle = [
                    account.subtitle || account.institution,
                    account.kindLabel,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <Pressable
                      key={account.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${account.name}, balance ${formatMinorUnits(balance)}`}
                      onPress={() => setEditing(account)}
                      style={({ pressed }) => [
                        styles.accountRow,
                        index > 0 ? styles.rowDivider : null,
                        pressed ? styles.rowPressed : null,
                      ]}
                    >
                      <View style={styles.accountMain}>
                        <View
                          style={[
                            styles.monogram,
                            { backgroundColor: badgeBg },
                          ]}
                        >
                          <Text style={[styles.monogramText, { color: badgeFg }]}>{initials}</Text>
                        </View>
                        <View style={styles.accountInfo}>
                          <Text numberOfLines={1} style={styles.accountName}>
                            {account.name}
                          </Text>
                          {subtitle ? (
                            <Text numberOfLines={1} style={styles.metaText}>
                              {subtitle}
                            </Text>
                          ) : null}
                        </View>
                        <View style={styles.accountRight}>
                          <Text
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            style={[
                              styles.accountBalance,
                              balance < 0 ? styles.expenseText : null,
                            ]}
                          >
                            {formatMinorUnits(balance)}
                          </Text>
                          {utilisation !== null ? (
                            <Text style={styles.utilText}>
                              {(utilisation * 100).toFixed(0)}% used
                            </Text>
                          ) : null}
                        </View>
                      </View>

                      {account.kind === 'credit' && utilisation !== null ? (
                        <ProgressBar
                          value={utilisation}
                          color={
                            utilisation > 0.7 ? colors.expense : colors.warning
                          }
                          height={5}
                        />
                      ) : null}

                      {account.kind === 'credit' &&
                      (account.dueDate || account.autoDebit) ? (
                        <Text style={styles.creditMeta}>
                          {[
                            account.dueDate ? `Due ${account.dueDate}` : null,
                            account.autoDebit ? 'Auto-debit on' : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </SurfaceCard>
            </View>
          ))}
      </ScrollView>

      {editing !== undefined ? (
        <AccountFormSheet
          key={editing?.id ?? 'new'}
          account={editing ?? undefined}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    heroCard: {
      gap: spacing.md,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    overline: {
      ...typography.overline,
      flexShrink: 0,
      color: colors.textSecondary,
    },
    metaText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    splitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    splitCol: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    splitDivider: {
      width: 1,
      height: 28,
      backgroundColor: colors.borderSubtle,
      marginHorizontal: spacing.md,
    },
    splitValue: {
      ...typography.amount,
      fontSize: 16,
      color: colors.textPrimary,
    },
    expenseText: {
      color: colors.expense,
    },
    emptyCard: {
      gap: spacing.sm,
      alignItems: 'center',
    },
    emptyTitle: {
      ...typography.section,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    emptyText: {
      ...typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    emptyCta: {
      marginTop: spacing.xs,
      alignSelf: 'stretch',
    },
    accountRow: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      gap: spacing.sm,
    },
    rowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    rowPressed: {
      backgroundColor: colors.surfaceElevated,
    },
    accountMain: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    monogram: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monogramText: {
      color: '#FFFFFF',
      fontSize: 11,
      fontFamily: 'Inter-700',
      letterSpacing: 0.4,
    },
    accountInfo: {
      flex: 1,
      minWidth: 0,
    },
    accountName: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    accountRight: {
      flexShrink: 1,
      minWidth: 0,
      alignItems: 'flex-end',
    },
    accountBalance: {
      ...typography.amount,
      color: colors.textPrimary,
    },
    utilText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },
    creditMeta: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    formBody: {
      gap: spacing.md,
    },
    fieldGroup: {
      gap: spacing.xs + 2,
    },
    fieldLabel: {
      ...typography.overline,
      color: colors.textSecondary,
      textTransform: 'uppercase',
    },
    input: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.borderControl,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.background,
      ...typography.body,
      color: colors.textPrimary,
    },
    kindRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    kindChip: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderControl,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    kindChipSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    kindChipText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
      textTransform: 'capitalize',
    },
    kindChipTextSelected: {
      color: colors.onPrimary,
    },
    switchRow: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    switchLabel: {
      ...typography.body,
      flexShrink: 1,
      color: colors.textPrimary,
    },
    advancedToggle: {
      ...touchTargetStyle,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.xs,
    },
    advancedToggleText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.primary,
    },
    errorText: {
      ...typography.caption,
      color: colors.danger,
    },
    formActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    primaryBtn: {
      ...touchTargetStyle,
      flexGrow: 1,
      minWidth: 140,
      minHeight: 50,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    primaryBtnPressed: {
      backgroundColor: colors.primaryDark,
    },
    primaryBtnText: {
      ...typography.bodyMedium,
      color: colors.onPrimary,
    },
    secondaryBtn: {
      ...touchTargetStyle,
      minHeight: 50,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderControl,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    secondaryBtnText: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    deleteBtn: {
      ...touchTargetStyle,
      alignSelf: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    deleteBtnText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.danger,
    },
    pressed: {
      opacity: 0.72,
    },
  });

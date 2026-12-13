import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import {
  IconBadge,
  PillBadge,
  SurfaceCard,
  TopBar,
  TopBarIconButton,
} from '../components/ui/Primitives';
import { getCategoryVisual } from '../lib/categoryVisuals';
import { todayISO } from '../lib/dates';
import { defaultDatePicker } from '../lib/datePicker';
import { formatMinorUnits } from '../lib/money';
import { formatFrequency, formatRecurrence } from '../lib/recurringEngine';
import { validateRecurringForm } from '../lib/recurringForm';
import type { RootStackParamList } from '../navigation/types';
import { useTransactions } from '../state/TransactionsContext';
import {
  CategoryValidationError,
  type RecurringFrequency,
  type RecurringTransaction,
  type TransactionType,
} from '../storage/types';
import { assertValidCategoryInput } from '../storage/validation';
import { responsivePageContentStyle, touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

type Props = NativeStackScreenProps<
  RootStackParamList,
  'RecurringTransactions'
>;

const FREQUENCIES: RecurringFrequency[] = [
  'daily',
  'weekly',
  'monthly',
  'yearly',
];

const REPEAT_CHOICES: (RecurringFrequency | 'custom')[] = [...FREQUENCIES, 'custom'];

const CUSTOM_UNITS: { value: RecurringFrequency; label: string }[] = [
  { value: 'daily', label: 'Days' },
  { value: 'weekly', label: 'Weeks' },
  { value: 'monthly', label: 'Months' },
  { value: 'yearly', label: 'Years' },
];

function categoryErrorMessage(error: unknown): string {
  if (error instanceof CategoryValidationError) return error.errors[0].message;
  return error instanceof Error && error.message
    ? error.message
    : 'Could not create the category. Please try again.';
}

export default function RecurringTransactionsScreen({ navigation }: Props) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const {
    recurring,
    activeCategories,
    addCategory,
    addRecurring,
    deleteRecurring,
    toggleRecurringActive,
    applyRecurring,
  } = useTransactions();

  const [showAddModal, setShowAddModal] = useState(false);
  const [type, setType] = useState<TransactionType>('expense');
  const [amountRupees, setAmountRupees] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [showCategoryCreate, setShowCategoryCreate] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const categoryScrollRef = useRef<ScrollViewInstance>(null);
  const scrollToCategoryName = useRef<string | null>(null);
  const [repeat, setRepeat] = useState<RecurringFrequency | 'custom'>('monthly');
  const [customInterval, setCustomInterval] = useState('2');
  const [customUnit, setCustomUnit] = useState<RecurringFrequency>('monthly');
  const [nextDueDate, setNextDueDate] = useState(todayISO);
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const categoriesForType = useMemo(
    () => activeCategories.filter((c) => c.type === type),
    [activeCategories, type]
  );

  const selectedCategoryId = categoriesForType.some((c) => c.id === categoryId)
    ? categoryId
    : (categoriesForType[0]?.id ?? null);

  const getCategoryName = (catId: number) =>
    activeCategories.find((c) => c.id === catId)?.name ?? 'Unknown';

  const handleOpenAddModal = () => {
    setType('expense');
    setAmountRupees('');
    setCategoryId(null);
    setShowCategoryCreate(false);
    setNewCategoryName('');
    setCategoryError(null);
    setRepeat('monthly');
    setCustomInterval('2');
    setCustomUnit('monthly');
    setNextDueDate(todayISO());
    setDescription('');
    setErrorMessage(null);
    setShowAddModal(true);
  };

  const handleCreateCategory = async () => {
    setIsCreatingCategory(true);
    setCategoryError(null);
    try {
      const input = assertValidCategoryInput({ type, name: newCategoryName });
      scrollToCategoryName.current = input.name;
      const created = await addCategory(input);
      setCategoryId(created.id);
      setNewCategoryName('');
      setShowCategoryCreate(false);
    } catch (err) {
      scrollToCategoryName.current = null;
      setCategoryError(categoryErrorMessage(err));
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const handlePickDueDate = async () => {
    try {
      const picked = await defaultDatePicker.pickDate(nextDueDate);
      if (picked) setNextDueDate(picked);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not open the date picker.'
      );
    }
  };

  const handleCreate = async () => {
    const isCustom = repeat === 'custom';
    const validation = validateRecurringForm({
      type,
      amount: amountRupees,
      categoryId: selectedCategoryId,
      frequency: isCustom ? customUnit : repeat,
      intervalCount: isCustom ? customInterval : '1',
      nextDueDate,
      description,
    });
    if (!validation.ok) {
      setErrorMessage(validation.message);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await addRecurring(validation.input);
      setShowAddModal(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to create recurring schedule.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApply = async (item: RecurringTransaction) => {
    try {
      const result = await applyRecurring(item.id);
      Alert.alert(
        'Transaction recorded',
        `Recorded ${formatMinorUnits(result.transaction.amountMinor)}. Next due: ${result.nextDueDate}.`
      );
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error
          ? err.message
          : 'Could not apply recurring transaction.'
      );
    }
  };

  const handleTogglePause = async (item: RecurringTransaction) => {
    try {
      await toggleRecurringActive(item.id, !item.isActive);
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'Could not update status.'
      );
    }
  };

  const handleDelete = (item: RecurringTransaction) => {
    Alert.alert(
      'Delete recurring schedule',
      `Delete this ${formatRecurrence(item.frequency, item.intervalCount).toLowerCase()} schedule? Past transactions will be preserved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteRecurring(item.id);
            } catch (err) {
              Alert.alert(
                'Error',
                err instanceof Error ? err.message : 'Could not delete schedule.'
              );
            }
          },
        },
      ]
    );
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
          gap: spacing.md,
        },
      ]}
    >
      <TopBar
        title="Recurring Bills"
        onBack={() => navigation.goBack()}
        backLabel="Back to previous screen"
        right={
          <TopBarIconButton
            icon="add"
            label="Create new recurring schedule"
            accent
            onPress={handleOpenAddModal}
          />
        }
      />

      {recurring.length === 0 ? (
        <SurfaceCard style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No recurring schedules yet</Text>
          <Text style={styles.emptySubtitle}>
            Add rent, subscriptions, bills, or salaries to get due-date
            reminders.
          </Text>
          <Pressable
            onPress={handleOpenAddModal}
            accessibilityRole="button"
            accessibilityLabel="Create new recurring schedule"
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed ? styles.primaryBtnPressed : null,
            ]}
          >
            <Text style={styles.primaryBtnText}>Add schedule</Text>
          </Pressable>
        </SurfaceCard>
      ) : (
        <View style={styles.list}>
          {recurring.map((item) => {
            const catName = getCategoryName(item.categoryId);
            const visual = getCategoryVisual(catName, item.type, isDark);
            return (
              <SurfaceCard key={item.id} style={styles.scheduleCard}>
                <View style={styles.cardHeaderRow}>
                  <IconBadge
                    name={visual.icon}
                    color={visual.fg}
                    backgroundColor={visual.bg}
                    size={40}
                  />
                  <View style={styles.headerLeft}>
                    <Text numberOfLines={1} style={styles.cardTitle}>
                      {item.description || catName}
                    </Text>
                    <Text style={styles.metaText}>
                      {catName} · {formatRecurrence(item.frequency, item.intervalCount)}
                    </Text>
                  </View>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[
                      styles.amountText,
                      item.type === 'income' ? styles.incomeText : null,
                    ]}
                  >
                    {item.type === 'expense' ? '−' : '+'}
                    {formatMinorUnits(item.amountMinor)}
                  </Text>
                </View>

                <View style={styles.statusRow}>
                  <PillBadge tone={item.isActive ? 'income' : 'neutral'}>
                    {item.isActive ? 'Active' : 'Paused'}
                  </PillBadge>
                  <Text style={styles.metaText}>
                    Next due {item.nextDueDate}
                  </Text>
                </View>

                <View style={styles.cardActionsRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.cardBtn,
                      styles.applyBtn,
                      pressed ? styles.pressed : null,
                    ]}
                    onPress={() => void handleApply(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Apply recurring payment of ${formatMinorUnits(item.amountMinor)} now`}
                  >
                    <Text style={styles.applyBtnText}>Apply now</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.cardBtn,
                      styles.subtleBtn,
                      pressed ? styles.pressed : null,
                    ]}
                    onPress={() => void handleTogglePause(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.isActive ? 'Pause' : 'Resume'} recurring schedule`}
                  >
                    <Text style={styles.subtleBtnText}>
                      {item.isActive ? 'Pause' : 'Resume'}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.dangerTextBtn,
                      pressed ? styles.pressed : null,
                    ]}
                    onPress={() => handleDelete(item)}
                    accessibilityRole="button"
                    accessibilityLabel="Delete recurring schedule"
                  >
                    <Text style={styles.dangerBtnText}>Delete</Text>
                  </Pressable>
                </View>
              </SurfaceCard>
            );
          })}
        </View>
      )}

      {showAddModal ? (
        <Modal
          visible
          transparent
          animationType="slide"
          onRequestClose={() => {
            if (!isSubmitting) setShowAddModal(false);
          }}
        >
          <View style={styles.sheetOverlay}>
            <View
              style={[
                styles.sheetCard,
                {
                  paddingBottom:
                    Math.max(insets.bottom, spacing.lg) + spacing.md,
                },
              ]}
            >
              <View style={styles.sheetHandle} />
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>New recurring schedule</Text>
                <Pressable
                  onPress={() => {
                    if (!isSubmitting) setShowAddModal(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Close modal"
                  style={({ pressed }) => [
                    styles.closeIconBtn,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Icon name="close" size={20} color={colors.textPrimary} />
                </Pressable>
              </View>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.sheetForm}
              >
                <View style={styles.segment}>
                  {(['expense', 'income'] as const).map((option) => {
                    const active = type === option;
                    return (
                      <Pressable
                        key={option}
                        style={[
                          styles.segmentOption,
                          active ? styles.segmentActive : null,
                        ]}
                        onPress={() => {
                          setType(option);
                          setCategoryId(null);
                        }}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            active ? styles.segmentTextActive : null,
                          ]}
                        >
                          {option === 'expense' ? 'Expense' : 'Income'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Amount (₹)</Text>
                  <TextInput
                    style={styles.input}
                    value={amountRupees}
                    onChangeText={setAmountRupees}
                    placeholder="0.00"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="decimal-pad"
                    accessibilityLabel="Recurring amount input"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Description</Text>
                  <TextInput
                    style={styles.input}
                    value={description}
                    onChangeText={setDescription}
                    placeholder="e.g. Apartment rent, Netflix"
                    placeholderTextColor={colors.textSecondary}
                    maxLength={120}
                    accessibilityLabel="Recurring description"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Frequency</Text>
                  <View style={styles.chipWrap}>
                    {REPEAT_CHOICES.map((choice) => {
                      const active = repeat === choice;
                      return (
                        <Pressable
                          key={choice}
                          style={[styles.chip, active ? styles.chipActive : null]}
                          onPress={() => setRepeat(choice)}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              active ? styles.chipTextActive : null,
                            ]}
                          >
                            {choice === 'custom' ? 'Custom' : formatFrequency(choice)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {repeat === 'custom' ? (
                    <View style={styles.customRow}>
                      <Text style={styles.metaText}>Every</Text>
                      <TextInput
                        style={[styles.input, styles.customCountInput]}
                        value={customInterval}
                        onChangeText={setCustomInterval}
                        keyboardType="number-pad"
                        maxLength={3}
                        accessibilityLabel="Repeat every"
                      />
                      <View style={styles.chipWrap}>
                        {CUSTOM_UNITS.map((unit) => {
                          const active = customUnit === unit.value;
                          return (
                            <Pressable
                              key={unit.value}
                              style={[styles.chip, active ? styles.chipActive : null]}
                              onPress={() => setCustomUnit(unit.value)}
                            >
                              <Text
                                style={[
                                  styles.chipText,
                                  active ? styles.chipTextActive : null,
                                ]}
                              >
                                {unit.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Category</Text>
                  <View style={styles.categoryRow}>
                    <ScrollView
                      ref={categoryScrollRef}
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                      style={styles.categoryScroll}
                      contentContainerStyle={styles.categoryChips}
                    >
                      {categoriesForType.map((cat) => {
                        const active = selectedCategoryId === cat.id;
                        return (
                          <Pressable
                            key={cat.id}
                            style={[styles.chip, active ? styles.chipActive : null]}
                            onPress={() => setCategoryId(cat.id)}
                            onLayout={({ nativeEvent: { layout } }) => {
                              if (cat.name !== scrollToCategoryName.current) return;
                              scrollToCategoryName.current = null;
                              categoryScrollRef.current?.scrollTo({ x: layout.x, animated: true });
                            }}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                active ? styles.chipTextActive : null,
                              ]}
                            >
                              {cat.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                    <Pressable
                      style={styles.chip}
                      onPress={() => {
                        setCategoryError(null);
                        setShowCategoryCreate(true);
                      }}
                      disabled={isSubmitting}
                      accessibilityRole="button"
                      accessibilityLabel="Create a new category"
                      accessibilityState={{ disabled: isSubmitting }}
                    >
                      <Icon name="add" size={18} color={colors.primary} />
                    </Pressable>
                  </View>
                  {showCategoryCreate ? (
                    <View style={styles.categoryCreateBox}>
                      <TextInput
                        style={styles.input}
                        value={newCategoryName}
                        onChangeText={(text) => {
                          setNewCategoryName(text);
                          setCategoryError(null);
                        }}
                        placeholder="Category name"
                        placeholderTextColor={colors.textSecondary}
                        maxLength={40}
                        editable={!isCreatingCategory}
                        accessibilityLabel="New category name"
                      />
                      {categoryError ? (
                        <Text style={styles.errorText} accessibilityRole="alert">
                          {categoryError}
                        </Text>
                      ) : null}
                      <View style={styles.modalActionsRow}>
                        <Pressable
                          style={({ pressed }) => [
                            styles.secondaryBtn,
                            pressed ? styles.pressed : null,
                          ]}
                          onPress={() => setShowCategoryCreate(false)}
                          disabled={isCreatingCategory}
                        >
                          <Text style={styles.secondaryBtnText}>Cancel</Text>
                        </Pressable>
                        <Pressable
                          style={({ pressed }) => [
                            styles.primaryBtn,
                            styles.flexBtn,
                            pressed ? styles.primaryBtnPressed : null,
                          ]}
                          onPress={() => void handleCreateCategory()}
                          disabled={isCreatingCategory}
                        >
                          <Text style={styles.primaryBtnText}>
                            {isCreatingCategory ? 'Saving…' : 'Add'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Next due date</Text>
                  <View style={styles.inputRow}>
                    <TextInput
                      style={[styles.input, styles.flexBtn]}
                      value={nextDueDate}
                      onChangeText={setNextDueDate}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={colors.textSecondary}
                      accessibilityLabel="Next due date"
                    />
                    <Pressable
                      style={({ pressed }) => [
                        styles.dateBtn,
                        pressed ? styles.pressed : null,
                      ]}
                      onPress={() => void handlePickDueDate()}
                      accessibilityRole="button"
                      accessibilityLabel="Pick next due date"
                    >
                      <Icon name="calendar_month" size={22} color={colors.primary} />
                    </Pressable>
                  </View>
                </View>

                {errorMessage ? (
                  <Text style={styles.errorText}>{errorMessage}</Text>
                ) : null}

                <View style={styles.modalActionsRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      pressed ? styles.pressed : null,
                    ]}
                    onPress={() => setShowAddModal(false)}
                    disabled={isSubmitting}
                  >
                    <Text style={styles.secondaryBtnText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      styles.flexBtn,
                      pressed ? styles.primaryBtnPressed : null,
                    ]}
                    onPress={() => void handleCreate()}
                    disabled={isSubmitting}
                  >
                    <Text style={styles.primaryBtnText}>
                      {isSubmitting ? 'Saving…' : 'Create'}
                    </Text>
                  </Pressable>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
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
    emptySubtitle: {
      ...typography.body,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    list: {
      gap: spacing.md,
    },
    scheduleCard: {
      gap: spacing.md,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    headerLeft: {
      flex: 1,
      minWidth: 0,
    },
    cardTitle: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    metaText: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    amountText: {
      ...typography.amount,
      flexShrink: 1,
      color: colors.textPrimary,
    },
    incomeText: {
      color: colors.income,
    },
    statusRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    cardActionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.sm,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    cardBtn: {
      ...touchTargetStyle,
      flexGrow: 1,
      minWidth: 96,
      borderRadius: radius.md,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: spacing.sm,
    },
    applyBtn: {
      backgroundColor: colors.primary,
    },
    applyBtnText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.onPrimary,
    },
    subtleBtn: {
      backgroundColor: colors.surfaceElevated,
    },
    subtleBtnText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textPrimary,
    },
    dangerTextBtn: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.sm,
      justifyContent: 'center',
      alignItems: 'center',
    },
    dangerBtnText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.danger,
    },
    sheetOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.52)',
      justifyContent: 'flex-end',
    },
    sheetCard: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      borderTopWidth: 1,
      borderColor: colors.borderSubtle,
      maxHeight: '90%',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
    },
    sheetHandle: {
      alignSelf: 'center',
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderControl,
      opacity: 0.45,
      marginBottom: spacing.sm,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    sheetTitle: {
      ...typography.headline,
      fontSize: 19,
      color: colors.textPrimary,
    },
    closeIconBtn: {
      ...touchTargetStyle,
      width: 48,
      height: 48,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetForm: {
      gap: spacing.md,
      paddingBottom: spacing.md,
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
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm + 2,
    },
    segmentActive: {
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
    segmentTextActive: {
      color: colors.textPrimary,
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
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      ...typography.body,
      color: colors.textPrimary,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    dateBtn: {
      ...touchTargetStyle,
      width: 48,
      height: 48,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderControl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    categoryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    categoryScroll: {
      flex: 1,
    },
    categoryChips: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    categoryCreateBox: {
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      backgroundColor: colors.background,
      gap: spacing.sm,
    },
    customRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.sm,
    },
    customCountInput: {
      width: 72,
      textAlign: 'center',
    },
    chip: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderControl,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    chipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    chipText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
    },
    chipTextActive: {
      color: colors.onPrimary,
    },
    errorText: {
      ...typography.caption,
      color: colors.danger,
    },
    modalActionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    flexBtn: {
      flex: 1,
      minWidth: 140,
    },
    primaryBtn: {
      ...touchTargetStyle,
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
    pressed: {
      opacity: 0.72,
    },
  });

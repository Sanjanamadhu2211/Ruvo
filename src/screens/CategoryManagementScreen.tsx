import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  IconBadge,
  PillBadge,
  SurfaceCard,
  TopBar,
  TopBarIconButton,
} from '../components/ui/Primitives';
import { getCategoryVisual } from '../lib/categoryVisuals';
import type { RootStackParamList } from '../navigation/types';
import { useTransactions } from '../state/TransactionsContext';
import type { Category, TransactionType } from '../storage/types';
import { responsivePageContentStyle, touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'CategoryManagement'>;

export default function CategoryManagementScreen({ navigation, route }: Props) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const {
    categories,
    transactions,
    renameCategory,
    archiveCategory,
    deleteCategory,
    addCategory,
  } = useTransactions();

  const [selectedType, setSelectedType] = useState<TransactionType>(
    route.params?.initialType ?? 'expense'
  );
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editName, setEditName] = useState('');
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(
    null
  );
  const [targetCategoryId, setTargetCategoryId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === selectedType),
    [categories, selectedType]
  );

  const targetCategoryOptions = useMemo(() => {
    if (!deletingCategory) return [];
    return categories.filter(
      (c) =>
        c.type === deletingCategory.type &&
        c.id !== deletingCategory.id &&
        !c.isArchived
    );
  }, [categories, deletingCategory]);

  const transactionCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const transaction of transactions) {
      counts.set(
        transaction.categoryId,
        (counts.get(transaction.categoryId) ?? 0) + 1
      );
    }
    return counts;
  }, [transactions]);

  const handleStartRename = (cat: Category) => {
    setEditingCategory(cat);
    setEditName(cat.name);
    setErrorMessage(null);
  };

  const handleSaveRename = async () => {
    if (!editingCategory) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      setErrorMessage('Category name cannot be empty.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await renameCategory(editingCategory.id, trimmed);
      setEditingCategory(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to rename category.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleArchive = async (cat: Category) => {
    try {
      await archiveCategory(cat.id, !cat.isArchived);
    } catch (err) {
      Alert.alert(
        'Action failed',
        err instanceof Error ? err.message : 'Could not change archive status.'
      );
    }
  };

  const handleStartDelete = (cat: Category) => {
    setDeletingCategory(cat);
    const available = categories.filter(
      (c) => c.type === cat.type && c.id !== cat.id && !c.isArchived
    );
    setTargetCategoryId(available[0]?.id ?? null);
    setErrorMessage(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;
    const txCount = transactionCounts.get(deletingCategory.id) ?? 0;
    if (txCount > 0 && targetCategoryId === null) {
      setErrorMessage(
        'Select a replacement category for existing transactions.'
      );
      return;
    }
    const targetId = targetCategoryId ?? targetCategoryOptions[0]?.id;
    if (!targetId) {
      setErrorMessage(
        'Cannot delete category: no active replacement category available.'
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await deleteCategory(deletingCategory.id, targetId);
      setDeletingCategory(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to delete category.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateCategory = async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setErrorMessage('Category name cannot be empty.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await addCategory({ type: selectedType, name: trimmed });
      setNewCatName('');
      setShowAddModal(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to create category.'
      );
    } finally {
      setIsSubmitting(false);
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
          gap: spacing.md,
        },
      ]}
    >
      <TopBar
        title="Categories"
        onBack={() => navigation.goBack()}
        backLabel="Back to previous screen"
        right={
          <TopBarIconButton
            icon="add"
            label={`Add new ${selectedType} category`}
            accent
            onPress={() => {
              setNewCatName('');
              setErrorMessage(null);
              setShowAddModal(true);
            }}
          />
        }
      />

      {/* Segmented Switch */}
      <View style={styles.segment}>
        <Pressable
          style={[
            styles.segmentOption,
            selectedType === 'expense' && styles.segmentOptionActive,
          ]}
          onPress={() => setSelectedType('expense')}
          accessibilityRole="tab"
          accessibilityLabel="Expense Categories"
          accessibilityState={{ selected: selectedType === 'expense' }}
        >
          <Text
            style={[
              styles.segmentText,
              selectedType === 'expense' && styles.segmentTextActive,
            ]}
          >
            Expenses
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.segmentOption,
            selectedType === 'income' && styles.segmentOptionActive,
          ]}
          onPress={() => setSelectedType('income')}
          accessibilityRole="tab"
          accessibilityLabel="Income Categories"
          accessibilityState={{ selected: selectedType === 'income' }}
        >
          <Text
            style={[
              styles.segmentText,
              selectedType === 'income' && styles.segmentTextActive,
            ]}
          >
            Income
          </Text>
        </Pressable>
      </View>

      {/* Grouped Category List */}
      <SurfaceCard padded={false}>
        {filteredCategories.map((cat, index) => {
          const txCount = transactionCounts.get(cat.id) ?? 0;
          const visual = getCategoryVisual(cat.name, cat.type, isDark);
          return (
            <View
              key={cat.id}
              style={[
                styles.categoryRow,
                index > 0 ? styles.rowDivider : null,
              ]}
            >
              <IconBadge
                name={visual.icon}
                color={visual.fg}
                backgroundColor={visual.bg}
                size={38}
              />
              <View style={styles.categoryInfo}>
                <View style={styles.nameRow}>
                  <Text numberOfLines={1} style={styles.categoryName}>
                    {cat.name}
                  </Text>
                  {cat.isArchived ? (
                    <PillBadge tone="warning">Archived</PillBadge>
                  ) : null}
                </View>
                <Text style={styles.categoryDetail}>
                  {txCount} {txCount === 1 ? 'transaction' : 'transactions'}
                  {cat.isBuiltin ? ' · Default' : ''}
                </Text>
              </View>

              <View style={styles.actionsRow}>
                {cat.isArchived ? (
                  <Pressable
                    style={({ pressed }) => [
                      styles.actionTextBtn,
                      pressed ? styles.pressed : null,
                    ]}
                    onPress={() => void handleToggleArchive(cat)}
                    accessibilityRole="button"
                    accessibilityLabel={`Restore category ${cat.name}`}
                  >
                    <Text style={styles.restoreText}>Restore</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  style={({ pressed }) => [
                    styles.actionTextBtn,
                    pressed ? styles.pressed : null,
                  ]}
                  onPress={() => handleStartRename(cat)}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit category ${cat.name}`}
                >
                  <Text style={styles.editText}>Rename</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.actionTextBtn,
                    pressed ? styles.pressed : null,
                  ]}
                  onPress={() => handleStartDelete(cat)}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete category ${cat.name}`}
                >
                  <Text style={styles.deleteText}>Delete</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </SurfaceCard>

      {/* Rename Modal */}
      {editingCategory ? (
        <Modal
          visible
          transparent
          animationType="slide"
          onRequestClose={() => {
            if (!isSubmitting) setEditingCategory(null);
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
              <Text style={styles.modalTitle}>Rename category</Text>
              <Text style={styles.modalSubtitle}>
                Updates all linked transactions and budget limits.
              </Text>
              <TextInput
                style={styles.input}
                value={editName}
                onChangeText={setEditName}
                placeholder="Category name"
                placeholderTextColor={colors.textSecondary}
                autoFocus
                accessibilityLabel="New category name input"
              />
              {errorMessage ? (
                <Text style={styles.errorText}>{errorMessage}</Text>
              ) : null}
              <View style={styles.modalActionsRow}>
                <Pressable
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    pressed ? styles.pressed : null,
                  ]}
                  onPress={() => setEditingCategory(null)}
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
                  onPress={() => void handleSaveRename()}
                  disabled={isSubmitting}
                >
                  <Text style={styles.primaryBtnText}>
                    {isSubmitting ? 'Saving…' : 'Save'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* Delete with Reassignment Modal */}
      {deletingCategory ? (
        <Modal
          visible
          transparent
          animationType="slide"
          onRequestClose={() => {
            if (!isSubmitting) setDeletingCategory(null);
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
              <Text style={styles.modalTitle}>
                Delete {deletingCategory.name}
              </Text>
              <Text style={styles.modalSubtitle}>
                Choose a replacement category for linked transactions and
                schedules. Any budget for this category will be removed.
              </Text>
              <ScrollView style={styles.pickerBox}>
                {targetCategoryOptions.map((opt, index) => {
                  const selected = targetCategoryId === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      style={[
                        styles.pickerItem,
                        index > 0 ? styles.rowDivider : null,
                        selected && styles.pickerItemActive,
                      ]}
                      onPress={() => setTargetCategoryId(opt.id)}
                      accessibilityRole="radio"
                      accessibilityLabel={`Reassign to ${opt.name}`}
                      accessibilityState={{ checked: selected }}
                    >
                      <Text
                        style={[
                          styles.pickerItemText,
                          selected && styles.pickerItemTextActive,
                        ]}
                      >
                        {opt.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              {errorMessage ? (
                <Text style={styles.errorText}>{errorMessage}</Text>
              ) : null}
              <View style={styles.modalActionsRow}>
                <Pressable
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    pressed ? styles.pressed : null,
                  ]}
                  onPress={() => setDeletingCategory(null)}
                  disabled={isSubmitting}
                >
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.dangerBtn,
                    styles.flexBtn,
                    pressed ? styles.pressed : null,
                  ]}
                  onPress={() => void handleConfirmDelete()}
                  disabled={isSubmitting}
                >
                  <Text style={styles.dangerBtnText}>
                    {isSubmitting ? 'Deleting…' : 'Delete & reassign'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* Add Category Modal */}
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
              <Text style={styles.modalTitle}>
                New {selectedType === 'expense' ? 'expense' : 'income'} category
              </Text>
              <TextInput
                style={styles.input}
                value={newCatName}
                onChangeText={setNewCatName}
                placeholder="e.g. Subscriptions"
                placeholderTextColor={colors.textSecondary}
                autoFocus
                accessibilityLabel="New category name"
              />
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
                  onPress={() => void handleCreateCategory()}
                  disabled={isSubmitting}
                >
                  <Text style={styles.primaryBtnText}>
                    {isSubmitting ? 'Creating…' : 'Create'}
                  </Text>
                </Pressable>
              </View>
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
    segmentOptionActive: {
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
    categoryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      minHeight: 64,
    },
    rowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    categoryInfo: {
      flex: 1,
      minWidth: 0,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
    },
    categoryName: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
      flexShrink: 1,
    },
    categoryDetail: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    actionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: spacing.xs,
      flexShrink: 1,
    },
    actionTextBtn: {
      ...touchTargetStyle,
      paddingHorizontal: spacing.xs + 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    restoreText: {
      ...typography.caption,
      fontFamily: 'Inter-600',
      color: colors.income,
    },
    editText: {
      ...typography.caption,
      fontFamily: 'Inter-600',
      color: colors.primary,
    },
    deleteText: {
      ...typography.caption,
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
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      gap: spacing.md,
    },
    sheetHandle: {
      alignSelf: 'center',
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.borderControl,
      opacity: 0.45,
    },
    modalTitle: {
      ...typography.headline,
      fontSize: 19,
      color: colors.textPrimary,
    },
    modalSubtitle: {
      ...typography.meta,
      color: colors.textSecondary,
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
    pickerBox: {
      maxHeight: 200,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      borderRadius: radius.md,
      backgroundColor: colors.background,
    },
    pickerItem: {
      ...touchTargetStyle,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    pickerItemActive: {
      backgroundColor: colors.surfaceElevated,
    },
    pickerItemText: {
      ...typography.body,
      color: colors.textPrimary,
    },
    pickerItemTextActive: {
      fontFamily: 'Inter-600',
      color: colors.textPrimary,
    },
    errorText: {
      ...typography.caption,
      color: colors.danger,
    },
    modalActionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    flexBtn: {
      flexGrow: 1,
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
    dangerBtn: {
      ...touchTargetStyle,
      minHeight: 50,
      borderRadius: radius.md,
      backgroundColor: colors.expense,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    dangerBtnText: {
      ...typography.bodyMedium,
      color: '#FFFFFF',
    },
    pressed: {
      opacity: 0.72,
    },
  });

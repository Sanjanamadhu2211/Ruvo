import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { getCategoryVisual } from '../lib/categoryVisuals';
import type { Category, NewCategoryInput, TransactionType } from '../storage';
import { touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  radius,
  spacing,
  typography,
} from '../theme/theme';
import { Icon } from './Icon';

export interface CategoryPickerProps {
  categories: Category[];
  type: TransactionType;
  selectedId: number | null;
  onSelect: (id: number) => void;
  onCreateCategory: (input: NewCategoryInput) => Promise<Category>;
  onEditCategories?: () => void;
  disabled?: boolean;
}

function toMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Could not create the category. Please try again.';
}

export default function CategoryPicker({
  categories,
  type,
  selectedId,
  onSelect,
  onCreateCategory,
  onEditCategories,
  disabled = false,
}: CategoryPickerProps) {
  const styles = useThemedStyles(createStyles);
  const { colors, isDark } = useTheme();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const optionsDisabled = disabled || saving;

  const handleCreate = async () => {
    if (savingRef.current || disabled) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a category name.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const created = await onCreateCategory({ type, name: trimmed });
      onSelect(created.id);
      setName('');
      setShowCreate(false);
    } catch (cause) {
      setError(toMessage(cause));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <View
        style={styles.options}
        accessibilityRole="radiogroup"
        accessibilityLabel="Category"
      >
        {categories.map((category) => {
          const selected = selectedId === category.id;
          const visual = getCategoryVisual(category.name, type, isDark);
          return (
            <Pressable
              key={category.id}
              onPress={() => onSelect(category.id)}
              disabled={optionsDisabled}
              accessibilityRole="radio"
              accessibilityLabel={`${category.name}${category.isBuiltin ? ', built-in' : ', custom'}`}
              accessibilityState={{ selected, disabled: optionsDisabled }}
              style={({ pressed }) => [
                styles.option,
                selected ? styles.optionSelected : null,
                pressed && !optionsDisabled ? styles.pressed : null,
              ]}
            >
              <Icon
                name={visual.icon}
                size={16}
                color={selected ? colors.onPrimary : visual.fg}
              />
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

      {categories.length === 0 ? (
        <Text style={styles.helperText}>
          No categories for this type yet.{' '}
          {onEditCategories ? 'Manage categories to add one.' : 'Add one below.'}
        </Text>
      ) : null}

      {onEditCategories ? (
        <Pressable
          onPress={onEditCategories}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Edit categories"
          accessibilityState={{ disabled }}
          style={({ pressed }) => [
            styles.linkButton,
            pressed && !disabled ? styles.pressed : null,
          ]}
        >
          <Text style={styles.linkText}>Manage categories</Text>
        </Pressable>
      ) : showCreate ? (
        <View style={styles.createBox}>
          <TextInput
            value={name}
            onChangeText={(text) => {
              setName(text);
              setError(null);
            }}
            placeholder="Category name"
            placeholderTextColor={colors.textSecondary}
            maxLength={40}
            editable={!disabled && !saving}
            accessibilityLabel="New category name"
            accessibilityHint="Enter a name for the new category"
            style={[styles.input, error ? styles.inputError : null]}
          />
          {error ? (
            <Text
              style={styles.errorText}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
          ) : null}
          <View style={styles.createActions}>
            <Pressable
              onPress={() => void handleCreate()}
              disabled={disabled || saving}
              accessibilityRole="button"
              accessibilityLabel="Add category"
              accessibilityState={{ disabled: disabled || saving }}
              style={({ pressed }) => [
                styles.createButton,
                pressed && !disabled && !saving ? styles.pressed : null,
                saving ? styles.disabled : null,
              ]}
            >
              {saving ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={styles.createButtonText}>Add</Text>
              )}
            </Pressable>
            <Pressable
              onPress={() => {
                setName('');
                setError(null);
                setShowCreate(false);
              }}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Cancel new category"
              accessibilityState={{ disabled: saving }}
              style={({ pressed }) => [
                styles.cancelButton,
                pressed && !saving ? styles.pressed : null,
              ]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          onPress={() => {
            setError(null);
            setShowCreate(true);
          }}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Create a custom category"
          accessibilityState={{ disabled }}
          style={({ pressed }) => [
            styles.linkButton,
            pressed && !disabled ? styles.pressed : null,
          ]}
        >
          <Text style={styles.linkText}>+ New category</Text>
        </Pressable>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginTop: spacing.sm,
    },
    options: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    option: {
      ...touchTargetStyle,
      maxWidth: '100%',
      flexDirection: 'row',
      gap: 6,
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
      color: colors.textPrimary,
      flexShrink: 1,
    },
    optionTextSelected: {
      color: colors.onPrimary,
    },
    helperText: {
      ...typography.caption,
      marginTop: spacing.sm,
      color: colors.textSecondary,
    },
    linkButton: {
      ...touchTargetStyle,
      marginTop: spacing.xs,
      alignSelf: 'flex-start',
      justifyContent: 'center',
    },
    linkText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.primary,
    },
    createBox: {
      marginTop: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
      backgroundColor: colors.background,
      gap: spacing.sm,
    },
    input: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.borderControl,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md,
      ...typography.body,
      color: colors.textPrimary,
    },
    inputError: {
      borderColor: colors.danger,
      backgroundColor: colors.errorBackground,
    },
    errorText: {
      ...typography.caption,
      color: colors.danger,
    },
    createActions: {
      flexDirection: 'row',
      gap: spacing.sm,
      alignItems: 'center',
    },
    createButton: {
      ...touchTargetStyle,
      minWidth: 88,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    createButtonText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.onPrimary,
    },
    cancelButton: {
      ...touchTargetStyle,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    cancelText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
    },
    pressed: {
      opacity: 0.72,
    },
    disabled: {
      opacity: 0.6,
    },
  });

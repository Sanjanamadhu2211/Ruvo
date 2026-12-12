import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type {
  Category,
  NewCategoryInput,
  NewTransactionInput,
  Transaction,
} from '../storage';
import { useThemedStyles } from '../theme/ThemeContext';
import { type ThemeColors, spacing } from '../theme/theme';
import TransactionForm from './TransactionForm';
import { TopBar } from './ui/Primitives';

export interface EditTransactionModalProps {
  transaction: Transaction | null;
  categories: Category[];
  onClose: () => void;
  onSubmit: (input: NewTransactionInput) => Promise<void>;
  onCreateCategory: (input: NewCategoryInput) => Promise<Category>;
}

export default function EditTransactionModal({
  transaction,
  categories,
  onClose,
  onSubmit,
  onCreateCategory,
}: EditTransactionModalProps) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  if (!transaction) return null;

  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={onClose}
      accessibilityLabel="Edit transaction"
    >
      <View
        style={[
          styles.screen,
          { paddingTop: insets.top + spacing.sm },
        ]}
      >
        <View style={styles.headerWrap}>
          <TopBar
            title="Edit transaction"
            onBack={onClose}
            backLabel="Close edit transaction"
          />
        </View>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, spacing.xl) + spacing.lg },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TransactionForm
            key={transaction.id}
            categories={categories}
            initialValues={transaction}
            onCreateCategory={onCreateCategory}
            submitLabel="Save changes"
            onSubmit={async (input) => {
              await onSubmit(input);
              onClose();
            }}
          />
        </ScrollView>
      </View>
    </Modal>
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
    scroll: {
      flex: 1,
    },
    content: {
      paddingHorizontal: spacing.lg,
    },
  });

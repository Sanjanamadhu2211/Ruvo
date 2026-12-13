import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import packageJson from '../../package.json';
import { Icon, type IconName } from '../components/Icon';
import {
  IconBadge,
  SectionHeader,
  SurfaceCard,
  TopBar,
} from '../components/ui/Primitives';
import type { RootStackParamList } from '../navigation/types';
import { responsivePageContentStyle, touchTargetStyle } from '../theme/layout';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  type ThemeColors,
  type ThemeMode,
  radius,
  spacing,
  typography,
} from '../theme/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const THEME_OPTIONS: ReadonlyArray<{ value: ThemeMode; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function SettingsScreen({ navigation }: Props) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { colors, mode, setMode } = useTheme();

  const manageItems: ReadonlyArray<{
    icon: IconName;
    title: string;
    subtitle: string;
    label: string;
    onPress: () => void;
  }> = [
    {
      icon: 'grid_view',
      title: 'Categories',
      subtitle: 'Add, rename, or reorganize expense & income categories',
      label: 'Manage categories',
      onPress: () => navigation.navigate('CategoryManagement', {}),
    },
    {
      icon: 'autorenew',
      title: 'Recurring bills & income',
      subtitle: 'Automate rent, subscriptions, and salary reminders',
      label: 'Recurring schedules',
      onPress: () => navigation.navigate('RecurringTransactions'),
    },
    {
      icon: 'savings',
      title: 'Savings goals',
      subtitle: 'Track targets and contributions',
      label: 'Financial goals',
      onPress: () => navigation.navigate('FinancialGoals'),
    },
    {
      icon: 'shield',
      title: 'Data safety & backups',
      subtitle: 'Export CSV, create local JSON backups, or restore',
      label: 'Data safety, backups and exports',
      onPress: () => navigation.navigate('Data'),
    },
  ];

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
        title="Settings"
        onBack={() => navigation.goBack()}
        backLabel="Back to previous screen"
      />

      {/* Appearance */}
      <View>
        <SectionHeader title="Appearance" />
        <SurfaceCard style={styles.appearanceCard}>
          <Text style={styles.helperText}>
            System follows your device theme automatically.
          </Text>
          <View
            style={styles.themeRow}
            accessibilityRole="radiogroup"
            accessibilityLabel="Appearance theme"
          >
            {THEME_OPTIONS.map((option) => {
              const selected = mode === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => setMode(option.value)}
                  accessible
                  accessibilityRole="radio"
                  accessibilityLabel={`${option.label} theme`}
                  accessibilityHint="Applies immediately and is saved on this device"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.themeOption,
                    selected ? styles.themeOptionSelected : null,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.themeOptionText,
                      selected ? styles.themeOptionTextSelected : null,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SurfaceCard>
      </View>

      {/* Manage Hub */}
      <View>
        <SectionHeader title="Manage" />
        <SurfaceCard padded={false}>
          {manageItems.map((item, index) => (
            <Pressable
              key={item.title}
              onPress={item.onPress}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              style={({ pressed }) => [
                styles.navRow,
                index > 0 ? styles.rowDivider : null,
                pressed ? styles.rowPressed : null,
              ]}
            >
              <IconBadge
                name={item.icon}
                size={38}
                color={colors.textPrimary}
                backgroundColor={colors.surfaceElevated}
              />
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text numberOfLines={2} style={styles.rowSubtitle}>
                  {item.subtitle}
                </Text>
              </View>
              <Icon
                name="chevron_right"
                size={20}
                color={colors.textSecondary}
              />
            </Pressable>
          ))}
        </SurfaceCard>
      </View>

      {/* About */}
      <View>
        <SectionHeader title="About" />
        <SurfaceCard style={styles.aboutCard}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Version</Text>
            <Text style={styles.infoValue}>{packageJson.version}</Text>
          </View>
          <View style={styles.divider} />
          <Text style={styles.aboutText}>
            Ruvo is private and offline-first. Your transactions, accounts, and
            budgets live strictly on this device with no cloud sync.
          </Text>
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
    appearanceCard: {
      gap: spacing.md,
    },
    helperText: {
      ...typography.meta,
      color: colors.textSecondary,
    },
    themeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      backgroundColor: colors.surfaceElevated,
      borderRadius: radius.md,
      padding: 4,
      gap: 4,
    },
    themeOption: {
      ...touchTargetStyle,
      flexGrow: 1,
      minWidth: 96,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm + 2,
    },
    themeOptionSelected: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderSubtle,
    },
    themeOptionText: {
      ...typography.caption,
      fontSize: 13,
      fontFamily: 'Inter-600',
      color: colors.textSecondary,
    },
    themeOptionTextSelected: {
      color: colors.textPrimary,
    },
    navRow: {
      ...touchTargetStyle,
      minHeight: 64,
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
    rowContent: {
      flex: 1,
      minWidth: 0,
    },
    rowTitle: {
      ...typography.bodyMedium,
      color: colors.textPrimary,
    },
    rowSubtitle: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 2,
    },
    aboutCard: {
      gap: spacing.sm,
    },
    infoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      minHeight: 36,
    },
    infoLabel: {
      ...typography.body,
      flexShrink: 0,
      color: colors.textSecondary,
    },
    infoValue: {
      ...typography.amount,
      color: colors.textPrimary,
    },
    divider: {
      height: 1,
      backgroundColor: colors.borderSubtle,
    },
    aboutText: {
      ...typography.meta,
      lineHeight: 20,
      color: colors.textSecondary,
    },
    pressed: {
      opacity: 0.72,
    },
  });

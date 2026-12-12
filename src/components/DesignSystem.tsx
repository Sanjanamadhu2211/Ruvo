import {
  AmountText,
  IconBadge,
  PillBadge,
  ProgressBar,
  SectionHeader,
  SurfaceCard,
  TopBar,
  TopBarIconButton,
} from './ui/Primitives';

export const Card = SurfaceCard;
export const Pill = PillBadge;
export const Badge = PillBadge;
export const IconCircle = IconBadge;
export const CurrencyAmount = AmountText;
export { ProgressBar, SectionHeader };

export function AppHeader({
  title = 'Ruvo',
  onProfilePress,
  onNotificationsPress,
}: {
  title?: string;
  onProfilePress?: () => void;
  onNotificationsPress?: () => void;
  status?: string;
}) {
  return (
    <TopBar
      title={title}
      right={
        <>
          {onNotificationsPress ? (
            <TopBarIconButton
              icon="notifications"
              label="Notifications"
              onPress={onNotificationsPress}
            />
          ) : null}
          {onProfilePress ? (
            <TopBarIconButton
              icon="person"
              label="Open settings"
              onPress={onProfilePress}
            />
          ) : null}
        </>
      }
    />
  );
}

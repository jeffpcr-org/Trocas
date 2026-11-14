import type { RankingEntry } from '@trocas/contract';
import { Pressable, View } from 'react-native';
import { Avatar, Card, Text } from '@/components/ui';
import { formatReputation, strings } from '@/i18n';
import { createStyles, minTouchTarget } from '@/theme';

export interface RankingListProps {
  readonly entries: readonly RankingEntry[];
  readonly onOpen: (residentId: string) => void;
}

/**
 * The most active residents, as a numbered list. Each row opens the person's public profile — the
 * same one a neighbour sees, so the manager's panel adds a count to what is already public and
 * reveals nothing new about anyone.
 */
export function RankingList({ entries, onOpen }: RankingListProps) {
  const styles = useStyles();

  return (
    <Card>
      {entries.map((entry, index) => (
        <Pressable
          key={entry.id}
          accessibilityRole="button"
          accessibilityLabel={`${index + 1}º, ${entry.displayName}, ${strings.panel.exchangesCount(entry.completedExchanges)}`}
          onPress={() => onOpen(entry.id)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text variant="subtitle" tone="textMuted" style={styles.position}>
            {index + 1}
          </Text>
          <Avatar name={entry.displayName} size={36} />
          <View style={styles.name}>
            <Text variant="label">{entry.displayName}</Text>
            <Text variant="caption" tone="textMuted">
              {[entry.location, formatReputation(entry.reputation)]
                .filter((part): part is string => part !== null)
                .join(' · ')}
            </Text>
          </View>
          <Text variant="subtitle" tone="primary">
            {strings.panel.exchangesCount(entry.completedExchanges)}
          </Text>
        </Pressable>
      ))}
    </Card>
  );
}

const useStyles = createStyles((theme) => ({
  row: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  pressed: {
    opacity: 0.8,
  },
  position: {
    width: 24,
    textAlign: 'center',
  },
  name: {
    flex: 1,
  },
}));

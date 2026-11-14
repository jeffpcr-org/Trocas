import type { Listing } from '@trocas/contract';
import { Pressable, View } from 'react-native';
import { Avatar, Badge, Card, Text } from '@/components/ui';
import { formatReputation, strings } from '@/i18n';
import { createStyles } from '@/theme';

export interface ListingCardProps {
  readonly listing: Listing;
  readonly onPress: () => void;
}

/**
 * One listing on the board: what it is, who published it and how far to trust them. The whole card
 * is the button, which is the target a thumb expects.
 *
 * Offers are green and requests are clay, but the badge also says the word: colour alone would
 * exclude anyone who cannot tell the two apart.
 */
export function ListingCard({ listing, onPress }: ListingCardProps) {
  const styles = useStyles();
  const isOffer = listing.kind === 'offer';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${isOffer ? strings.listing.offer : strings.listing.request}: ${listing.title}`}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card>
        <View style={styles.meta}>
          <Badge
            label={isOffer ? strings.listing.offer : strings.listing.request}
            tone={isOffer ? 'success' : 'warning'}
          />
          <Text variant="caption" tone="textMuted">
            {listing.category.name}
          </Text>
          {listing.status === 'closed' ? (
            <Badge label={strings.listing.closed} tone="danger" />
          ) : null}
        </View>

        <Text variant="subtitle">{listing.title}</Text>
        <Text tone="textMuted" numberOfLines={2}>
          {listing.description}
        </Text>

        <View style={styles.author}>
          <Avatar name={listing.author.displayName} size={32} />
          <View style={styles.authorText}>
            <Text variant="label">{listing.author.displayName}</Text>
            <Text variant="caption" tone="textMuted">
              {listing.author.location ?? ''}
            </Text>
          </View>
          <Text variant="caption" tone="textMuted">
            {formatReputation(listing.author.reputation)}
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}

const useStyles = createStyles((theme) => ({
  pressed: {
    opacity: 0.85,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flexWrap: 'wrap',
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  authorText: {
    flex: 1,
  },
}));

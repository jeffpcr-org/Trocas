import type { Reputation } from '@trocas/contract';
import { View } from 'react-native';
import { StarRating, Text } from '@/components/ui';
import { formatAverage, formatReputation } from '@/i18n';
import { createStyles } from '@/theme';

/**
 * A reputation, in words and stars (RN16).
 *
 * Stars appear only once the average means something. With no reviews, or fewer than three, the
 * words carry it ("Sem avaliações", "Reputação em formação"): a row of five stars next to a single
 * review would suggest a precision that is not there.
 */
export function ReputationSummary({ reputation }: { readonly reputation: Reputation }) {
  const styles = useStyles();
  const showStars = reputation.state === 'established' && reputation.average !== null;

  return (
    <View style={styles.row} accessible accessibilityLabel={formatReputation(reputation)}>
      {showStars ? (
        <>
          <StarRating value={Math.round(reputation.average ?? 0)} />
          <Text variant="subtitle">{formatAverage(reputation.average)}</Text>
        </>
      ) : null}
      <Text tone="textMuted">{formatReputation(reputation)}</Text>
    </View>
  );
}

const useStyles = createStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flexWrap: 'wrap',
  },
}));

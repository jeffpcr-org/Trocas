import { Pressable, View } from 'react-native';
import { createStyles, minTouchTarget } from '@/theme';
import { Text } from './Text';

export interface StarRatingProps {
  /** 1 to 5, or null before the person has chosen. */
  readonly value: number | null;
  /** When given, the stars are buttons. Without it they only display the value. */
  readonly onChange?: (value: number) => void;
}

const STARS = [1, 2, 3, 4, 5] as const;

/** Five stars. Input stars are at least 44 px wide and say "N de 5" to a screen reader. */
export function StarRating({ value, onChange }: StarRatingProps) {
  const styles = useStyles();

  return (
    <View style={styles.row} accessibilityRole={onChange ? 'radiogroup' : 'image'}>
      {STARS.map((star) => {
        const filled = value !== null && star <= value;
        const glyph = (
          <Text variant="title" tone={filled ? 'star' : 'border'}>
            {filled ? '★' : '☆'}
          </Text>
        );

        if (onChange === undefined) {
          return (
            <View key={star} style={styles.display}>
              {glyph}
            </View>
          );
        }

        return (
          <Pressable
            key={star}
            accessibilityRole="radio"
            accessibilityLabel={`${star} de 5`}
            accessibilityState={{ selected: value === star }}
            onPress={() => onChange(star)}
            style={styles.input}
          >
            {glyph}
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = createStyles((theme) => ({
  row: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  display: {
    alignItems: 'center',
  },
  input: {
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

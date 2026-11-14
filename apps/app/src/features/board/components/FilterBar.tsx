import type { ListingKind, TaxonomyCategory } from '@trocas/contract';
import { ScrollView, View } from 'react-native';
import { Chip, Text, TextField } from '@/components/ui';
import { strings } from '@/i18n';
import { createStyles } from '@/theme';

export interface BoardFilters {
  readonly search: string;
  readonly kind: ListingKind | undefined;
  readonly categoryId: string | undefined;
  readonly minRating: number | undefined;
  readonly mine: boolean;
}

export const NO_FILTERS: BoardFilters = {
  search: '',
  kind: undefined,
  categoryId: undefined,
  minRating: undefined,
  mine: false,
};

export function hasActiveFilters(filters: BoardFilters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.kind !== undefined ||
    filters.categoryId !== undefined ||
    filters.minRating !== undefined ||
    filters.mine
  );
}

export interface FilterBarProps {
  readonly filters: BoardFilters;
  readonly categories: readonly TaxonomyCategory[];
  readonly onChange: (next: BoardFilters) => void;
}

const RATINGS = [3, 4, 5] as const;

/**
 * Search plus the three filters of F03: kind, category and minimum reputation, combinable. The server
 * does the filtering; this only builds the query. "Reputação mínima" narrows what is shown and never
 * gates an action (RN17).
 */
export function FilterBar({ filters, categories, onChange }: FilterBarProps) {
  const styles = useStyles();
  const set = (patch: Partial<BoardFilters>) => onChange({ ...filters, ...patch });

  return (
    <View style={styles.root}>
      <TextField
        label={strings.common.searchLabel}
        value={filters.search}
        onChangeText={(search) => set({ search })}
        placeholder={strings.common.searchPlaceholder}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityHint={strings.common.searchPlaceholder}
      />

      <Row>
        <Chip
          label={strings.board.kindAll}
          selected={filters.kind === undefined && !filters.mine}
          onPress={() => set({ kind: undefined, mine: false })}
        />
        <Chip
          label={strings.board.kindOffer}
          selected={filters.kind === 'offer' && !filters.mine}
          onPress={() => set({ kind: 'offer', mine: false })}
        />
        <Chip
          label={strings.board.kindRequest}
          selected={filters.kind === 'request' && !filters.mine}
          onPress={() => set({ kind: 'request', mine: false })}
        />
        <Chip
          label={strings.board.mine}
          selected={filters.mine}
          onPress={() => set({ mine: !filters.mine, kind: undefined })}
        />
      </Row>

      <View style={styles.group}>
        <Text variant="label" tone="textMuted">
          {strings.board.categories}
        </Text>
        <Row>
          <Chip
            label={strings.board.anyCategory}
            selected={filters.categoryId === undefined}
            onPress={() => set({ categoryId: undefined })}
          />
          {categories.map((category) => (
            <Chip
              key={category.id}
              label={category.name}
              selected={filters.categoryId === category.id}
              onPress={() =>
                set({ categoryId: filters.categoryId === category.id ? undefined : category.id })
              }
            />
          ))}
        </Row>
      </View>

      <View style={styles.group}>
        <Text variant="label" tone="textMuted">
          {strings.board.minRating}
        </Text>
        <Row>
          <Chip
            label={strings.board.anyRating}
            selected={filters.minRating === undefined}
            onPress={() => set({ minRating: undefined })}
          />
          {RATINGS.map((rating) => (
            <Chip
              key={rating}
              label={strings.board.ratingAtLeast(rating)}
              selected={filters.minRating === rating}
              onPress={() => set({ minRating: filters.minRating === rating ? undefined : rating })}
            />
          ))}
        </Row>
      </View>
    </View>
  );
}

/** A horizontally scrolling line of chips: on a phone, filters never wrap into a wall. */
function Row({ children }: { readonly children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

const useStyles = createStyles((theme) => ({
  root: {
    gap: theme.spacing.md,
  },
  group: {
    gap: theme.spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    paddingRight: theme.spacing.md,
  },
}));

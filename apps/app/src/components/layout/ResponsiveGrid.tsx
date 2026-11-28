import { Children, type ReactNode } from 'react';
import { View } from 'react-native';
import { useResponsiveValue } from '@/hooks/use-breakpoint';
import { spacing, type Breakpoint, type SpacingToken } from '@/theme';

export interface ResponsiveGridProps {
  readonly children: ReactNode;
  /** Columns per breakpoint. One column on a phone unless told otherwise. */
  readonly columns?: { compact: number } & Partial<Record<Breakpoint, number>>;
  readonly gap?: SpacingToken;
}

/**
 * Lays children out in equal columns that collapse to fewer on narrow screens.
 *
 * ```tsx
 * <ResponsiveGrid columns={{ compact: 1, medium: 2, expanded: 3 }}>
 *   <Card />
 *   <Card />
 *   <Card />
 * </ResponsiveGrid>
 * ```
 */
export function ResponsiveGrid({
  children,
  columns = { compact: 1, medium: 2, expanded: 3 },
  gap = 'md',
}: ResponsiveGridProps) {
  const count = Math.max(1, useResponsiveValue(columns));
  const rows = chunk(Children.toArray(children), count);
  const space = spacing[gap];

  return (
    <View style={{ gap: space }}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={{ flexDirection: 'row', gap: space }}>
          {row.map((child, index) => (
            <View key={index} style={{ flex: 1, minWidth: 0 }}>
              {child}
            </View>
          ))}
          {/* Pads the last row so its items keep the same width as the ones above. */}
          {Array.from({ length: count - row.length }, (_, index) => (
            <View key={`pad-${index}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
}

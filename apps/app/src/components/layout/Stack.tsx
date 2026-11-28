import { View, type ViewProps, type ViewStyle } from 'react-native';
import { spacing, type SpacingToken } from '@/theme';

export interface StackProps extends ViewProps {
  /** `column` (default) stacks vertically; `row` lays out horizontally. */
  readonly direction?: 'column' | 'row';
  readonly gap?: SpacingToken;
  readonly align?: ViewStyle['alignItems'];
  readonly justify?: ViewStyle['justifyContent'];
  readonly wrap?: boolean;
}

/**
 * Spacing between siblings, from the spacing scale. Replaces ad-hoc `marginTop` on every child —
 * the space belongs to the parent, so reordering children never breaks it.
 */
export function Stack({
  direction = 'column',
  gap = 'md',
  align,
  justify,
  wrap = false,
  style,
  ...rest
}: StackProps) {
  return (
    <View
      style={[
        {
          flexDirection: direction,
          gap: spacing[gap],
          alignItems: align,
          justifyContent: justify,
          flexWrap: wrap ? 'wrap' : 'nowrap',
        },
        style,
      ]}
      {...rest}
    />
  );
}

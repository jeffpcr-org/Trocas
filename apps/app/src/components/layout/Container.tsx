import { View, type ViewProps } from 'react-native';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { contentMaxWidth, screenGutter, wideContentMaxWidth } from '@/theme';

export interface ContainerProps extends ViewProps {
  /** Allow more width on a desktop window, for screens with a table or two columns. */
  readonly wide?: boolean;
}

/**
 * Centres content and caps its width, with a gutter that grows with the screen.
 *
 * On a phone it is edge-to-edge minus a 16px gutter; on a tablet or a desktop browser the content
 * stops growing at a readable width instead of stretching a line of text across 1900 pixels.
 */
export function Container({ style, wide = false, ...rest }: ContainerProps) {
  const { breakpoint } = useBreakpoint();

  return (
    <View
      style={[
        {
          width: '100%',
          maxWidth: (wide ? wideContentMaxWidth : contentMaxWidth)[breakpoint],
          alignSelf: 'center',
          paddingHorizontal: screenGutter[breakpoint],
        },
        style,
      ]}
      {...rest}
    />
  );
}

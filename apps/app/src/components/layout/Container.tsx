import { View, type ViewProps } from 'react-native';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { contentMaxWidth, screenGutter } from '@/theme';

/**
 * Centres content and caps its width, with a gutter that grows with the screen.
 *
 * On a phone it is edge-to-edge minus a 16px gutter; on a tablet or a desktop browser the content
 * stops growing at a readable width instead of stretching a line of text across 1900 pixels.
 */
export function Container({ style, ...rest }: ViewProps) {
  const { breakpoint } = useBreakpoint();

  return (
    <View
      style={[
        {
          width: '100%',
          maxWidth: contentMaxWidth[breakpoint],
          alignSelf: 'center',
          paddingHorizontal: screenGutter[breakpoint],
        },
        style,
      ]}
      {...rest}
    />
  );
}

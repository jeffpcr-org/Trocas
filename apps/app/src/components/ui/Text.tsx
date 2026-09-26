import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { useTheme, type ColorTokens, type TypographyVariant } from '@/theme';

export interface TextProps extends RNTextProps {
  /** Size and weight from the type scale. Defaults to `body`. */
  readonly variant?: TypographyVariant;
  /** A semantic colour token. Defaults to `text`. */
  readonly tone?: keyof ColorTokens;
  readonly align?: 'auto' | 'left' | 'center' | 'right';
}

/**
 * All text in the app goes through this component, so the type scale and the theme colours apply
 * everywhere. Titles get the `header` role automatically, which screen readers announce as such.
 *
 * Content is rendered as a React text node — escaped by construction. Never render API or user text
 * any other way.
 */
export function Text({
  variant = 'body',
  tone = 'text',
  align,
  style,
  accessibilityRole,
  ...rest
}: TextProps) {
  const theme = useTheme();
  const isHeading = variant === 'display' || variant === 'title';

  return (
    <RNText
      accessibilityRole={accessibilityRole ?? (isHeading ? 'header' : undefined)}
      style={[theme.typography[variant], { color: theme.colors[tone], textAlign: align }, style]}
      {...rest}
    />
  );
}

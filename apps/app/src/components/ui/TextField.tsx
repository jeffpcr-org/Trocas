import { TextInput, View, type TextInputProps } from 'react-native';
import { createStyles, minTouchTarget, useTheme } from '@/theme';
import { Text } from './Text';

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'accessibilityLabel'> {
  readonly label: string;
  /** Helper text under the field. Replaced by `error` when there is one. */
  readonly hint?: string;
  readonly error?: string | null;
}

/**
 * A labelled text input. The label is visible text, not a placeholder: a placeholder disappears as
 * soon as the person starts typing, and with it the only hint of what the field was for.
 */
export function TextField({ label, hint, error, multiline = false, ...rest }: TextFieldProps) {
  const styles = useStyles();
  const theme = useTheme();
  const hasError = error !== undefined && error !== null && error !== '';

  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.colors.textMuted}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.multiline, hasError && styles.invalid]}
        {...rest}
      />
      {hasError ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint !== undefined ? (
        <Text variant="caption" tone="textMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = createStyles((theme) => ({
  field: {
    gap: theme.spacing.xs,
  },
  input: {
    minHeight: minTouchTarget + 6,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.controlBorder,
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
    fontSize: theme.typography.body.fontSize,
  },
  multiline: {
    minHeight: 110,
    lineHeight: theme.typography.body.lineHeight,
  },
  invalid: {
    borderColor: theme.colors.danger,
  },
}));

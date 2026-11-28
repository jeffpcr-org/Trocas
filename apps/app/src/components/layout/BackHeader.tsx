import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { strings } from '@/i18n';
import { createStyles, minTouchTarget } from '@/theme';
import { Text } from '../ui/Text';
import { Container } from './Container';

export interface BackHeaderProps {
  readonly title?: string;
  /** Content aligned to the end of the bar. */
  readonly trailing?: ReactNode;
  /** Match a `<Screen wide>` below it, so the bar and the content share a left edge. */
  readonly wide?: boolean;
}

/**
 * The top bar of a screen that was opened from another one: a back button and, optionally, a title.
 *
 * `canGoBack()` is checked because a deep link or a browser refresh lands on this screen with no
 * history; "Voltar" then goes to the board instead of doing nothing.
 */
export function BackHeader({ title, trailing, wide = false }: BackHeaderProps) {
  const styles = useStyles();
  const router = useRouter();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/board');
  };

  return (
    <View style={styles.bar}>
      <Container wide={wide} style={styles.inner}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.common.back}
          onPress={goBack}
          style={styles.back}
        >
          <Text variant="subtitle" tone="primary">
            ‹ {strings.common.back}
          </Text>
        </Pressable>
        {title === undefined ? null : (
          <Text variant="subtitle" numberOfLines={1} style={styles.title}>
            {title}
          </Text>
        )}
        <View style={styles.trailing}>{trailing}</View>
      </Container>
    </View>
  );
}

const useStyles = createStyles((theme) => ({
  bar: {
    backgroundColor: theme.colors.surface,
    borderBottomColor: theme.colors.border,
    borderBottomWidth: 1,
  },
  inner: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  back: {
    minHeight: minTouchTarget,
    justifyContent: 'center',
  },
  title: {
    flex: 1,
  },
  trailing: {
    marginLeft: 'auto',
  },
}));

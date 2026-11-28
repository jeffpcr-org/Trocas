import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createStyles } from '@/theme';
import { Container } from './Container';

export interface ScreenProps {
  readonly children: ReactNode;
  /** Rendered above the scrolling content, full width (an app bar, for instance). */
  readonly header?: ReactNode;
  /** Scrolls by default. Turn off for screens that manage their own list. */
  readonly scroll?: boolean;
  /** Use the wider content cap on a desktop window (see `Container`). */
  readonly wide?: boolean;
}

/**
 * The root of every screen: safe areas (notch, home indicator, status bar), theme background,
 * scrolling, and the responsive `Container`. A screen starts with `<Screen>` and does not repeat
 * any of this.
 */
export function Screen({ children, header, scroll = true, wide = false }: ScreenProps) {
  const styles = useStyles();
  const body = (
    <Container wide={wide} style={styles.content}>
      {children}
    </Container>
  );

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      {header}
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {body}
        </ScrollView>
      ) : (
        <View style={styles.flex}>{body}</View>
      )}
    </SafeAreaView>
  );
}

const useStyles = createStyles((theme) => ({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    paddingVertical: theme.spacing.lg,
    gap: theme.spacing.lg,
  },
}));

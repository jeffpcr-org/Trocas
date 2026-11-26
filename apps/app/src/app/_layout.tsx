import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSession } from '@/features/session';
import { AppProviders } from '@/providers/AppProviders';
import { useTheme } from '@/theme';

/**
 * Root layout. Files under `src/app/` are routes and nothing else: each one re-exports a screen from
 * `src/features/<feature>/screens`, where the actual code lives.
 */
export default function RootLayout() {
  return (
    <AppProviders>
      <Navigator />
    </AppProviders>
  );
}

/**
 * Which screens exist depends on whether somebody has been picked in the development selector.
 *
 * `Stack.Protected` removes the guarded routes from the navigator altogether rather than hiding a
 * button: with nobody selected there is no route to deep-link into, and the router falls back to the
 * picker. The client decides nothing about permissions — the API still checks every request — this
 * only keeps screens from rendering with no identity to ask the API as.
 */
function Navigator() {
  const theme = useTheme();
  const { identity } = useSession();
  const signedIn = identity !== null;

  return (
    <>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="listing/new" />
          <Stack.Screen name="listing/[id]" />
          <Stack.Screen name="exchange/[id]/index" />
          <Stack.Screen name="exchange/[id]/chat" />
          <Stack.Screen name="resident/[id]" />
          <Stack.Screen name="manager/notices" />
          <Stack.Screen name="manager/block-windows" />
          <Stack.Screen name="manager/disputes/index" />
          <Stack.Screen name="manager/disputes/[id]" />
          <Stack.Screen name="manager/reports" />
        </Stack.Protected>

        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="identity" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

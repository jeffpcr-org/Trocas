import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppProviders } from '@/providers/AppProviders';
import { useTheme } from '@/theme';

/**
 * Root layout. Files under `src/app/` are routes and nothing else: each one re-exports a screen from
 * `src/features/<feature>/screens`, where the actual code lives.
 */
export default function RootLayout() {
  const theme = useTheme();

  return (
    <AppProviders>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      />
    </AppProviders>
  );
}

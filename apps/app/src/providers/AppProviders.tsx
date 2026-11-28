import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createQueryClient } from '@/api';
import { installFocusRing } from './focus-ring';
import { SessionProvider } from '@/features/session';

/**
 * Everything the whole tree needs, in one wrapper, so `_layout.tsx` stays a layout and tests can
 * render a screen inside the same providers the app uses.
 */
export function AppProviders({ children }: { readonly children: ReactNode }) {
  // One client per mounted app, created lazily — not a module-level singleton, which would leak cached
  // data between tests.
  const [queryClient] = useState(createQueryClient);

  // NF10: on the web, whatever the keyboard reaches shows where it is.
  useEffect(installFocusRing, []);

  useEffect(() => {
    // On the web React Query listens to the browser's visibility events by itself. On a phone
    // "returning to the app" is an AppState change, which it has to be told about.
    if (Platform.OS === 'web') return undefined;
    const subscription = AppState.addEventListener('change', (status: AppStateStatus) => {
      focusManager.setFocused(status === 'active');
    });
    return () => subscription.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>{children}</SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

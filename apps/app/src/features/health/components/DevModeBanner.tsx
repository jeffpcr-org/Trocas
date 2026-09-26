import type { AuthMode } from '@trocas/contract';
import { Banner } from '@/components/ui';
import { strings } from '@/i18n';

/**
 * States, in visible text, that identity is simulated (RFC §6.3). Rendered only when the API itself
 * reports `mock` — never from a client-side flag, so it cannot outlive the mock or be faked by a
 * build setting.
 */
export function DevModeBanner({ authMode }: { readonly authMode: AuthMode | undefined }) {
  if (authMode !== 'mock') return null;
  return <Banner tone="warning" title={strings.devMode.title} body={strings.devMode.body} />;
}

import type { BlockWindow } from '@trocas/contract';
import { Banner } from '@/components/ui';
import { formatDateTime, strings } from '@/i18n';

export interface BlockWindowBannerProps {
  readonly window: BlockWindow;
}

/**
 * What a resident reads about a pause (F13): until when, and why. The reason is the manager's own
 * words, shown as they wrote them.
 */
export function BlockWindowBanner({ window }: BlockWindowBannerProps) {
  const title =
    window.status === 'active'
      ? strings.blockWindows.bannerActive(formatDateTime(window.endsAt))
      : strings.blockWindows.bannerScheduled(formatDateTime(window.startsAt));

  return (
    <Banner
      tone={window.status === 'active' ? 'warning' : 'info'}
      title={title}
      body={window.reason}
    />
  );
}

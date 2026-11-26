import type { ScheduleChange } from '@trocas/contract';
import { Stack } from '@/components/layout';
import { Card, Text } from '@/components/ui';
import { formatDateTime, strings } from '@/i18n';
import { useScheduleHistory } from '../hooks/use-exchanges';

export function describeChange(change: ScheduleChange): {
  title: string;
  now: string;
  before: string | null;
  at: string;
} {
  const who = change.byMe ? strings.exchange.history.you : change.authorName;
  const first = change.previousScheduledFor === null;
  return {
    title: first ? strings.exchange.history.first(who) : strings.exchange.history.changed(who),
    now: strings.exchange.history.to(formatDateTime(change.scheduledFor), change.place),
    before:
      change.previousScheduledFor === null
        ? null
        : strings.exchange.history.from(
            formatDateTime(change.previousScheduledFor),
            change.previousPlace ?? strings.exchange.notScheduled,
          ),
    at: strings.exchange.history.at(formatDateTime(change.at)),
  };
}

/**
 * C7 (T-C02). Every date and place set for the exchange, oldest first, as both participants see it.
 * Hidden until there is something to show: an exchange never scheduled has no history.
 */
export function ScheduleHistory({ exchangeId }: { readonly exchangeId: string }) {
  const history = useScheduleHistory(exchangeId);
  const items = history.data ?? [];
  if (items.length === 0) return null;

  return (
    <Card variant="muted">
      <Text variant="label" tone="textMuted">
        {strings.exchange.history.title}
      </Text>
      {items.map((change) => {
        const line = describeChange(change);
        return (
          <Stack key={change.id} gap="xxs">
            <Text variant="subtitle">{line.title}</Text>
            <Text>{line.now}</Text>
            {line.before === null ? null : (
              <Text variant="caption" tone="textMuted">
                {line.before}
              </Text>
            )}
            <Text variant="caption" tone="textMuted">
              {line.at}
            </Text>
          </Stack>
        );
      })}
    </Card>
  );
}

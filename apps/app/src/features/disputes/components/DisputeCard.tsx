import type { Dispute } from '@trocas/contract';
import { View } from 'react-native';
import { Badge, Card, Text } from '@/components/ui';
import { formatDateTime, strings } from '@/i18n';

export interface DisputeCardProps {
  readonly dispute: Dispute;
}

const TONE = {
  open: 'warning',
  in_mediation: 'warning',
  resolved: 'success',
  closed_without_mediation: 'neutral',
} as const;

/** One dispute as a participant reads it: who reported it, what they said, and the manager's decision. */
export function DisputeCard({ dispute }: DisputeCardProps) {
  return (
    <Card variant="muted">
      <View style={{ flexDirection: 'row' }}>
        <Badge label={strings.disputes.status[dispute.status]} tone={TONE[dispute.status]} />
      </View>
      <Text variant="label" tone="textMuted">
        {dispute.openedByMe ? strings.disputes.openedByMe : strings.disputes.openedByThem} ·{' '}
        {formatDateTime(dispute.createdAt)}
      </Text>
      <Text>{dispute.reason}</Text>
      {dispute.resolution === null ? null : (
        <>
          <Text variant="label" tone="textMuted">
            {strings.disputes.decision}
          </Text>
          <Text>{dispute.resolution}</Text>
        </>
      )}
    </Card>
  );
}

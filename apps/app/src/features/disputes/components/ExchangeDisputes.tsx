import {
  DISPUTABLE_EXCHANGE_STATUSES,
  PENDING_DISPUTE_STATUSES,
  type ExchangeStatus,
} from '@trocas/contract';
import { useState } from 'react';
import { Stack } from '@/components/layout';
import { Banner, Button, Card, Text, TextField } from '@/components/ui';
import { messageForError, strings } from '@/i18n';
import { useExchangeDisputes, useOpenDispute } from '../hooks/use-disputes';
import { DisputeCard } from './DisputeCard';

export interface ExchangeDisputesProps {
  readonly exchangeId: string;
  readonly exchangeStatus: ExchangeStatus;
}

/**
 * The disputes block of an exchange (G2): what was reported, the manager's decision, and a way to
 * report a problem. The button only appears when the server would accept it — after the exchange was
 * accepted, and with no dispute already waiting — and the server checks both again.
 */
export function ExchangeDisputes({ exchangeId, exchangeStatus }: ExchangeDisputesProps) {
  const disputes = useExchangeDisputes(exchangeId);
  const openDispute = useOpenDispute(exchangeId);
  const [writing, setWriting] = useState(false);
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const items = disputes.data ?? [];
  const disputable = (DISPUTABLE_EXCHANGE_STATUSES as readonly string[]).includes(exchangeStatus);
  const pending = items.some((item) =>
    (PENDING_DISPUTE_STATUSES as readonly string[]).includes(item.status),
  );

  if (!disputable && items.length === 0) return null;

  const trimmed = reason.trim();
  const reasonError =
    trimmed.length < 10 || trimmed.length > 1000 ? strings.disputes.errors.reason : null;

  const submit = () => {
    setSubmitted(true);
    if (reasonError !== null) return;
    openDispute.mutate(trimmed, {
      onSuccess: () => {
        setWriting(false);
        setReason('');
        setSubmitted(false);
      },
    });
  };

  return (
    <Stack gap="sm">
      <Text variant="subtitle">{strings.disputes.sectionTitle}</Text>

      {items.map((dispute) => (
        <DisputeCard key={dispute.id} dispute={dispute} />
      ))}

      {disputable && !pending ? (
        writing ? (
          <Card>
            <Stack gap="md">
              <Text tone="textMuted">{strings.disputes.sectionHint}</Text>
              <TextField
                label={strings.disputes.reasonLabel}
                value={reason}
                onChangeText={setReason}
                placeholder={strings.disputes.reasonPlaceholder}
                multiline
                maxLength={1000}
                error={submitted ? reasonError : null}
              />
              {openDispute.isError ? (
                <Banner tone="danger" title={messageForError(openDispute.error)} />
              ) : null}
              <Stack direction="row" gap="sm">
                <Button
                  label={openDispute.isPending ? strings.disputes.sending : strings.disputes.send}
                  loading={openDispute.isPending}
                  onPress={submit}
                />
                <Button
                  label={strings.common.cancel}
                  variant="ghost"
                  onPress={() => setWriting(false)}
                />
              </Stack>
            </Stack>
          </Card>
        ) : (
          <Button
            label={strings.disputes.open}
            variant="ghost"
            fullWidth
            onPress={() => setWriting(true)}
          />
        )
      ) : null}
    </Stack>
  );
}

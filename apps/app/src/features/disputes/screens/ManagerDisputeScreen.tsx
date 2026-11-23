import { PENDING_DISPUTE_STATUSES } from '@trocas/contract';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BackHeader, Screen, Stack } from '@/components/layout';
import {
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Text,
  TextField,
} from '@/components/ui';
import { useMe } from '@/features/session';
import { formatDateTime, messageForError, strings } from '@/i18n';
import { useDisputeChat, useManagedDispute, useResolveDispute } from '../hooks/use-disputes';
import { DISPUTE_TONE } from './ManagerDisputesScreen';

/**
 * One dispute (G3, T-G03): the case, the exchange it is about, the chat on request, and the decision.
 *
 * The chat is private to the two residents. It is only fetched when the manager presses the button,
 * after reading that the access is recorded; the server audits each reading and refuses it once the
 * dispute is resolved.
 */
export function ManagerDisputeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const disputeId = id ?? '';
  const me = useMe();
  const dispute = useManagedDispute(disputeId);
  const [showChat, setShowChat] = useState(false);
  const chat = useDisputeChat(disputeId, showChat);
  const resolve = useResolveDispute(disputeId);
  const [resolution, setResolution] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (me.isSuccess && me.data.role !== 'manager') {
    return (
      <Screen header={<BackHeader title={strings.disputes.caseTitle} />}>
        <Banner tone="warning" title={strings.panel.notAnAdmin} />
      </Screen>
    );
  }

  if (dispute.isPending) {
    return (
      <Screen header={<BackHeader title={strings.disputes.caseTitle} />}>
        <LoadingState />
      </Screen>
    );
  }

  if (dispute.isError) {
    return (
      <Screen header={<BackHeader title={strings.disputes.caseTitle} />}>
        <ErrorState
          message={messageForError(dispute.error)}
          onRetry={() => void dispute.refetch()}
        />
      </Screen>
    );
  }

  const data = dispute.data;
  const pending = (PENDING_DISPUTE_STATUSES as readonly string[]).includes(data.status);
  const trimmed = resolution.trim();
  const resolutionError =
    trimmed.length < 10 || trimmed.length > 1000 ? strings.disputes.errors.resolution : null;

  const submit = () => {
    setSubmitted(true);
    if (resolutionError !== null) return;
    resolve.mutate(trimmed, {
      onSuccess: () => {
        setShowChat(false);
        void dispute.refetch();
      },
    });
  };

  return (
    <Screen header={<BackHeader title={strings.disputes.caseTitle} wide />} wide>
      <Stack gap="sm">
        <View style={{ flexDirection: 'row' }}>
          <Badge label={strings.disputes.status[data.status]} tone={DISPUTE_TONE[data.status]} />
        </View>
        <Text variant="title">{data.exchange.listing.title}</Text>
        <Text variant="caption" tone="textMuted">
          {strings.disputes.openedBy(data.openedBy.displayName)}{' '}
          {strings.disputes.openedOn(formatDateTime(data.createdAt))}
        </Text>
        <Text>{data.reason}</Text>
      </Stack>

      <Card variant="muted">
        <Text variant="label" tone="textMuted">
          {strings.disputes.exchangeTitle}
        </Text>
        <Text>
          {strings.disputes.between(
            data.exchange.requester.displayName,
            data.exchange.provider.displayName,
          )}
        </Text>
        <Text>{strings.exchanges.status[data.exchange.status]}</Text>
        {data.exchange.scheduledFor === null ? null : (
          <Text variant="caption" tone="textMuted">
            {strings.exchange.when}: {formatDateTime(data.exchange.scheduledFor)}
          </Text>
        )}
        {data.exchange.completedAt === null ? null : (
          <Text variant="caption" tone="textMuted">
            {strings.exchange.completedAt}: {formatDateTime(data.exchange.completedAt)}
          </Text>
        )}
      </Card>

      {pending ? (
        <Stack gap="sm">
          <Text variant="subtitle">{strings.disputes.chatTitle}</Text>
          {showChat ? null : (
            <>
              <Banner tone="info" title={strings.disputes.chatWarning} />
              <Button
                label={strings.disputes.chatShow}
                variant="secondary"
                onPress={() => setShowChat(true)}
              />
            </>
          )}
          {showChat && chat.isPending ? <LoadingState /> : null}
          {chat.isError ? <Banner tone="danger" title={messageForError(chat.error)} /> : null}
          {chat.isSuccess && chat.data.length === 0 ? (
            <EmptyState title={strings.disputes.chatEmpty} />
          ) : null}
          {chat.isSuccess
            ? chat.data.map((message) => (
                <Card key={message.id} variant="muted">
                  <Text variant="label">{message.authorName}</Text>
                  <Text>{message.body}</Text>
                  <Text variant="caption" tone="textMuted">
                    {formatDateTime(message.createdAt)}
                  </Text>
                </Card>
              ))
            : null}
        </Stack>
      ) : null}

      {pending ? (
        <Card>
          <Stack gap="md">
            <Text variant="subtitle">{strings.disputes.resolveTitle}</Text>
            <TextField
              label={strings.disputes.resolutionLabel}
              value={resolution}
              onChangeText={setResolution}
              placeholder={strings.disputes.resolutionPlaceholder}
              multiline
              maxLength={1000}
              error={submitted ? resolutionError : null}
            />
            {resolve.isError ? (
              <Banner tone="danger" title={messageForError(resolve.error)} />
            ) : null}
            <Button
              label={strings.disputes.resolveSend}
              loading={resolve.isPending}
              onPress={submit}
            />
          </Stack>
        </Card>
      ) : (
        <Card variant="muted">
          <Text variant="label" tone="textMuted">
            {strings.disputes.decision}
          </Text>
          <Text>{data.resolution ?? ''}</Text>
          {data.resolvedByName === null || data.resolvedAt === null ? null : (
            <Text variant="caption" tone="textMuted">
              {strings.disputes.resolvedBy(data.resolvedByName, formatDateTime(data.resolvedAt))}
            </Text>
          )}
        </Card>
      )}
    </Screen>
  );
}

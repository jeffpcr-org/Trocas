import type { BlockWindow } from '@trocas/contract';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { BackHeader, Screen, Stack } from '@/components/layout';
import {
  Badge,
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  LoadingState,
  Text,
  TextField,
} from '@/components/ui';
import { useMe } from '@/features/session';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { formatDateTime, messageForError, strings } from '@/i18n';
import {
  useCloseBlockWindow,
  useManagerBlockWindows,
  useOpenBlockWindow,
} from '../hooks/use-block-windows';
import {
  blockPeriod,
  DURATION_PRESETS,
  START_PRESETS,
  type DurationPreset,
  type StartPreset,
} from '../presets';

const STATUS_TONE = { scheduled: 'warning', active: 'danger', ended: 'neutral' } as const;

/**
 * Where the manager pauses new exchanges (F13, T-G01): pick when the pause starts and how long it
 * lasts, say why, and confirm. Residents read the reason on the board until the pause ends.
 *
 * Ending one early is final and asks for confirmation, like taking a notice down. The server checks
 * the role, the condominium, the overlap with another pause and that the end is in the future; the
 * screen only helps the manager send something that will be accepted.
 */
export function ManagerBlockWindowsScreen() {
  const me = useMe();
  const windows = useManagerBlockWindows();
  const openWindow = useOpenBlockWindow();
  const closeWindow = useCloseBlockWindow();
  const wide = useBreakpoint().atLeast('expanded');

  const [reason, setReason] = useState('');
  const [start, setStart] = useState<StartPreset['key']>('now');
  const [duration, setDuration] = useState<DurationPreset['key']>('oneDay');
  const [submitted, setSubmitted] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const items = windows.data?.pages.flatMap((page) => page.items) ?? [];

  if (me.isSuccess && me.data.role !== 'manager') {
    return (
      <Screen header={<BackHeader title={strings.blockWindows.title} />}>
        <Banner tone="warning" title={strings.panel.notAnAdmin} />
      </Screen>
    );
  }

  const trimmedReason = reason.trim();
  const reasonError =
    trimmedReason.length < 3 || trimmedReason.length > 300
      ? strings.blockWindows.errors.reason
      : null;
  // Recomputed on each render, so "Agora" means the moment the manager presses the button.
  const preview = blockPeriod(new Date(), start, duration);

  const submit = () => {
    setSubmitted(true);
    if (reasonError !== null) return;
    openWindow.mutate(
      { ...blockPeriod(new Date(), start, duration), reason: trimmedReason },
      {
        onSuccess: () => {
          setReason('');
          setSubmitted(false);
        },
      },
    );
  };

  const formCard = (
    <Card style={wide ? { width: 400 } : undefined}>
      <Stack gap="md">
        <Text variant="subtitle">{strings.blockWindows.newTitle}</Text>
        <TextField
          label={strings.blockWindows.reasonLabel}
          value={reason}
          onChangeText={setReason}
          placeholder={strings.blockWindows.reasonPlaceholder}
          maxLength={300}
          error={submitted ? reasonError : null}
        />

        <Stack gap="sm">
          <Text variant="label">{strings.blockWindows.startLabel}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Stack direction="row" gap="sm">
              {START_PRESETS.map((preset) => (
                <Chip
                  key={preset.key}
                  label={preset.label}
                  selected={start === preset.key}
                  onPress={() => setStart(preset.key)}
                />
              ))}
            </Stack>
          </ScrollView>
        </Stack>

        <Stack gap="sm">
          <Text variant="label">{strings.blockWindows.durationLabel}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Stack direction="row" gap="sm">
              {DURATION_PRESETS.map((preset) => (
                <Chip
                  key={preset.key}
                  label={preset.label}
                  selected={duration === preset.key}
                  onPress={() => setDuration(preset.key)}
                />
              ))}
            </Stack>
          </ScrollView>
        </Stack>

        <Text variant="caption" tone="textMuted">
          {strings.blockWindows.summary(
            formatDateTime(preview.startsAt),
            formatDateTime(preview.endsAt),
          )}
        </Text>

        {openWindow.isError ? (
          <Banner tone="danger" title={messageForError(openWindow.error)} />
        ) : null}
        <Button
          label={openWindow.isPending ? strings.blockWindows.opening : strings.blockWindows.open}
          loading={openWindow.isPending}
          onPress={submit}
        />
      </Stack>
    </Card>
  );

  const windowCard = (window: BlockWindow) => (
    <Card key={window.id}>
      <View style={{ flexDirection: 'row' }}>
        <Badge
          label={strings.blockWindows.status[window.status]}
          tone={STATUS_TONE[window.status]}
        />
      </View>
      <Text variant="subtitle">{window.reason}</Text>
      <Text>
        {strings.blockWindows.summary(
          formatDateTime(window.startsAt),
          formatDateTime(window.endsAt),
        )}
      </Text>
      {window.closedAt === null ? null : (
        <Text variant="caption" tone="textMuted">
          {strings.blockWindows.closedEarly(formatDateTime(window.closedAt))}
        </Text>
      )}
      <Text variant="caption" tone="textMuted">
        {strings.blockWindows.by(window.createdByName)}
      </Text>

      {window.status === 'ended' ? null : confirmingId === window.id ? (
        <Stack gap="sm">
          <Text tone="danger">{strings.blockWindows.closeConfirm}</Text>
          {closeWindow.isError ? (
            <Banner tone="danger" title={messageForError(closeWindow.error)} />
          ) : null}
          <Stack direction="row" gap="sm">
            <Button
              label={strings.blockWindows.closeYes}
              loading={closeWindow.isPending}
              onPress={() =>
                closeWindow.mutate(window.id, { onSuccess: () => setConfirmingId(null) })
              }
            />
            <Button
              label={strings.common.cancel}
              variant="ghost"
              onPress={() => setConfirmingId(null)}
            />
          </Stack>
        </Stack>
      ) : (
        <Button
          label={
            window.status === 'active'
              ? strings.blockWindows.close
              : strings.blockWindows.cancelScheduled
          }
          variant="secondary"
          onPress={() => setConfirmingId(window.id)}
        />
      )}
    </Card>
  );

  const listBlock = (
    <Stack gap="sm" style={wide ? { flex: 1, minWidth: 0 } : undefined}>
      <Text variant="subtitle">{strings.blockWindows.listTitle}</Text>

      {windows.isPending ? <LoadingState /> : null}
      {windows.isError ? (
        <ErrorState
          message={messageForError(windows.error)}
          onRetry={() => void windows.refetch()}
        />
      ) : null}
      {windows.isSuccess && items.length === 0 ? (
        <EmptyState title={strings.blockWindows.empty} />
      ) : null}

      {items.map(windowCard)}

      {windows.hasNextPage ? (
        <Button
          label={strings.common.loadMore}
          variant="secondary"
          loading={windows.isFetchingNextPage}
          onPress={() => void windows.fetchNextPage()}
        />
      ) : null}
    </Stack>
  );

  return (
    <Screen header={<BackHeader title={strings.blockWindows.title} wide />} wide>
      <Text tone="textMuted">{strings.blockWindows.intro}</Text>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: 32, alignItems: 'flex-start' }}>
          {formCard}
          {listBlock}
        </View>
      ) : (
        <>
          {formCard}
          {listBlock}
        </>
      )}
    </Screen>
  );
}

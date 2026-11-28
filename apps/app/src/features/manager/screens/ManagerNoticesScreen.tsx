import { useState } from 'react';
import { View } from 'react-native';
import { BackHeader, Screen, Stack } from '@/components/layout';
import { Banner, Button, Card, EmptyState, ErrorState, LoadingState, Text } from '@/components/ui';
import { NoticeCard } from '@/features/notices';
import { useMe } from '@/features/session';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { messageForError, strings } from '@/i18n';
import { NoticeForm } from '../components/NoticeForm';
import {
  useManagerNotices,
  usePublishNotice,
  useUnpublishNotice,
  useUpdateNotice,
} from '../hooks/use-manager';

/**
 * Where the manager writes to the condominium (F2): publish a notice, fix a typo in one that is up,
 * take one down.
 *
 * A notice is published the moment it is created, and taking one down is final — the person is asked
 * to confirm because there is no way back, and the screen says so. A correction after that is a new
 * notice, which leaves an honest trail of what the residents were told and when.
 */
export function ManagerNoticesScreen() {
  const me = useMe();
  const notices = useManagerNotices();
  const publish = usePublishNotice();
  const update = useUpdateNotice();
  const unpublish = useUnpublishNotice();

  // Bumped after a successful publish so the form remounts empty.
  const [formKey, setFormKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const items = notices.data?.pages.flatMap((page) => page.items) ?? [];
  const wide = useBreakpoint().atLeast('expanded');

  if (me.isSuccess && me.data.role !== 'manager') {
    return (
      <Screen header={<BackHeader title={strings.managerNotices.title} />}>
        <Banner tone="warning" title={strings.panel.notAnAdmin} />
      </Screen>
    );
  }

  const formCard = (
    <Card style={wide ? { width: 400 } : undefined}>
      <Text variant="subtitle">{strings.managerNotices.newTitle}</Text>
      <NoticeForm
        key={formKey}
        submitLabel={
          publish.isPending ? strings.managerNotices.publishing : strings.managerNotices.publish
        }
        pending={publish.isPending}
        error={publish.error}
        onSubmit={(values) =>
          publish.mutate(values, { onSuccess: () => setFormKey((key) => key + 1) })
        }
      />
    </Card>
  );

  const listBlock = (
    <Stack gap="sm" style={wide ? { flex: 1, minWidth: 0 } : undefined}>
      <Text variant="subtitle">{strings.managerNotices.listTitle}</Text>

      {notices.isPending ? <LoadingState /> : null}
      {notices.isError ? (
        <ErrorState
          message={messageForError(notices.error)}
          onRetry={() => void notices.refetch()}
        />
      ) : null}
      {notices.isSuccess && items.length === 0 ? (
        <EmptyState title={strings.managerNotices.empty} />
      ) : null}

      {items.map((notice) =>
        editingId === notice.id ? (
          <Card key={notice.id}>
            <NoticeForm
              initialTitle={notice.title}
              initialBody={notice.body}
              submitLabel={strings.managerNotices.saveEdit}
              pending={update.isPending}
              error={update.error}
              onSubmit={(values) =>
                update.mutate(
                  { id: notice.id, body: values },
                  { onSuccess: () => setEditingId(null) },
                )
              }
              onCancel={() => setEditingId(null)}
            />
          </Card>
        ) : (
          <NoticeCard key={notice.id} notice={notice} showStatus>
            {notice.status === 'published' ? (
              confirmingId === notice.id ? (
                <Stack gap="sm">
                  <Text tone="danger">{strings.managerNotices.unpublishConfirm}</Text>
                  {unpublish.isError ? (
                    <Banner tone="danger" title={messageForError(unpublish.error)} />
                  ) : null}
                  <Stack direction="row" gap="sm">
                    <Button
                      label={strings.managerNotices.unpublishYes}
                      loading={unpublish.isPending}
                      onPress={() =>
                        unpublish.mutate(notice.id, { onSuccess: () => setConfirmingId(null) })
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
                <Stack direction="row" gap="sm">
                  <Button
                    label={strings.managerNotices.edit}
                    variant="secondary"
                    onPress={() => {
                      setConfirmingId(null);
                      setEditingId(notice.id);
                    }}
                  />
                  <Button
                    label={strings.managerNotices.unpublish}
                    variant="ghost"
                    onPress={() => {
                      setEditingId(null);
                      setConfirmingId(notice.id);
                    }}
                  />
                </Stack>
              )
            ) : null}
          </NoticeCard>
        ),
      )}

      {notices.hasNextPage ? (
        <Button
          label={strings.common.loadMore}
          variant="secondary"
          loading={notices.isFetchingNextPage}
          onPress={() => void notices.fetchNextPage()}
        />
      ) : null}
    </Stack>
  );

  return (
    <Screen header={<BackHeader title={strings.managerNotices.title} wide />} wide>
      {wide ? (
        // The form stays in view beside the list, so writing a notice never means scrolling past the
        // ones already up, and the list never pushes the form off the screen.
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

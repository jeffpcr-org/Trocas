import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { BackHeader, Screen, Stack } from '@/components/layout';
import {
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  ErrorState,
  LoadingState,
  Text,
} from '@/components/ui';
import { BlockWindowBanner, useActiveBlockWindow } from '@/features/block-windows';
import { formatReputation, messageForError, strings } from '@/i18n';
import { createStyles } from '@/theme';
import { useCloseListing, useListing, useRequestExchange } from '../hooks/use-listing';

/**
 * One listing (T-B02): the text, who wrote it, and the one action that makes sense for the caller.
 *
 * Which action — ask for the trade, close the listing, or neither — comes from the server's `isMine`
 * and `canRequest`, which already account for RN06, RN07 and "you already have one open". The screen
 * draws what it is told; it does not re-derive the rules.
 */
export function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const listingId = id ?? '';
  const router = useRouter();
  const styles = useStyles();

  const listing = useListing(listingId);
  const request = useRequestExchange();
  // RN12: during a pause the server refuses new requests; the screen says why instead of offering a
  // button that can only fail.
  const activeWindow = useActiveBlockWindow();
  const close = useCloseListing(listingId);
  const [confirmingClose, setConfirmingClose] = useState(false);

  if (listing.isPending) {
    return (
      <Screen header={<BackHeader />}>
        <LoadingState />
      </Screen>
    );
  }

  if (listing.isError) {
    return (
      <Screen header={<BackHeader />}>
        <ErrorState
          message={messageForError(listing.error)}
          onRetry={() => void listing.refetch()}
        />
      </Screen>
    );
  }

  const data = listing.data;
  const isOffer = data.kind === 'offer';

  const openExchange = () => {
    request.mutate(data.id, {
      onSuccess: (exchange) =>
        router.replace({ pathname: '/exchange/[id]', params: { id: exchange.id } }),
    });
  };

  return (
    <Screen header={<BackHeader title={strings.listing[data.kind]} />}>
      <Stack gap="sm">
        <View style={styles.meta}>
          <Badge
            label={isOffer ? strings.listing.offer : strings.listing.request}
            tone={isOffer ? 'success' : 'warning'}
          />
          <Text variant="caption" tone="textMuted">
            {data.category.name}
          </Text>
          {data.status === 'closed' ? <Badge label={strings.listing.closed} tone="danger" /> : null}
        </View>
        <Text variant="title">{data.title}</Text>
        <Text>{data.description}</Text>
      </Stack>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${strings.listing.seeProfile}: ${data.author.displayName}`}
        onPress={() => router.push({ pathname: '/resident/[id]', params: { id: data.author.id } })}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Card>
          <View style={styles.author}>
            <Avatar name={data.author.displayName} size={48} />
            <View style={styles.grow}>
              <Text variant="caption" tone="textMuted">
                {strings.listing.by}
              </Text>
              <Text variant="subtitle">{data.author.displayName}</Text>
              <Text variant="caption" tone="textMuted">
                {data.author.location ?? ''}
              </Text>
            </View>
            <View style={styles.reputation}>
              <Text variant="caption" tone="textMuted" align="right">
                {formatReputation(data.author.reputation)}
              </Text>
              <Text variant="label" tone="primary" align="right">
                {strings.listing.seeProfile} ›
              </Text>
            </View>
          </View>
        </Card>
      </Pressable>

      {request.isError ? <Banner tone="danger" title={messageForError(request.error)} /> : null}
      {close.isError ? <Banner tone="danger" title={messageForError(close.error)} /> : null}

      {data.canRequest && activeWindow !== undefined ? (
        <BlockWindowBanner window={activeWindow} />
      ) : null}

      {data.canRequest && activeWindow === undefined ? (
        <Button
          label={isOffer ? strings.listing.requestOffer : strings.listing.requestRequest}
          fullWidth
          loading={request.isPending}
          onPress={openExchange}
        />
      ) : null}

      {data.isMine && data.status !== 'closed' ? (
        confirmingClose ? (
          <Card variant="muted">
            <Text>{strings.listing.closeConfirm}</Text>
            <Stack direction="row" gap="sm">
              <Button
                label={strings.listing.close}
                loading={close.isPending}
                onPress={() =>
                  close.mutate(undefined, { onSuccess: () => setConfirmingClose(false) })
                }
              />
              <Button
                label={strings.common.cancel}
                variant="ghost"
                onPress={() => setConfirmingClose(false)}
              />
            </Stack>
          </Card>
        ) : (
          <Button
            label={strings.listing.close}
            variant="secondary"
            fullWidth
            onPress={() => setConfirmingClose(true)}
          />
        )
      ) : null}

      {!data.canRequest && !data.isMine ? (
        <Banner
          tone="info"
          title={
            data.status === 'closed' ? strings.listing.closedNote : strings.listing.alreadyOpen
          }
        />
      ) : null}
      {data.isMine && data.status === 'closed' ? (
        <Banner tone="info" title={strings.listing.closedNote} />
      ) : null}
    </Screen>
  );
}

const useStyles = createStyles((theme) => ({
  pressed: {
    opacity: 0.85,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flexWrap: 'wrap',
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  grow: {
    flex: 1,
  },
  reputation: {
    flexShrink: 1,
    maxWidth: 130,
    gap: theme.spacing.xxs,
  },
}));

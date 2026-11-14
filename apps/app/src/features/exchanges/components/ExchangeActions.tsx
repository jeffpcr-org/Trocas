import type { Exchange } from '@trocas/contract';
import { useMemo, useState } from 'react';
import { Stack } from '@/components/layout';
import { Banner, Button, Card, Chip, StarRating, Text, TextField } from '@/components/ui';
import { messageForError, strings } from '@/i18n';
import {
  useAcceptExchange,
  useCancelExchange,
  useConfirmExchange,
  useDeclineExchange,
  useReviewExchange,
  useScheduleExchange,
} from '../hooks/use-exchanges';
import { quickDates } from '../quick-dates';

type Panel = 'decline' | 'cancel' | 'schedule' | null;

const MIN_REASON = 3;

/**
 * What the caller can do to this exchange, drawn from `exchange.allowed`.
 *
 * Every button here exists because the server said it is allowed *right now*; the screen contains no
 * copy of the state machine. If another request changes the exchange first, the server answers `409`
 * and the next refetch redraws the buttons — a stale tap is harmless, not a corruption.
 *
 * Refusing and cancelling both ask for a reason before sending (C2, RN10): the other person reads it.
 */
export function ExchangeActions({ exchange }: { readonly exchange: Exchange }) {
  const { allowed } = exchange;
  const [panel, setPanel] = useState<Panel>(null);
  const [reason, setReason] = useState('');
  const [place, setPlace] = useState('');
  const [when, setWhen] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const accept = useAcceptExchange(exchange.id);
  const decline = useDeclineExchange(exchange.id);
  const cancel = useCancelExchange(exchange.id);
  const schedule = useScheduleExchange(exchange.id);
  const confirm = useConfirmExchange(exchange.id);
  const review = useReviewExchange(exchange.id);

  // Computed when the panel opens, not on every render: the options must not shift under a thumb.
  const dates = useMemo(() => quickDates(new Date()), []);

  const failure =
    [accept, decline, cancel, schedule, confirm, review].find((mutation) => mutation.isError)
      ?.error ?? null;

  const openPanel = (next: Panel) => {
    setPanel(next);
    setSubmitted(false);
    setReason('');
  };
  const closePanel = () => {
    setPanel(null);
    setSubmitted(false);
    setReason('');
  };

  const reasonError =
    submitted && reason.trim().length < MIN_REASON ? strings.newListing.errors.title : null;

  const sendDecline = () => {
    setSubmitted(true);
    if (reason.trim().length < MIN_REASON) return;
    decline.mutate(reason.trim(), { onSuccess: closePanel });
  };

  const sendCancel = () => {
    setSubmitted(true);
    if (reason.trim().length < MIN_REASON) return;
    cancel.mutate(reason.trim(), { onSuccess: closePanel });
  };

  const sendSchedule = () => {
    setSubmitted(true);
    if (when === null || place.trim().length < 2) return;
    schedule.mutate({ scheduledFor: when, place: place.trim() }, { onSuccess: closePanel });
  };

  const sendReview = () => {
    setSubmitted(true);
    if (score === null) return;
    review.mutate({
      score,
      ...(comment.trim() === '' ? {} : { comment: comment.trim() }),
    });
  };

  return (
    <Stack gap="md">
      {failure === null ? null : <Banner tone="danger" title={messageForError(failure)} />}

      {allowed.accept || allowed.decline ? (
        <Stack gap="sm">
          {allowed.accept ? (
            <Button
              label={strings.exchange.accept}
              fullWidth
              loading={accept.isPending}
              onPress={() => accept.mutate()}
            />
          ) : null}
          {allowed.decline && panel !== 'decline' ? (
            <Button
              label={strings.exchange.decline}
              variant="secondary"
              fullWidth
              onPress={() => openPanel('decline')}
            />
          ) : null}
          {panel === 'decline' ? (
            <Card variant="muted">
              <TextField
                label={strings.exchange.declineReasonLabel}
                hint={strings.exchange.declineReasonHint}
                value={reason}
                onChangeText={setReason}
                multiline
                maxLength={300}
                error={reasonError}
              />
              <Stack direction="row" gap="sm">
                <Button
                  label={strings.exchange.declineSend}
                  loading={decline.isPending}
                  onPress={sendDecline}
                />
                <Button label={strings.common.cancel} variant="ghost" onPress={closePanel} />
              </Stack>
            </Card>
          ) : null}
        </Stack>
      ) : null}

      {allowed.schedule ? (
        panel === 'schedule' ? (
          <Card variant="muted">
            <Text variant="subtitle">{strings.exchange.scheduleTitle}</Text>
            <Text variant="label" tone="textMuted">
              {strings.exchange.scheduleWhen}
            </Text>
            <Stack direction="row" gap="sm" wrap>
              {dates.map((date) => (
                <Chip
                  key={date.key}
                  label={date.label}
                  selected={when === date.iso}
                  onPress={() => setWhen(date.iso)}
                />
              ))}
            </Stack>
            {submitted && when === null ? (
              <Text variant="caption" tone="danger">
                {strings.exchange.scheduleNeedsDate}
              </Text>
            ) : null}
            <TextField
              label={strings.exchange.schedulePlace}
              value={place}
              onChangeText={setPlace}
              placeholder={strings.exchange.schedulePlacePlaceholder}
              maxLength={120}
              error={
                submitted && place.trim().length < 2 ? strings.exchange.scheduleNeedsPlace : null
              }
            />
            <Stack direction="row" gap="sm">
              <Button
                label={strings.exchange.scheduleSave}
                loading={schedule.isPending}
                onPress={sendSchedule}
              />
              <Button label={strings.common.cancel} variant="ghost" onPress={closePanel} />
            </Stack>
          </Card>
        ) : (
          <Button
            label={
              exchange.status === 'scheduled'
                ? strings.exchange.scheduleReschedule
                : strings.exchange.scheduleTitle
            }
            variant={exchange.status === 'scheduled' ? 'secondary' : 'primary'}
            fullWidth
            onPress={() => {
              openPanel('schedule');
              setWhen(null);
              setPlace(exchange.place ?? '');
            }}
          />
        )
      ) : null}

      {allowed.confirm ? (
        <Stack gap="sm">
          {exchange.theirConfirmed ? (
            <Banner tone="info" title={strings.exchange.confirmedByThem} />
          ) : null}
          <Button
            label={strings.exchange.confirm}
            fullWidth
            loading={confirm.isPending}
            onPress={() => confirm.mutate()}
          />
        </Stack>
      ) : null}

      {exchange.myConfirmed && exchange.status === 'awaiting_confirmation' ? (
        <Banner tone="info" title={strings.exchange.confirmedByMe} />
      ) : null}

      {allowed.review ? (
        <Card>
          <Text variant="subtitle">{strings.exchange.reviewTitle}</Text>
          <StarRating value={score} onChange={setScore} />
          {submitted && score === null ? (
            <Text variant="caption" tone="danger">
              {strings.exchange.reviewNeedsScore}
            </Text>
          ) : null}
          <TextField
            label={strings.exchange.reviewCommentLabel}
            value={comment}
            onChangeText={setComment}
            multiline
            maxLength={500}
          />
          <Button
            label={strings.exchange.reviewSend}
            fullWidth
            loading={review.isPending}
            onPress={sendReview}
          />
        </Card>
      ) : null}

      {exchange.myReview !== null ? (
        <Card variant="muted">
          <Text variant="label">{strings.exchange.reviewDone}</Text>
          <StarRating value={exchange.myReview.score} />
          {exchange.myReview.comment === null ? null : (
            <Text tone="textMuted">{exchange.myReview.comment}</Text>
          )}
        </Card>
      ) : null}

      {allowed.cancel ? (
        panel === 'cancel' ? (
          <Card variant="muted">
            <TextField
              label={strings.exchange.cancelReasonLabel}
              hint={strings.exchange.cancelReasonHint}
              value={reason}
              onChangeText={setReason}
              multiline
              maxLength={300}
              error={reasonError}
            />
            <Stack direction="row" gap="sm">
              <Button
                label={strings.exchange.cancelSend}
                loading={cancel.isPending}
                onPress={sendCancel}
              />
              <Button label={strings.common.close} variant="ghost" onPress={closePanel} />
            </Stack>
          </Card>
        ) : (
          <Button
            label={strings.exchange.cancel}
            variant="ghost"
            onPress={() => openPanel('cancel')}
          />
        )
      ) : null}
    </Stack>
  );
}

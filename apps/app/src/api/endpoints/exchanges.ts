import {
  exchangeMessageSchema,
  exchangeMessagesResponseSchema,
  exchangeSchema,
  exchangesListResponseSchema,
  scheduleHistoryResponseSchema,
  type Exchange,
  type ExchangeGroup,
  type ExchangeMessage,
  type ReviewExchangeBody,
  type ScheduleChange,
  type ScheduleExchangeBody,
} from '@trocas/contract';
import { apiRequest, pathSegment, type DevIdentity } from '../client';

/**
 * Exchanges, chat and reviews. Every write returns the exchange as the caller now sees it, including
 * the new `allowed` flags, so a screen redraws from the answer instead of guessing the next state.
 */

export function listExchanges(
  identity: DevIdentity,
  group: ExchangeGroup | undefined,
  cursor?: string,
  signal?: AbortSignal,
) {
  return apiRequest({
    path: '/api/v1/exchanges',
    query: { limit: 20, cursor, group },
    schema: exchangesListResponseSchema,
    identity,
    signal,
  });
}

export function getExchange(
  identity: DevIdentity,
  exchangeId: string,
  signal?: AbortSignal,
): Promise<Exchange> {
  return apiRequest({
    path: `/api/v1/exchanges/${pathSegment(exchangeId)}`,
    schema: exchangeSchema,
    identity,
    signal,
  });
}

export function createExchange(identity: DevIdentity, listingId: string): Promise<Exchange> {
  return apiRequest({
    method: 'POST',
    path: '/api/v1/exchanges',
    body: { listingId },
    schema: exchangeSchema,
    identity,
  });
}

type ExchangeAction = 'accept' | 'confirm';

/** The actions that need no body: accept and confirm. */
export function actOnExchange(
  identity: DevIdentity,
  exchangeId: string,
  action: ExchangeAction,
): Promise<Exchange> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/exchanges/${pathSegment(exchangeId)}/${action}`,
    schema: exchangeSchema,
    identity,
  });
}

export function declineExchange(
  identity: DevIdentity,
  exchangeId: string,
  reason: string,
): Promise<Exchange> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/exchanges/${pathSegment(exchangeId)}/decline`,
    body: { reason },
    schema: exchangeSchema,
    identity,
  });
}

export function cancelExchange(
  identity: DevIdentity,
  exchangeId: string,
  reason: string,
): Promise<Exchange> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/exchanges/${pathSegment(exchangeId)}/cancel`,
    body: { reason },
    schema: exchangeSchema,
    identity,
  });
}

export function scheduleExchange(
  identity: DevIdentity,
  exchangeId: string,
  body: ScheduleExchangeBody,
): Promise<Exchange> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/exchanges/${pathSegment(exchangeId)}/schedule`,
    body,
    schema: exchangeSchema,
    identity,
  });
}

export function reviewExchange(
  identity: DevIdentity,
  exchangeId: string,
  body: ReviewExchangeBody,
): Promise<Exchange> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/exchanges/${pathSegment(exchangeId)}/review`,
    body,
    schema: exchangeSchema,
    identity,
  });
}

export function listMessages(
  identity: DevIdentity,
  exchangeId: string,
  signal?: AbortSignal,
): Promise<ExchangeMessage[]> {
  return apiRequest({
    path: `/api/v1/exchanges/${pathSegment(exchangeId)}/messages`,
    schema: exchangeMessagesResponseSchema,
    identity,
    signal,
  }).then((response) => response.items);
}

export function sendMessage(
  identity: DevIdentity,
  exchangeId: string,
  body: string,
): Promise<ExchangeMessage> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/exchanges/${pathSegment(exchangeId)}/messages`,
    body: { body },
    schema: exchangeMessageSchema,
    identity,
  });
}

/** C7 — every date and place set for the exchange, oldest first. */
export function listScheduleHistory(
  identity: DevIdentity,
  exchangeId: string,
  signal?: AbortSignal,
): Promise<ScheduleChange[]> {
  return apiRequest({
    path: `/api/v1/exchanges/${pathSegment(exchangeId)}/schedule-history`,
    schema: scheduleHistoryResponseSchema,
    identity,
    signal,
  }).then((response) => response.items);
}

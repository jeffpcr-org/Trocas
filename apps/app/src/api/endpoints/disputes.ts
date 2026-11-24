import {
  disputeSchema,
  exchangeDisputesResponseSchema,
  exchangeMessagesResponseSchema,
  managedDisputeSchema,
  managedDisputesResponseSchema,
  type Dispute,
  type DisputeFilter,
  type ExchangeMessage,
  type ManagedDispute,
} from '@trocas/contract';
import { apiRequest, pathSegment, type DevIdentity } from '../client';

/**
 * Disputes (F14). Participants open them from the exchange; the manager handles them from the panel.
 * Everything under `/manager` answers `403` to a resident; the chat is read through the dispute, and
 * the server audits every reading.
 */

/** G2 — the disputes about one exchange, as either participant sees them. */
export function listExchangeDisputes(
  identity: DevIdentity,
  exchangeId: string,
  signal?: AbortSignal,
): Promise<Dispute[]> {
  return apiRequest({
    path: `/api/v1/exchanges/${pathSegment(exchangeId)}/disputes`,
    schema: exchangeDisputesResponseSchema,
    identity,
    signal,
  }).then((response) => response.items);
}

export function openDispute(
  identity: DevIdentity,
  exchangeId: string,
  reason: string,
): Promise<Dispute> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/exchanges/${pathSegment(exchangeId)}/disputes`,
    body: { reason },
    schema: disputeSchema,
    identity,
  });
}

/** G3 — the condominium's disputes, optionally only pending or only resolved ones. */
export function listManagedDisputes(
  identity: DevIdentity,
  filter: DisputeFilter | undefined,
  cursor?: string,
  signal?: AbortSignal,
) {
  return apiRequest({
    path: '/api/v1/manager/disputes',
    query: { limit: 20, cursor, status: filter },
    schema: managedDisputesResponseSchema,
    identity,
    signal,
  });
}

export function getManagedDispute(
  identity: DevIdentity,
  disputeId: string,
  signal?: AbortSignal,
): Promise<ManagedDispute> {
  return apiRequest({
    path: `/api/v1/manager/disputes/${pathSegment(disputeId)}`,
    schema: managedDisputeSchema,
    identity,
    signal,
  });
}

/** Audited by the server on every call. Only ever requested when the manager asks to see it. */
export function readDisputeChat(
  identity: DevIdentity,
  disputeId: string,
  signal?: AbortSignal,
): Promise<ExchangeMessage[]> {
  return apiRequest({
    path: `/api/v1/manager/disputes/${pathSegment(disputeId)}/messages`,
    schema: exchangeMessagesResponseSchema,
    identity,
    signal,
  }).then((response) => response.items);
}

export function resolveDispute(
  identity: DevIdentity,
  disputeId: string,
  resolution: string,
): Promise<ManagedDispute> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/manager/disputes/${pathSegment(disputeId)}/resolve`,
    body: { resolution },
    schema: managedDisputeSchema,
    identity,
  });
}

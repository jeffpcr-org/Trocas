import {
  blockWindowSchema,
  blockWindowsListResponseSchema,
  logExchangesResponseSchema,
  noticeSchema,
  noticesListResponseSchema,
  rankingResponseSchema,
  type BlockWindow,
  type CreateBlockWindowBody,
  type CreateNoticeBody,
  type ExchangeGroup,
  type Notice,
  type RankingPeriod,
  type UpdateNoticeBody,
} from '@trocas/contract';
import { apiRequest, pathSegment, type DevIdentity } from '../client';

/**
 * Epic F: what residents read from the manager, and the manager's own panel.
 *
 * Everything under `/manager` answers `403` to a resident. The app only offers these screens to a
 * manager, but that is a courtesy — the server is the one that refuses.
 */

/** What every resident reads: the notices that are up. */
export function listNotices(identity: DevIdentity, cursor?: string, signal?: AbortSignal) {
  return apiRequest({
    path: '/api/v1/notices',
    query: { limit: 20, cursor },
    schema: noticesListResponseSchema,
    identity,
    signal,
  });
}

/** F1 — the most active residents in a period. */
export function getRanking(identity: DevIdentity, period: RankingPeriod, signal?: AbortSignal) {
  return apiRequest({
    path: '/api/v1/manager/ranking',
    query: { period, limit: 20 },
    schema: rankingResponseSchema,
    identity,
    signal,
  });
}

/** F3 — the condominium's exchange log: states and dates, never content. */
export function listLogExchanges(
  identity: DevIdentity,
  group: ExchangeGroup | undefined,
  cursor?: string,
  signal?: AbortSignal,
) {
  return apiRequest({
    path: '/api/v1/manager/exchanges',
    query: { limit: 20, cursor, group },
    schema: logExchangesResponseSchema,
    identity,
    signal,
  });
}

/** F2 — every notice, published or taken down. */
export function listManagerNotices(identity: DevIdentity, cursor?: string, signal?: AbortSignal) {
  return apiRequest({
    path: '/api/v1/manager/notices',
    query: { limit: 20, cursor },
    schema: noticesListResponseSchema,
    identity,
    signal,
  });
}

export function createNotice(identity: DevIdentity, body: CreateNoticeBody): Promise<Notice> {
  return apiRequest({
    method: 'POST',
    path: '/api/v1/manager/notices',
    body,
    schema: noticeSchema,
    identity,
  });
}

export function updateNotice(
  identity: DevIdentity,
  noticeId: string,
  body: UpdateNoticeBody,
): Promise<Notice> {
  return apiRequest({
    method: 'PATCH',
    path: `/api/v1/manager/notices/${pathSegment(noticeId)}`,
    body,
    schema: noticeSchema,
    identity,
  });
}

export function unpublishNotice(identity: DevIdentity, noticeId: string): Promise<Notice> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/manager/notices/${pathSegment(noticeId)}/unpublish`,
    schema: noticeSchema,
    identity,
  });
}

/** F13 — the block windows in force or still to come, as every resident reads them. */
export function listUpcomingBlockWindows(identity: DevIdentity, signal?: AbortSignal) {
  return apiRequest({
    path: '/api/v1/block-windows',
    query: { limit: 20 },
    schema: blockWindowsListResponseSchema,
    identity,
    signal,
  });
}

/** F13 — every block window, for the manager. */
export function listManagerBlockWindows(
  identity: DevIdentity,
  cursor?: string,
  signal?: AbortSignal,
) {
  return apiRequest({
    path: '/api/v1/manager/block-windows',
    query: { limit: 20, cursor },
    schema: blockWindowsListResponseSchema,
    identity,
    signal,
  });
}

export function createBlockWindow(
  identity: DevIdentity,
  body: CreateBlockWindowBody,
): Promise<BlockWindow> {
  return apiRequest({
    method: 'POST',
    path: '/api/v1/manager/block-windows',
    body,
    schema: blockWindowSchema,
    identity,
  });
}

export function closeBlockWindow(identity: DevIdentity, windowId: string): Promise<BlockWindow> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/manager/block-windows/${pathSegment(windowId)}/close`,
    schema: blockWindowSchema,
    identity,
  });
}

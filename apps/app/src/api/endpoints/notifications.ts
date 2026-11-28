import {
  markAllReadResponseSchema,
  notificationSchema,
  notificationsListResponseSchema,
  unreadCountResponseSchema,
  type Notification,
} from '@trocas/contract';
import { apiRequest, pathSegment, type DevIdentity } from '../client';

/** In-app notifications (F09). Each person only ever reads and marks their own; the API enforces it. */
export function listNotifications(identity: DevIdentity, cursor?: string, signal?: AbortSignal) {
  return apiRequest({
    path: '/api/v1/notifications',
    query: { limit: 20, cursor },
    schema: notificationsListResponseSchema,
    identity,
    signal,
  });
}

export function unreadCount(identity: DevIdentity, signal?: AbortSignal): Promise<number> {
  return apiRequest({
    path: '/api/v1/notifications/unread-count',
    schema: unreadCountResponseSchema,
    identity,
    signal,
  }).then((response) => response.count);
}

export function markRead(identity: DevIdentity, notificationId: string): Promise<Notification> {
  return apiRequest({
    method: 'POST',
    path: `/api/v1/notifications/${pathSegment(notificationId)}/read`,
    schema: notificationSchema,
    identity,
  });
}

export function markAllRead(identity: DevIdentity): Promise<number> {
  return apiRequest({
    method: 'POST',
    path: '/api/v1/notifications/read-all',
    schema: markAllReadResponseSchema,
    identity,
  }).then((response) => response.updated);
}

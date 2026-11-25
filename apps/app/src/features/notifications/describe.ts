import type { Notification } from '@trocas/contract';
import { strings } from '@/i18n';

/**
 * The sentence a notification shows. Built from the kind and the names the server looked up, never
 * from stored text — so a title taken down, or a neighbour no longer reachable, reads as unavailable
 * instead of showing something the viewer may no longer see.
 */
export function describeNotification(notification: Notification): string {
  const who = notification.actorName ?? strings.notifications.someone;
  const what = notification.subject ?? strings.notifications.unavailable;
  return strings.notifications.describe[notification.kind](who, what);
}

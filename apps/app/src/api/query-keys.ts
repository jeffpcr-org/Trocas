/**
 * Every React Query key in the app, in one place.
 *
 * Keys built ad hoc drift apart (`['me']` here, `['session', 'me']` there) and then invalidating one
 * silently misses the other. Add a key here, and use it from the feature hook.
 *
 * Everything that depends on who is acting carries the identity in its key. Switching persona in the
 * development selector then changes every key at once, so a screen can never show the previous
 * person's cached data under the new one.
 */
export const queryKeys = {
  health: ['health'] as const,
  seedUsers: ['seed-users'] as const,

  me: (who: string) => ['me', who] as const,
  ownProfile: (who: string) => ['own-profile', who] as const,
  categories: ['categories'] as const,
  resident: (who: string, residentId: string) => ['resident', who, residentId] as const,

  /** Prefix for every board query of one person, to invalidate them together after a write. */
  listings: (who: string) => ['listings', who] as const,
  listingsPage: (who: string, filters: unknown) => ['listings', who, 'page', filters] as const,
  listing: (who: string, listingId: string) => ['listings', who, 'one', listingId] as const,

  exchanges: (who: string) => ['exchanges', who] as const,
  exchangesPage: (who: string, group: string | undefined) =>
    ['exchanges', who, 'page', group ?? 'all'] as const,
  exchange: (who: string, exchangeId: string) => ['exchanges', who, 'one', exchangeId] as const,
  /** Under `exchanges`, so every change to an exchange refreshes its history too. */
  scheduleHistory: (who: string, exchangeId: string) =>
    ['exchanges', who, 'schedule-history', exchangeId] as const,
  messages: (who: string, exchangeId: string) => ['messages', who, exchangeId] as const,

  /** Prefix for every notice query of one person: what residents read and what the manager edits. */
  notices: (who: string) => ['notices', who] as const,
  noticesPage: (who: string) => ['notices', who, 'published'] as const,
  managerNoticesPage: (who: string) => ['notices', who, 'all'] as const,

  /** Prefix for every block-window query of one person: what residents read and the manager's list. */
  blockWindows: (who: string) => ['block-windows', who] as const,
  upcomingBlockWindows: (who: string) => ['block-windows', who, 'upcoming'] as const,
  managerBlockWindows: (who: string) => ['block-windows', who, 'all'] as const,

  /** Prefix for every dispute query of one person, to refresh them together after a write. */
  disputes: (who: string) => ['disputes', who] as const,
  exchangeDisputes: (who: string, exchangeId: string) =>
    ['disputes', who, 'exchange', exchangeId] as const,
  managedDisputes: (who: string, filter: string | undefined) =>
    ['disputes', who, 'managed', filter ?? 'all'] as const,
  managedDispute: (who: string, disputeId: string) => ['disputes', who, 'one', disputeId] as const,
  disputeChat: (who: string, disputeId: string) => ['disputes', who, 'chat', disputeId] as const,

  /** Prefix for every notification query of one person: the list and the unread count. */
  engagementReport: (who: string, from: string, to: string) =>
    ['reports', who, 'engagement', from, to] as const,
  notifications: (who: string) => ['notifications', who] as const,
  notificationsList: (who: string) => ['notifications', who, 'list'] as const,
  unreadCount: (who: string) => ['notifications', who, 'unread'] as const,

  ranking: (who: string, period: string) => ['manager', who, 'ranking', period] as const,
  logExchanges: (who: string, group: string | undefined) =>
    ['manager', who, 'log', group ?? 'all'] as const,
} as const;

/**
 * Every React Query key in the app, in one place.
 *
 * Keys built ad hoc drift apart (`['me']` here, `['session', 'me']` there) and then invalidating one
 * silently misses the other. Add a key here, and use it from the feature hook.
 */
export const queryKeys = {
  health: ['health'] as const,
} as const;

import { AppHeader, ResponsiveGrid, Screen, Stack } from '@/components/layout';
import { Card, Text } from '@/components/ui';
import { config } from '@/config/env';
import { ApiStatusCard, DevModeBanner, useHealth } from '@/features/health';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { messageForError, strings } from '@/i18n';

/**
 * The start screen. For now it proves the pieces talk to each other — app, API and database — and
 * lays out where the first features will go.
 *
 * On a phone everything is a single column; from `medium` up the status card sits beside the
 * introduction; the upcoming-feature cards go from one to three columns.
 */
export function HomeScreen() {
  const health = useHealth();
  const { atLeast } = useBreakpoint();
  // After a failed refresh React Query still holds the last good answer. Showing it next to
  // "unavailable" would claim the database is connected when nobody knows — so it is dropped.
  const current = health.isError ? undefined : health.data;

  const statusCard = (
    <ApiStatusCard
      health={current}
      isLoading={health.isPending}
      errorMessage={health.isError ? messageForError(health.error) : null}
      apiUrl={config.apiUrl.origin}
      isRefreshing={health.isRefetching}
      onRetry={() => void health.refetch()}
    />
  );

  return (
    <Screen header={<AppHeader />}>
      <DevModeBanner authMode={current?.authMode} />

      <Stack direction={atLeast('medium') ? 'row' : 'column'} gap="lg" align="flex-start">
        <Stack gap="sm" style={{ flex: atLeast('medium') ? 1 : undefined }}>
          <Text variant="display">{strings.home.title}</Text>
          <Text tone="textMuted">{strings.home.intro}</Text>
        </Stack>
        <Stack style={{ flex: atLeast('medium') ? 1 : undefined, alignSelf: 'stretch' }}>
          {statusCard}
        </Stack>
      </Stack>

      <Stack gap="sm">
        <Text variant="title">{strings.home.upcomingTitle}</Text>
        <ResponsiveGrid columns={{ compact: 1, medium: 2, expanded: 3 }}>
          {strings.home.upcoming.map((item) => (
            <Card key={item.title} variant="muted">
              <Text variant="subtitle">{item.title}</Text>
              <Text tone="textMuted">{item.description}</Text>
            </Card>
          ))}
        </ResponsiveGrid>
      </Stack>
    </Screen>
  );
}

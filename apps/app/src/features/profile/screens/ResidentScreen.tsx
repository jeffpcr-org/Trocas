import { useLocalSearchParams } from 'expo-router';
import { BackHeader, Screen, Stack } from '@/components/layout';
import { Avatar, Badge, Banner, Card, ErrorState, LoadingState, Text } from '@/components/ui';
import { messageForError, strings } from '@/i18n';
import { ReputationSummary } from '../components/ReputationSummary';
import { useResident } from '../hooks/use-profile';

/**
 * A neighbour's public profile (T-A03, RN22).
 *
 * Everything on this screen is what the API chose to publish: display name, tower or street, skills,
 * reputation, a count of completed exchanges, and the unit only if the resident turned that on. There
 * is no e-mail, no phone and no full name to show, because the server never sends them.
 */
export function ResidentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const resident = useResident(id ?? '');

  if (resident.isPending) {
    return (
      <Screen header={<BackHeader title={strings.profile.publicTitle} />}>
        <LoadingState />
      </Screen>
    );
  }

  if (resident.isError) {
    return (
      <Screen header={<BackHeader title={strings.profile.publicTitle} />}>
        <ErrorState
          message={messageForError(resident.error)}
          onRetry={() => void resident.refetch()}
        />
      </Screen>
    );
  }

  const data = resident.data;

  return (
    <Screen header={<BackHeader title={strings.profile.publicTitle} />}>
      <Stack gap="sm" align="center">
        <Avatar name={data.displayName} size={88} />
        <Text variant="title" align="center">
          {data.displayName}
        </Text>
        <Text tone="textMuted" align="center">
          {[
            data.location,
            data.unit === null
              ? strings.profile.unitHidden
              : `${strings.profile.unit} ${data.unit}`,
          ]
            .filter((part): part is string => part !== null)
            .join(' · ')}
        </Text>
        <ReputationSummary reputation={data.reputation} />
        <Text variant="caption" tone="textMuted">
          {strings.profile.exchangesDone(data.completedExchanges)}
        </Text>
      </Stack>

      {data.active ? null : <Banner tone="warning" title={strings.profile.inactive} />}

      <Stack gap="sm">
        <Text variant="subtitle">{strings.profile.skills}</Text>
        {data.skills.length === 0 ? (
          <Text tone="textMuted">{strings.profile.noSkills}</Text>
        ) : (
          data.skills.map((skill) => (
            <Card key={skill.id}>
              <Stack direction="row" gap="sm" align="center" wrap>
                <Badge label={skill.name} tone="success" />
                <Text variant="caption" tone="textMuted">
                  {skill.category.name}
                </Text>
              </Stack>
              {skill.note === null ? null : <Text tone="textMuted">{skill.note}</Text>}
            </Card>
          ))
        )}
      </Stack>
    </Screen>
  );
}

import { Pressable, View } from 'react-native';
import { AppHeader, Screen, Stack } from '@/components/layout';
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Logo,
  Text,
} from '@/components/ui';
import { DevModeBanner, useHealth } from '@/features/health';
import { messageForError, strings } from '@/i18n';
import { createStyles, minTouchTarget } from '@/theme';
import { useSeedUsers } from '../hooks/use-seed-users';
import { useSession } from '../SessionProvider';
import { sortSeedUsers } from '../sort-seed-users';

/**
 * The development identity picker (T-A01).
 *
 * It is a tool, not a product screen, and says so in visible text. It exists only while the API
 * reports `authMode: 'mock'` — the decision comes from the server, never from a client flag — and in
 * any other mode the screen explains there is nothing to choose instead of offering identities.
 *
 * The same seed id exists in both condominiums (`usr_clara` is in each), so each row shows the
 * condominium too: picking only a name would be ambiguous.
 */
export function IdentityScreen() {
  const health = useHealth();
  const users = useSeedUsers();
  const { select } = useSession();
  const styles = useStyles();

  const authMode = health.isError ? undefined : health.data?.authMode;
  const isMock = authMode === 'mock';

  return (
    <Screen header={<AppHeader />}>
      <DevModeBanner authMode={authMode} />

      <Stack gap="sm" align="center">
        <Logo size="large" />
        <Text tone="textMuted" align="center">
          {strings.identity.heroTagline}
        </Text>
      </Stack>

      <Stack gap="sm">
        <Text variant="display">{strings.identity.title}</Text>
        <Text tone="textMuted">{strings.identity.intro}</Text>
      </Stack>

      {health.isPending ? <LoadingState /> : null}
      {health.isError ? (
        <ErrorState message={messageForError(health.error)} onRetry={() => void health.refetch()} />
      ) : null}

      {isMock ? (
        <>
          {users.isPending ? <LoadingState /> : null}
          {users.isError ? (
            <ErrorState
              message={messageForError(users.error)}
              onRetry={() => void users.refetch()}
            />
          ) : null}
          {users.data !== undefined && users.data.length === 0 ? (
            <EmptyState title={strings.identity.emptyTitle} body={strings.identity.emptyBody} />
          ) : null}

          <Stack gap="sm">
            {sortSeedUsers(users.data ?? []).map((user) => (
              <Pressable
                key={`${user.condominiumExternalId}:${user.externalUserId}`}
                accessibilityRole="button"
                accessibilityLabel={`${user.displayName}, ${user.condominiumName}`}
                onPress={() =>
                  select({
                    externalUserId: user.externalUserId,
                    condominiumExternalId: user.condominiumExternalId,
                  })
                }
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <Card style={styles.card}>
                  <View style={styles.line}>
                    <Avatar name={user.displayName} />
                    <View style={styles.grow}>
                      <Text variant="subtitle">{user.displayName}</Text>
                      <Text variant="caption" tone="textMuted">
                        {user.condominiumName} · {strings.identity.unit} {user.unitCode}
                      </Text>
                    </View>
                    <Badge
                      label={strings.identity.roles[user.role]}
                      tone={user.role === 'manager' ? 'warning' : 'neutral'}
                    />
                  </View>
                </Card>
              </Pressable>
            ))}
          </Stack>
        </>
      ) : null}
    </Screen>
  );
}

const useStyles = createStyles((theme) => ({
  row: {
    minHeight: minTouchTarget,
  },
  pressed: {
    opacity: 0.8,
  },
  card: {
    padding: theme.spacing.md,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  grow: {
    flex: 1,
  },
}));

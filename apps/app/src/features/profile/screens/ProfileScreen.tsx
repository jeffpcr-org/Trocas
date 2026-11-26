import type { OwnProfile, TaxonomyCategory } from '@trocas/contract';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { AppHeader, Screen, Stack } from '@/components/layout';
import {
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  Chip,
  ErrorState,
  LoadingState,
  Text,
  TextField,
} from '@/components/ui';
import { DevModeBanner, useHealth } from '@/features/health';
import { useMe, useSession } from '@/features/session';
import { useCategories } from '@/features/taxonomy';
import { messageForError, strings } from '@/i18n';
import { createStyles, useTheme } from '@/theme';
import { ReputationSummary } from '../components/ReputationSummary';
import { useOwnProfile, useResident, useUpdateProfile } from '../hooks/use-profile';

/**
 * "Meu perfil" (T-A02, T-D03): the caller's reputation, the skills they offer and how neighbours see
 * them — with the switch for showing the unit (RN23), off unless they turn it on.
 *
 * `unitAsSeenByNeighbours` comes from the server, so the person sees exactly what a neighbour would:
 * transparency in the LGPD sense is seeing your own public profile, not reading a privacy notice.
 */
export function ProfileScreen() {
  const { clear } = useSession();
  const health = useHealth();
  const me = useMe();
  const profile = useOwnProfile();
  const categories = useCategories();
  const resident = useResident(me.data?.id ?? '', { enabled: me.isSuccess });
  const [editing, setEditing] = useState(false);

  const authMode = health.isError ? undefined : health.data?.authMode;

  return (
    <Screen header={<AppHeader />}>
      <DevModeBanner authMode={authMode} />

      {me.isPending || profile.isPending ? <LoadingState /> : null}
      {me.isError || profile.isError ? (
        <ErrorState
          message={messageForError(me.error ?? profile.error)}
          onRetry={() => {
            void me.refetch();
            void profile.refetch();
          }}
        />
      ) : null}

      {me.isSuccess && profile.isSuccess ? (
        editing ? (
          <ProfileForm
            profile={profile.data}
            unitCode={me.data.unit.code}
            categories={categories.data ?? []}
            onDone={() => setEditing(false)}
          />
        ) : (
          <Stack gap="lg">
            <Stack gap="sm" align="center">
              <Avatar name={profile.data.displayName} size={88} />
              <Text variant="title" align="center">
                {profile.data.displayName}
              </Text>
              <Text tone="textMuted" align="center">
                {me.data.condominium.name} · {me.data.unit.location.name}
              </Text>
              <Badge
                label={strings.identity.roles[me.data.role]}
                tone={me.data.role === 'manager' ? 'warning' : 'neutral'}
              />
            </Stack>

            <Card>
              <Text variant="subtitle">{strings.profile.reputationTitle}</Text>
              {resident.data === undefined ? (
                <LoadingState />
              ) : (
                <>
                  <ReputationSummary reputation={resident.data.reputation} />
                  <Text variant="caption" tone="textMuted">
                    {strings.profile.exchangesDone(resident.data.completedExchanges)}
                  </Text>
                </>
              )}
            </Card>

            <Card>
              <Text variant="label" tone="textMuted">
                {strings.profile.asSeenByNeighbours}
              </Text>
              <Text>
                {me.data.unit.location.name} ·{' '}
                {profile.data.unitAsSeenByNeighbours === null
                  ? strings.profile.unitHidden
                  : `${strings.profile.unit} ${profile.data.unitAsSeenByNeighbours}`}
              </Text>
              {profile.data.bio === null ? null : (
                <>
                  <Text variant="label" tone="textMuted">
                    {strings.profile.bio}
                  </Text>
                  <Text>{profile.data.bio}</Text>
                </>
              )}
            </Card>

            <Stack gap="sm">
              <Text variant="subtitle">{strings.profile.skills}</Text>
              {profile.data.skills.length === 0 ? (
                <Text tone="textMuted">{strings.profile.noSkills}</Text>
              ) : (
                <Stack direction="row" gap="sm" wrap>
                  {profile.data.skills.map((skill) => (
                    <Badge key={skill.id} label={skill.name} tone="success" />
                  ))}
                </Stack>
              )}
            </Stack>

            <Button label={strings.profile.edit} fullWidth onPress={() => setEditing(true)} />
            <Text variant="caption" tone="textMuted">
              {strings.profile.privacyNote}
            </Text>
          </Stack>
        )
      ) : null}

      {authMode === 'mock' ? (
        <Button label={strings.identity.switchUser} variant="ghost" fullWidth onPress={clear} />
      ) : null}
    </Screen>
  );
}

interface ProfileFormProps {
  readonly profile: OwnProfile;
  readonly unitCode: string;
  readonly categories: readonly TaxonomyCategory[];
  readonly onDone: () => void;
}

/** The edit form. The whole skill list is sent on save, not a delta (see the contract). */
function ProfileForm({ profile, unitCode, categories, onDone }: ProfileFormProps) {
  const styles = useStyles();
  const theme = useTheme();
  const update = useUpdateProfile();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [showsUnit, setShowsUnit] = useState(profile.showsUnit);
  // skill id → the note the resident already wrote, kept when they toggle other skills.
  const [skills, setSkills] = useState<ReadonlyMap<string, string | null>>(
    () => new Map(profile.skills.map((skill) => [skill.id, skill.note])),
  );
  const [submitted, setSubmitted] = useState(false);

  const nameError =
    submitted && (displayName.trim().length < 2 || displayName.trim().length > 60)
      ? strings.newListing.errors.title
      : null;

  const toggleSkill = (skillId: string) => {
    setSkills((current) => {
      const next = new Map(current);
      if (next.has(skillId)) next.delete(skillId);
      else next.set(skillId, null);
      return next;
    });
  };

  const save = () => {
    setSubmitted(true);
    if (displayName.trim().length < 2 || displayName.trim().length > 60) return;

    update.mutate(
      {
        displayName: displayName.trim(),
        bio: bio.trim() === '' ? null : bio.trim(),
        showsUnit,
        skills: [...skills].map(([skillId, note]) => ({ skillId, note })),
      },
      { onSuccess: onDone },
    );
  };

  return (
    <Stack gap="lg">
      <Text variant="title">{strings.profile.edit}</Text>

      <TextField
        label={strings.profile.displayNameLabel}
        value={displayName}
        onChangeText={setDisplayName}
        maxLength={60}
        error={nameError}
      />
      <TextField
        label={strings.profile.bioLabel}
        value={bio}
        onChangeText={setBio}
        placeholder={strings.profile.bioPlaceholder}
        multiline
        maxLength={500}
      />

      <Card>
        <View style={styles.switchRow}>
          <View style={styles.grow}>
            <Text variant="subtitle">{strings.profile.showsUnitLabel}</Text>
            <Text variant="caption" tone="textMuted">
              {strings.profile.showsUnitHelp}
            </Text>
          </View>
          <Switch
            accessibilityLabel={strings.profile.showsUnitLabel}
            value={showsUnit}
            onValueChange={setShowsUnit}
            trackColor={{ false: theme.colors.controlBorder, true: theme.colors.primary }}
          />
        </View>
        <Text variant="caption" tone="textMuted">
          {strings.profile.asSeenByNeighbours}:{' '}
          {showsUnit ? `${strings.profile.unit} ${unitCode}` : strings.profile.unitHidden}
        </Text>
      </Card>

      <Stack gap="md">
        <Text variant="subtitle">{strings.profile.skillsPick}</Text>
        {categories.map((category) => (
          <Stack key={category.id} gap="xs">
            <Text variant="label" tone="textMuted">
              {category.name}
            </Text>
            <Stack direction="row" gap="sm" wrap>
              {category.skills.map((skill) => (
                <Chip
                  key={skill.id}
                  label={skill.name}
                  selected={skills.has(skill.id)}
                  onPress={() => toggleSkill(skill.id)}
                />
              ))}
            </Stack>
          </Stack>
        ))}
      </Stack>

      {update.isError ? <Banner tone="danger" title={messageForError(update.error)} /> : null}

      <Stack gap="sm">
        <Button
          label={update.isPending ? strings.common.saving : strings.common.save}
          fullWidth
          loading={update.isPending}
          onPress={save}
        />
        <Button label={strings.common.cancel} variant="ghost" fullWidth onPress={onDone} />
      </Stack>
    </Stack>
  );
}

const useStyles = createStyles((theme) => ({
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  grow: {
    flex: 1,
  },
}));

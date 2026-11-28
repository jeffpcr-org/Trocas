import { useRouter } from 'expo-router';
import { useState } from 'react';
import { BackHeader, Screen, Stack } from '@/components/layout';
import { Banner, Button, Chip, ErrorState, LoadingState, Text, TextField } from '@/components/ui';
import { useCategories } from '@/features/taxonomy';
import { messageForError, strings } from '@/i18n';
import { useCreateListing } from '../hooks/use-listing';

type Kind = 'offer' | 'request';

/**
 * Publish a listing (T-B03, F01).
 *
 * The checks here mirror the contract's limits so the person is told what to fix before sending, but
 * they are a courtesy: the API validates the same body again and is the one that decides.
 */
export function NewListingScreen() {
  const router = useRouter();
  const categories = useCategories();
  const create = useCreateListing();

  const [kind, setKind] = useState<Kind>('offer');
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const trimmedTitle = title.trim();
  const trimmedDescription = description.trim();
  const errors = {
    category: categoryId === undefined ? strings.newListing.errors.category : null,
    title:
      trimmedTitle.length < 3 || trimmedTitle.length > 80 ? strings.newListing.errors.title : null,
    description:
      trimmedDescription.length < 10 || trimmedDescription.length > 1000
        ? strings.newListing.errors.description
        : null,
  };
  const isValid = errors.category === null && errors.title === null && errors.description === null;

  const publish = () => {
    setSubmitted(true);
    if (!isValid || categoryId === undefined) return;

    create.mutate(
      { kind, categoryId, title: trimmedTitle, description: trimmedDescription },
      {
        onSuccess: (listing) =>
          router.replace({ pathname: '/listing/[id]', params: { id: listing.id } }),
      },
    );
  };

  return (
    <Screen header={<BackHeader title={strings.newListing.title} />}>
      <Stack gap="sm">
        <Text variant="label">{strings.newListing.kindLabel}</Text>
        <Stack direction="row" gap="sm" wrap>
          <Chip
            label={strings.newListing.kindOffer}
            selected={kind === 'offer'}
            onPress={() => setKind('offer')}
          />
          <Chip
            label={strings.newListing.kindRequest}
            selected={kind === 'request'}
            onPress={() => setKind('request')}
          />
        </Stack>
      </Stack>

      <Stack gap="sm">
        <Text variant="label">{strings.newListing.categoryLabel}</Text>
        {categories.isPending ? <LoadingState /> : null}
        {categories.isError ? (
          <ErrorState
            message={messageForError(categories.error)}
            onRetry={() => void categories.refetch()}
          />
        ) : null}
        <Stack direction="row" gap="sm" wrap>
          {(categories.data ?? []).map((category) => (
            <Chip
              key={category.id}
              label={category.name}
              selected={categoryId === category.id}
              onPress={() => setCategoryId(category.id)}
            />
          ))}
        </Stack>
        {submitted && errors.category !== null ? (
          <Text variant="caption" tone="danger">
            {errors.category}
          </Text>
        ) : null}
      </Stack>

      <TextField
        label={strings.newListing.titleLabel}
        value={title}
        onChangeText={setTitle}
        placeholder={strings.newListing.titlePlaceholder}
        maxLength={80}
        error={submitted ? errors.title : null}
      />
      <TextField
        label={strings.newListing.descriptionLabel}
        value={description}
        onChangeText={setDescription}
        placeholder={strings.newListing.descriptionPlaceholder}
        multiline
        maxLength={1000}
        error={submitted ? errors.description : null}
      />

      {create.isError ? <Banner tone="danger" title={messageForError(create.error)} /> : null}

      <Button
        label={create.isPending ? strings.newListing.publishing : strings.newListing.publish}
        fullWidth
        loading={create.isPending}
        onPress={publish}
      />
    </Screen>
  );
}

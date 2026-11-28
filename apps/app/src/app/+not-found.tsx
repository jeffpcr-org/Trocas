import { Link, Stack as RouterStack } from 'expo-router';
import { Screen, Stack } from '@/components/layout';
import { Text } from '@/components/ui';
import { strings } from '@/i18n';

export default function NotFoundScreen() {
  return (
    <>
      <RouterStack.Screen options={{ title: strings.notFound.title }} />
      <Screen>
        <Stack gap="sm" align="flex-start">
          <Text variant="title">{strings.notFound.title}</Text>
          <Text tone="textMuted">{strings.notFound.body}</Text>
          <Link href="/" replace>
            <Text tone="primary" variant="label">
              {strings.notFound.back}
            </Text>
          </Link>
        </Stack>
      </Screen>
    </>
  );
}

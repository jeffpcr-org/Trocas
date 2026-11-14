import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackHeader, Container } from '@/components/layout';
import { Banner, Button, ErrorState, LoadingState, Text, TextField } from '@/components/ui';
import { formatDateTime, messageForError, strings } from '@/i18n';
import { createStyles } from '@/theme';
import { useExchange, useMessages, useSendMessage } from '../hooks/use-exchanges';

/**
 * The conversation of one exchange (T-C03, RN09, RN24).
 *
 * Plain text between the two participants, and nothing else: no attachments, no links rendered, no
 * contact details exchanged outside the app. A refused or cancelled exchange keeps its history but
 * closes the composer — the server decides that too (`allowed.message`), this screen only follows.
 */
export function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exchangeId = id ?? '';
  const styles = useStyles();
  const scrollRef = useRef<ScrollView>(null);
  const [draft, setDraft] = useState('');

  const exchange = useExchange(exchangeId);
  const messages = useMessages(exchangeId);
  const send = useSendMessage(exchangeId);

  const canWrite = exchange.data?.allowed.message === true;
  const title = exchange.data?.counterpart.displayName ?? strings.chat.title;

  const submit = () => {
    const body = draft.trim();
    if (body === '') return;
    send.mutate(body, { onSuccess: () => setDraft('') });
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader title={title} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          <Container style={styles.thread}>
            <Banner tone="info" title={strings.chat.privacy} />

            {messages.isPending ? <LoadingState /> : null}
            {messages.isError ? (
              <ErrorState
                message={messageForError(messages.error)}
                onRetry={() => void messages.refetch()}
              />
            ) : null}
            {messages.isSuccess && messages.data.length === 0 ? (
              <Text tone="textMuted" align="center">
                {strings.chat.empty}
              </Text>
            ) : null}

            {(messages.data ?? []).map((message) => (
              <View
                key={message.id}
                style={[styles.bubble, message.mine ? styles.mine : styles.theirs]}
                accessibilityLabel={`${message.mine ? strings.chat.you : message.authorName}: ${message.body}`}
              >
                <Text tone={message.mine ? 'onPrimary' : 'text'}>{message.body}</Text>
                <Text variant="caption" tone={message.mine ? 'onPrimary' : 'textMuted'}>
                  {formatDateTime(message.createdAt)}
                </Text>
              </View>
            ))}
          </Container>
        </ScrollView>

        <View style={styles.composer}>
          <Container style={styles.composerInner}>
            {canWrite ? (
              <>
                <View style={styles.grow}>
                  <TextField
                    label={strings.chat.placeholder}
                    value={draft}
                    onChangeText={setDraft}
                    placeholder={strings.chat.placeholder}
                    multiline
                    maxLength={1000}
                  />
                </View>
                <Button
                  label={strings.common.send}
                  loading={send.isPending}
                  disabled={draft.trim() === ''}
                  onPress={submit}
                />
              </>
            ) : exchange.isSuccess ? (
              <Text tone="textMuted">{strings.chat.closed}</Text>
            ) : null}
          </Container>
          {send.isError ? (
            <Container>
              <Banner tone="danger" title={messageForError(send.error)} />
            </Container>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = createStyles((theme) => ({
  root: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },
  grow: {
    flex: 1,
  },
  list: {
    flexGrow: 1,
  },
  thread: {
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: theme.radii.lg,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.xxs,
  },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: theme.colors.primary,
  },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  composer: {
    backgroundColor: theme.colors.surface,
    borderTopColor: theme.colors.border,
    borderTopWidth: 1,
    paddingVertical: theme.spacing.sm,
  },
  composerInner: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: theme.spacing.sm,
  },
}));

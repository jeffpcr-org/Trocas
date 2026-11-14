import { useState } from 'react';
import { Stack } from '@/components/layout';
import { Banner, Button, TextField } from '@/components/ui';
import { messageForError, strings } from '@/i18n';

export interface NoticeFormProps {
  readonly initialTitle?: string;
  readonly initialBody?: string;
  readonly submitLabel: string;
  readonly pending: boolean;
  readonly error: unknown;
  readonly onSubmit: (values: { title: string; body: string }) => void;
  readonly onCancel?: () => void;
}

/**
 * Title and message of a notice. The limits mirror the contract so the manager is told what to fix
 * before sending; the API validates the same body again and is the one that decides.
 */
export function NoticeForm({
  initialTitle = '',
  initialBody = '',
  submitLabel,
  pending,
  error,
  onSubmit,
  onCancel,
}: NoticeFormProps) {
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const [submitted, setSubmitted] = useState(false);

  const trimmedTitle = title.trim();
  const trimmedBody = body.trim();
  const titleError =
    trimmedTitle.length < 3 || trimmedTitle.length > 100
      ? strings.managerNotices.errors.title
      : null;
  const bodyError =
    trimmedBody.length < 3 || trimmedBody.length > 2000 ? strings.managerNotices.errors.body : null;

  const submit = () => {
    setSubmitted(true);
    if (titleError !== null || bodyError !== null) return;
    onSubmit({ title: trimmedTitle, body: trimmedBody });
  };

  return (
    <Stack gap="md">
      <TextField
        label={strings.managerNotices.titleLabel}
        value={title}
        onChangeText={setTitle}
        placeholder={strings.managerNotices.titlePlaceholder}
        maxLength={100}
        error={submitted ? titleError : null}
      />
      <TextField
        label={strings.managerNotices.bodyLabel}
        value={body}
        onChangeText={setBody}
        placeholder={strings.managerNotices.bodyPlaceholder}
        multiline
        maxLength={2000}
        error={submitted ? bodyError : null}
      />
      {error === null || error === undefined ? null : (
        <Banner tone="danger" title={messageForError(error)} />
      )}
      <Stack direction="row" gap="sm">
        <Button label={submitLabel} loading={pending} onPress={submit} />
        {onCancel === undefined ? null : (
          <Button label={strings.common.cancel} variant="ghost" onPress={onCancel} />
        )}
      </Stack>
    </Stack>
  );
}

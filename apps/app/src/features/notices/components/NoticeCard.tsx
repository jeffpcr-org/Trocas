import type { Notice } from '@trocas/contract';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Badge, Card, Text } from '@/components/ui';
import { formatDateTime, strings } from '@/i18n';
import { createStyles } from '@/theme';

export interface NoticeCardProps {
  readonly notice: Notice;
  /** The manager's list also shows whether a notice is still up; residents only ever see live ones. */
  readonly showStatus?: boolean;
  readonly children?: ReactNode;
}

/**
 * One notice from the manager. The text is rendered as a React text node, so whatever the manager
 * typed is shown as text and never interpreted — no markup, no links that act on their own.
 */
export function NoticeCard({ notice, showStatus = false, children }: NoticeCardProps) {
  const styles = useStyles();
  const date = notice.publishedAt ?? notice.createdAt;

  return (
    <Card>
      {showStatus ? (
        <View style={styles.status}>
          <Badge
            label={
              notice.status === 'published'
                ? strings.managerNotices.statusPublished
                : strings.managerNotices.statusUnpublished
            }
            tone={notice.status === 'published' ? 'success' : 'neutral'}
          />
        </View>
      ) : null}
      <Text variant="subtitle">{notice.title}</Text>
      <Text>{notice.body}</Text>
      <Text variant="caption" tone="textMuted">
        {strings.notices.by(notice.authorName)} ·{' '}
        {strings.notices.publishedOn(formatDateTime(date))}
      </Text>
      {children}
    </Card>
  );
}

const useStyles = createStyles((theme) => ({
  status: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
}));

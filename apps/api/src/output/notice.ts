import type { Notice } from '@trocas/contract';

/** A notice as the condominium reads it. An allowlist, like every other output function (RFC §12). */
export interface NoticeRecord {
  id: string;
  title: string;
  body: string;
  publishedAt: Date | null;
  unpublishedAt: Date | null;
  createdAt: Date;
  author: { displayName: string };
}

export function toNotice(record: NoticeRecord): Notice {
  return {
    id: record.id,
    title: record.title,
    body: record.body,
    // Unpublished wins: a notice that was taken down is taken down, whatever its publication date says.
    status: record.unpublishedAt === null ? 'published' : 'unpublished',
    publishedAt: record.publishedAt?.toISOString() ?? null,
    unpublishedAt: record.unpublishedAt?.toISOString() ?? null,
    authorName: record.author.displayName,
    createdAt: record.createdAt.toISOString(),
  };
}

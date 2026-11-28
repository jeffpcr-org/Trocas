import type { Notification } from '@trocas/contract';
import { describeNotification } from './describe';

const base: Notification = {
  id: '0192f3a1-0000-7000-8000-000000000001',
  kind: 'exchange_requested',
  exchangeId: '0192f3a1-0000-7000-8000-000000000002',
  noticeId: null,
  subject: 'Aula de violão',
  actorName: 'Clara',
  read: false,
  createdAt: '2026-11-25T12:00:00.000Z',
};

describe('describeNotification', () => {
  it('says who did what, and about which listing', () => {
    expect(describeNotification(base)).toBe('Clara pediu uma troca: Aula de violão');
    expect(describeNotification({ ...base, kind: 'message_received' })).toBe(
      'Nova mensagem de Clara sobre Aula de violão',
    );
  });

  it('names a new notice by its title', () => {
    expect(
      describeNotification({
        ...base,
        kind: 'notice_published',
        exchangeId: null,
        noticeId: '0192f3a1-0000-7000-8000-000000000003',
        subject: 'Limpeza da caixa d’água',
        actorName: null,
      }),
    ).toBe('Novo aviso do síndico: Limpeza da caixa d’água');
  });

  it('does not show what the viewer can no longer see', () => {
    expect(
      describeNotification({ ...base, kind: 'exchange_cancelled', subject: null, actorName: null }),
    ).toBe('Um vizinho cancelou a troca: um item que não está mais disponível');
  });
});

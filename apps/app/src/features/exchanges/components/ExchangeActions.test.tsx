import { fireEvent, render, screen } from '@testing-library/react-native';
import type { Exchange } from '@trocas/contract';
import { ExchangeActions } from './ExchangeActions';
import * as hooks from '../hooks/use-exchanges';

jest.mock('../hooks/use-exchanges');

const NOTHING = {
  accept: false,
  decline: false,
  schedule: false,
  cancel: false,
  confirm: false,
  review: false,
  message: false,
};

function exchange(
  overrides: Omit<Partial<Exchange>, 'allowed'> & { allowed?: Partial<Exchange['allowed']> },
) {
  const { allowed, ...rest } = overrides;
  return {
    id: '0192f3a1-0000-7000-8000-000000000001',
    status: 'requested',
    listing: { id: '0192f3a1-0000-7000-8000-000000000002', title: 'Marcenaria', kind: 'offer' },
    counterpart: {
      id: '0192f3a1-0000-7000-8000-000000000003',
      displayName: 'Seu Joao',
      location: 'Torre C',
    },
    myRole: 'requester',
    scheduledFor: null,
    place: null,
    myConfirmed: false,
    theirConfirmed: false,
    closure: null,
    completedAt: null,
    myReview: null,
    createdAt: '2026-10-14T12:00:00.000Z',
    updatedAt: '2026-10-14T12:00:00.000Z',
    ...rest,
    allowed: { ...NOTHING, ...allowed },
  } satisfies Exchange;
}

/** A stand-in for a React Query mutation that has not run. */
const idle = () => ({ mutate: jest.fn(), isPending: false, isError: false, error: null });

const mocked = {
  accept: idle(),
  decline: idle(),
  cancel: idle(),
  schedule: idle(),
  confirm: idle(),
  review: idle(),
};

beforeEach(() => {
  for (const mutation of Object.values(mocked)) mutation.mutate.mockClear();
  jest.mocked(hooks.useAcceptExchange).mockReturnValue(mocked.accept as never);
  jest.mocked(hooks.useDeclineExchange).mockReturnValue(mocked.decline as never);
  jest.mocked(hooks.useCancelExchange).mockReturnValue(mocked.cancel as never);
  jest.mocked(hooks.useScheduleExchange).mockReturnValue(mocked.schedule as never);
  jest.mocked(hooks.useConfirmExchange).mockReturnValue(mocked.confirm as never);
  jest.mocked(hooks.useReviewExchange).mockReturnValue(mocked.review as never);
});

describe('ExchangeActions draws only what the server allows', () => {
  it('offers accept and decline to the author of a request, and not cancel', async () => {
    await render(
      <ExchangeActions exchange={exchange({ allowed: { accept: true, decline: true } })} />,
    );

    expect(screen.getByText('Aceitar pedido')).toBeTruthy();
    expect(screen.getByText('Recusar')).toBeTruthy();
    expect(screen.queryByText('Cancelar troca')).toBeNull();
    expect(screen.queryByText('Confirmar que o serviço foi realizado')).toBeNull();
  });

  it('draws nothing at all when nothing is allowed', async () => {
    await render(<ExchangeActions exchange={exchange({ status: 'declined' })} />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('sends the accept when the person taps it', async () => {
    await render(<ExchangeActions exchange={exchange({ allowed: { accept: true } })} />);

    await fireEvent.press(screen.getByText('Aceitar pedido'));

    expect(mocked.accept.mutate).toHaveBeenCalledTimes(1);
  });
});

describe('refusing and cancelling need a reason (C2, RN10)', () => {
  it('does not send a refusal without a reason', async () => {
    await render(<ExchangeActions exchange={exchange({ allowed: { decline: true } })} />);

    await fireEvent.press(screen.getByText('Recusar'));
    await fireEvent.press(screen.getByText('Confirmar recusa'));

    expect(mocked.decline.mutate).not.toHaveBeenCalled();
  });

  it('sends the refusal with the trimmed reason', async () => {
    await render(<ExchangeActions exchange={exchange({ allowed: { decline: true } })} />);

    await fireEvent.press(screen.getByText('Recusar'));
    await fireEvent.changeText(
      screen.getByLabelText('Motivo da recusa'),
      '  Estou viajando essa semana  ',
    );
    await fireEvent.press(screen.getByText('Confirmar recusa'));

    expect(mocked.decline.mutate).toHaveBeenCalledWith(
      'Estou viajando essa semana',
      expect.anything(),
    );
  });

  it('asks for a reason before cancelling', async () => {
    await render(
      <ExchangeActions exchange={exchange({ status: 'accepted', allowed: { cancel: true } })} />,
    );

    await fireEvent.press(screen.getByText('Cancelar troca'));
    await fireEvent.press(screen.getByText('Confirmar cancelamento'));
    expect(mocked.cancel.mutate).not.toHaveBeenCalled();

    await fireEvent.changeText(
      screen.getByLabelText('Motivo do cancelamento'),
      'Surgiu um imprevisto',
    );
    await fireEvent.press(screen.getByText('Confirmar cancelamento'));
    expect(mocked.cancel.mutate).toHaveBeenCalledWith('Surgiu um imprevisto', expect.anything());
  });
});

describe('confirming and reviewing (D1, D2)', () => {
  it('tells the person when the other side already confirmed', async () => {
    await render(
      <ExchangeActions
        exchange={exchange({
          status: 'awaiting_confirmation',
          theirConfirmed: true,
          allowed: { confirm: true },
        })}
      />,
    );

    expect(screen.getByText('A outra pessoa já confirmou. Falta você.')).toBeTruthy();
    expect(screen.getByText('Confirmar que o serviço foi realizado')).toBeTruthy();
  });

  it('says it is waiting for the other person after the caller confirmed', async () => {
    await render(
      <ExchangeActions
        exchange={exchange({ status: 'awaiting_confirmation', myConfirmed: true })}
      />,
    );

    expect(screen.getByText('Você já confirmou. Falta a outra pessoa confirmar.')).toBeTruthy();
    expect(screen.queryByText('Confirmar que o serviço foi realizado')).toBeNull();
  });

  it('does not send a review without a score', async () => {
    await render(
      <ExchangeActions exchange={exchange({ status: 'completed', allowed: { review: true } })} />,
    );

    await fireEvent.press(screen.getByText('Enviar avaliação'));

    expect(mocked.review.mutate).not.toHaveBeenCalled();
    expect(screen.getByText('Escolha de 1 a 5 estrelas.')).toBeTruthy();
  });

  it('sends the score, and the comment only when there is one', async () => {
    await render(
      <ExchangeActions exchange={exchange({ status: 'completed', allowed: { review: true } })} />,
    );

    await fireEvent.press(screen.getByLabelText('4 de 5'));
    await fireEvent.press(screen.getByText('Enviar avaliação'));

    expect(mocked.review.mutate).toHaveBeenCalledWith({ score: 4 });
  });

  it('shows the review the person already gave instead of the form', async () => {
    await render(
      <ExchangeActions
        exchange={exchange({
          status: 'completed',
          myReview: { score: 5, comment: 'Muito atencioso' },
        })}
      />,
    );

    expect(screen.getByText('Você avaliou esta troca')).toBeTruthy();
    expect(screen.getByText('Muito atencioso')).toBeTruthy();
    expect(screen.queryByText('Enviar avaliação')).toBeNull();
  });
});

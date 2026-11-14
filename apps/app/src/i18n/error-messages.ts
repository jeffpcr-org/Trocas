import { ApiError, type AnyErrorCode } from '@/api/api-error';

/**
 * What the person reads for each error code.
 *
 * The API returns stable English codes and never user-facing text (CONTRIBUTING.md), so the wording
 * lives here and can change without touching the server. The switch is exhaustive: a new code in
 * the contract is a compile error here until someone writes its message.
 */
export function errorMessage(code: AnyErrorCode): string {
  switch (code) {
    case 'validation_failed':
      return 'Alguns dados não estão corretos. Revise e tente de novo.';
    case 'session_missing':
    case 'session_invalid':
      return 'Não foi possível identificar sua sessão.';
    case 'session_ambiguous':
      return 'Sessão ambígua: escolha o condomínio do usuário de teste.';
    case 'forbidden_role':
      return 'Seu perfil não tem permissão para esta ação.';
    case 'forbidden':
      return 'Você não pode fazer isso com este item.';
    case 'not_found':
      return 'Não encontramos o que você procurava.';
    case 'conflict':
      return 'Esta ação já foi feita ou não é mais possível.';
    case 'rule_violation':
      return 'Esta ação não é permitida pelas regras do condomínio.';
    case 'rate_limited':
      return 'Muitas tentativas em pouco tempo. Aguarde um instante.';
    case 'internal_error':
      return 'Algo deu errado do nosso lado. Tente novamente em instantes.';
    case 'network_error':
      return 'Sem conexão com o servidor. Verifique sua internet e o endereço da API.';
    case 'timeout':
      return 'O servidor demorou demais para responder.';
    case 'invalid_response':
      return 'O servidor respondeu algo inesperado.';
  }
}

/** For anything thrown, including errors that are not ours. Never shows the raw error text. */
export function messageForError(error: unknown): string {
  return error instanceof ApiError ? errorMessage(error.code) : errorMessage('internal_error');
}

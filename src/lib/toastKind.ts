export type PsToastKind = 'logout' | 'error' | 'success' | 'gamepad' | 'info';

/**
 * Picks an authentic PS4 notification icon category from a Portuguese toast message.
 */
export function classifyToastKind(message: string): PsToastKind {
  const s = (message || '').toLowerCase();
  if (!s) return 'info';

  if (
    s.includes('saiu da conta') ||
    s.includes('voltando para a tela de conta') ||
    s.includes('desconectad')
  ) {
    return 'logout';
  }

  if (
    s.includes('erro') ||
    s.includes('não foi possível') ||
    s.includes('não está disponível') ||
    s.includes('não suportado') ||
    s.includes('não rodam') ||
    s.includes('bloqueada') ||
    s.includes('inválid') ||
    s.includes('grande demais') ||
    s.includes('muito grande')
  ) {
    return 'error';
  }

  if (s.includes('controle')) {
    return 'gamepad';
  }

  if (
    s.includes('atualizado') ||
    s.includes('aplicada') ||
    s.includes('criada') ||
    s.includes('renomeada') ||
    s.includes('restaurad') ||
    s.includes('conectad') ||
    s.includes('ligada') ||
    s.includes('movido') ||
    s.includes('removida') ||
    s.includes('removido') ||
    s.includes('salvo')
  ) {
    return 'success';
  }

  return 'info';
}

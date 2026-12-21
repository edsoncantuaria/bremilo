import type { Invoice } from '../../shared/types';
import { isoToday } from './i18n';
import type { Tone } from './widgets';

const TONES: Record<string, Tone> = {
  novo: 'info', contatado: 'info', 'instalação agendada': 'warn', instalado: 'ok', perdido: 'idle', 'sem cobertura': 'bad',
  aberta: 'info', parcial: 'warn', vencida: 'bad', paga: 'ok', cancelada: 'idle',
  ativo: 'ok', suspenso: 'warn', cancelado: 'idle',
  aberto: 'warn', 'em atendimento': 'info', 'visita agendada': 'info', resolvido: 'ok',
  agendada: 'info', 'a caminho': 'warn', pendência: 'warn', concluída: 'ok',
  confirmado: 'ok', pendente: 'warn', solicitada: 'warn', aplicada: 'ok', recusada: 'idle',
  atendido: 'ok', pausado: 'idle',
};
export const toneOf = (status: string): Tone => TONES[status] ?? 'idle';

/** Situação efetiva: fatura em aberto ou parcial com vencimento passado conta como vencida. */
export function invoiceState(inv: Pick<Invoice, 'status' | 'dueDate' | 'amountCents' | 'paidCents'>): string {
  if ((inv.status === 'aberta' || inv.status === 'parcial' || inv.status === 'vencida') && inv.amountCents > inv.paidCents) {
    return inv.dueDate < isoToday() ? 'vencida' : inv.status === 'vencida' ? 'aberta' : inv.status;
  }
  return inv.status;
}
export const isOpenInvoice = (inv: Invoice): boolean => inv.status !== 'cancelada' && inv.amountCents > inv.paidCents;
export const val = (event: Event): string => (event.target as HTMLInputElement).value;
export const norm = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

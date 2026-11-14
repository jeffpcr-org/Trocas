import type { Reputation } from '@trocas/contract';
import { strings } from './strings';

/**
 * Turns the API's reputation (RN16) into the words the person reads.
 *
 * The three states come from the server: the client only phrases them. "Reputação em formação" below
 * three reviews is the server's call (a lone five-star average says little), and showing "5,0" beside
 * a neighbour with forty reviews would invite a comparison the data does not support.
 */
export function formatReputation(reputation: Reputation): string {
  switch (reputation.state) {
    case 'no_reviews':
      return strings.reputation.none;
    case 'forming':
      return strings.reputation.forming;
    case 'established':
      return `${formatAverage(reputation.average)} · ${strings.reputation.reviews(reputation.total)}`;
  }
}

/** `4.8` → `4,8`. A missing average (no reviews) is an empty string, never "0,0". */
export function formatAverage(average: number | null): string {
  return average === null ? '' : average.toFixed(1).replace('.', ',');
}

const DATE_TIME: Intl.DateTimeFormatOptions = {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
};

/** An ISO instant as the person reads it, in their own time zone: "qui., 23 de out., 10:00". */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', DATE_TIME);
}

/** Up to two initials, for an avatar: "Seu Joao" → "SJ", "Clara" → "C". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '?';
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '';
  return `${first}${last}`.toUpperCase();
}

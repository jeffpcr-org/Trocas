import type { EngagementReport } from '@trocas/contract';
import { CSV_BOM, toCsv } from './csv';

const ID = '01900000-0000-7000-8000-000000000001';

function report(unit: string): EngagementReport {
  const counts = { listingsPublished: 2, exchangesCompleted: 1, reviewsGiven: 0 };
  return {
    from: '2026-01',
    to: '2026-02',
    nextCursor: null,
    items: [
      {
        id: ID,
        unit,
        location: 'Bloco B',
        months: [
          { month: '2026-01', ...counts },
          { month: '2026-02', listingsPublished: 0, exchangesCompleted: 0, reviewsGiven: 0 },
        ],
        totals: counts,
      },
    ],
  };
}

describe('toCsv', () => {
  it('writes a header and one line per unit and month, separated by semicolons', () => {
    const lines = toCsv(report('B-301')).replace(CSV_BOM, '').trim().split('\r\n');
    expect(lines).toEqual([
      'Unidade;Local;Mês;Anúncios publicados;Trocas concluídas;Avaliações dadas',
      'B-301;Bloco B;2026-01;2;1;0',
      'B-301;Bloco B;2026-02;0;0;0',
    ]);
  });

  it('starts with a byte-order mark so the accents survive', () => {
    expect(toCsv(report('B-301')).startsWith(CSV_BOM)).toBe(true);
  });

  it('quotes a field with the separator and defuses one that looks like a formula', () => {
    expect(toCsv(report('A;1'))).toContain('"A;1";Bloco B');
    expect(toCsv(report('=HYPERLINK("x")'))).toContain(`"'=HYPERLINK(""x"")";Bloco B`);
  });
});

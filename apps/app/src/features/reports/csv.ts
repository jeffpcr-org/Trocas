import type { EngagementReport } from '@trocas/contract';
import { strings } from '@/i18n';

/**
 * The report as a CSV a spreadsheet opens as it is: one line per unit and month.
 *
 * Semicolons, not commas, because Excel in Portuguese reads `;` as the separator; a byte-order mark
 * so it reads the accents as UTF-8. A field that contains the separator, a quote or a line break is
 * quoted, and a field that starts with `=`, `+`, `-` or `@` is prefixed with `'`, so a unit code can
 * never be run as a formula when the file is opened.
 */
const SEPARATOR = ';';
export const CSV_BOM = '﻿';

function field(value: string | number): string {
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`;
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(report: EngagementReport): string {
  const lines = [strings.reports.csvHeader.map(field).join(SEPARATOR)];
  for (const unit of report.items) {
    for (const row of unit.months) {
      lines.push(
        [
          unit.unit,
          unit.location,
          row.month,
          row.listingsPublished,
          row.exchangesCompleted,
          row.reviewsGiven,
        ]
          .map(field)
          .join(SEPARATOR),
      );
    }
  }
  return `${CSV_BOM}${lines.join('\r\n')}\r\n`;
}

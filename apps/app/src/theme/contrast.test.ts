import { darkColors, lightColors, type ColorTokens } from './tokens';

/**
 * NF10 — the colour pairs the app actually draws meet WCAG AA, in both themes.
 *
 * Text: 4.5:1 (1.4.3). Control edges, the star of a rating and the focus ring: 3:1 (1.4.11). If a
 * colour is changed in `tokens.ts`, this is what says whether it can still be read.
 */
function luminance(hex: string): number {
  const value = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((start) => {
    const channel = parseInt(value.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

type Key = keyof ColorTokens;
const BACKGROUNDS: Key[] = ['background', 'surface', 'surfaceMuted'];

/** Text colours, and every background each one is drawn on. */
const TEXT_PAIRS: [Key, Key][] = [
  ...(['text', 'textMuted', 'primary', 'success', 'warning', 'danger'] as Key[]).flatMap((fg) =>
    BACKGROUNDS.map((bg): [Key, Key] => [fg, bg]),
  ),
  ['onPrimary', 'primary'],
  // Badges: the label on its soft background.
  ['textMuted', 'surfaceMuted'],
  ['success', 'successSoft'],
  ['warning', 'warningSoft'],
  ['danger', 'dangerSoft'],
  ['text', 'primarySoft'],
];

/** Non-text pairs: what identifies a control or carries meaning without words. */
const GRAPHIC_PAIRS: [Key, Key][] = [
  ...BACKGROUNDS.map((bg): [Key, Key] => ['controlBorder', bg]),
  ['star', 'background'],
  ['star', 'surface'],
  ['primary', 'background'],
  ['primary', 'surface'],
];

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
] as const)('the %s theme', (_name, colors) => {
  it.each(TEXT_PAIRS)('%s on %s reaches 4.5:1', (fg, bg) => {
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(GRAPHIC_PAIRS)('%s on %s reaches 3:1', (fg, bg) => {
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(3);
  });
});

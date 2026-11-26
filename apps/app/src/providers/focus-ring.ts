import { Platform } from 'react-native';
import { darkColors, lightColors } from '@/theme/tokens';

/** The bits of the browser used here, typed locally so the native build does not need the DOM. */
interface BrowserDocument {
  getElementById(id: string): unknown;
  createElement(tag: 'style'): { id: string; textContent: string };
  readonly head: { appendChild(node: unknown): void };
}

const STYLE_ID = 'trocas-focus-ring';

/**
 * The CSS for a visible keyboard focus (NF10, WCAG 2.4.7).
 *
 * `:focus-visible` shows the ring when the keyboard moves focus and not on a mouse click or a tap, so
 * it never gets in the way of anyone not using a keyboard. Every button, card and field of the app is
 * a focusable element on the web (react-native-web gives a `Pressable` with a role `tabindex="0"`), so
 * one rule covers them all. The colour is the brand green, or the mint of the dark theme — both at
 * least 3:1 against the backgrounds (WCAG 1.4.11).
 */
export function focusRingCss(): string {
  const ring = (color: string) =>
    `[tabindex]:focus-visible, a:focus-visible, button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 3px solid ${color} !important; outline-offset: 2px; }`;
  return `${ring(lightColors.primary)}\n@media (prefers-color-scheme: dark) { ${ring(darkColors.primary)} }`;
}

/** Adds the rule once, on the web only. Returns nothing to clean up: the rule lives with the page. */
export function installFocusRing(): void {
  if (Platform.OS !== 'web') return;
  const browser = (globalThis as unknown as { document?: BrowserDocument }).document;
  if (browser === undefined || browser.getElementById(STYLE_ID) !== null) return;
  const style = browser.createElement('style');
  style.id = STYLE_ID;
  style.textContent = focusRingCss();
  browser.head.appendChild(style);
}

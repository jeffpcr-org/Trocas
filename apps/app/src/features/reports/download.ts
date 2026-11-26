import { Platform, Share } from 'react-native';

/** The bits of the browser this file uses, typed here so the native build does not need the DOM. */
interface BrowserGlobals {
  readonly document: {
    createElement(tag: 'a'): {
      href: string;
      download: string;
      click(): void;
      remove(): void;
    };
    readonly body: { appendChild(node: unknown): void };
  };
  readonly URL: { createObjectURL(blob: Blob): string; revokeObjectURL(url: string): void };
}

/**
 * Hands the CSV to the person. In the browser — where the panel lives (T-H01 is a web screen) — it
 * is a real file download; on a phone it goes to the share sheet, from where it can be saved or sent.
 */
export async function saveCsv(fileName: string, content: string): Promise<void> {
  if (Platform.OS === 'web') {
    const browser = globalThis as unknown as BrowserGlobals;
    const url = browser.URL.createObjectURL(
      new Blob([content], { type: 'text/csv;charset=utf-8' }),
    );
    const link = browser.document.createElement('a');
    link.href = url;
    link.download = fileName;
    browser.document.body.appendChild(link);
    link.click();
    link.remove();
    browser.URL.revokeObjectURL(url);
    return;
  }
  await Share.share({ title: fileName, message: content });
}

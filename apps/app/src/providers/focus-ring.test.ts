import { focusRingCss } from './focus-ring';

describe('the keyboard focus ring (NF10)', () => {
  it('outlines whatever the keyboard focuses, in both themes', () => {
    const css = focusRingCss();
    expect(css).toContain('[tabindex]:focus-visible');
    expect(css).toContain('outline: 3px solid #2F5D4A');
    expect(css).toContain('prefers-color-scheme: dark');
    expect(css).toContain('#8CC4A6');
  });
});

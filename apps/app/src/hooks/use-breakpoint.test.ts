import { breakpointForWidth, pickResponsiveValue } from './use-breakpoint';

describe('breakpointForWidth', () => {
  it.each([
    [320, 'compact'],
    [599, 'compact'],
    [600, 'medium'],
    [1023, 'medium'],
    [1024, 'expanded'],
    [1920, 'expanded'],
  ])('%i px is %s', (width, expected) => {
    expect(breakpointForWidth(width)).toBe(expected);
  });
});

describe('pickResponsiveValue', () => {
  it('falls back to the nearest smaller breakpoint that is defined', () => {
    const values = { compact: 1, expanded: 3 };
    expect(pickResponsiveValue(values, 'compact')).toBe(1);
    expect(pickResponsiveValue(values, 'medium')).toBe(1);
    expect(pickResponsiveValue(values, 'expanded')).toBe(3);
  });
});

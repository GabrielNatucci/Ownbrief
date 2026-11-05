import { describe, expect, it, vi } from 'vitest';
import { applyTheme, resolveInitialTheme } from './theme';

function mockMatchMedia(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches,
      addEventListener() {},
      removeEventListener() {}
    })
  );
}

describe('theme', () => {
  it('prefers the stored value over the system preference', () => {
    localStorage.setItem('theme', 'light');
    mockMatchMedia(true);

    expect(resolveInitialTheme()).toBe('light');
  });

  it('falls back to the system preference', () => {
    localStorage.clear();
    mockMatchMedia(true);

    expect(resolveInitialTheme()).toBe('dark');
  });

  it('ignores invalid stored values', () => {
    localStorage.setItem('theme', 'sepia');
    mockMatchMedia(false);

    expect(resolveInitialTheme()).toBe('light');
  });

  it('toggles the dark class on the root element', () => {
    applyTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    applyTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});

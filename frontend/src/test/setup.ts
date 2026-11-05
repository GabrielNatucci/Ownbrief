import '@testing-library/jest-dom/vitest';

// jsdom does not implement these browser APIs used by the list and the theme.
if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false
  })) as unknown as typeof window.matchMedia;
}

Element.prototype.scrollIntoView = () => {};

// Tests assert Portuguese copy; the provider reads this on mount.
window.localStorage.setItem('locale', 'pt-BR');

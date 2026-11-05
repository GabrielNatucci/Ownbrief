import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { I18nProvider } from '../i18n';

/**
 * `wrapper` (not a manual provider element) keeps the provider across
 * `rerender`, which tests use to toggle props.
 */
export function renderWithProviders(ui: ReactElement) {
  return render(ui, { wrapper: I18nProvider });
}

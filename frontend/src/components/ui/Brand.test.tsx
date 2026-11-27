import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders as render } from '../../test/render';
import { Brand } from './Brand';

describe('Brand', () => {
  it('shows the wordmark and the tagline', () => {
    render(<Brand />);

    expect(screen.getByText('ownbrief')).toBeInTheDocument();
    expect(screen.getByText('seus sites, num só lugar')).toBeInTheDocument();
  });
});

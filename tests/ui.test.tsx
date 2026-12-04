import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState, ErrorState } from '../src/components/feedback/States.tsx';
import { ExternalLink } from '../src/components/ui/ExternalLink.tsx';

describe('UI Components & Safe Link Rendering', () => {
  it('renders ExternalLink safely for https URLs and blocks javascript: URLs', () => {
    const { rerender } = render(
      <ExternalLink href="https://arxiv.org/abs/1706.03762">arXiv Paper</ExternalLink>,
    );
    const link = screen.getByRole('link', { name: 'arXiv Paper' });
    expect(link).toHaveAttribute('href', 'https://arxiv.org/abs/1706.03762');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');

    rerender(<ExternalLink href="javascript:alert(1)">Unsafe</ExternalLink>);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
  });

  it('renders ErrorState and EmptyState with accessible text', () => {
    render(<ErrorState message="Upstream timeout" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Upstream timeout');

    render(<EmptyState title="No papers" description="Try another query" />);
    expect(screen.getByText('No papers')).toBeInTheDocument();
  });
});

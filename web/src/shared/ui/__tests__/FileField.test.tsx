import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FileField } from '../FileField';

describe('SEC-6.2: FileField URL sanitization', () => {
  it('suppresses <a href="javascript:..."> and other unsafe schemes', () => {
    const unsafeUrls = [
      'javascript:alert(1)',
      'javascript:alert(document.domain)//.pdf',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      '//evil.example.com/proof.pdf',
    ];

    for (const badUrl of unsafeUrls) {
      const { unmount } = render(
        <FileField
          selectedFile={null}
          onFileSelect={vi.fn()}
          existingFileUrl={badUrl}
          existingFileName="proof.pdf"
        />,
      );

      expect(screen.queryByRole('link', { name: /view file/i })).not.toBeInTheDocument();
      expect(document.querySelector('a')).toBeNull();
      unmount();
    }
  });

  it('renders <a href> for valid https:// and relative /api/... URLs', () => {
    const { rerender } = render(
      <FileField
        selectedFile={null}
        onFileSelect={vi.fn()}
        existingFileUrl="https://example.com/proof.pdf"
        existingFileName="proof.pdf"
      />,
    );

    const httpsLink = screen.getByRole('link', { name: /view file/i });
    expect(httpsLink).toHaveAttribute('href', 'https://example.com/proof.pdf');

    rerender(
      <FileField
        selectedFile={null}
        onFileSelect={vi.fn()}
        existingFileUrl="/api/public/media/achievement/ach-1"
        existingFileName="proof.pdf"
      />,
    );

    const relLink = screen.getByRole('link', { name: /view file/i });
    expect(relLink).toHaveAttribute('href', '/api/public/media/achievement/ach-1');
  });
});

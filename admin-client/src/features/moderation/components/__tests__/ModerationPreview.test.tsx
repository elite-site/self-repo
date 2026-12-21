import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DocumentOrImagePreview } from '../ModerationPreview';
import { ModerationItemPreview } from '../subcomponents/ModerationItemPreview';
import type { UnifiedModerationItem } from '../../types';

describe('SEC-6.2: ModerationPreview & ModerationItemPreview XSS protection', () => {
  it('blocks javascript:alert(1)//.pdf in DocumentOrImagePreview from rendering iframe or img', () => {
    const { container } = render(
      <DocumentOrImagePreview
        url="javascript:alert(1)//.pdf"
        title="Malicious Achievement"
        isPdfHint
      />,
    );

    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('Unsafe or invalid preview URL')).toBeInTheDocument();
  });

  it('blocks data: and vbscript: URLs in DocumentOrImagePreview even when isPdfHint is false', () => {
    const { container, rerender } = render(
      <DocumentOrImagePreview
        url="data:text/html,<script>alert(1)</script>"
        title="Malicious Data URL"
      />,
    );

    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('Unsafe or invalid preview URL')).toBeInTheDocument();

    rerender(
      <DocumentOrImagePreview
        url="vbscript:msgbox(1)"
        title="Malicious VBScript URL"
      />,
    );
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('renders same-origin /api/... PDFs without sandbox (so Chrome PDF viewer is not blocked) and with referrerPolicy="no-referrer"', () => {
    const { container } = render(
      <DocumentOrImagePreview
        url="/api/public/media/achievement/ach-123"
        title="Safe Same-Origin PDF"
        isPdfHint
      />,
    );

    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe).toHaveAttribute('src', '/api/public/media/achievement/ach-123');
    expect(iframe).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(iframe).not.toHaveAttribute('sandbox');
  });

  it('renders external Google Drive /preview PDFs with sandbox="allow-scripts allow-same-origin" (no allow-top-navigation or allow-forms)', () => {
    const { container } = render(
      <DocumentOrImagePreview
        url="https://drive.google.com/file/d/abc123/preview"
        title="Drive Preview PDF"
        isPdfHint
      />,
    );

    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe).toHaveAttribute('src', 'https://drive.google.com/file/d/abc123/preview');
    expect(iframe).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(iframe).toHaveAttribute('sandbox', 'allow-scripts allow-same-origin');
    expect(iframe?.getAttribute('sandbox')).not.toContain('allow-top-navigation');
    expect(iframe?.getAttribute('sandbox')).not.toContain('allow-forms');
  });

  it('blocks malicious proofUrl in ModerationItemPreview (no iframe, img, or javascript: anchor)', () => {
    const maliciousItem: UnifiedModerationItem = {
      id: 'ach-xss',
      type: 'achievements',
      itemType: 'achievement',
      studentId: 'stud-1',
      studentName: 'Attacker',
      studentRoll: '23K61A0001',
      title: 'XSS Achievement',
      proofUrl: 'javascript:alert(document.domain)//.pdf',
      status: 'PENDING',
      submittedAt: new Date().toISOString(),
    };

    const { container } = render(
      <ModerationItemPreview selectedItem={maliciousItem} driveWatchUrl={null} />,
    );

    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(screen.getByText('No proof document attached')).toBeInTheDocument();
  });
});

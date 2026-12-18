import { describe, it, expect } from 'vitest';
import { assertSafeLink, validateCreateAchievementInput } from '../src/modules/portfolio/portfolio.schemas';

describe('SEC-6.2: Achievement proofUrl & assertSafeLink security validation', () => {
  it('rejects javascript:alert(1)//.pdf in validateCreateAchievementInput with 400 VALIDATION_ERROR', () => {
    expect(() =>
      validateCreateAchievementInput({
        title: 'Hackathon Winner',
        proofUrl: 'javascript:alert(1)//.pdf',
      }),
    ).toThrowError(/must be an absolute http:\/\/ or https:\/\/ link/i);

    let caught: unknown;
    try {
      validateCreateAchievementInput({
        title: 'Hackathon Winner',
        proofUrl: 'javascript:alert(document.domain)//.pdf',
      });
    } catch (err) {
      caught = err;
    }
    expect(caught).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('rejects data:, vbscript:, and control characters in proofUrl', () => {
    const maliciousUrls = [
      'data:text/html,<script>alert(1)</script>',
      'DATA:application/pdf;base64,JVBERi0=',
      'vbscript:msgbox(1)',
      'https://example.com/\u0000proof.pdf',
      'https://example.com/proof\u0007.pdf',
      '//evil.example.com/proof.pdf',
      '/relative/path/proof.pdf',
    ];

    for (const url of maliciousUrls) {
      expect(() =>
        validateCreateAchievementInput({
          title: 'Award',
          proofUrl: url,
        }),
      ).toThrowError(/must be an absolute http:\/\/ or https:\/\/ link/i);
    }
  });

  it('accepts valid https:// and http:// proofUrl values and normalizes empty ones to null', () => {
    const resHttps = validateCreateAchievementInput({
      title: 'ICPC Finalist',
      proofUrl: '  https://example.com/proof.pdf  ',
    });
    expect(resHttps.proofUrl).toBe('https://example.com/proof.pdf');

    const resHttp = validateCreateAchievementInput({
      title: 'Local Contest',
      proofUrl: 'http://example.com/proof.pdf',
    });
    expect(resHttp.proofUrl).toBe('http://example.com/proof.pdf');

    const resEmpty = validateCreateAchievementInput({
      title: 'No Proof URL',
      proofUrl: '   ',
    });
    expect(resEmpty.proofUrl).toBeNull();

    const resOmitted = validateCreateAchievementInput({
      title: 'No Proof URL',
    });
    expect(resOmitted.proofUrl).toBeNull();
  });

  it('assertSafeLink rejects malformed http URLs and non-http(s) schemes', () => {
    expect(() => assertSafeLink('proofUrl', 'http://')).toThrow();
    expect(() => assertSafeLink('proofUrl', 'file:///etc/passwd')).toThrow();
    expect(assertSafeLink('proofUrl', 'https://example.com/a.pdf')).toBe('https://example.com/a.pdf');
  });
});

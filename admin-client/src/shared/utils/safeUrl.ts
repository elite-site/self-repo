export interface SafeUrlOptions {
  /** Allow root-relative paths such as `/api/public/...` (default: `true`). */
  allowRelative?: boolean;
  /** Allow `mailto:` links (default: `true`). */
  allowMailto?: boolean;
}

/**
 * Sanitizes URLs to prevent XSS (e.g. javascript:, data:, vbscript: links).
 * Only allows http:, https:, and optionally mailto: protocols or safe root-relative paths.
 * Returns undefined for untrusted or invalid URLs so that anchor, image, or iframe tags
 * do not execute script or navigate to malicious targets.
 */
export function safeUrl(
  url: string | null | undefined,
  options: SafeUrlOptions = {},
): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  const { allowRelative = true, allowMailto = true } = options;

  // Disallow control characters
  // eslint-disable-next-line no-control-regex -- control character check is the intentional security boundary for URL sanitization
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return undefined;

  // Disallow protocol-relative URLs (e.g. //attacker.com)
  if (trimmed.startsWith('//')) return undefined;

  // Allow safe root-relative URLs (e.g. /api/public/...)
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('/\\')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol === 'https:' || protocol === 'http:' || (allowMailto && protocol === 'mailto:')) {
      return trimmed;
    }
  } catch {
    return undefined;
  }

  return undefined;
}

/**
 * Collapse multi-line or markdown-heavy descriptions into a single crisp resume line.
 */
export function shortenToOneLine(input: string | null | undefined, maxChars = 140): string {
  if (!input) return '';
  const text = String(input)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+•]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/^\s*>\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return '';
  if (text.length <= maxChars) return text;

  const sentenceMatch = text.match(/^.{15,}?[.!?](?=\s|$)/);
  if (sentenceMatch && sentenceMatch[0].length <= maxChars) {
    return sentenceMatch[0].trim();
  }

  const slice = text.slice(0, Math.max(1, maxChars - 1));
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxChars * 0.5) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[,;:-]+$/, '').trim()}…`;
}

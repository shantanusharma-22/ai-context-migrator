export interface TextMetrics {
  chars: number;
  tokens: number;
  words: number;
  lines: number;
}

/**
 * Normalizes whitespace for consistent metric calculation while preserving
 * meaningful Markdown structure and line breaks.
 */
function normalizeForEstimation(input: string): string {
  return input.replace(/\r\n/g, "\n").trim();
}

/**
 * Counts exact character length after normalizing line endings.
 */
export function estimateChars(text: string): number {
  return normalizeForEstimation(text).length;
}

/**
 * Deterministic client-side token estimator for plain text and Markdown.
 * Combines subword-like chunking (words, punctuation, code delimiters, numbers)
 * with a character-based floor so Markdown syntax and code snippets are counted
 * consistently without any external API or network calls.
 */
export function estimateTokens(text: string): number {
  const normalized = normalizeForEstimation(text);
  if (!normalized) {
    return 0;
  }

  // Split into alphanumeric word runs, numeric runs, and individual non-space symbols
  const rawChunks = normalized.match(/[A-Za-z]+(?:'[A-Za-z]+)?|\d+|[^\sA-Za-z\d]/g) ?? [];

  let chunkTokens = 0;
  for (const chunk of rawChunks) {
    if (/^[A-Za-z']+$/.test(chunk)) {
      // Longer identifiers/words typically split into multiple BPE tokens
      chunkTokens += chunk.length <= 4 ? 1 : Math.ceil(chunk.length / 4.5);
    } else if (/^\d+$/.test(chunk)) {
      chunkTokens += Math.ceil(chunk.length / 3);
    } else {
      chunkTokens += 0.6;
    }
  }

  const charEstimate = Math.ceil(normalized.length / 4);
  return Math.max(1, Math.round(Math.max(charEstimate, chunkTokens)));
}

/**
 * Computes full character, token, word, and line metrics for a given text.
 */
export function estimateTextMetrics(text: string): TextMetrics {
  const normalized = normalizeForEstimation(text);
  if (!normalized) {
    return { chars: 0, tokens: 0, words: 0, lines: 0 };
  }

  const words = normalized.split(/\s+/).filter(Boolean).length;
  const lines = normalized.split("\n").length;

  return {
    chars: normalized.length,
    tokens: estimateTokens(normalized),
    words,
    lines,
  };
}

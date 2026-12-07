import { estimateChars, estimateTokens } from "../tokens";
import type {
  ContextCategory,
  ContextItem,
  ContextItemMetadata,
  PriorityLevel,
  SourcePlatform,
} from "../types";

let itemCounter = 0;

/**
 * Generates a deterministic-friendly unique ID for a parsed context item.
 */
export function createItemId(source: SourcePlatform, prefix = "item"): string {
  itemCounter += 1;
  return `${source}-${prefix}-${itemCounter}`;
}

/**
 * Infers the most appropriate context category from text and optional section title.
 */
export function inferCategory(
  content: string,
  sectionTitle?: string,
  fallback: ContextCategory = "rule"
): ContextCategory {
  const combined = `${sectionTitle ?? ""} ${content}`.toLowerCase();

  if (
    /\b(i am|i'm|my role|my background|about me|persona|bio|timezone|location|stack|senior|engineer|developer|designer|founder|prefer to be called)\b/.test(
      combined
    )
  ) {
    return "persona";
  }

  if (
    /\b(workflow|step|checklist|process|pipeline|before replying|after editing|commit|pr |pull request|deploy|review|test plan|verify)\b/.test(
      combined
    )
  ) {
    return "workflow";
  }

  if (
    /\b(remember|memory|memories|working on|current project|favorite|my team|my company|uses next\.js|my repo)\b/.test(
      combined
    )
  ) {
    return "memory";
  }

  if (
    /\b(always|never|must|avoid|prefer|use |do not|don't|format|tone|concise|typescript|strict|indent|naming|style|respond)\b/.test(
      combined
    )
  ) {
    return "rule";
  }

  return fallback;
}

/**
 * Infers priority level based on directive strength in the content.
 */
export function inferPriority(
  content: string,
  fallback: PriorityLevel = "medium"
): PriorityLevel {
  const lower = content.toLowerCase();
  if (/\b(must|never|always|critical|strictly|required|do not|don't)\b/.test(lower)) {
    return "high";
  }
  if (/\b(optional|nice to have|when possible|if helpful|occasionally)\b/.test(lower)) {
    return "low";
  }
  return fallback;
}

export interface BuildContextItemInput {
  id?: string;
  source: SourcePlatform;
  category?: ContextCategory;
  content: string;
  priority?: PriorityLevel;
  selected?: boolean;
  title?: string;
  metadata?: ContextItemMetadata;
}

/**
 * Builds a normalized ContextItem with computed token and character estimates.
 */
export function buildContextItem(input: BuildContextItemInput): ContextItem {
  const cleaned = input.content.replace(/\r\n/g, "\n").trim();
  const category =
    input.category ?? inferCategory(cleaned, input.metadata?.section ?? input.title);
  const priority = input.priority ?? inferPriority(cleaned);

  return {
    id: input.id ?? createItemId(input.source),
    source: input.source,
    category,
    content: cleaned,
    estimatedTokens: estimateTokens(cleaned),
    estimatedChars: estimateChars(cleaned),
    priority,
    selected: input.selected ?? true,
    title: input.title,
    metadata: input.metadata,
  };
}

/**
 * Splits a multi-line or bulleted instruction block into discrete rule/memory strings
 * while keeping multi-line code blocks intact.
 */
export function splitTextIntoEntries(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return [];
  }

  const lines = normalized.split("\n");
  const entries: string[] = [];
  let buffer: string[] = [];
  let inCodeFence = false;

  const flush = () => {
    const joined = buffer.join("\n").trim();
    if (joined) {
      entries.push(joined);
    }
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      buffer.push(line);
      continue;
    }

    if (inCodeFence) {
      buffer.push(line);
      continue;
    }

    if (!trimmed) {
      flush();
      continue;
    }

    // Bullet or numbered list item starts a new discrete entry
    const bulletMatch = trimmed.match(/^(?:[-*+]|\d+[.)])\s+(.*)$/);
    if (bulletMatch) {
      flush();
      const itemText = bulletMatch[1].trim();
      if (itemText) {
        buffer.push(itemText);
      }
      continue;
    }

    // Continuation of current paragraph or bullet
    buffer.push(trimmed);
  }

  flush();
  return entries;
}

/**
 * Safe JSON.parse helper returning an error message on failure.
 */
export function safeParseJson(
  raw: string
): { ok: true; data: unknown } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "File is empty." };
  }
  try {
    return { ok: true, data: JSON.parse(trimmed) };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid JSON syntax";
    return { ok: false, error: `Malformed JSON: ${message}` };
  }
}

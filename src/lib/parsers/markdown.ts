import type { ContextCategory, ContextItem, SourceBundle, SourcePlatform } from "../types";
import { buildContextItem, inferCategory, splitTextIntoEntries } from "./utils";

export interface FrontmatterData {
  description?: string;
  globs?: string[];
  alwaysApply?: boolean;
  tags?: string[];
  body: string;
}

/**
 * Extracts YAML-style frontmatter from `.mdc` or Markdown rule files
 * without polluting rule text.
 */
export function extractFrontmatter(raw: string): FrontmatterData {
  const normalized = raw.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    return { body: normalized };
  }

  const yamlBlock = match[1];
  const body = match[2] ?? "";
  const result: FrontmatterData = { body };

  const lines = yamlBlock.split("\n");
  let activeArrayKey: "globs" | "tags" | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    if (trimmed.startsWith("- ") && activeArrayKey) {
      const val = trimmed.slice(2).trim().replace(/^["']|["']$/g, "");
      if (val) {
        result[activeArrayKey] = [...(result[activeArrayKey] ?? []), val];
      }
      continue;
    }

    activeArrayKey = null;
    const kvMatch = trimmed.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kvMatch) {
      continue;
    }

    const key = kvMatch[1].toLowerCase();
    const rawVal = kvMatch[2].trim();
    const unquoted = rawVal.replace(/^["']|["']$/g, "");

    if (key === "description" && unquoted) {
      result.description = unquoted;
    } else if (key === "alwaysapply") {
      result.alwaysApply = unquoted.toLowerCase() === "true";
    } else if (key === "globs") {
      if (!rawVal) {
        activeArrayKey = "globs";
        result.globs = [];
      } else if (rawVal.startsWith("[") && rawVal.endsWith("]")) {
        result.globs = rawVal
          .slice(1, -1)
          .split(",")
          .map((s) => s.trim().replace(/^["']|["']$/g, ""))
          .filter(Boolean);
      } else {
        result.globs = unquoted
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }
    } else if (key === "tags") {
      if (!rawVal) {
        activeArrayKey = "tags";
        result.tags = [];
      } else if (rawVal.startsWith("[") && rawVal.endsWith("]")) {
        result.tags = rawVal
          .slice(1, -1)
          .split(",")
          .map((s) => s.trim().replace(/^["']|["']$/g, ""))
          .filter(Boolean);
      } else {
        result.tags = unquoted
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }
    }
  }

  return result;
}

/**
 * Infers source platform from a rule filename.
 */
export function inferSourceFromFilename(fileName: string): SourcePlatform {
  const lower = fileName.toLowerCase();
  if (lower.includes("claude")) {
    return "claude";
  }
  if (lower.includes("cursorrules") || lower.endsWith(".mdc")) {
    return "cursor";
  }
  return "markdown";
}

function classifyHeadingCategory(heading: string): ContextCategory | undefined {
  const lower = heading.toLowerCase();
  if (
    /\b(persona|about|role|identity|background|profile|who i am|stack|overview)\b/.test(lower)
  ) {
    return "persona";
  }
  if (/\b(workflow|process|steps|checklist|pipeline|review|commit|deploy|testing|pr)\b/.test(lower)) {
    return "workflow";
  }
  if (/\b(memory|memories|facts|context|notes|decisions)\b/.test(lower)) {
    return "memory";
  }
  if (
    /\b(rule|rules|style|convention|conventions|constraint|constraints|standard|standards|guideline|guidelines|formatting|coding|security)\b/.test(
      lower
    )
  ) {
    return "rule";
  }
  return undefined;
}

interface MarkdownSection {
  heading: string;
  body: string;
}

function splitByHeadings(markdownBody: string): MarkdownSection[] {
  const lines = markdownBody.split("\n");
  const sections: MarkdownSection[] = [];
  let currentHeading = "General Rules";
  let currentLines: string[] = [];
  let inCodeFence = false;

  const flushSection = () => {
    const joined = currentLines.join("\n").trim();
    if (joined) {
      sections.push({ heading: currentHeading, body: joined });
    }
    currentLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      currentLines.push(line);
      continue;
    }

    if (!inCodeFence) {
      const headingMatch = trimmed.match(/^#{1,6}\s+(.+)$/);
      if (headingMatch) {
        flushSection();
        currentHeading = headingMatch[1].trim();
        continue;
      }
    }

    currentLines.push(line);
  }

  flushSection();
  return sections;
}

/**
 * Parses `.cursorrules`, `.mdc`, `CLAUDE.md`, `AGENTS.md`, and arbitrary `.md` files
 * into discrete, editable ContextItems while preserving frontmatter metadata.
 */
export function parseMarkdownRules(
  rawText: string,
  fileName: string,
  options?: { source?: SourcePlatform }
): SourceBundle {
  const source = options?.source ?? inferSourceFromFilename(fileName);
  const { description, globs, alwaysApply, tags, body } = extractFrontmatter(rawText);
  const sections = splitByHeadings(body);
  const items: ContextItem[] = [];
  const warnings: string[] = [];

  for (const section of sections) {
    const headingCategory = classifyHeadingCategory(section.heading);
    const entries = splitTextIntoEntries(section.body);

    for (const entry of entries) {
      const category = headingCategory ?? inferCategory(entry, section.heading, "rule");
      items.push(
        buildContextItem({
          source,
          category,
          content: entry,
          title: section.heading,
          metadata: {
            fileName,
            section: section.heading,
            globs,
            description,
            alwaysApply,
            tags,
          },
        })
      );
    }
  }

  if (items.length === 0) {
    warnings.push(`No rule entries were found in ${fileName}.`);
  }

  return {
    id: `bundle-${source}-${fileName}`,
    fileName,
    source,
    items,
    warnings,
    parsedAt: new Date().toISOString(),
  };
}

/**
 * Reads and parses a browser File as a Markdown / rule document.
 */
export async function parseMarkdownRuleFile(
  file: File
): Promise<{ bundle: SourceBundle | null; error?: string }> {
  try {
    const text = await file.text();
    if (!text.trim()) {
      return { bundle: null, error: `"${file.name}" is empty.` };
    }
    const bundle = parseMarkdownRules(text, file.name);
    if (bundle.items.length === 0) {
      return {
        bundle,
        error: `No rules or instructions could be extracted from "${file.name}".`,
      };
    }
    return { bundle };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to read file";
    return { bundle: null, error: `Unable to read "${file.name}": ${message}` };
  }
}

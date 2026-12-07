import type { SourceBundle } from "../types";
import { parseChatGptExport, parseClaudeExport } from "./archives";
import { parseMarkdownRuleFile } from "./markdown";

export * from "./archives";
export * from "./markdown";
export * from "./utils";

export type UploadSourceHint = "auto" | "chatgpt" | "claude" | "markdown";

export interface BatchParseOutcome {
  bundles: SourceBundle[];
  errors: string[];
}

function isRuleFilename(lowerName: string): boolean {
  return (
    lowerName.endsWith(".md") ||
    lowerName.endsWith(".mdc") ||
    lowerName.endsWith(".cursorrules") ||
    lowerName.endsWith(".txt") ||
    lowerName === "cursorrules"
  );
}

/**
 * Inspects JSON text to decide whether it resembles a ChatGPT or Claude export.
 */
function sniffJsonSource(rawText: string, fileName: string): "chatgpt" | "claude" {
  const lowerName = fileName.toLowerCase();
  if (lowerName.includes("claude") || lowerName.includes("projects")) {
    return "claude";
  }
  if (
    lowerName.includes("chatgpt") ||
    lowerName.includes("memories") ||
    lowerName.includes("user.json") ||
    lowerName.includes("custom_instructions")
  ) {
    return "chatgpt";
  }
  const sample = rawText.slice(0, 4000).toLowerCase();
  if (
    sample.includes("prompt_template") ||
    sample.includes("project_instructions") ||
    sample.includes("user_preferences")
  ) {
    return "claude";
  }
  return "chatgpt";
}

/**
 * Routes a single uploaded file to the appropriate client-side parser.
 */
export async function parseUploadedFile(
  file: File,
  hint: UploadSourceHint = "auto"
): Promise<{ bundle: SourceBundle | null; error?: string }> {
  const lower = file.name.toLowerCase();

  if (hint === "chatgpt") {
    return parseChatGptExport(file);
  }
  if (hint === "claude") {
    return lower.endsWith(".md") ? parseMarkdownRuleFile(file) : parseClaudeExport(file);
  }
  if (hint === "markdown" || isRuleFilename(lower)) {
    return parseMarkdownRuleFile(file);
  }

  if (lower.endsWith(".json")) {
    const text = await file.text();
    const detected = sniffJsonSource(text, file.name);
    if (detected === "claude") {
      return parseClaudeExport(file);
    }
    const gptResult = await parseChatGptExport(file);
    if (gptResult.bundle && gptResult.bundle.items.length > 0) {
      return gptResult;
    }
    // Fallback check in case a generic JSON is Claude-shaped
    const claudeResult = await parseClaudeExport(file);
    if (claudeResult.bundle && claudeResult.bundle.items.length > 0) {
      return claudeResult;
    }
    return gptResult;
  }

  if (lower.endsWith(".zip")) {
    if (lower.includes("claude")) {
      return parseClaudeExport(file);
    }
    const gptResult = await parseChatGptExport(file);
    if (gptResult.bundle && gptResult.bundle.items.length > 0) {
      return gptResult;
    }
    const claudeResult = await parseClaudeExport(file);
    if (claudeResult.bundle && claudeResult.bundle.items.length > 0) {
      return claudeResult;
    }
    return gptResult.error ? gptResult : claudeResult;
  }

  return {
    bundle: null,
    error: `Unsupported file type for "${file.name}". Supported formats: .zip, .json, .md, .mdc, .cursorrules, .txt.`,
  };
}

/**
 * Parses multiple dropped/selected files in the browser and aggregates bundles and errors.
 */
export async function parseUploadedFiles(
  files: File[],
  hint: UploadSourceHint = "auto"
): Promise<BatchParseOutcome> {
  const bundles: SourceBundle[] = [];
  const errors: string[] = [];

  for (const file of files) {
    const result = await parseUploadedFile(file, hint);
    if (result.bundle && result.bundle.items.length > 0) {
      bundles.push(result.bundle);
    }
    if (result.error) {
      errors.push(result.error);
    }
  }

  return { bundles, errors };
}

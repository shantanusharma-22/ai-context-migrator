import JSZip from "jszip";
import type { ContextCategory, ContextItem, SourceBundle } from "../types";
import { buildContextItem, safeParseJson, splitTextIntoEntries } from "./utils";

export interface ArchiveParseResult {
  bundle: SourceBundle | null;
  error?: string;
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function pushEntries(
  items: ContextItem[],
  seenContents: Set<string>,
  rawText: string | undefined,
  options: {
    source: "chatgpt" | "claude";
    category?: ContextCategory;
    fileName: string;
    section: string;
    createdAt?: string;
    splitBullets?: boolean;
  }
) {
  if (!rawText) {
    return;
  }
  const chunks =
    options.splitBullets === false ? [rawText.trim()] : splitTextIntoEntries(rawText);

  for (const chunk of chunks) {
    const key = `${options.category ?? "auto"}::${chunk.toLowerCase()}`;
    if (seenContents.has(key)) {
      continue;
    }
    seenContents.add(key);
    items.push(
      buildContextItem({
        source: options.source,
        category: options.category,
        content: chunk,
        title: options.section,
        metadata: {
          fileName: options.fileName,
          section: options.section,
          createdAt: options.createdAt,
        },
      })
    );
  }
}

function extractChatGptUserData(
  data: unknown,
  fileName: string,
  items: ContextItem[],
  seen: Set<string>
) {
  if (!isRecord(data)) {
    return;
  }

  const aboutUser =
    asNonEmptyString(data.about_user_message) ??
    asNonEmptyString(data.user_profile) ??
    asNonEmptyString(data.what_to_know) ??
    asNonEmptyString(data.bio);
  pushEntries(items, seen, aboutUser, {
    source: "chatgpt",
    category: "persona",
    fileName,
    section: "ChatGPT User Profile",
  });

  const aboutModel =
    asNonEmptyString(data.about_model_message) ??
    asNonEmptyString(data.user_instructions) ??
    asNonEmptyString(data.how_to_respond) ??
    asNonEmptyString(data.custom_instructions);
  pushEntries(items, seen, aboutModel, {
    source: "chatgpt",
    category: "rule",
    fileName,
    section: "ChatGPT Response Instructions",
  });

  if (isRecord(data.custom_instructions)) {
    extractChatGptUserData(data.custom_instructions, fileName, items, seen);
  }

  const profileParts: string[] = [];
  const name = asNonEmptyString(data.name) ?? asNonEmptyString(data.display_name);
  const role = asNonEmptyString(data.role) ?? asNonEmptyString(data.occupation);
  if (name) profileParts.push(`User name: ${name}`);
  if (role) profileParts.push(`Role: ${role}`);
  if (profileParts.length > 0) {
    pushEntries(items, seen, profileParts.join(". "), {
      source: "chatgpt",
      category: "persona",
      fileName,
      section: "ChatGPT Account Profile",
      splitBullets: false,
    });
  }
}

function extractChatGptMemories(
  data: unknown,
  fileName: string,
  items: ContextItem[],
  seen: Set<string>
) {
  const list = Array.isArray(data)
    ? data
    : isRecord(data) && Array.isArray(data.memories)
      ? data.memories
      : isRecord(data) && Array.isArray(data.items)
        ? data.items
        : null;

  if (!list) {
    return;
  }

  for (const entry of list) {
    if (typeof entry === "string") {
      pushEntries(items, seen, entry, {
        source: "chatgpt",
        category: "memory",
        fileName,
        section: "ChatGPT Saved Memory",
        splitBullets: false,
      });
    } else if (isRecord(entry)) {
      const content =
        asNonEmptyString(entry.content) ??
        asNonEmptyString(entry.memory) ??
        asNonEmptyString(entry.text) ??
        asNonEmptyString(entry.value);
      const createdAt =
        asNonEmptyString(entry.created_at) ?? asNonEmptyString(entry.updated_at);
      pushEntries(items, seen, content, {
        source: "chatgpt",
        category: "memory",
        fileName,
        section: "ChatGPT Saved Memory",
        createdAt,
        splitBullets: false,
      });
    }
  }
}

function extractChatGptConversations(
  data: unknown,
  fileName: string,
  items: ContextItem[],
  seen: Set<string>
) {
  const conversations = Array.isArray(data)
    ? data
    : isRecord(data) && Array.isArray(data.conversations)
      ? data.conversations
      : null;

  if (!conversations) {
    return;
  }

  for (const conv of conversations) {
    if (!isRecord(conv)) {
      continue;
    }

    const mapping = isRecord(conv.mapping) ? conv.mapping : null;
    if (!mapping) {
      continue;
    }

    for (const node of Object.values(mapping)) {
      if (!isRecord(node) || !isRecord(node.message)) {
        continue;
      }

      const msg = node.message;
      const content = isRecord(msg.content) ? msg.content : null;
      const metadata = isRecord(msg.metadata) ? msg.metadata : null;
      const author = isRecord(msg.author) ? msg.author : null;

      if (content && content.content_type === "user_editable_context") {
        const userProfile = asNonEmptyString(content.user_profile);
        const userInstructions = asNonEmptyString(content.user_instructions);
        pushEntries(items, seen, userProfile, {
          source: "chatgpt",
          category: "persona",
          fileName,
          section: "ChatGPT Custom Instructions (About)",
        });
        pushEntries(items, seen, userInstructions, {
          source: "chatgpt",
          category: "rule",
          fileName,
          section: "ChatGPT Custom Instructions (Response)",
        });
      }

      if (metadata && isRecord(metadata.user_context_message_data)) {
        extractChatGptUserData(metadata.user_context_message_data, fileName, items, seen);
      }

      // Extract explicit bio/memory tool updates embedded in conversation history
      if (
        author &&
        (author.name === "bio" || metadata?.recipient === "bio") &&
        content &&
        Array.isArray(content.parts)
      ) {
        for (const part of content.parts) {
          const text = asNonEmptyString(part);
          if (text && !text.startsWith("Model set context")) {
            pushEntries(items, seen, text, {
              source: "chatgpt",
              category: "memory",
              fileName,
              section: "ChatGPT Conversation Memory",
              splitBullets: false,
            });
          }
        }
      }
    }
  }
}

/**
 * Parses a ChatGPT JSON payload (user.json, memories.json, conversations.json, or combined export).
 */
export function parseChatGptJsonText(rawText: string, fileName: string): ArchiveParseResult {
  const parsed = safeParseJson(rawText);
  if (!parsed.ok) {
    return { bundle: null, error: `${fileName}: ${parsed.error}` };
  }

  const items: ContextItem[] = [];
  const seen = new Set<string>();
  const warnings: string[] = [];

  extractChatGptUserData(parsed.data, fileName, items, seen);
  extractChatGptMemories(parsed.data, fileName, items, seen);
  extractChatGptConversations(parsed.data, fileName, items, seen);

  if (items.length === 0) {
    warnings.push(
      `No custom instructions, user profile, or saved memories were found in ${fileName}.`
    );
  }

  return {
    bundle: {
      id: `bundle-chatgpt-${fileName}`,
      fileName,
      source: "chatgpt",
      items,
      warnings,
      parsedAt: new Date().toISOString(),
    },
  };
}

/**
 * Parses a ChatGPT export `.zip` or `.json` file entirely in the browser.
 */
export async function parseChatGptExport(file: File): Promise<ArchiveParseResult> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith(".json")) {
    const text = await file.text();
    const res = parseChatGptJsonText(text, file.name);
    if (res.bundle && res.bundle.items.length === 0 && !res.error) {
      return {
        bundle: res.bundle,
        error: `Could not find ChatGPT custom instructions or memories inside ${file.name}.`,
      };
    }
    return res;
  }

  if (!lower.endsWith(".zip")) {
    return {
      bundle: null,
      error: `Unsupported ChatGPT export format for "${file.name}". Please upload a .zip or .json file.`,
    };
  }

  try {
    const buffer = await file.arrayBuffer();
    if (buffer.byteLength === 0) {
      return { bundle: null, error: `${file.name} is empty.` };
    }

    const zip = await JSZip.loadAsync(buffer);
    const entries = Object.values(zip.files).filter((entry) => !entry.dir);

    const targetNames = new Set([
      "user.json",
      "memories.json",
      "custom_instructions.json",
      "conversations.json",
    ]);

    const items: ContextItem[] = [];
    const seen = new Set<string>();
    const warnings: string[] = [];
    let matchedAnyTarget = false;

    for (const entry of entries) {
      const baseName = entry.name.split("/").pop()?.toLowerCase() ?? "";
      if (!targetNames.has(baseName)) {
        continue;
      }
      matchedAnyTarget = true;
      const content = await entry.async("string");
      const parsed = safeParseJson(content);
      if (!parsed.ok) {
        warnings.push(`${entry.name}: ${parsed.error}`);
        continue;
      }

      if (baseName === "user.json" || baseName === "custom_instructions.json") {
        extractChatGptUserData(parsed.data, entry.name, items, seen);
      } else if (baseName === "memories.json") {
        extractChatGptMemories(parsed.data, entry.name, items, seen);
      } else if (baseName === "conversations.json") {
        extractChatGptConversations(parsed.data, entry.name, items, seen);
      }
    }

    if (!matchedAnyTarget) {
      return {
        bundle: null,
        error: `${file.name} does not contain ChatGPT export files (expected conversations.json, user.json, or memories.json).`,
      };
    }

    if (items.length === 0) {
      warnings.push(
        `Archive ${file.name} was parsed, but no custom instructions or saved memories were present.`
      );
    }

    return {
      bundle: {
        id: `bundle-chatgpt-${file.name}`,
        fileName: file.name,
        source: "chatgpt",
        items,
        warnings,
        parsedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to read zip archive";
    return {
      bundle: null,
      error: `Unable to open ChatGPT archive "${file.name}": ${message}`,
    };
  }
}

function extractClaudeFromObject(
  obj: JsonRecord,
  fileName: string,
  items: ContextItem[],
  seen: Set<string>
) {
  const projectName = asNonEmptyString(obj.name) ?? asNonEmptyString(obj.title);
  const createdAt = asNonEmptyString(obj.created_at) ?? asNonEmptyString(obj.updated_at);

  const instructionKeys = [
    "prompt_template",
    "custom_instructions",
    "system_prompt",
    "instructions",
    "project_instructions",
    "user_preferences",
  ] as const;

  for (const key of instructionKeys) {
    const val = asNonEmptyString(obj[key]);
    if (val) {
      pushEntries(items, seen, val, {
        source: "claude",
        fileName,
        section: projectName ? `Claude Project: ${projectName}` : `Claude ${key}`,
        createdAt,
      });
    }
  }

  if (isRecord(obj.preferences)) {
    for (const [prefKey, prefVal] of Object.entries(obj.preferences)) {
      const strVal = asNonEmptyString(prefVal);
      if (strVal) {
        pushEntries(items, seen, strVal, {
          source: "claude",
          fileName,
          section: `Claude Preference (${prefKey})`,
          createdAt,
        });
      }
    }
  }

  if (Array.isArray(obj.memories)) {
    for (const mem of obj.memories) {
      const text =
        typeof mem === "string"
          ? asNonEmptyString(mem)
          : isRecord(mem)
            ? asNonEmptyString(mem.content) ?? asNonEmptyString(mem.text)
            : undefined;
      pushEntries(items, seen, text, {
        source: "claude",
        category: "memory",
        fileName,
        section: projectName ? `Claude Memory (${projectName})` : "Claude Memory",
        createdAt,
        splitBullets: false,
      });
    }
  }

  if (Array.isArray(obj.docs)) {
    for (const doc of obj.docs) {
      if (!isRecord(doc)) continue;
      const docName = asNonEmptyString(doc.filename) ?? asNonEmptyString(doc.title);
      const docContent = asNonEmptyString(doc.content);
      if (docContent) {
        pushEntries(items, seen, docContent, {
          source: "claude",
          fileName,
          section: docName ? `Claude Project Doc: ${docName}` : "Claude Project Doc",
          createdAt,
        });
      }
    }
  }
}

function extractClaudeData(
  data: unknown,
  fileName: string,
  items: ContextItem[],
  seen: Set<string>
) {
  if (Array.isArray(data)) {
    for (const item of data) {
      if (isRecord(item)) {
        extractClaudeFromObject(item, fileName, items, seen);
      }
    }
    return;
  }

  if (!isRecord(data)) {
    return;
  }

  extractClaudeFromObject(data, fileName, items, seen);

  for (const nestedKey of ["projects", "users", "conversations", "items"] as const) {
    if (Array.isArray(data[nestedKey])) {
      extractClaudeData(data[nestedKey], fileName, items, seen);
    }
  }
}

/**
 * Parses a Claude JSON export string into normalized ContextItems.
 */
export function parseClaudeJsonText(rawText: string, fileName: string): ArchiveParseResult {
  const parsed = safeParseJson(rawText);
  if (!parsed.ok) {
    return { bundle: null, error: `${fileName}: ${parsed.error}` };
  }

  const items: ContextItem[] = [];
  const seen = new Set<string>();
  const warnings: string[] = [];

  extractClaudeData(parsed.data, fileName, items, seen);

  if (items.length === 0) {
    warnings.push(
      `No Claude project instructions, preferences, or memories were found in ${fileName}.`
    );
  }

  return {
    bundle: {
      id: `bundle-claude-${fileName}`,
      fileName,
      source: "claude",
      items,
      warnings,
      parsedAt: new Date().toISOString(),
    },
  };
}

/**
 * Parses a Claude export `.json` or `.zip` archive entirely in the browser.
 */
export async function parseClaudeExport(file: File): Promise<ArchiveParseResult> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith(".json")) {
    const text = await file.text();
    const res = parseClaudeJsonText(text, file.name);
    if (res.bundle && res.bundle.items.length === 0 && !res.error) {
      return {
        bundle: res.bundle,
        error: `Could not find Claude project instructions or preferences inside ${file.name}.`,
      };
    }
    return res;
  }

  if (!lower.endsWith(".zip")) {
    return {
      bundle: null,
      error: `Unsupported Claude export format for "${file.name}". Please upload a .json or .zip file.`,
    };
  }

  try {
    const buffer = await file.arrayBuffer();
    if (buffer.byteLength === 0) {
      return { bundle: null, error: `${file.name} is empty.` };
    }

    const zip = await JSZip.loadAsync(buffer);
    const jsonEntries = Object.values(zip.files).filter(
      (entry) => !entry.dir && entry.name.toLowerCase().endsWith(".json")
    );

    if (jsonEntries.length === 0) {
      return {
        bundle: null,
        error: `${file.name} does not contain any Claude .json export files.`,
      };
    }

    const items: ContextItem[] = [];
    const seen = new Set<string>();
    const warnings: string[] = [];

    for (const entry of jsonEntries) {
      const text = await entry.async("string");
      const parsed = safeParseJson(text);
      if (!parsed.ok) {
        warnings.push(`${entry.name}: ${parsed.error}`);
        continue;
      }
      extractClaudeData(parsed.data, entry.name, items, seen);
    }

    if (items.length === 0) {
      warnings.push(
        `Archive ${file.name} was parsed, but no Claude project instructions or preferences were found.`
      );
    }

    return {
      bundle: {
        id: `bundle-claude-${file.name}`,
        fileName: file.name,
        source: "claude",
        items,
        warnings,
        parsedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to read zip archive";
    return {
      bundle: null,
      error: `Unable to open Claude archive "${file.name}": ${message}`,
    };
  }
}

import { PRIORITY_WEIGHT, TARGET_PROFILES } from "./presets";
import { estimateChars, estimateTokens } from "./tokens";
import type {
  ContextCategory,
  ContextItem,
  TargetBundle,
  TargetBundleSection,
  TargetPlatform,
} from "./types";

export interface FormatBundleOptions {
  cursorFormat?: "cursorrules" | "mdc";
}

const CATEGORY_HEADINGS: Record<ContextCategory, string> = {
  persona: "Role & Context",
  memory: "Saved Context & Memories",
  rule: "Rules & Preferences",
  workflow: "Workflows & Checklists",
};

const CATEGORY_ORDER: ContextCategory[] = ["persona", "memory", "rule", "workflow"];

function formatBulletLine(item: ContextItem, includeGlobs = false): string {
  const text = item.content.trim();
  const globTag =
    includeGlobs && item.metadata?.globs && item.metadata.globs.length > 0
      ? ` \`[${item.metadata.globs.join(", ")}]\``
      : "";

  // Preserve multi-line code blocks cleanly inside a bullet
  if (text.includes("\n")) {
    const indented = text
      .split("\n")
      .map((line, index) => (index === 0 ? `- ${line}${globTag}` : `  ${line}`))
      .join("\n");
    return indented;
  }

  return `- ${text}${globTag}`;
}

function buildSectionedMarkdown(
  selected: ContextItem[],
  headerComment: string | null,
  includeGlobs = false
): string {
  const lines: string[] = [];
  if (headerComment) {
    lines.push(headerComment, "");
  }

  for (const category of CATEGORY_ORDER) {
    const bucket = selected.filter((item) => item.category === category);
    if (bucket.length === 0) continue;
    lines.push(`## ${CATEGORY_HEADINGS[category]}`);
    for (const item of bucket) {
      lines.push(formatBulletLine(item, includeGlobs));
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

function computeOverBudgetIdsByTokensOrChars(
  orderedItems: ContextItem[],
  maxTokens: number,
  maxChars: number,
  overheadTokens = 0,
  overheadChars = 0
): string[] {
  const overIds: string[] = [];
  let runningTokens = overheadTokens;
  let runningChars = overheadChars;

  for (const item of orderedItems) {
    const formattedLine = formatBulletLine(item);
    runningTokens += estimateTokens(formattedLine);
    runningChars += formattedLine.length + 1;

    if (runningTokens > maxTokens || runningChars > maxChars) {
      overIds.push(item.id);
    }
  }

  return overIds;
}

function formatChatGptBundle(selected: ContextItem[]): TargetBundle {
  const profile = TARGET_PROFILES.chatgpt;
  const knowSpec = profile.sections?.[0];
  const respondSpec = profile.sections?.[1];
  const knowMaxChars = knowSpec?.maxChars ?? 1500;
  const respondMaxChars = respondSpec?.maxChars ?? 1500;

  const knowItems = selected.filter(
    (item) => item.category === "persona" || item.category === "memory"
  );
  const respondItems = selected.filter(
    (item) => item.category === "rule" || item.category === "workflow"
  );

  const buildFieldText = (items: ContextItem[], maxChars: number) => {
    const lines: string[] = [];
    const overIds: string[] = [];
    let runningChars = 0;

    for (const item of items) {
      const line = `- ${item.content.trim()}`;
      const addedLen = runningChars === 0 ? line.length : line.length + 1;
      runningChars += addedLen;
      if (runningChars > maxChars) {
        overIds.push(item.id);
      }
      lines.push(line);
    }

    return {
      text: lines.join("\n").trim(),
      overIds,
    };
  };

  const knowResult = buildFieldText(knowItems, knowMaxChars);
  const respondResult = buildFieldText(respondItems, respondMaxChars);

  const knowChars = estimateChars(knowResult.text);
  const respondChars = estimateChars(respondResult.text);
  const knowTokens = estimateTokens(knowResult.text);
  const respondTokens = estimateTokens(respondResult.text);

  const sections: TargetBundleSection[] = [
    {
      id: "know",
      label: knowSpec?.label ?? "What would you like ChatGPT to know about you?",
      content: knowResult.text,
      usedChars: knowChars,
      usedTokens: knowTokens,
      maxChars: knowMaxChars,
      maxTokens: knowSpec?.maxTokens,
      overBudget: knowChars > knowMaxChars,
    },
    {
      id: "respond",
      label: respondSpec?.label ?? "How would you like ChatGPT to respond?",
      content: respondResult.text,
      usedChars: respondChars,
      usedTokens: respondTokens,
      maxChars: respondMaxChars,
      maxTokens: respondSpec?.maxTokens,
      overBudget: respondChars > respondMaxChars,
    },
  ];

  const output = [
    `### ${sections[0].label}`,
    knowResult.text || "(No persona or memory items selected)",
    "",
    `### ${sections[1].label}`,
    respondResult.text || "(No rule or workflow items selected)",
  ].join("\n");

  const overBudgetItemIds = [...knowResult.overIds, ...respondResult.overIds];
  const usedChars = knowChars + respondChars;
  const usedTokens = knowTokens + respondTokens;

  return {
    target: "chatgpt",
    maxTokens: profile.maxTokens,
    usedTokens,
    maxChars: profile.maxChars,
    usedChars,
    overBudget: sections.some((s) => s.overBudget),
    overBudgetItemIds,
    output,
    sections,
  };
}

/**
 * Formats selected ContextItems into a paste-ready and downloadable TargetBundle
 * with accurate character/token counts and over-budget item tracking.
 */
export function formatTargetBundle(
  items: ContextItem[],
  target: TargetPlatform,
  options?: FormatBundleOptions
): TargetBundle {
  const selected = items.filter((item) => item.selected);

  if (target === "chatgpt") {
    return formatChatGptBundle(selected);
  }

  const profile = TARGET_PROFILES[target];

  if (target === "claude") {
    const header = "# CLAUDE.md\n\n> Migrated context and project instructions.";
    const output =
      selected.length > 0
        ? buildSectionedMarkdown(selected, header, false)
        : header;
    const usedChars = estimateChars(output);
    const usedTokens = estimateTokens(output);
    const ordered = CATEGORY_ORDER.flatMap((cat) =>
      selected.filter((i) => i.category === cat)
    );
    const overBudgetItemIds = computeOverBudgetIdsByTokensOrChars(
      ordered,
      profile.maxTokens,
      profile.maxChars,
      estimateTokens(header),
      header.length + 2
    );

    return {
      target,
      maxTokens: profile.maxTokens,
      usedTokens,
      maxChars: profile.maxChars,
      usedChars,
      overBudget: usedTokens > profile.maxTokens || usedChars > profile.maxChars,
      overBudgetItemIds,
      output,
    };
  }

  if (target === "cursor") {
    const cursorFormat = options?.cursorFormat ?? "cursorrules";
    const collectedGlobs = Array.from(
      new Set(selected.flatMap((i) => i.metadata?.globs ?? []))
    );
    const mdcHeader =
      cursorFormat === "mdc"
        ? [
            "---",
            "description: Migrated AI coding rules and project preferences",
            `globs: ${collectedGlobs.length > 0 ? collectedGlobs.join(", ") : "**/*"}`,
            "alwaysApply: true",
            "---",
          ].join("\n")
        : "# Cursor Project Rules";

    const output =
      selected.length > 0
        ? buildSectionedMarkdown(selected, mdcHeader, cursorFormat === "cursorrules")
        : mdcHeader;
    const usedChars = estimateChars(output);
    const usedTokens = estimateTokens(output);
    const ordered = CATEGORY_ORDER.flatMap((cat) =>
      selected.filter((i) => i.category === cat)
    );
    const overBudgetItemIds = computeOverBudgetIdsByTokensOrChars(
      ordered,
      profile.maxTokens,
      profile.maxChars,
      estimateTokens(mdcHeader),
      mdcHeader.length + 2
    );

    return {
      target,
      maxTokens: profile.maxTokens,
      usedTokens,
      maxChars: profile.maxChars,
      usedChars,
      overBudget: usedTokens > profile.maxTokens || usedChars > profile.maxChars,
      overBudgetItemIds,
      output,
    };
  }

  // Generic AGENTS.md
  const genericHeader = "# AGENTS.md\n\n> Portable AI assistant instructions.";
  const output =
    selected.length > 0
      ? buildSectionedMarkdown(selected, genericHeader, true)
      : genericHeader;
  const usedChars = estimateChars(output);
  const usedTokens = estimateTokens(output);
  const ordered = CATEGORY_ORDER.flatMap((cat) =>
    selected.filter((i) => i.category === cat)
  );
  const overBudgetItemIds = computeOverBudgetIdsByTokensOrChars(
    ordered,
    profile.maxTokens,
    profile.maxChars,
    estimateTokens(genericHeader),
    genericHeader.length + 2
  );

  return {
    target,
    maxTokens: profile.maxTokens,
    usedTokens,
    maxChars: profile.maxChars,
    usedChars,
    overBudget: usedTokens > profile.maxTokens || usedChars > profile.maxChars,
    overBudgetItemIds,
    output,
  };
}

/**
 * Trims lower-priority selected items until the generated bundle fits cleanly
 * within the target platform's character and token budget.
 */
export function trimToBudgetByPriority(
  items: ContextItem[],
  target: TargetPlatform,
  options?: FormatBundleOptions
): { items: ContextItem[]; trimmedCount: number } {
  const working = items.map((item) => ({ ...item }));
  let trimmedCount = 0;

  // Sort selected indices from lowest priority & bottom-most position upward
  const candidateOrder = working
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => item.selected)
    .sort((a, b) => {
      const weightDiff = PRIORITY_WEIGHT[a.item.priority] - PRIORITY_WEIGHT[b.item.priority];
      if (weightDiff !== 0) return weightDiff;
      return b.idx - a.idx;
    });

  let bundle = formatTargetBundle(working, target, options);
  if (!bundle.overBudget) {
    return { items: working, trimmedCount: 0 };
  }

  const overSet = new Set(bundle.overBudgetItemIds);
  // First pass: trim over-budget items sorted by lowest priority
  for (const { item, idx } of candidateOrder) {
    if (!bundle.overBudget) break;
    if (overSet.size > 0 && !overSet.has(item.id) && target === "chatgpt") {
      // For ChatGPT, only trim from sections that are actually over budget
      const sectionId =
        item.category === "persona" || item.category === "memory" ? "know" : "respond";
      const sectionOver = bundle.sections?.find((s) => s.id === sectionId)?.overBudget;
      if (!sectionOver) continue;
    }

    working[idx] = { ...working[idx], selected: false };
    trimmedCount += 1;
    bundle = formatTargetBundle(working, target, options);
  }

  // Fallback pass if any budget limit is still exceeded
  if (bundle.overBudget) {
    for (const { idx } of candidateOrder) {
      if (!bundle.overBudget) break;
      if (!working[idx].selected) continue;
      working[idx] = { ...working[idx], selected: false };
      trimmedCount += 1;
      bundle = formatTargetBundle(working, target, options);
    }
  }

  return { items: working, trimmedCount };
}

import { PRIORITY_WEIGHT } from "./presets";
import { estimateChars, estimateTokens } from "./tokens";
import type { ConflictGroup, ContextItem, SourcePlatform } from "./types";

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "but",
  "to",
  "of",
  "in",
  "on",
  "for",
  "with",
  "by",
  "is",
  "are",
  "be",
  "as",
  "at",
  "it",
  "this",
  "that",
  "when",
  "use",
  "using",
]);

/**
 * Normalizes rule text for deterministic duplicate comparison.
 */
export function normalizeRuleText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~>#]/g, " ")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeWords(normalized: string): string[] {
  if (!normalized) {
    return [];
  }
  const all = normalized.split(" ").filter(Boolean);
  const meaningful = all.filter((word) => !STOP_WORDS.has(word));
  return meaningful.length >= 2 ? meaningful : all;
}

function buildCharTrigrams(normalized: string): Set<string> {
  const padded = `  ${normalized}  `;
  const grams = new Set<string>();
  for (let i = 0; i <= padded.length - 3; i += 1) {
    grams.add(padded.slice(i, i + 3));
  }
  return grams;
}

function jaccardSetSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) {
    return 0;
  }
  let intersection = 0;
  for (const val of a) {
    if (b.has(val)) {
      intersection += 1;
    }
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Computes a blended similarity score in [0, 1] using word overlap,
 * containment ratio, and character 3-gram Jaccard similarity.
 */
export function computeTextSimilarity(textA: string, textB: string): number {
  const normA = normalizeRuleText(textA);
  const normB = normalizeRuleText(textB);
  if (!normA || !normB) {
    return 0;
  }
  if (normA === normB) {
    return 1;
  }

  const wordsA = new Set(tokenizeWords(normA));
  const wordsB = new Set(tokenizeWords(normB));
  const wordJaccard = jaccardSetSimilarity(wordsA, wordsB);

  let wordIntersection = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) {
      wordIntersection += 1;
    }
  }
  const minWords = Math.min(wordsA.size, wordsB.size);
  const containment = minWords >= 3 ? wordIntersection / minWords : 0;

  const trigramJaccard = jaccardSetSimilarity(
    buildCharTrigrams(normA),
    buildCharTrigrams(normB)
  );

  // Blend word semantics with character n-gram resilience for rephrased rules
  const score = Math.max(
    0.55 * wordJaccard + 0.45 * trigramJaccard,
    containment >= 0.72 ? 0.5 * containment + 0.5 * trigramJaccard : 0
  );

  return Math.min(0.99, Number(score.toFixed(2)));
}

function parseTimestamp(createdAt?: string): number {
  if (!createdAt) {
    return 0;
  }
  const ms = Date.parse(createdAt);
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Picks the canonical winning item according to priority or recency preference.
 */
export function pickPreferredItem(
  candidates: ContextItem[],
  preferMode: "priority" | "recent" = "priority"
): ContextItem {
  const sorted = [...candidates].sort((a, b) => {
    const priorityDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    const timeDiff =
      parseTimestamp(b.metadata?.createdAt) - parseTimestamp(a.metadata?.createdAt);

    if (preferMode === "recent") {
      if (timeDiff !== 0) return timeDiff;
      if (priorityDiff !== 0) return priorityDiff;
    } else {
      if (priorityDiff !== 0) return priorityDiff;
      if (timeDiff !== 0) return timeDiff;
    }

    return b.content.length - a.content.length;
  });

  return sorted[0];
}

function mergeProvenance(items: ContextItem[]): {
  mergedSources: SourcePlatform[];
  mergedFiles: string[];
} {
  const sources = new Set<SourcePlatform>();
  const files = new Set<string>();

  for (const item of items) {
    sources.add(item.source);
    item.metadata?.mergedSources?.forEach((s) => sources.add(s));
    if (item.metadata?.fileName) {
      files.add(item.metadata.fileName);
    }
    item.metadata?.mergedFiles?.forEach((f) => files.add(f));
  }

  return {
    mergedSources: Array.from(sources),
    mergedFiles: Array.from(files),
  };
}

/**
 * Automatically collapses exact duplicates across sources while preserving
 * full source and filename provenance on the surviving item.
 */
export function collapseExactDuplicates(items: ContextItem[]): {
  items: ContextItem[];
  collapsedCount: number;
} {
  const groups = new Map<string, ContextItem[]>();

  for (const item of items) {
    const key = normalizeRuleText(item.content);
    const existing = groups.get(key);
    if (existing) {
      existing.push(item);
    } else {
      groups.set(key, [item]);
    }
  }

  const result: ContextItem[] = [];
  let collapsedCount = 0;

  for (const group of groups.values()) {
    if (group.length === 1) {
      result.push(group[0]);
      continue;
    }

    collapsedCount += group.length - 1;
    const winner = pickPreferredItem(group, "priority");
    const { mergedSources, mergedFiles } = mergeProvenance(group);

    result.push({
      ...winner,
      selected: group.some((item) => item.selected),
      metadata: {
        ...winner.metadata,
        mergedSources,
        mergedFiles,
      },
    });
  }

  return { items: result, collapsedCount };
}

/**
 * Clusters near-duplicate items into reviewable ConflictGroups via connected components.
 */
export function detectConflictGroups(
  items: ContextItem[],
  threshold = 0.5,
  preferMode: "priority" | "recent" = "priority"
): ConflictGroup[] {
  const n = items.length;
  if (n < 2) {
    return [];
  }

  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) {
      parent[rb] = ra;
    }
  };

  const maxPairSim = new Map<string, number>();

  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const sim = computeTextSimilarity(items[i].content, items[j].content);
      if (sim >= threshold) {
        union(i, j);
        maxPairSim.set(`${i}:${j}`, sim);
      }
    }
  }

  const clusters = new Map<number, number[]>();
  for (let i = 0; i < n; i += 1) {
    const root = find(i);
    const list = clusters.get(root);
    if (list) {
      list.push(i);
    } else {
      clusters.set(root, [i]);
    }
  }

  const groups: ConflictGroup[] = [];
  let groupIdx = 0;

  for (const indices of clusters.values()) {
    if (indices.length < 2) {
      continue;
    }

    groupIdx += 1;
    const groupItems = indices.map((idx) => items[idx]);
    let bestSim = 0;
    for (let a = 0; a < indices.length; a += 1) {
      for (let b = a + 1; b < indices.length; b += 1) {
        const key =
          indices[a] < indices[b]
            ? `${indices[a]}:${indices[b]}`
            : `${indices[b]}:${indices[a]}`;
        const sim = maxPairSim.get(key) ?? threshold;
        if (sim > bestSim) {
          bestSim = sim;
        }
      }
    }

    const recommended = pickPreferredItem(groupItems, preferMode);
    const sourceNames = Array.from(new Set(groupItems.map((item) => item.source)));
    const pct = Math.round(bestSim * 100);
    const kind = bestSim === 1 ? "exact" : "near";

    groups.push({
      id: `conflict-${groupIdx}-${groupItems.map((i) => i.id).join("_").slice(0, 24)}`,
      kind,
      similarity: bestSim,
      itemIds: groupItems.map((item) => item.id),
      recommendedItemId: recommended.id,
      resolved: false,
      reason:
        kind === "exact"
          ? `Exact duplicate across ${sourceNames.join(", ")}`
          : `${pct}% phrasing overlap across ${sourceNames.join(", ")}`,
    });
  }

  return groups;
}

/**
 * Bulk-resolves all unresolved conflict groups by keeping the recommended item
 * (by priority or recency) and deselecting competing duplicates.
 */
export function autoDeduplicateItems(
  items: ContextItem[],
  groups: ConflictGroup[],
  preferMode: "priority" | "recent" = "priority"
): { items: ContextItem[]; groups: ConflictGroup[] } {
  const itemById = new Map(items.map((item) => [item.id, item]));
  const deselectedIds = new Set<string>();
  const mergedProvenanceByWinner = new Map<
    string,
    { mergedSources: SourcePlatform[]; mergedFiles: string[] }
  >();

  const nextGroups = groups.map((group) => {
    if (group.resolved) {
      return group;
    }
    const candidates = group.itemIds
      .map((id) => itemById.get(id))
      .filter((item): item is ContextItem => Boolean(item));
    if (candidates.length < 2) {
      return { ...group, resolved: true };
    }

    const winner = pickPreferredItem(candidates, preferMode);
    mergedProvenanceByWinner.set(winner.id, mergeProvenance(candidates));

    for (const candidate of candidates) {
      if (candidate.id !== winner.id) {
        deselectedIds.add(candidate.id);
      }
    }

    return {
      ...group,
      recommendedItemId: winner.id,
      resolved: true,
    };
  });

  const nextItems = items.map((item) => {
    const provenance = mergedProvenanceByWinner.get(item.id);
    if (provenance) {
      return {
        ...item,
        selected: true,
        metadata: {
          ...item.metadata,
          mergedSources: provenance.mergedSources,
          mergedFiles: provenance.mergedFiles,
        },
      };
    }
    if (deselectedIds.has(item.id)) {
      return { ...item, selected: false };
    }
    return item;
  });

  return { items: nextItems, groups: nextGroups };
}

export type ConflictResolutionAction =
  | { type: "keep"; itemId: string }
  | { type: "merge"; keepItemId: string; mergedContent: string }
  | { type: "dismiss" };

/**
 * Resolves a single conflict group by keeping one item, merging into custom phrasing,
 * or dismissing the conflict warning.
 */
export function resolveConflictGroup(
  items: ContextItem[],
  groups: ConflictGroup[],
  groupId: string,
  action: ConflictResolutionAction
): { items: ContextItem[]; groups: ConflictGroup[] } {
  const targetGroup = groups.find((g) => g.id === groupId);
  if (!targetGroup) {
    return { items, groups };
  }

  const groupItemSet = new Set(targetGroup.itemIds);
  const groupItems = items.filter((i) => groupItemSet.has(i.id));
  const provenance = mergeProvenance(groupItems);

  let nextItems = items;
  if (action.type === "keep") {
    nextItems = items.map((item) => {
      if (!groupItemSet.has(item.id)) return item;
      if (item.id === action.itemId) {
        return {
          ...item,
          selected: true,
          metadata: {
            ...item.metadata,
            mergedSources: provenance.mergedSources,
            mergedFiles: provenance.mergedFiles,
          },
        };
      }
      return { ...item, selected: false };
    });
  } else if (action.type === "merge") {
    const cleaned = action.mergedContent.trim();
    nextItems = items.map((item) => {
      if (!groupItemSet.has(item.id)) return item;
      if (item.id === action.keepItemId) {
        const finalContent = cleaned || item.content;
        return {
          ...item,
          content: finalContent,
          estimatedTokens: estimateTokens(finalContent),
          estimatedChars: estimateChars(finalContent),
          selected: true,
          metadata: {
            ...item.metadata,
            mergedSources: provenance.mergedSources,
            mergedFiles: provenance.mergedFiles,
          },
        };
      }
      return { ...item, selected: false };
    });
  }

  const nextGroups = groups.map((group) =>
    group.id === groupId ? { ...group, resolved: true } : group
  );

  return { items: nextItems, groups: nextGroups };
}

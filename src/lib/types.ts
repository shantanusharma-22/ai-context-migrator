export type SourcePlatform = "chatgpt" | "claude" | "cursor" | "markdown";
export type TargetPlatform = "chatgpt" | "claude" | "cursor" | "generic";
export type ContextCategory = "persona" | "memory" | "rule" | "workflow";
export type PriorityLevel = "high" | "medium" | "low";

export interface ContextItemMetadata {
  fileName?: string;
  section?: string;
  globs?: string[];
  description?: string;
  alwaysApply?: boolean;
  createdAt?: string;
  tags?: string[];
  mergedSources?: SourcePlatform[];
  mergedFiles?: string[];
}

export interface ContextItem {
  id: string;
  source: SourcePlatform;
  category: ContextCategory;
  content: string;
  estimatedTokens: number;
  estimatedChars: number;
  priority: PriorityLevel;
  selected: boolean;
  title?: string;
  metadata?: ContextItemMetadata;
}

export interface SourceBundle {
  id: string;
  fileName: string;
  source: SourcePlatform;
  items: ContextItem[];
  warnings: string[];
  parsedAt: string;
}

export interface TargetSectionSpec {
  id: string;
  label: string;
  description?: string;
  maxChars?: number;
  maxTokens?: number;
}

export interface TargetProfile {
  id: TargetPlatform;
  label: string;
  subtitle: string;
  description: string;
  defaultFilename: string;
  fileExtension: string;
  budgetUnit: "chars" | "tokens";
  maxChars: number;
  maxTokens: number;
  sections?: TargetSectionSpec[];
}

export interface ConflictGroup {
  id: string;
  kind: "exact" | "near";
  similarity: number;
  itemIds: string[];
  recommendedItemId: string;
  resolved: boolean;
  reason: string;
}

export interface TargetBundleSection {
  id: string;
  label: string;
  content: string;
  usedChars: number;
  usedTokens: number;
  maxChars?: number;
  maxTokens?: number;
  overBudget: boolean;
}

export interface TargetBundle {
  target: TargetPlatform;
  maxTokens: number;
  usedTokens: number;
  maxChars: number;
  usedChars: number;
  overBudget: boolean;
  overBudgetItemIds: string[];
  output: string;
  sections?: TargetBundleSection[];
}

export type SourcePlatform = "chatgpt" | "claude" | "cursor" | "markdown";
export type TargetPlatform = "chatgpt" | "claude" | "cursor" | "generic";

export interface ContextItem {
  id: string;
  source: SourcePlatform;
  category: "persona" | "memory" | "rule" | "workflow";
  content: string;
  estimatedTokens: number;
  selected: boolean;
}

export interface TargetBundle {
  target: TargetPlatform;
  maxTokens: number;
  usedTokens: number;
  output: string;
}

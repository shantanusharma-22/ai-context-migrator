import type { PriorityLevel, TargetPlatform, TargetProfile } from "./types";

export const PRIORITY_WEIGHT: Record<PriorityLevel, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export const TARGET_PROFILES: Record<TargetPlatform, TargetProfile> = {
  chatgpt: {
    id: "chatgpt",
    label: "ChatGPT Custom Instructions",
    subtitle: "Two 1,500-char fields",
    description:
      "Splits persona & memory into 'What would you like ChatGPT to know?' and style/rules into 'How would you like ChatGPT to respond?'.",
    defaultFilename: "chatgpt-custom-instructions.txt",
    fileExtension: ".txt",
    budgetUnit: "chars",
    maxChars: 3000,
    maxTokens: 750,
    sections: [
      {
        id: "know",
        label: "What would you like ChatGPT to know about you?",
        description: "Persona, background, stack, and saved memories",
        maxChars: 1500,
        maxTokens: 375,
      },
      {
        id: "respond",
        label: "How would you like ChatGPT to respond?",
        description: "Coding rules, formatting preferences, and workflows",
        maxChars: 1500,
        maxTokens: 375,
      },
    ],
  },
  claude: {
    id: "claude",
    label: "Claude Projects / CLAUDE.md",
    subtitle: "Structured Markdown instructions",
    description:
      "Formats context into clean Markdown sections ideal for Claude Project custom instructions or a repository CLAUDE.md file.",
    defaultFilename: "CLAUDE.md",
    fileExtension: ".md",
    budgetUnit: "tokens",
    maxChars: 16000,
    maxTokens: 4000,
  },
  cursor: {
    id: "cursor",
    label: "Cursor Rules (.cursorrules / .mdc)",
    subtitle: "Rule-focused coding constraints",
    description:
      "Generates concise engineering rules and optional .mdc frontmatter suitable for Cursor project rules.",
    defaultFilename: ".cursorrules",
    fileExtension: ".mdc",
    budgetUnit: "tokens",
    maxChars: 10000,
    maxTokens: 2500,
  },
  generic: {
    id: "generic",
    label: "Universal AGENTS.md",
    subtitle: "Portable cross-agent Markdown",
    description:
      "Exports a vendor-neutral AGENTS.md specification preserving all categories and metadata.",
    defaultFilename: "AGENTS.md",
    fileExtension: ".md",
    budgetUnit: "tokens",
    maxChars: 24000,
    maxTokens: 6000,
  },
};

export const TARGET_PROFILE_LIST: TargetProfile[] = [
  TARGET_PROFILES.chatgpt,
  TARGET_PROFILES.claude,
  TARGET_PROFILES.cursor,
  TARGET_PROFILES.generic,
];

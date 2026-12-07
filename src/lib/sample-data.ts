import { parseChatGptJsonText, parseClaudeJsonText } from "./parsers/archives";
import { parseMarkdownRules } from "./parsers/markdown";
import type { SourceBundle } from "./types";

const SAMPLE_CHATGPT_USER_JSON = JSON.stringify({
  about_user_message: [
    "I am a Staff Full-Stack Engineer building TypeScript, Next.js App Router, and PostgreSQL web apps.",
    "I work in Asia/Calcutta (UTC+05:30) and prefer metric units and INR/USD comparisons when discussing pricing.",
    "Current main project: AI Context Migrator — a 100% client-side migration workbench.",
  ].join("\n"),
  about_model_message: [
    "Always write strict TypeScript with explicit return types on exported functions and avoid any.",
    "Keep explanations concise: lead with the answer or working code, then explain trade-offs briefly.",
    "Never invent APIs, file paths, or library versions; verify before citing.",
  ].join("\n"),
  created_at: "2026-11-28T09:15:00Z",
});

const SAMPLE_CHATGPT_MEMORIES_JSON = JSON.stringify({
  memories: [
    {
      content: "Prefers Tailwind CSS utility classes over custom CSS stylesheets.",
      created_at: "2026-11-30T14:20:00Z",
    },
    {
      content: "Runs Node.js 22 LTS on Windows 11 with PowerShell and pnpm or npm.",
      created_at: "2026-12-01T11:00:00Z",
    },
    {
      content: "Prefers Vitest or Playwright for verifying core library logic and user flows.",
      created_at: "2026-12-02T08:45:00Z",
    },
  ],
});

const SAMPLE_CLAUDE_PROJECT_JSON = JSON.stringify({
  projects: [
    {
      name: "Core Engineering Standards",
      created_at: "2026-12-04T16:30:00Z",
      prompt_template: [
        "- Always use strict TypeScript and avoid `any` in exported APIs.",
        "- Lead with the direct answer or code diff, followed by concise trade-off notes.",
        "- Before claiming a build passes, run typecheck, lint, and production build checks.",
        "- Keep functions modular and extract shared helpers instead of duplicating logic.",
      ].join("\n"),
    },
  ],
});

const SAMPLE_CURSOR_MDC = `---
description: Frontend & Next.js TypeScript conventions
globs: src/**/*.ts, src/**/*.tsx
alwaysApply: true
---
# Coding Standards
- Always write strict TypeScript with explicit return types on exported functions and avoid any.
- Use Tailwind CSS utility classes for styling rather than writing separate CSS files.
- Keep components accessible with semantic HTML, labels, and keyboard navigation.

# Workflow
- Commit changes in small, logical increments after verifying TypeScript compilation.
- Run \`npm run build\` and \`npm run lint\` before marking any issue complete.
`;

/**
 * Generates realistic multi-source sample bundles (ChatGPT, Claude, and Cursor .mdc)
 * including exact and near-duplicates to demonstrate end-to-end migration.
 */
export function buildSampleSourceBundles(): SourceBundle[] {
  const bundles: SourceBundle[] = [];

  const gptUser = parseChatGptJsonText(SAMPLE_CHATGPT_USER_JSON, "chatgpt-user.json");
  if (gptUser.bundle) bundles.push(gptUser.bundle);

  const gptMem = parseChatGptJsonText(SAMPLE_CHATGPT_MEMORIES_JSON, "chatgpt-memories.json");
  if (gptMem.bundle) bundles.push(gptMem.bundle);

  const claudeProj = parseClaudeJsonText(SAMPLE_CLAUDE_PROJECT_JSON, "claude-projects.json");
  if (claudeProj.bundle) bundles.push(claudeProj.bundle);

  const cursorMdc = parseMarkdownRules(SAMPLE_CURSOR_MDC, "frontend.mdc", {
    source: "cursor",
  });
  bundles.push(cursorMdc);

  return bundles;
}

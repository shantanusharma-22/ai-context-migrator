# AI Context Migrator

AI Context Migrator is a client-side web application that helps power users switching between AI assistants (such as ChatGPT, Claude, and Cursor) move everything they have taught one assistant into another without hours of manual copy-pasting. It parses exported archives and Markdown rule files directly in the browser, deduplicates overlapping preferences, and generates clean, token-budgeted instruction bundles ready to paste into your target AI.

## Source & Inspiration

- Original problem discussion: [X post by @ljamest92](https://x.com/ljamest92/status/2129775856885067988)

## Local Setup

```bash
git clone https://github.com/shantanusharma-22/ai-context-migrator.git
cd ai-context-migrator
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## MVP Scope

### In Scope
- Client-side parsing of ChatGPT export archives, Claude export JSONs, and Markdown rule files (`CLAUDE.md`, `.cursorrules`, `.mdc`, `AGENTS.md`).
- Normalization into canonical context items (`persona`, `memory`, `rule`, `workflow`).
- Exact and near-duplicate detection with interactive merge/keep toggles.
- Token/character budget estimation and one-click formatted export bundles for ChatGPT, Claude, and Cursor.

### Out of Scope (Post-MVP)
- Server-side storage, user accounts, or cloud sync.
- Direct OAuth API integrations with ChatGPT, Claude, or Cursor accounts.
- LLM-powered semantic rewriting (MVP stays deterministic and 100% local).
- Full conversation history migration beyond extracted memories, instructions, and rules.

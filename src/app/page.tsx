import { ArrowRightLeft, FileCode2, ShieldCheck } from "lucide-react";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16">
      <div className="mb-10 space-y-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs font-medium text-sky-400">
          <ShieldCheck className="h-3.5 w-3.5" />
          100% Client-Side Processing
        </span>
        <h1 className="text-4xl font-semibold tracking-tight text-white">
          AI Context Migrator
        </h1>
        <p className="max-w-2xl text-base text-slate-400">
          Parse ChatGPT/Claude exports and Markdown rule files, deduplicate
          overlapping preferences, and generate token-budgeted instruction
          bundles ready to paste into your next AI assistant.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-white">
            <FileCode2 className="h-4 w-4 text-sky-400" />
            1. Drop Exports &amp; Rules
          </div>
          <p className="text-sm text-slate-400">
            Supports ChatGPT &amp; Claude export archives plus{" "}
            <code className="text-slate-200">CLAUDE.md</code>,{" "}
            <code className="text-slate-200">.cursorrules</code>, and Markdown
            instruction files.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-white">
            <ArrowRightLeft className="h-4 w-4 text-emerald-400" />
            2. Export Token-Budgeted Bundles
          </div>
          <p className="text-sm text-slate-400">
            Deduplicate overlapping rules and export clean bundles formatted for
            ChatGPT Custom Instructions, Claude Projects, or Cursor Rules.
          </p>
        </div>
      </section>
    </main>
  );
}

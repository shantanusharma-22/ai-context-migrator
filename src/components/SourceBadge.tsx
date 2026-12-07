import type { ContextCategory, PriorityLevel, SourcePlatform } from "@/lib/types";

const SOURCE_STYLES: Record<SourcePlatform, { label: string; className: string }> = {
  chatgpt: {
    label: "ChatGPT",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  },
  claude: {
    label: "Claude",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  },
  cursor: {
    label: "Cursor",
    className: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  },
  markdown: {
    label: "Markdown",
    className: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  },
};

const CATEGORY_STYLES: Record<ContextCategory, { label: string; className: string }> = {
  persona: {
    label: "Persona",
    className: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
  },
  memory: {
    label: "Memory",
    className: "border-teal-500/30 bg-teal-500/10 text-teal-300",
  },
  rule: {
    label: "Rule",
    className: "border-slate-600 bg-slate-800 text-slate-200",
  },
  workflow: {
    label: "Workflow",
    className: "border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-300",
  },
};

const PRIORITY_STYLES: Record<PriorityLevel, { label: string; className: string }> = {
  high: {
    label: "High",
    className: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  },
  medium: {
    label: "Medium",
    className: "border-slate-700 bg-slate-800/80 text-slate-300",
  },
  low: {
    label: "Low",
    className: "border-slate-800 bg-slate-900 text-slate-400",
  },
};

export function SourceBadge({ source }: { source: SourcePlatform }) {
  const style = SOURCE_STYLES[source];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${style.className}`}
    >
      {style.label}
    </span>
  );
}

export function CategoryBadge({ category }: { category: ContextCategory }) {
  const style = CATEGORY_STYLES[category];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${style.className}`}
    >
      {style.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  const style = PRIORITY_STYLES[priority];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${style.className}`}
    >
      {style.label}
    </span>
  );
}

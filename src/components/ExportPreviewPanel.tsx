"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Scissors,
} from "lucide-react";
import { TARGET_PROFILE_LIST, TARGET_PROFILES } from "@/lib/presets";
import type { TargetBundle, TargetPlatform } from "@/lib/types";

interface ExportPreviewPanelProps {
  target: TargetPlatform;
  cursorFormat: "cursorrules" | "mdc";
  bundle: TargetBundle;
  onTargetChange: (target: TargetPlatform) => void;
  onCursorFormatChange: (fmt: "cursorrules" | "mdc") => void;
  onTrimToBudget: () => void;
}

export function ExportPreviewPanel({
  target,
  cursorFormat,
  bundle,
  onTargetChange,
  onCursorFormatChange,
  onTrimToBudget,
}: ExportPreviewPanelProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const profile = TARGET_PROFILES[target];

  const isCharPrimary = profile.budgetUnit === "chars";
  const primaryUsed = isCharPrimary ? bundle.usedChars : bundle.usedTokens;
  const primaryMax = isCharPrimary ? bundle.maxChars : bundle.maxTokens;
  const pct = Math.min(100, Math.round((primaryUsed / primaryMax) * 100));

  const barColor = bundle.overBudget
    ? "bg-rose-500"
    : pct >= 85
      ? "bg-amber-400"
      : "bg-emerald-400";

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    }
  };

  const downloadFile = () => {
    const filename =
      target === "cursor" && cursorFormat === "mdc"
        ? "migrated-rules.mdc"
        : profile.defaultFilename;
    const blob = new Blob([bundle.output], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-labelledby="export-heading"
      className="rounded-xl border border-slate-800 bg-slate-900/70 p-5"
    >
      <div className="mb-4">
        <h2 id="export-heading" className="text-base font-semibold text-white">
          3. Target Platform &amp; Export Bundle
        </h2>
        <p className="text-xs text-slate-400">{profile.description}</p>
      </div>

      <div
        role="radiogroup"
        aria-label="Target AI platform"
        className="mb-4 grid grid-cols-2 gap-2"
      >
        {TARGET_PROFILE_LIST.map((option) => {
          const active = option.id === target;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onTargetChange(option.id)}
              className={`rounded-lg border p-2.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${
                active
                  ? "border-sky-500/60 bg-sky-500/15 text-white"
                  : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700 hover:bg-slate-950"
              }`}
            >
              <div className="text-xs font-semibold">{option.label}</div>
              <div className="mt-0.5 text-[11px] text-slate-400">{option.subtitle}</div>
            </button>
          );
        })}
      </div>

      {target === "cursor" && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs">
          <span className="text-slate-400">Cursor output format:</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => onCursorFormatChange("cursorrules")}
              className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                cursorFormat === "cursorrules"
                  ? "bg-sky-500/20 text-sky-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              .cursorrules
            </button>
            <button
              type="button"
              onClick={() => onCursorFormatChange("mdc")}
              className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                cursorFormat === "mdc"
                  ? "bg-sky-500/20 text-sky-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              .mdc (frontmatter)
            </button>
          </div>
        </div>
      )}

      {/* Live Token & Character Budget Meter */}
      <div className="mb-4 rounded-lg border border-slate-800 bg-slate-950 p-3.5">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-slate-300">
            {isCharPrimary ? "Character Budget" : "Token Budget"}
          </span>
          <span
            className={`font-mono font-semibold ${
              bundle.overBudget ? "text-rose-400" : "text-slate-200"
            }`}
          >
            {primaryUsed.toLocaleString()} / {primaryMax.toLocaleString()}{" "}
            {isCharPrimary ? "chars" : "tokens"}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full transition-all duration-200 ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
          <span>
            {bundle.usedTokens.toLocaleString()} tokens ·{" "}
            {bundle.usedChars.toLocaleString()} chars
          </span>
          <span>{pct}% used</span>
        </div>
      </div>

      {bundle.overBudget && (
        <div
          role="alert"
          className="mb-4 flex flex-col gap-2.5 rounded-lg border border-rose-500/50 bg-rose-500/10 p-3 text-xs text-rose-200"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <strong>Budget exceeded:</strong>{" "}
              {bundle.overBudgetItemIds.length > 0
                ? `${bundle.overBudgetItemIds.length} highlighted item${
                    bundle.overBudgetItemIds.length === 1 ? "" : "s"
                  } push this bundle over ${profile.label}'s limit.`
                : `Output exceeds ${profile.label}'s limit.`}
            </div>
          </div>
          <button
            type="button"
            onClick={onTrimToBudget}
            className="inline-flex items-center justify-center gap-1.5 self-start rounded-md bg-rose-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-rose-300"
          >
            <Scissors className="h-3.5 w-3.5" />
            Trim Low-Priority Items to Fit
          </button>
        </div>
      )}

      {/* Preview area */}
      {target === "chatgpt" && bundle.sections ? (
        <div className="space-y-3">
          {bundle.sections.map((section) => (
            <div
              key={section.id}
              className={`rounded-lg border p-3 ${
                section.overBudget
                  ? "border-rose-500/50 bg-rose-500/5"
                  : "border-slate-800 bg-slate-950"
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-200">
                  {section.label}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-[11px] ${
                      section.overBudget ? "text-rose-400" : "text-slate-400"
                    }`}
                  >
                    {section.usedChars} / {section.maxChars} ch
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(section.id, section.content)}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-slate-800"
                  >
                    {copiedKey === section.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
              <pre className="max-h-44 overflow-auto whitespace-pre-wrap rounded bg-slate-900/70 p-2.5 font-mono text-[11px] leading-relaxed text-slate-300">
                {section.content || "(No matching items selected for this field)"}
              </pre>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono">
              {target === "cursor" && cursorFormat === "mdc"
                ? "migrated-rules.mdc"
                : profile.defaultFilename}
            </span>
            <span>Paste-ready preview</span>
          </div>
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded bg-slate-900/60 p-3 font-mono text-xs leading-relaxed text-slate-200">
            {bundle.output}
          </pre>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => copyText("all", bundle.output)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-300"
        >
          {copiedKey === "all" ? (
            <>
              <Check className="h-4 w-4" />
              Copied Bundle
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              Copy Full Bundle
            </>
          )}
        </button>
        <button
          type="button"
          onClick={downloadFile}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 transition hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <Download className="h-4 w-4" />
          Download
        </button>
      </div>
    </section>
  );
}

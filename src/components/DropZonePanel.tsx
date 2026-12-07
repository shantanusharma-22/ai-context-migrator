"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  ClipboardPaste,
  FileUp,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { UploadSourceHint } from "@/lib/parsers";
import type { SourceBundle } from "@/lib/types";
import { SourceBadge } from "./SourceBadge";

interface DropZonePanelProps {
  bundles: SourceBundle[];
  errors: string[];
  isParsing: boolean;
  onFilesSelected: (files: File[], hint: UploadSourceHint) => Promise<void>;
  onPasteText: (rawText: string, fileName: string) => void;
  onLoadSample: () => void;
  onClearAll: () => void;
  onRemoveBundle: (bundleId: string) => void;
}

export function DropZonePanel({
  bundles,
  errors,
  isParsing,
  onFilesSelected,
  onPasteText,
  onLoadSample,
  onClearAll,
  onRemoveBundle,
}: DropZonePanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [sourceHint, setSourceHint] = useState<UploadSourceHint>("auto");
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteName, setPasteName] = useState("CLAUDE.md");
  const [pasteText, setPasteText] = useState("");

  const handleFileList = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    await onFilesSelected(Array.from(fileList), sourceHint);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    await handleFileList(e.dataTransfer.files);
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteText.trim()) return;
    onPasteText(pasteText, pasteName.trim() || "pasted-rules.md");
    setPasteText("");
    setShowPasteBox(false);
  };

  return (
    <section
      aria-labelledby="upload-heading"
      className="rounded-xl border border-slate-800 bg-slate-900/70 p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="upload-heading" className="text-base font-semibold text-white">
            1. Upload Exports &amp; Rule Files
          </h2>
          <p className="text-xs text-slate-400">
            Drop ChatGPT/Claude `.zip`/`.json` archives or `.cursorrules`, `.mdc`,{" "}
            <code>CLAUDE.md</code>, <code>AGENTS.md</code>. Files never leave your browser.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-300 transition hover:bg-sky-500/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Load Sample Data
          </button>
          <button
            type="button"
            onClick={() => setShowPasteBox((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            Paste Text
          </button>
          {bundles.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:border-rose-500/40 hover:text-rose-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <label htmlFor="source-hint-select" className="text-slate-400">
          Parser mode:
        </label>
        <select
          id="source-hint-select"
          value={sourceHint}
          onChange={(e) => setSourceHint(e.target.value as UploadSourceHint)}
          className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
        >
          <option value="auto">Auto-detect by file</option>
          <option value="chatgpt">ChatGPT Export (.zip / .json)</option>
          <option value="claude">Claude Export (.zip / .json / .md)</option>
          <option value="markdown">Markdown / Cursor Rules</option>
        </select>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-label="Upload AI export archives or Markdown rule files"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${
          isDragging
            ? "border-sky-400 bg-sky-500/10"
            : "border-slate-700 bg-slate-950/60 hover:border-slate-600 hover:bg-slate-950"
        }`}
      >
        <FileUp className="mb-2 h-6 w-6 text-sky-400" />
        <p className="text-sm font-medium text-slate-200">
          {isParsing
            ? "Parsing files locally in your browser..."
            : "Drag & drop files here, or click to browse"}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Supports <code>.zip</code>, <code>.json</code>, <code>.cursorrules</code>,{" "}
          <code>.mdc</code>, <code>CLAUDE.md</code>, <code>AGENTS.md</code>, <code>.md</code>
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".zip,.json,.md,.mdc,.cursorrules,.txt"
          onChange={(e) => handleFileList(e.target.files)}
          className="sr-only"
          aria-hidden="true"
          tabIndex={-1}
        />
      </div>

      {showPasteBox && (
        <form
          onSubmit={handlePasteSubmit}
          className="mt-4 space-y-3 rounded-lg border border-slate-800 bg-slate-950/80 p-4"
        >
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="paste-filename" className="text-xs font-medium text-slate-300">
              Source filename
            </label>
            <input
              id="paste-filename"
              type="text"
              value={pasteName}
              onChange={(e) => setPasteName(e.target.value)}
              placeholder="CLAUDE.md or .cursorrules"
              className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <label htmlFor="paste-content" className="sr-only">
            Paste rules or instructions
          </label>
          <textarea
            id="paste-content"
            rows={5}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Paste custom instructions, CLAUDE.md, or .cursorrules content..."
            className="w-full rounded-lg border border-slate-700 bg-slate-900 p-3 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPasteBox(false)}
              className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-sky-500 px-3 py-1.5 text-xs font-medium text-slate-950 hover:bg-sky-400"
            >
              Parse Pasted Rules
            </button>
          </div>
        </form>
      )}

      {errors.length > 0 && (
        <div
          role="alert"
          className="mt-4 space-y-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
        >
          {errors.map((err, idx) => (
            <div key={`${err}-${idx}`} className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
              <span>{err}</span>
            </div>
          ))}
        </div>
      )}

      {bundles.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="text-xs font-medium text-slate-400">
            Loaded sources ({bundles.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {bundles.map((bundle) => (
              <div
                key={bundle.id}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs"
              >
                <SourceBadge source={bundle.source} />
                <span className="max-w-[180px] truncate font-mono text-slate-200">
                  {bundle.fileName}
                </span>
                <span className="text-slate-400">({bundle.items.length})</span>
                <button
                  type="button"
                  onClick={() => onRemoveBundle(bundle.id)}
                  aria-label={`Remove ${bundle.fileName}`}
                  className="rounded p-0.5 text-slate-500 transition hover:bg-slate-800 hover:text-rose-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

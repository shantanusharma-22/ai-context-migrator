"use client";

import { useMemo, useState } from "react";
import { ArrowRightLeft, ShieldCheck } from "lucide-react";
import { ConflictResolverPanel } from "@/components/ConflictResolverPanel";
import { ContextItemsPanel } from "@/components/ContextItemsPanel";
import { DropZonePanel } from "@/components/DropZonePanel";
import { ExportPreviewPanel } from "@/components/ExportPreviewPanel";
import {
  autoDeduplicateItems,
  collapseExactDuplicates,
  detectConflictGroups,
  resolveConflictGroup,
  type ConflictResolutionAction,
} from "@/lib/dedupe";
import { formatTargetBundle, trimToBudgetByPriority } from "@/lib/exporters";
import {
  buildContextItem,
  parseMarkdownRules,
  parseUploadedFiles,
  type UploadSourceHint,
} from "@/lib/parsers";
import { buildSampleSourceBundles } from "@/lib/sample-data";
import { estimateChars, estimateTokens } from "@/lib/tokens";
import type {
  ConflictGroup,
  ContextCategory,
  ContextItem,
  PriorityLevel,
  SourceBundle,
  TargetPlatform,
} from "@/lib/types";

function recomputeDedupeState(
  bundles: SourceBundle[],
  preferMode: "priority" | "recent"
): {
  items: ContextItem[];
  groups: ConflictGroup[];
  exactCollapsedCount: number;
} {
  const rawItems = bundles.flatMap((bundle) => bundle.items);
  const { items: collapsed, collapsedCount } = collapseExactDuplicates(rawItems);
  const groups = detectConflictGroups(collapsed, 0.5, preferMode);
  return {
    items: collapsed,
    groups,
    exactCollapsedCount: collapsedCount,
  };
}

export default function HomePage() {
  const [bundles, setBundles] = useState<SourceBundle[]>([]);
  const [items, setItems] = useState<ContextItem[]>([]);
  const [conflictGroups, setConflictGroups] = useState<ConflictGroup[]>([]);
  const [exactCollapsedCount, setExactCollapsedCount] = useState(0);
  const [preferMode, setPreferMode] = useState<"priority" | "recent">("priority");
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [isParsing, setIsParsing] = useState(false);

  const [target, setTarget] = useState<TargetPlatform>("claude");
  const [cursorFormat, setCursorFormat] = useState<"cursorrules" | "mdc">("cursorrules");

  const applyBundles = (nextBundles: SourceBundle[], mode = preferMode) => {
    const state = recomputeDedupeState(nextBundles, mode);
    setBundles(nextBundles);
    setItems(state.items);
    setConflictGroups(state.groups);
    setExactCollapsedCount(state.exactCollapsedCount);
  };

  const handleFilesSelected = async (files: File[], hint: UploadSourceHint) => {
    setIsParsing(true);
    setParseErrors([]);
    try {
      const outcome = await parseUploadedFiles(files, hint);
      if (outcome.errors.length > 0) {
        setParseErrors(outcome.errors);
      }
      if (outcome.bundles.length > 0) {
        const mergedBundles = [...bundles, ...outcome.bundles];
        applyBundles(mergedBundles);
      }
    } finally {
      setIsParsing(false);
    }
  };

  const handlePasteText = (rawText: string, fileName: string) => {
    setParseErrors([]);
    const parsedBundle = parseMarkdownRules(rawText, fileName);
    if (parsedBundle.items.length === 0) {
      setParseErrors([`No rules or instructions could be extracted from "${fileName}".`]);
      return;
    }
    applyBundles([...bundles, parsedBundle]);
  };

  const handleLoadSample = () => {
    setParseErrors([]);
    const sampleBundles = buildSampleSourceBundles();
    applyBundles(sampleBundles);
  };

  const handleClearAll = () => {
    setBundles([]);
    setItems([]);
    setConflictGroups([]);
    setExactCollapsedCount(0);
    setParseErrors([]);
  };

  const handleRemoveBundle = (bundleId: string) => {
    const remaining = bundles.filter((b) => b.id !== bundleId);
    applyBundles(remaining);
  };

  const handlePreferModeChange = (mode: "priority" | "recent") => {
    setPreferMode(mode);
    setConflictGroups((prevGroups) => {
      const fresh = detectConflictGroups(items, 0.5, mode);
      const resolvedIds = new Set(prevGroups.filter((g) => g.resolved).map((g) => g.id));
      return fresh.map((g) =>
        resolvedIds.has(g.id) ? { ...g, resolved: true } : g
      );
    });
  };

  const handleAutoDeduplicate = () => {
    const resolved = autoDeduplicateItems(items, conflictGroups, preferMode);
    setItems(resolved.items);
    setConflictGroups(resolved.groups);
  };

  const handleResolveGroup = (groupId: string, action: ConflictResolutionAction) => {
    const resolved = resolveConflictGroup(items, conflictGroups, groupId, action);
    setItems(resolved.items);
    setConflictGroups(resolved.groups);
  };

  const handleToggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item
      )
    );
  };

  const handleSelectAll = (selected: boolean) => {
    setItems((prev) => prev.map((item) => ({ ...item, selected })));
  };

  const handleUpdateItemContent = (id: string, content: string) => {
    const cleaned = content.replace(/\r\n/g, "\n").trim();
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              content: cleaned,
              estimatedTokens: estimateTokens(cleaned),
              estimatedChars: estimateChars(cleaned),
            }
          : item
      )
    );
  };

  const handleUpdateItemCategory = (id: string, category: ContextCategory) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, category } : item))
    );
  };

  const handleUpdateItemPriority = (id: string, priority: PriorityLevel) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, priority } : item))
    );
  };

  const handleMoveItem = (id: string, direction: "up" | "down") => {
    setItems((prev) => {
      const idx = prev.findIndex((item) => item.id === id);
      if (idx === -1) return prev;
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[swapIdx];
      next[swapIdx] = temp;
      return next;
    });
  };

  const handleDeleteItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setConflictGroups((prev) =>
      prev
        .map((group) => ({
          ...group,
          itemIds: group.itemIds.filter((itemId) => itemId !== id),
        }))
        .filter((group) => group.itemIds.length >= 2)
    );
  };

  const handleAddCustomItem = (
    content: string,
    category: ContextCategory,
    priority: PriorityLevel
  ) => {
    const customItem = buildContextItem({
      source: "markdown",
      category,
      content,
      priority,
      metadata: {
        fileName: "manual-entry",
        section: "Custom Entry",
      },
    });
    setItems((prev) => [customItem, ...prev]);
  };

  const targetBundle = useMemo(
    () => formatTargetBundle(items, target, { cursorFormat }),
    [items, target, cursorFormat]
  );

  const handleTrimToBudget = () => {
    const { items: trimmed } = trimToBudgetByPriority(items, target, { cursorFormat });
    setItems(trimmed);
  };

  const unresolvedCount = conflictGroups.filter((g) => !g.resolved).length;
  const activeStep =
    items.length === 0 ? 1 : unresolvedCount > 0 ? 2 : 3;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-col gap-4 border-b border-slate-800/80 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            100% Client-Side · Zero Network Egress
          </span>
          <h1 className="flex items-center gap-2.5 text-3xl font-semibold tracking-tight text-white">
            <ArrowRightLeft className="h-7 w-7 text-sky-400" />
            AI Context Migrator
          </h1>
          <p className="max-w-2xl text-sm text-slate-400">
            Migrate custom instructions, saved memories, and project rules across ChatGPT,
            Claude, and Cursor in three deterministic steps.
          </p>
        </div>

        <nav aria-label="Migration workflow progress" className="flex flex-wrap gap-2">
          {[
            { step: 1, label: "1. Upload", href: "#upload-heading" },
            { step: 2, label: "2. Review & Deduplicate", href: "#review-items-heading" },
            { step: 3, label: "3. Export Bundle", href: "#export-heading" },
          ].map((item) => {
            const isActive = activeStep === item.step;
            const isComplete = activeStep > item.step;
            return (
              <a
                key={item.step}
                href={item.href}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                    : isComplete
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
      </header>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          <DropZonePanel
            bundles={bundles}
            errors={parseErrors}
            isParsing={isParsing}
            onFilesSelected={handleFilesSelected}
            onPasteText={handlePasteText}
            onLoadSample={handleLoadSample}
            onClearAll={handleClearAll}
            onRemoveBundle={handleRemoveBundle}
          />

          <ConflictResolverPanel
            items={items}
            groups={conflictGroups}
            exactCollapsedCount={exactCollapsedCount}
            preferMode={preferMode}
            onPreferModeChange={handlePreferModeChange}
            onAutoDeduplicate={handleAutoDeduplicate}
            onResolveGroup={handleResolveGroup}
          />

          <ContextItemsPanel
            items={items}
            overBudgetItemIds={targetBundle.overBudgetItemIds}
            onToggleItem={handleToggleItem}
            onSelectAll={handleSelectAll}
            onUpdateItemContent={handleUpdateItemContent}
            onUpdateItemCategory={handleUpdateItemCategory}
            onUpdateItemPriority={handleUpdateItemPriority}
            onMoveItem={handleMoveItem}
            onDeleteItem={handleDeleteItem}
            onAddCustomItem={handleAddCustomItem}
          />
        </div>

        <div className="lg:sticky lg:top-6 lg:col-span-5">
          <ExportPreviewPanel
            target={target}
            cursorFormat={cursorFormat}
            bundle={targetBundle}
            onTargetChange={setTarget}
            onCursorFormatChange={setCursorFormat}
            onTrimToBudget={handleTrimToBudget}
          />
        </div>
      </div>
    </main>
  );
}

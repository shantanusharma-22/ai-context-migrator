"use client";

import { useState } from "react";
import { Check, GitMerge, ShieldAlert, Wand2, X } from "lucide-react";
import type { ConflictResolutionAction } from "@/lib/dedupe";
import type { ConflictGroup, ContextItem } from "@/lib/types";
import { PriorityBadge, SourceBadge } from "./SourceBadge";

interface ConflictResolverPanelProps {
  items: ContextItem[];
  groups: ConflictGroup[];
  exactCollapsedCount: number;
  preferMode: "priority" | "recent";
  onPreferModeChange: (mode: "priority" | "recent") => void;
  onAutoDeduplicate: () => void;
  onResolveGroup: (groupId: string, action: ConflictResolutionAction) => void;
}

export function ConflictResolverPanel({
  items,
  groups,
  exactCollapsedCount,
  preferMode,
  onPreferModeChange,
  onAutoDeduplicate,
  onResolveGroup,
}: ConflictResolverPanelProps) {
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [mergeDraft, setMergeDraft] = useState("");

  const unresolvedGroups = groups.filter((g) => !g.resolved);
  const itemById = new Map(items.map((item) => [item.id, item]));

  if (exactCollapsedCount === 0 && unresolvedGroups.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="conflicts-heading"
      className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            <h2 id="conflicts-heading" className="text-base font-semibold text-white">
              Deduplication &amp; Conflict Resolver
            </h2>
          </div>
          <p className="text-xs text-slate-300">
            {exactCollapsedCount > 0 && (
              <span>
                Collapsed <strong>{exactCollapsedCount}</strong> exact duplicate
                {exactCollapsedCount === 1 ? "" : "s"} automatically with provenance
                preserved.{" "}
              </span>
            )}
            {unresolvedGroups.length > 0
              ? `${unresolvedGroups.length} overlapping rule group${
                  unresolvedGroups.length === 1 ? "" : "s"
                } ready for review.`
              : "All detected overlaps resolved."}
          </p>
        </div>

        {unresolvedGroups.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="dedupe-prefer-mode" className="sr-only">
              Auto-deduplicate preference
            </label>
            <select
              id="dedupe-prefer-mode"
              value={preferMode}
              onChange={(e) =>
                onPreferModeChange(e.target.value as "priority" | "recent")
              }
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
            >
              <option value="priority">Prefer highest priority</option>
              <option value="recent">Prefer most recent</option>
            </select>
            <button
              type="button"
              onClick={onAutoDeduplicate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Auto-deduplicate ({unresolvedGroups.length})
            </button>
          </div>
        )}
      </div>

      {unresolvedGroups.length > 0 && (
        <div className="space-y-3">
          {unresolvedGroups.map((group) => {
            const groupItems = group.itemIds
              .map((id) => itemById.get(id))
              .filter((item): item is ContextItem => Boolean(item));
            const isMerging = editingGroupId === group.id;

            return (
              <div
                key={group.id}
                className="rounded-lg border border-slate-800 bg-slate-950/90 p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-amber-300">
                    {group.reason}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const recommended =
                          itemById.get(group.recommendedItemId) ?? groupItems[0];
                        setMergeDraft(recommended?.content ?? "");
                        setEditingGroupId(isMerging ? null : group.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      <GitMerge className="h-3 w-3" />
                      Merge &amp; Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveGroup(group.id, { type: "dismiss" })}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-800 px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                    >
                      <X className="h-3 w-3" />
                      Keep Both
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {groupItems.map((item) => {
                    const isRecommended = item.id === group.recommendedItemId;
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col justify-between gap-2 rounded-lg border p-3 sm:flex-row sm:items-center ${
                          isRecommended
                            ? "border-sky-500/40 bg-sky-500/5"
                            : "border-slate-800 bg-slate-900/60"
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <SourceBadge source={item.source} />
                            <PriorityBadge priority={item.priority} />
                            {item.metadata?.fileName && (
                              <span className="font-mono text-[11px] text-slate-400">
                                {item.metadata.fileName}
                              </span>
                            )}
                            {isRecommended && (
                              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                                Recommended
                              </span>
                            )}
                          </div>
                          <p className="text-xs leading-relaxed text-slate-200">
                            {item.content}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onResolveGroup(group.id, {
                              type: "keep",
                              itemId: item.id,
                            })
                          }
                          className="inline-flex shrink-0 items-center justify-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Keep this
                        </button>
                      </div>
                    );
                  })}
                </div>

                {isMerging && (
                  <div className="mt-3 space-y-2 rounded-lg border border-slate-700 bg-slate-900 p-3">
                    <label
                      htmlFor={`merge-${group.id}`}
                      className="block text-xs font-medium text-slate-300"
                    >
                      Canonical merged phrasing
                    </label>
                    <textarea
                      id={`merge-${group.id}`}
                      rows={3}
                      value={mergeDraft}
                      onChange={(e) => setMergeDraft(e.target.value)}
                      className="w-full rounded-md border border-slate-700 bg-slate-950 p-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingGroupId(null)}
                        className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onResolveGroup(group.id, {
                            type: "merge",
                            keepItemId: group.recommendedItemId,
                            mergedContent: mergeDraft,
                          });
                          setEditingGroupId(null);
                        }}
                        className="rounded-md bg-sky-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                      >
                        Save Merged Rule
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

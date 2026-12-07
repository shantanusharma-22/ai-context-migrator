"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { ContextCategory, ContextItem, PriorityLevel } from "@/lib/types";
import { CategoryBadge, SourceBadge } from "./SourceBadge";

interface ContextItemsPanelProps {
  items: ContextItem[];
  overBudgetItemIds: string[];
  onToggleItem: (id: string) => void;
  onSelectAll: (selected: boolean) => void;
  onUpdateItemContent: (id: string, content: string) => void;
  onUpdateItemCategory: (id: string, category: ContextCategory) => void;
  onUpdateItemPriority: (id: string, priority: PriorityLevel) => void;
  onMoveItem: (id: string, direction: "up" | "down") => void;
  onDeleteItem: (id: string) => void;
  onAddCustomItem: (content: string, category: ContextCategory, priority: PriorityLevel) => void;
}

const CATEGORY_TABS: { id: "all" | ContextCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "persona", label: "Persona" },
  { id: "memory", label: "Memory" },
  { id: "rule", label: "Rule" },
  { id: "workflow", label: "Workflow" },
];

export function ContextItemsPanel({
  items,
  overBudgetItemIds,
  onToggleItem,
  onSelectAll,
  onUpdateItemContent,
  onUpdateItemCategory,
  onUpdateItemPriority,
  onMoveItem,
  onDeleteItem,
  onAddCustomItem,
}: ContextItemsPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<"all" | ContextCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState<ContextCategory>("rule");
  const [newPriority, setNewPriority] = useState<PriorityLevel>("medium");

  const overBudgetSet = new Set(overBudgetItemIds);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredItems = items.filter((item) => {
    if (categoryFilter !== "all" && item.category !== categoryFilter) {
      return false;
    }
    if (normalizedQuery) {
      const hay = `${item.content} ${item.metadata?.fileName ?? ""} ${
        item.metadata?.section ?? ""
      }`.toLowerCase();
      return hay.includes(normalizedQuery);
    }
    return true;
  });

  const selectedCount = items.filter((i) => i.selected).length;
  const totalSelectedTokens = items
    .filter((i) => i.selected)
    .reduce((sum, i) => sum + i.estimatedTokens, 0);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    onAddCustomItem(newContent, newCategory, newPriority);
    setNewContent("");
    setShowAddForm(false);
  };

  return (
    <section
      aria-labelledby="review-items-heading"
      className="rounded-xl border border-slate-800 bg-slate-900/70 p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="review-items-heading" className="text-base font-semibold text-white">
            2. Review, Edit &amp; Prioritize Context ({selectedCount}/{items.length} active)
          </h2>
          <p className="text-xs text-slate-400">
            Check items to include, edit phrasing inline, override categories, or reorder
            priority ({totalSelectedTokens.toLocaleString()} raw tokens selected).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Item
          </button>
          {items.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => onSelectAll(true)}
                className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => onSelectAll(false)}
                className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-400 hover:bg-slate-800"
              >
                Deselect All
              </button>
            </>
          )}
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="mb-4 space-y-3 rounded-lg border border-slate-700 bg-slate-950 p-4"
        >
          <div className="flex flex-wrap gap-3">
            <div>
              <label htmlFor="new-item-cat" className="mb-1 block text-[11px] text-slate-400">
                Category
              </label>
              <select
                id="new-item-cat"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as ContextCategory)}
                className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200"
              >
                <option value="persona">Persona</option>
                <option value="memory">Memory</option>
                <option value="rule">Rule</option>
                <option value="workflow">Workflow</option>
              </select>
            </div>
            <div>
              <label htmlFor="new-item-pri" className="mb-1 block text-[11px] text-slate-400">
                Priority
              </label>
              <select
                id="new-item-pri"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as PriorityLevel)}
                className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          <label htmlFor="new-item-text" className="sr-only">
            New rule or instruction text
          </label>
          <textarea
            id="new-item-text"
            rows={2}
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="Write a custom instruction, preference, or memory..."
            className="w-full rounded-md border border-slate-700 bg-slate-900 p-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-sky-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              Add to List
            </button>
          </div>
        </form>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Filter items by category" className="flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((tab) => {
            const count =
              tab.id === "all"
                ? items.length
                : items.filter((i) => i.category === tab.id).length;
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setCategoryFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40"
                    : "bg-slate-950 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter rules or files..."
            aria-label="Filter context items"
            className="w-full rounded-lg border border-slate-800 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none sm:w-52"
          />
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-10 text-center text-xs text-slate-400">
          No context items loaded yet. Upload files above or click{" "}
          <strong className="text-sky-300">Load Sample Data</strong> to try the full
          migration workflow.
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-8 text-center text-xs text-slate-400">
          No items match your current filter.
        </div>
      ) : (
        <ul className="space-y-2.5">
          {filteredItems.map((item) => {
            const globalIndex = items.findIndex((i) => i.id === item.id);
            const isFirst = globalIndex === 0;
            const isLast = globalIndex === items.length - 1;
            const isEditing = editingId === item.id;
            const isOverBudget = item.selected && overBudgetSet.has(item.id);
            const sources =
              item.metadata?.mergedSources && item.metadata.mergedSources.length > 0
                ? item.metadata.mergedSources
                : [item.source];

            return (
              <li
                key={item.id}
                className={`rounded-xl border p-3.5 transition ${
                  isOverBudget
                    ? "border-rose-500/60 bg-rose-500/10"
                    : item.selected
                      ? "border-slate-800 bg-slate-950/90"
                      : "border-slate-800/60 bg-slate-950/40 opacity-60"
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={item.selected}
                    onChange={() => onToggleItem(item.id)}
                    aria-label={`Include rule: ${item.content.slice(0, 60)}`}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-slate-600 bg-slate-900 text-sky-500 focus:ring-sky-500"
                  />

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {sources.map((src) => (
                        <SourceBadge key={src} source={src} />
                      ))}
                      <CategoryBadge category={item.category} />

                      {item.metadata?.fileName && (
                        <span className="truncate font-mono text-[11px] text-slate-400">
                          {item.metadata.fileName}
                        </span>
                      )}

                      {item.metadata?.globs && item.metadata.globs.length > 0 && (
                        <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                          globs: {item.metadata.globs.join(", ")}
                        </span>
                      )}

                      {isOverBudget && (
                        <span className="inline-flex items-center gap-1 rounded border border-rose-500/50 bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200">
                          <AlertTriangle className="h-3 w-3" />
                          Over budget
                        </span>
                      )}

                      <span className="ml-auto font-mono text-[11px] text-slate-400">
                        ~{item.estimatedTokens} tok · {item.estimatedChars} ch
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          rows={3}
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          aria-label="Edit context item content"
                          className="w-full rounded-lg border border-sky-500/60 bg-slate-900 p-2.5 text-xs text-slate-100 focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                          >
                            <X className="h-3 w-3" />
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (editDraft.trim()) {
                                onUpdateItemContent(item.id, editDraft);
                              }
                              setEditingId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                          >
                            <Check className="h-3 w-3" />
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-200">
                        {item.content}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <label className="sr-only" htmlFor={`cat-${item.id}`}>
                        Category for item
                      </label>
                      <select
                        id={`cat-${item.id}`}
                        value={item.category}
                        onChange={(e) =>
                          onUpdateItemCategory(item.id, e.target.value as ContextCategory)
                        }
                        className="rounded border border-slate-800 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300 focus:border-sky-500 focus:outline-none"
                      >
                        <option value="persona">Category: Persona</option>
                        <option value="memory">Category: Memory</option>
                        <option value="rule">Category: Rule</option>
                        <option value="workflow">Category: Workflow</option>
                      </select>

                      <label className="sr-only" htmlFor={`pri-${item.id}`}>
                        Priority for item
                      </label>
                      <select
                        id={`pri-${item.id}`}
                        value={item.priority}
                        onChange={(e) =>
                          onUpdateItemPriority(item.id, e.target.value as PriorityLevel)
                        }
                        className="rounded border border-slate-800 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300 focus:border-sky-500 focus:outline-none"
                      >
                        <option value="high">Priority: High</option>
                        <option value="medium">Priority: Medium</option>
                        <option value="low">Priority: Low</option>
                      </select>

                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isFirst}
                          onClick={() => onMoveItem(item.id, "up")}
                          aria-label="Move item up"
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isLast}
                          onClick={() => onMoveItem(item.id, "down")}
                          aria-label="Move item down"
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditDraft(item.content);
                          }}
                          aria-label="Edit item"
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          aria-label="Delete item"
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

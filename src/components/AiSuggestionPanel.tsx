"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  applyAiSuggestions,
  suggestWishlistItemWithAi,
} from "@/app/actions/ai";
import type { Category } from "@/generated/prisma/client";
import { CATEGORY_LABEL } from "@/lib/categories";
import { PRIORITY_LABEL } from "@/lib/format";

type Props = {
  itemId: string;
  aiSuggestedCategory: string | null;
  aiSuggestedPriority: string | null;
};

function labelFromStored(
  raw: string | null,
  kind: "category" | "priority",
): string {
  if (!raw) return "—";
  if (kind === "category") {
    const c = raw as Category;
    return CATEGORY_LABEL[c] ?? raw;
  }
  return PRIORITY_LABEL[raw] ?? raw;
}

export function AiSuggestionPanel({
  itemId,
  aiSuggestedCategory,
  aiSuggestedPriority,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const hasSuggestion = Boolean(
    aiSuggestedCategory && aiSuggestedPriority,
  );

  return (
    <section className="rounded-2xl border border-violet-200 bg-violet-50/60 p-6 shadow-sm dark:border-violet-900 dark:bg-violet-950/30">
      <h2 className="text-lg font-medium text-slate-900 dark:text-slate-100">
        AI suggestions{" "}
        <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
          (optional)
        </span>
      </h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Suggestions are saved separately. Your current category and priority
        stay as they are until you apply them.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setMessage(null);
            startTransition(async () => {
              const r = await suggestWishlistItemWithAi(itemId);
              if (!r.ok) setMessage(r.error);
              else router.refresh();
            });
          }}
          className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white hover:bg-violet-800 disabled:opacity-60 dark:bg-violet-600 dark:hover:bg-violet-500"
        >
          {pending ? "Working…" : "Suggest with AI"}
        </button>

        {hasSuggestion ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setMessage(null);
              startTransition(async () => {
                const r = await applyAiSuggestions(itemId);
                if (!r.ok) setMessage(r.error);
                else router.refresh();
              });
            }}
            className="rounded-lg border border-violet-300 bg-white px-4 py-2 text-sm font-medium text-violet-900 hover:bg-violet-50 disabled:opacity-60 dark:border-violet-700 dark:bg-slate-900 dark:text-violet-100 dark:hover:bg-slate-800"
          >
            Apply AI suggestion to item
          </button>
        ) : null}
      </div>

      {hasSuggestion ? (
        <div className="mt-4 rounded-lg border border-violet-200 bg-white px-4 py-3 text-sm dark:border-violet-800 dark:bg-slate-950">
          <p className="font-medium text-slate-800 dark:text-slate-200">
            Latest suggestion
          </p>
          <ul className="mt-2 space-y-1 text-slate-700 dark:text-slate-300">
            <li>
              <span className="text-slate-500 dark:text-slate-400">
                Category:{" "}
              </span>
              {labelFromStored(aiSuggestedCategory, "category")}
            </li>
            <li>
              <span className="text-slate-500 dark:text-slate-400">
                Priority:{" "}
              </span>
              {labelFromStored(aiSuggestedPriority, "priority")}
            </li>
          </ul>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
          No AI suggestion stored yet for this item.
        </p>
      )}

      {message ? (
        <p
          className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-100"
          role="status"
        >
          {message}
        </p>
      ) : null}
    </section>
  );
}

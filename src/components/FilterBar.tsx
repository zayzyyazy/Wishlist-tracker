import Link from "next/link";
import type { Category, Priority } from "@/generated/prisma/client";
import { ALL_CATEGORIES, CATEGORY_LABEL } from "@/lib/categories";
import { PRIORITY_LABEL } from "@/lib/format";

type Props =
  | {
      variant: "items";
      basePath: "/items";
      selectedCategory?: Category;
      selectedPriority?: Priority;
    }
  | {
      variant: "category";
      basePath: string;
      selectedPriority?: Priority;
    };

function itemsHref(
  category: Category | undefined,
  priority: Priority | undefined,
) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (priority) params.set("priority", priority);
  const q = params.toString();
  return q ? `/items?${q}` : "/items";
}

function categoryHref(basePath: string, priority: Priority | undefined) {
  const params = new URLSearchParams();
  if (priority) params.set("priority", priority);
  const q = params.toString();
  return q ? `${basePath}?${q}` : basePath;
}

export function FilterBar(props: Props) {
  if (props.variant === "category") {
    const { basePath, selectedPriority } = props;
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-950">
        <div className="flex flex-wrap items-center gap-2 border-t-0">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Priority
          </span>
          <Link
            href={categoryHref(basePath, undefined)}
            className={`rounded-full px-3 py-1 text-sm ${
              !selectedPriority
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            All
          </Link>
          {(["NOW", "SOON", "LATER"] as const).map((p) => (
            <Link
              key={p}
              href={categoryHref(basePath, p)}
              className={`rounded-full px-3 py-1 text-sm ${
                selectedPriority === p
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {PRIORITY_LABEL[p]}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const { selectedCategory, selectedPriority } = props;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-950">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Category
        </span>
        <Link
          href={itemsHref(undefined, selectedPriority)}
          className={`rounded-full px-3 py-1 text-sm ${
            !selectedCategory
              ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          }`}
        >
          All
        </Link>
        {ALL_CATEGORIES.map((c) => (
          <Link
            key={c}
            href={itemsHref(c, selectedPriority)}
            className={`rounded-full px-3 py-1 text-sm ${
              selectedCategory === c
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            {CATEGORY_LABEL[c]}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Priority
        </span>
        <Link
          href={itemsHref(selectedCategory, undefined)}
          className={`rounded-full px-3 py-1 text-sm ${
            !selectedPriority
              ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          }`}
        >
          All
        </Link>
        {(["NOW", "SOON", "LATER"] as const).map((p) => (
          <Link
            key={p}
            href={itemsHref(selectedCategory, p)}
            className={`rounded-full px-3 py-1 text-sm ${
              selectedPriority === p
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            {PRIORITY_LABEL[p]}
          </Link>
        ))}
      </div>
    </div>
  );
}

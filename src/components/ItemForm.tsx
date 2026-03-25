import type { Category, Priority } from "@/generated/prisma/client";
import { ALL_CATEGORIES, CATEGORY_LABEL } from "@/lib/categories";
import { PRIORITY_LABEL } from "@/lib/format";

const PRIORITIES: Priority[] = ["NOW", "SOON", "LATER"];

export type ItemFormDefaults = {
  name: string;
  category: Category;
  priority: Priority;
  price: string;
  notes: string;
  url: string;
};

const defaultEmpty: ItemFormDefaults = {
  name: "",
  category: "OTHER",
  priority: "SOON",
  price: "",
  notes: "",
  url: "",
};

type Props = {
  action: (formData: FormData) => Promise<void>;
  defaults?: Partial<ItemFormDefaults>;
  submitLabel: string;
  hiddenId?: string;
};

export function ItemForm({
  action,
  defaults = {},
  submitLabel,
  hiddenId,
}: Props) {
  const d = { ...defaultEmpty, ...defaults };

  return (
    <form action={action} className="space-y-4">
      {hiddenId ? <input type="hidden" name="id" value={hiddenId} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Name
          </span>
          <input
            name="name"
            required
            defaultValue={d.name}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none ring-slate-400 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            placeholder="e.g. Desk lamp"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Estimated price (USD)
          </span>
          <input
            name="price"
            inputMode="decimal"
            defaultValue={d.price}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none ring-slate-400 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            placeholder="Optional"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Category
          </span>
          <select
            name="category"
            required
            defaultValue={d.category}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none ring-slate-400 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            {ALL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Priority
          </span>
          <select
            name="priority"
            required
            defaultValue={d.priority}
            className="w-full max-w-xs rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none ring-slate-400 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </select>
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Link (optional)
          </span>
          <input
            name="url"
            type="url"
            defaultValue={d.url}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none ring-slate-400 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            placeholder="https://"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Notes (optional)
          </span>
          <textarea
            name="notes"
            rows={3}
            defaultValue={d.notes}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none ring-slate-400 focus:ring-2 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            placeholder="Sizes, model, store…"
          />
        </label>
      </div>

      <div className="pt-2">
        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

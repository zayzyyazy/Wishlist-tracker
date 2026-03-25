import Link from "next/link";
import type { WishlistItem } from "@/generated/prisma/client";
import { CATEGORY_LABEL, slugFromCategory } from "@/lib/categories";
import { formatPrice, PRIORITY_LABEL } from "@/lib/format";
import { DeleteItemForm } from "@/components/DeleteItemForm";

type Item = WishlistItem;

export function ItemsTable({ items }: { items: Item[] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400">
        No items match these filters yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-950">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          <tr>
            <th className="px-4 py-3">Name</th>
            <th className="px-4 py-3">Price</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Priority</th>
            <th className="px-4 py-3">Notes</th>
            <th className="px-4 py-3">Link</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((item) => (
            <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/50">
              <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                {item.name}
              </td>
              <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                {formatPrice(item.price)}
              </td>
              <td className="px-4 py-3">
                <Link
                  href={`/category/${slugFromCategory(item.category)}`}
                  className="text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                >
                  {CATEGORY_LABEL[item.category]}
                </Link>
              </td>
              <td className="px-4 py-3">
                <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                  {PRIORITY_LABEL[item.priority]}
                </span>
              </td>
              <td className="max-w-[200px] truncate px-4 py-3 text-slate-600 dark:text-slate-400">
                {item.notes ?? "—"}
              </td>
              <td className="max-w-[140px] truncate px-4 py-3">
                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-slate-900 dark:text-slate-300"
                  >
                    Open
                  </a>
                ) : (
                  "—"
                )}
              </td>
              <td className="px-4 py-3 text-right">
                <div className="flex justify-end gap-3">
                  <Link
                    href={`/items/${item.id}/edit`}
                    className="text-sm font-medium text-slate-700 hover:underline dark:text-slate-300"
                  >
                    Edit
                  </Link>
                  <DeleteItemForm id={item.id} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

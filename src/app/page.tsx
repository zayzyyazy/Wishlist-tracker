import Link from "next/link";
import { prisma } from "@/lib/db";
import { ALL_CATEGORIES, CATEGORY_LABEL, slugFromCategory } from "@/lib/categories";
import { formatPrice, PRIORITY_LABEL } from "@/lib/format";
import type { Category, Priority } from "@/generated/prisma/client";

export default async function DashboardPage() {
  const totals = await prisma.wishlistItem.aggregate({
    _count: { _all: true },
    _sum: { price: true },
  });

  const byCategory = await prisma.wishlistItem.groupBy({
    by: ["category"],
    _count: { _all: true },
    _sum: { price: true },
  });

  const byPriority = await prisma.wishlistItem.groupBy({
    by: ["priority"],
    _count: { _all: true },
  });

  const categoryMap = Object.fromEntries(
    byCategory.map((row) => [row.category, row]),
  ) as Partial<
    Record<
      Category,
      { _count: { _all: number }; _sum: { price: unknown } }
    >
  >;

  const priorityMap = Object.fromEntries(
    byPriority.map((row) => [row.priority, row._count._all]),
  ) as Partial<Record<Priority, number>>;

  const totalCount = totals._count._all;
  const totalPrice = totals._sum.price;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Dashboard
        </h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          Overview of your wishlist and spending estimates.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-950">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Total items
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {totalCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-950">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Total estimated cost
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {formatPrice(totalPrice)}
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          By priority
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {(["NOW", "SOON", "LATER"] as const).map((p) => (
            <div
              key={p}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {PRIORITY_LABEL[p]}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {priorityMap[p] ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                items
              </p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          By category
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_CATEGORIES.map((c) => {
            const row = categoryMap[c];
            const count = row?._count._all ?? 0;
            const sum = row?._sum.price;
            return (
              <Link
                key={c}
                href={`/category/${slugFromCategory(c)}`}
                className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-950 dark:hover:border-slate-600"
              >
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  {CATEGORY_LABEL[c]}
                </p>
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                  {count} {count === 1 ? "item" : "items"}
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                  {formatPrice(sum ?? null)}
                </p>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  estimated total
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

import { prisma } from "@/lib/db";
import { createWishlistItem } from "@/app/actions/items";
import { ItemForm } from "@/components/ItemForm";
import { ItemsTable } from "@/components/ItemsTable";
import { FilterBar } from "@/components/FilterBar";
import { parseCategoryFilter, parsePriorityFilter } from "@/lib/filters";
import type { Prisma } from "@/generated/prisma/client";

type Props = {
  searchParams: Promise<{
    error?: string | string[];
    category?: string | string[];
    priority?: string | string[];
  }>;
};

export default async function ItemsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const errorParam = Array.isArray(sp.error) ? sp.error[0] : sp.error;
  const categoryFilter = parseCategoryFilter(sp.category);
  const priorityFilter = parsePriorityFilter(sp.priority);

  const where: Prisma.WishlistItemWhereInput = {};
  if (categoryFilter) where.category = categoryFilter;
  if (priorityFilter) where.priority = priorityFilter;

  const items = await prisma.wishlistItem.findMany({
    where,
    orderBy: [{ priority: "asc" }, { updatedAt: "desc" }],
  });

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Items
        </h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          Add things you want, set a priority, and filter the list.
        </p>
      </header>

      {errorParam ? (
        <div
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
          role="alert"
        >
          {errorParam}
        </div>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-950">
        <h2 className="mb-4 text-lg font-medium text-slate-900 dark:text-slate-100">
          Add item
        </h2>
        <ItemForm action={createWishlistItem} submitLabel="Add to wishlist" />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-medium text-slate-900 dark:text-slate-100">
          Your list
        </h2>
        <FilterBar
          variant="items"
          basePath="/items"
          selectedCategory={categoryFilter}
          selectedPriority={priorityFilter}
        />
        <ItemsTable items={items} />
      </section>
    </div>
  );
}

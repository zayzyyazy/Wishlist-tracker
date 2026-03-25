import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { categoryFromSlug, CATEGORY_LABEL } from "@/lib/categories";
import { parsePriorityFilter } from "@/lib/filters";
import { ItemsTable } from "@/components/ItemsTable";
import { FilterBar } from "@/components/FilterBar";
import type { Prisma } from "@/generated/prisma/client";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ priority?: string | string[] }>;
};

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const category = categoryFromSlug(slug);
  if (!category) notFound();

  const priorityFilter = parsePriorityFilter(sp.priority);

  const where: Prisma.WishlistItemWhereInput = { category };
  if (priorityFilter) where.priority = priorityFilter;

  const items = await prisma.wishlistItem.findMany({
    where,
    orderBy: [{ priority: "asc" }, { updatedAt: "desc" }],
  });

  const basePath = `/category/${slug}`;

  return (
    <div className="space-y-8">
      <header>
        <Link
          href="/"
          className="text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          ← Dashboard
        </Link>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {CATEGORY_LABEL[category]}
        </h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          Items in this category.{" "}
          <Link href="/items" className="font-medium text-slate-800 underline dark:text-slate-200">
            View all items
          </Link>
        </p>
      </header>

      <section className="space-y-4">
        <FilterBar
          variant="category"
          basePath={basePath}
          selectedPriority={priorityFilter}
        />
        <ItemsTable items={items} />
      </section>
    </div>
  );
}

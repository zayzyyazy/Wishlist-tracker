import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { updateWishlistItem } from "@/app/actions/items";
import { ItemForm } from "@/components/ItemForm";
import { AiSuggestionPanel } from "@/components/AiSuggestionPanel";
import Link from "next/link";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function EditItemPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const errorParam = Array.isArray(sp.error) ? sp.error[0] : sp.error;

  const item = await prisma.wishlistItem.findUnique({ where: { id } });
  if (!item) notFound();

  return (
    <div className="space-y-8">
      <header>
        <Link
          href="/items"
          className="text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          ← Back to items
        </Link>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Edit item
        </h1>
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
        <ItemForm
          action={updateWishlistItem}
          hiddenId={item.id}
          submitLabel="Save changes"
          defaults={{
            name: item.name,
            category: item.category,
            priority: item.priority,
            price: item.price != null ? String(item.price) : "",
            notes: item.notes ?? "",
            url: item.url ?? "",
          }}
        />
      </section>

      <AiSuggestionPanel
        itemId={item.id}
        aiSuggestedCategory={item.aiSuggestedCategory}
        aiSuggestedPriority={item.aiSuggestedPriority}
      />
    </div>
  );
}

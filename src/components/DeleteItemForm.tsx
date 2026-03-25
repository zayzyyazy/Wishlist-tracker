"use client";

import { deleteWishlistItem } from "@/app/actions/items";

export function DeleteItemForm({ id }: { id: string }) {
  return (
    <form action={deleteWishlistItem}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="text-sm text-red-600 hover:underline dark:text-red-400"
        onClick={(e) => {
          if (!confirm("Delete this item?")) {
            e.preventDefault();
          }
        }}
      >
        Delete
      </button>
    </form>
  );
}

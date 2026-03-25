"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import type { Category, Priority } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { ALL_CATEGORIES, slugFromCategory } from "@/lib/categories";
import { parsePrice } from "@/lib/validation";

const PRIORITIES: Priority[] = ["NOW", "SOON", "LATER"];

function isCategory(v: string): v is Category {
  return (ALL_CATEGORIES as string[]).includes(v);
}

function isPriority(v: string): v is Priority {
  return (PRIORITIES as string[]).includes(v);
}

type CommonFieldsResult =
  | { error: string }
  | {
      name: string;
      category: Category;
      priority: Priority;
      notes: string | null;
      url: string | null;
      price: number | undefined;
    };

function readCommonFields(formData: FormData): CommonFieldsResult {
  const name = String(formData.get("name") ?? "").trim();
  const categoryRaw = String(formData.get("category") ?? "");
  const priorityRaw = String(formData.get("priority") ?? "");
  const notesRaw = String(formData.get("notes") ?? "").trim();
  const urlRaw = String(formData.get("url") ?? "").trim();
  const priceRaw = String(formData.get("price") ?? "");

  const priceResult = parsePrice(priceRaw);
  if (!priceResult.ok) {
    return { error: priceResult.error };
  }

  if (!name) {
    return { error: "Name is required." };
  }

  if (!isCategory(categoryRaw)) {
    return { error: "Choose a valid category." };
  }

  if (!isPriority(priorityRaw)) {
    return { error: "Choose a valid priority." };
  }

  return {
    name,
    category: categoryRaw,
    priority: priorityRaw,
    notes: notesRaw === "" ? null : notesRaw,
    url: urlRaw === "" ? null : urlRaw,
    price: priceResult.value,
  };
}

function revalidateWishlistPaths() {
  revalidatePath("/");
  revalidatePath("/items");
  for (const c of ALL_CATEGORIES) {
    revalidatePath(`/category/${slugFromCategory(c)}`);
  }
}

export async function createWishlistItem(formData: FormData) {
  const fields = readCommonFields(formData);
  if ("error" in fields) {
    redirect(`/items?error=${encodeURIComponent(fields.error)}`);
  }

  await prisma.wishlistItem.create({
    data: {
      name: fields.name,
      category: fields.category,
      priority: fields.priority,
      notes: fields.notes,
      url: fields.url,
      price:
        fields.price === undefined
          ? null
          : new Prisma.Decimal(fields.price),
    },
  });

  revalidateWishlistPaths();
  redirect("/items");
}

export async function updateWishlistItem(formData: FormData) {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    redirect("/items?error=Missing%20item");
  }

  const fields = readCommonFields(formData);
  if ("error" in fields) {
    redirect(`/items/${id}/edit?error=${encodeURIComponent(fields.error)}`);
  }

  await prisma.wishlistItem.update({
    where: { id },
    data: {
      name: fields.name,
      category: fields.category,
      priority: fields.priority,
      notes: fields.notes,
      url: fields.url,
      price:
        fields.price === undefined
          ? null
          : new Prisma.Decimal(fields.price),
    },
  });

  revalidateWishlistPaths();
  revalidatePath(`/items/${id}/edit`);
  redirect("/items");
}

export async function deleteWishlistItem(formData: FormData) {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    redirect("/items?error=Missing%20item");
  }

  await prisma.wishlistItem.delete({ where: { id } });

  revalidateWishlistPaths();
  redirect("/items");
}

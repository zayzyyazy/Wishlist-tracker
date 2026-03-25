"use server";

import { revalidatePath } from "next/cache";
import OpenAI from "openai";
import type { Category, Priority } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { ALL_CATEGORIES, slugFromCategory } from "@/lib/categories";

const PRIORITIES: Priority[] = ["NOW", "SOON", "LATER"];

function isCategory(v: string): v is Category {
  return (ALL_CATEGORIES as string[]).includes(v);
}

function isPriority(v: string): v is Priority {
  return (PRIORITIES as string[]).includes(v);
}

/** Normalize AI text like "Home" or "home" to enum key HOME */
function normalizeCategory(raw: string): Category | null {
  const t = raw.trim().toUpperCase().replace(/\s+/g, "_");
  if (isCategory(t)) return t;
  const compact = raw.trim().toLowerCase().replace(/\s+/g, "");
  const map: Record<string, Category> = {
    home: "HOME",
    tech: "TECH",
    personal: "PERSONAL",
    clothing: "CLOTHING",
    beauty: "BEAUTY",
    pets: "PETS",
    other: "OTHER",
  };
  const m = map[compact];
  return m ?? null;
}

function normalizePriority(raw: string): Priority | null {
  const t = raw.trim().toUpperCase();
  if (isPriority(t)) return t;
  const compact = raw.trim().toLowerCase();
  const map: Record<string, Priority> = {
    now: "NOW",
    soon: "SOON",
    later: "LATER",
  };
  return map[compact] ?? null;
}

type SuggestOk = {
  ok: true;
  category: Category;
  priority: Priority;
};

type SuggestErr = { ok: false; error: string };

export type SuggestAiResult = SuggestOk | SuggestErr;

export async function suggestWishlistItemWithAi(
  itemId: string,
): Promise<SuggestAiResult> {
  if (!process.env.OPENAI_API_KEY?.trim()) {
    return {
      ok: false,
      error:
        "OpenAI is not configured. Add OPENAI_API_KEY to your .env file to use suggestions.",
    };
  }

  const item = await prisma.wishlistItem.findUnique({ where: { id: itemId } });
  if (!item) {
    return { ok: false, error: "Item not found." };
  }

  const lines = [
    `Name: ${item.name}`,
    item.notes ? `Notes: ${item.notes}` : null,
    item.url ? `URL: ${item.url}` : null,
    item.price != null ? `Price (USD): ${item.price.toString()}` : null,
  ].filter(Boolean);

  const userMessage = lines.join("\n");

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You help categorize wishlist items. Respond with JSON only, no markdown.
Keys: "category" and "priority" (strings).
category must be exactly one of: HOME, TECH, PERSONAL, CLOTHING, BEAUTY, PETS, OTHER.
priority must be exactly one of: NOW, SOON, LATER.
NOW = need soon, SOON = medium term, LATER = someday.`,
        },
        {
          role: "user",
          content: `Suggest category and priority for this wishlist item:\n${userMessage}`,
        },
      ],
    });

    const text = completion.choices[0]?.message?.content?.trim();
    if (!text) {
      return { ok: false, error: "AI did not return a suggestion. Try again." };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      return { ok: false, error: "Could not read AI response. Try again." };
    }

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("category" in parsed) ||
      !("priority" in parsed)
    ) {
      return { ok: false, error: "AI response was incomplete. Try again." };
    }

    const catRaw = String((parsed as { category: unknown }).category);
    const priRaw = String((parsed as { priority: unknown }).priority);

    const category = normalizeCategory(catRaw);
    const priority = normalizePriority(priRaw);

    if (!category || !priority) {
      return {
        ok: false,
        error:
          "AI suggested values we could not use. Try again or set category and priority manually.",
      };
    }

    await prisma.wishlistItem.update({
      where: { id: itemId },
      data: {
        aiSuggestedCategory: category,
        aiSuggestedPriority: priority,
      },
    });

    revalidatePath("/items");
    revalidatePath(`/items/${itemId}/edit`);
    revalidatePath("/");
    for (const c of ALL_CATEGORIES) {
      revalidatePath(`/category/${slugFromCategory(c)}`);
    }

    return { ok: true, category, priority };
  } catch (e) {
    console.error(e);
    return {
      ok: false,
      error:
        "Something went wrong calling OpenAI. Check your API key and try again.",
    };
  }
}

type ApplyResult = { ok: true } | { ok: false; error: string };

export async function applyAiSuggestions(itemId: string): Promise<ApplyResult> {
  const item = await prisma.wishlistItem.findUnique({ where: { id: itemId } });
  if (!item) {
    return { ok: false, error: "Item not found." };
  }

  const cat = item.aiSuggestedCategory
    ? normalizeCategory(item.aiSuggestedCategory)
    : null;
  const pri = item.aiSuggestedPriority
    ? normalizePriority(item.aiSuggestedPriority)
    : null;

  if (!cat || !pri) {
    return {
      ok: false,
      error: "Run “Suggest with AI” first to get a valid suggestion.",
    };
  }

  await prisma.wishlistItem.update({
    where: { id: itemId },
    data: {
      category: cat,
      priority: pri,
    },
  });

  revalidatePath("/items");
  revalidatePath(`/items/${itemId}/edit`);
  revalidatePath("/");
  for (const c of ALL_CATEGORIES) {
    revalidatePath(`/category/${slugFromCategory(c)}`);
  }

  return { ok: true };
}

import type { Category } from "@/generated/prisma/client";

export const CATEGORY_LABEL: Record<Category, string> = {
  HOME: "Home",
  TECH: "Tech",
  PERSONAL: "Personal",
  CLOTHING: "Clothing",
  BEAUTY: "Beauty",
  PETS: "Pets",
  OTHER: "Other",
};

export const CATEGORY_SLUG: Record<Category, string> = {
  HOME: "home",
  TECH: "tech",
  PERSONAL: "personal",
  CLOTHING: "clothing",
  BEAUTY: "beauty",
  PETS: "pets",
  OTHER: "other",
};

const SLUG_TO_CATEGORY = Object.fromEntries(
  (Object.keys(CATEGORY_SLUG) as Category[]).map((c) => [
    CATEGORY_SLUG[c],
    c,
  ]),
) as Record<string, Category>;

export const ALL_CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

export function categoryFromSlug(slug: string): Category | null {
  return SLUG_TO_CATEGORY[slug] ?? null;
}

export function slugFromCategory(category: Category): string {
  return CATEGORY_SLUG[category];
}

import type { Category, Priority } from "@/generated/prisma/client";
import { ALL_CATEGORIES } from "@/lib/categories";

const PRIORITIES: Priority[] = ["NOW", "SOON", "LATER"];

function first(
  v: string | string[] | undefined,
): string | undefined {
  if (v === undefined) return undefined;
  return Array.isArray(v) ? v[0] : v;
}

export function parseCategoryFilter(
  v: string | string[] | undefined,
): Category | undefined {
  const single = first(v);
  if (!single) return undefined;
  return (ALL_CATEGORIES as string[]).includes(single)
    ? (single as Category)
    : undefined;
}

export function parsePriorityFilter(
  v: string | string[] | undefined,
): Priority | undefined {
  const single = first(v);
  if (!single) return undefined;
  return (PRIORITIES as string[]).includes(single)
    ? (single as Priority)
    : undefined;
}

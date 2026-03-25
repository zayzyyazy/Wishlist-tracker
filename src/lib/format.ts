const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatPrice(value: unknown): string {
  if (value === null || value === undefined) {
    return "—";
  }
  if (typeof value === "number") {
    return money.format(value);
  }
  if (
    typeof value === "object" &&
    value !== null &&
    "toNumber" in value &&
    typeof (value as { toNumber: () => number }).toNumber === "function"
  ) {
    return money.format((value as { toNumber: () => number }).toNumber());
  }
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return "—";
  }
  return money.format(n);
}

export const PRIORITY_LABEL: Record<string, string> = {
  NOW: "Now",
  SOON: "Soon",
  LATER: "Later",
};

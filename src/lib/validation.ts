/** Parse optional price: empty → undefined; invalid → error message */
export function parsePrice(raw: string | null | undefined): {
  ok: true;
  value: number | undefined;
} | { ok: false; error: string } {
  const trimmed = (raw ?? "").trim();
  if (trimmed === "") {
    return { ok: true, value: undefined };
  }

  const n = Number(trimmed);
  if (!Number.isFinite(n)) {
    return { ok: false, error: "Price must be a valid number." };
  }
  if (n < 0) {
    return { ok: false, error: "Price cannot be negative." };
  }
  if (n > 1_000_000_000) {
    return { ok: false, error: "Price is too large." };
  }

  const decimals = trimmed.split(".")[1];
  if (decimals && decimals.length > 2) {
    return { ok: false, error: "Use at most two decimal places." };
  }

  return { ok: true, value: n };
}

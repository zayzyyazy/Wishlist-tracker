"""
SQLite helpers for the wishlist planner.
Uses only the Python standard library for database access.
"""

from __future__ import annotations

import csv
import io
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DB_PATH = Path(__file__).resolve().parent / "wishlist.db"

CATEGORIES = [
    "Home",
    "Tech",
    "Personal",
    "Clothing",
    "Beauty",
    "Pets",
    "Other",
]

PRIORITIES = ["NOW", "SOON", "LATER"]

PRIORITY_LABELS = {"NOW": "Now", "SOON": "Soon", "LATER": "Later"}

STATUSES = ["PLANNED", "BOUGHT"]

STATUS_LABELS = {"PLANNED": "Planned", "BOUGHT": "Bought"}

EXPORT_COLUMNS = [
    "id",
    "name",
    "price",
    "category",
    "priority",
    "status",
    "notes",
    "url",
    "created_at",
    "updated_at",
]


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def _table_columns(conn: sqlite3.Connection, table: str) -> set[str]:
    rows = conn.execute(f"PRAGMA table_info({table})").fetchall()
    return {r[1] for r in rows}


def init_db() -> None:
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS wishlist_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                price REAL,
                category TEXT NOT NULL,
                priority TEXT NOT NULL CHECK (priority IN ('NOW', 'SOON', 'LATER')),
                notes TEXT,
                url TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'PLANNED'
                    CHECK (status IN ('PLANNED', 'BOUGHT'))
            )
            """
        )
        cols = _table_columns(conn, "wishlist_items")
        if "status" not in cols:
            conn.execute(
                """
                ALTER TABLE wishlist_items
                ADD COLUMN status TEXT NOT NULL DEFAULT 'PLANNED'
                """
            )
            conn.execute(
                "UPDATE wishlist_items SET status = 'PLANNED' WHERE status IS NULL OR status = ''"
            )
        conn.commit()


def parse_price(raw: str | None) -> tuple[float | None, str | None]:
    """Returns (value, error_message). Empty input -> (None, None)."""
    if raw is None:
        return None, None
    s = str(raw).strip()
    if s == "":
        return None, None
    try:
        n = float(s)
    except ValueError:
        return None, "Price must be a number."
    if n < 0:
        return None, "Price cannot be negative."
    if n > 1_000_000_000:
        return None, "Price is too large."
    return round(n, 2), None


def _price_equal(a: float | None, b: float | None) -> bool:
    if a is None and b is None:
        return True
    if a is None or b is None:
        return False
    return abs(a - b) < 1e-9


def duplicate_exists(
    name: str,
    category: str,
    price: float | None,
    *,
    exclude_id: int | None = None,
) -> bool:
    """Same name + category + price (including both NULL) counts as duplicate."""
    name = name.strip()
    with get_connection() as conn:
        q = "SELECT id, price FROM wishlist_items WHERE name = ? AND category = ?"
        params: list[Any] = [name, category]
        if exclude_id is not None:
            q += " AND id != ?"
            params.append(exclude_id)
        for _rid, existing_price in conn.execute(q, params).fetchall():
            if _price_equal(existing_price, price):
                return True
    return False


def create_item(
    name: str,
    category: str,
    priority: str,
    status: str,
    price: float | None,
    notes: str | None,
    url: str | None,
) -> None:
    if status not in STATUSES:
        status = "PLANNED"
    now = _utc_now_iso()
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO wishlist_items
            (name, price, category, priority, status, notes, url, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                name.strip(),
                price,
                category,
                priority,
                status,
                notes or None,
                url or None,
                now,
                now,
            ),
        )
        conn.commit()


def list_items(
    category_filter: str | None = None,
    priority_filter: str | None = None,
    status_filter: str | None = None,
) -> list[sqlite3.Row]:
    q = "SELECT * FROM wishlist_items WHERE 1=1"
    params: list[Any] = []
    if category_filter and category_filter != "All":
        q += " AND category = ?"
        params.append(category_filter)
    if priority_filter and priority_filter != "All":
        q += " AND priority = ?"
        params.append(priority_filter)
    if status_filter and status_filter != "All":
        q += " AND status = ?"
        params.append(status_filter)
    q += " ORDER BY CASE priority WHEN 'NOW' THEN 1 WHEN 'SOON' THEN 2 ELSE 3 END, updated_at DESC"
    with get_connection() as conn:
        return list(conn.execute(q, params).fetchall())


def get_item(item_id: int) -> sqlite3.Row | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM wishlist_items WHERE id = ?", (item_id,)
        ).fetchone()
        return row


def update_item(
    item_id: int,
    name: str,
    category: str,
    priority: str,
    status: str,
    price: float | None,
    notes: str | None,
    url: str | None,
) -> None:
    if status not in STATUSES:
        status = "PLANNED"
    now = _utc_now_iso()
    with get_connection() as conn:
        conn.execute(
            """
            UPDATE wishlist_items SET
                name = ?, price = ?, category = ?, priority = ?, status = ?,
                notes = ?, url = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                name.strip(),
                price,
                category,
                priority,
                status,
                notes or None,
                url or None,
                now,
                item_id,
            ),
        )
        conn.commit()


def delete_item(item_id: int) -> None:
    with get_connection() as conn:
        conn.execute("DELETE FROM wishlist_items WHERE id = ?", (item_id,))
        conn.commit()


def wishlist_snapshot_text() -> str:
    """
    Plain-text snapshot of all items for AI Advisor context.
    One line per item; empty DB returns a clear sentence.
    """
    rows = list_items()
    if not rows:
        return "WISHLIST IS EMPTY — there are no items. Tell the user to add items first; do not invent any."
    lines: list[str] = []
    for r in rows:
        price_s = f"{r['price']:.2f} USD" if r["price"] is not None else "unknown"
        notes = (r["notes"] or "").replace("\n", " ").strip() or "—"
        url = (r["url"] or "").strip() or "—"
        lines.append(
            f"id={r['id']}: {r['name']} | price={price_s} | category={r['category']} | "
            f"priority={r['priority']} | status={r['status']} | notes={notes} | url={url}"
        )
    return (
        "These are the ONLY wishlist items (do not invent others):\n"
        + "\n".join(lines)
    )


def fetch_all_for_export() -> list[sqlite3.Row]:
    with get_connection() as conn:
        return list(
            conn.execute(
                f"""
                SELECT {", ".join(EXPORT_COLUMNS)}
                FROM wishlist_items
                ORDER BY id
                """
            ).fetchall()
        )


def export_csv_string() -> str:
    rows = fetch_all_for_export()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(EXPORT_COLUMNS)
    for r in rows:
        w.writerow([r[c] for c in EXPORT_COLUMNS])
    return buf.getvalue()


def dashboard_stats() -> dict[str, Any]:
    with get_connection() as conn:
        total = conn.execute(
            "SELECT COUNT(*), COALESCE(SUM(price), 0) FROM wishlist_items"
        ).fetchone()
        planned = conn.execute(
            """
            SELECT COUNT(*), COALESCE(SUM(price), 0) FROM wishlist_items
            WHERE status = 'PLANNED'
            """
        ).fetchone()
        bought = conn.execute(
            """
            SELECT COUNT(*), COALESCE(SUM(price), 0) FROM wishlist_items
            WHERE status = 'BOUGHT'
            """
        ).fetchone()
        by_cat = conn.execute(
            """
            SELECT category, COUNT(*) AS cnt, COALESCE(SUM(price), 0) AS total_price
            FROM wishlist_items
            GROUP BY category
            ORDER BY category
            """
        ).fetchall()
        by_pri = conn.execute(
            """
            SELECT priority, COUNT(*) AS cnt, COALESCE(SUM(price), 0) AS total_price
            FROM wishlist_items
            GROUP BY priority
            ORDER BY CASE priority WHEN 'NOW' THEN 1 WHEN 'SOON' THEN 2 ELSE 3 END
            """
        ).fetchall()
        buy_now = conn.execute(
            """
            SELECT id, name, price, category, priority, notes, url
            FROM wishlist_items
            WHERE priority = 'NOW' AND status = 'PLANNED'
            ORDER BY updated_at DESC
            """
        ).fetchall()
    return {
        "count": int(total[0]),
        "sum_price": float(total[1]),
        "planned_count": int(planned[0]),
        "planned_sum": float(planned[1]),
        "bought_count": int(bought[0]),
        "bought_sum": float(bought[1]),
        "by_category": by_cat,
        "by_priority": by_pri,
        "buy_now": buy_now,
    }

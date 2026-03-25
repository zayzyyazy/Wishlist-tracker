"""
Wishlist Planner — Streamlit + SQLite (local, single-user).
"""

from __future__ import annotations

import io
import sqlite3

import pandas as pd
import streamlit as st

import ai_advisor
import ai_suggest
import database as db

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

st.set_page_config(
    page_title="Wishlist Planner",
    page_icon="📝",
    layout="wide",
)

db.init_db()

if "dashboard_focus_category" not in st.session_state:
    st.session_state.dashboard_focus_category = None
if "advisor_messages" not in st.session_state:
    st.session_state.advisor_messages = []
if "advisor_prev_response_id" not in st.session_state:
    st.session_state.advisor_prev_response_id = None

st.markdown(
    """
    <style>
        .stApp {
            background: linear-gradient(180deg, #faf8f5 0%, #f2efe8 55%, #ebe6dd 100%);
        }
        [data-testid="stSidebar"] {
            background: linear-gradient(180deg, #f7f4ef 0%, #efe9df 100%);
        }
        .wish-section {
            padding: 0.75rem 0 0.35rem 0;
            border-bottom: 1px solid rgba(90, 70, 50, 0.12);
            margin-bottom: 0.5rem;
        }
    </style>
    """,
    unsafe_allow_html=True,
)

st.title("📝 Wishlist Planner")
st.caption("Your personal list — by category, priority, and what you’ve already grabbed.")

page = st.sidebar.radio(
    "Go to",
    [
        "Dashboard",
        "Add Item",
        "All Items",
        "Backup & Import",
        "AI Advisor",
    ],
    label_visibility="collapsed",
)
st.sidebar.markdown("---")
st.sidebar.markdown("**Local SQLite:** `wishlist.db` in this folder.")
if ai_suggest.api_key_configured():
    st.sidebar.caption("OpenAI: key detected — suggestions & advisor available.")
else:
    st.sidebar.caption(
        "OpenAI: optional — set env `OPENAI_API_KEY` or Streamlit secrets; CRUD & CSV work without."
    )


def fmt_money(x: float | None) -> str:
    if x is None:
        return "—"
    return f"${x:,.2f}"


def row_dict(r: sqlite3.Row) -> dict:
    return {k: r[k] for k in r.keys()}


# Accent color + emoji per category (dashboard cards)
CATEGORY_THEME: dict[str, tuple[str, str]] = {
    "Home": ("#5B8FA8", "🏠"),
    "Tech": ("#7C6CF0", "💻"),
    "Personal": ("#C97B63", "👤"),
    "Clothing": ("#B87A9E", "👕"),
    "Beauty": ("#E8A0BF", "✨"),
    "Pets": ("#7DAF7E", "🐾"),
    "Other": ("#A89F91", "📦"),
}


def _norm_header(h: str) -> str:
    return str(h).strip().lower().replace(" ", "_")


def _canonical_field(norm: str) -> str | None:
    aliases = {
        "id": "id",
        "name": "name",
        "item": "name",
        "title": "name",
        "price": "price",
        "estimated_price": "price",
        "category": "category",
        "priority": "priority",
        "status": "status",
        "notes": "notes",
        "note": "notes",
        "url": "url",
        "link": "url",
        "created_at": "created_at",
        "updated_at": "updated_at",
    }
    return aliases.get(norm)


def _coerce_category(raw: str | None) -> str:
    if not raw or not str(raw).strip():
        return "Other"
    t = str(raw).strip()
    for c in db.CATEGORIES:
        if c.upper() == t.upper():
            return c
    return "Other"


def _coerce_priority(raw: str | None) -> str:
    if not raw or not str(raw).strip():
        return "SOON"
    t = str(raw).strip().upper()
    return t if t in db.PRIORITIES else "SOON"


def _coerce_status(raw: str | None) -> str:
    if not raw or not str(raw).strip():
        return "PLANNED"
    t = str(raw).strip().upper()
    return t if t in db.STATUSES else "PLANNED"


def import_csv_bytes(data: bytes) -> tuple[int, int, list[str]]:
    """
    Import rows from CSV bytes.
    Duplicate rule: same name + category + price (including both empty/null price) → skip.
    Returns (imported_count, skipped_count, skip_reasons_sample).
    """
    imported = 0
    skipped = 0
    reasons: list[str] = []
    max_reasons = 30

    try:
        df = pd.read_csv(io.BytesIO(data))
    except Exception as e:
        return 0, 0, [f"Could not read CSV: {e}"]

    if df.empty:
        return 0, 0, ["CSV has no data rows."]

    rename: dict[str, str] = {}
    for col in df.columns:
        canon = _canonical_field(_norm_header(col))
        if canon:
            rename[col] = canon
    df = df.rename(columns=rename)

    if "name" not in df.columns:
        return 0, 0, ["Missing a name column (expected header like name, title, or item)."]

    for offset, (_, row) in enumerate(df.iterrows()):
        line = offset + 2  # header row + 1-based data rows
        try:
            name_val = row.get("name")
            name = "" if pd.isna(name_val) else str(name_val).strip()
            if not name:
                skipped += 1
                if len(reasons) < max_reasons:
                    reasons.append(f"Row {line}: empty name")
                continue

            price_raw = row.get("price")
            if price_raw is None or (isinstance(price_raw, float) and pd.isna(price_raw)):
                price_in = ""
            else:
                price_in = str(price_raw).strip()
            price, perr = db.parse_price(price_in)
            if perr:
                skipped += 1
                if len(reasons) < max_reasons:
                    reasons.append(f"Row {line}: {perr}")
                continue

            cat_raw = row.get("category")
            cat_s = (
                None
                if cat_raw is None or (isinstance(cat_raw, float) and pd.isna(cat_raw))
                else str(cat_raw)
            )
            category = _coerce_category(cat_s)

            pri_raw = row.get("priority")
            pri_s = (
                None
                if pri_raw is None or (isinstance(pri_raw, float) and pd.isna(pri_raw))
                else str(pri_raw)
            )
            priority = _coerce_priority(pri_s)

            st_raw = row.get("status")
            st_s = (
                None
                if st_raw is None or (isinstance(st_raw, float) and pd.isna(st_raw))
                else str(st_raw)
            )
            status = _coerce_status(st_s)

            notes_val = row.get("notes")
            notes = (
                None
                if notes_val is None
                or (isinstance(notes_val, float) and pd.isna(notes_val))
                else str(notes_val).strip()
            ) or None

            url_val = row.get("url")
            url = (
                None
                if url_val is None
                or (isinstance(url_val, float) and pd.isna(url_val))
                else str(url_val).strip()
            ) or None

            if db.duplicate_exists(name, category, price):
                skipped += 1
                if len(reasons) < max_reasons:
                    reasons.append(
                        f"Row {line}: duplicate (same name, category, price as existing row)"
                    )
                continue

            db.create_item(
                name=name,
                category=category,
                priority=priority,
                status=status,
                price=price,
                notes=notes,
                url=url,
            )
            imported += 1
        except Exception as e:
            skipped += 1
            if len(reasons) < max_reasons:
                reasons.append(f"Row {line}: error — {e}")

    return imported, skipped, reasons


# --- Dashboard ---
if page == "Dashboard":
    st.markdown('<p class="wish-section"><strong>Dashboard</strong></p>', unsafe_allow_html=True)
    stats = db.dashboard_stats()

    st.markdown("##### At a glance")
    r1 = st.columns(4)
    with r1[0]:
        with st.container(border=True):
            st.metric("Items (all)", stats["count"])
    with r1[1]:
        with st.container(border=True):
            st.metric("Estimated total", fmt_money(stats["sum_price"]))
    with r1[2]:
        with st.container(border=True):
            st.metric("Planned", f"{stats['planned_count']} · {fmt_money(stats['planned_sum'])}")
    with r1[3]:
        with st.container(border=True):
            st.metric("Bought", f"{stats['bought_count']} · {fmt_money(stats['bought_sum'])}")

    st.divider()
    st.markdown("##### Buy next — priority *Now* & still *Planned*")
    buy_now = stats["buy_now"]
    if buy_now:
        bn = []
        for r in buy_now:
            bn.append(
                {
                    "Name": r["name"],
                    "Price": fmt_money(r["price"]),
                    "Category": r["category"],
                    "Notes": r["notes"] or "",
                    "URL": r["url"] or "",
                }
            )
        st.dataframe(pd.DataFrame(bn), use_container_width=True, hide_index=True)
    else:
        st.info(
            "Nothing here yet. Mark something as priority **Now** on **All Items**, "
            "or add a new item — this list is your “shop soon” lane."
        )

    st.divider()
    st.markdown("##### By category")
    st.caption("Tap **View items** to see everything in that category on the dashboard.")

    by_cat_map = {row["category"]: row for row in stats["by_category"]}
    n_cat = len(db.CATEGORIES)
    mid = (n_cat + 1) // 2
    row_a, row_b = db.CATEGORIES[:mid], db.CATEGORIES[mid:]

    def render_cat_row(cats: list[str]) -> None:
        cols = st.columns(len(cats))
        for col, cat in zip(cols, cats):
            color, emoji = CATEGORY_THEME.get(cat, ("#888888", "📁"))
            row = by_cat_map.get(cat)
            cnt = int(row["cnt"]) if row else 0
            tot = float(row["total_price"]) if row else 0.0
            with col:
                with st.container(border=True):
                    st.markdown(
                        f'<p style="margin:0 0 0.35rem 0;padding:0.2rem 0 0.2rem 0.45rem;'
                        f"border-left:4px solid {color};border-radius:4px;"
                        f'background:rgba(255,255,255,0.55);"><strong>{emoji} {cat}</strong></p>',
                        unsafe_allow_html=True,
                    )
                    st.caption(f"{cnt} items · {fmt_money(tot)}")
                    if st.button(
                        "View items",
                        key=f"dash_view_{cat}",
                        use_container_width=True,
                    ):
                        st.session_state.dashboard_focus_category = cat
                        st.rerun()

    if stats["count"] == 0:
        st.info("Your list is empty — add something from **Add Item** to see category cards fill in.")
    else:
        render_cat_row(row_a)
        if row_b:
            render_cat_row(row_b)

    focus = st.session_state.dashboard_focus_category
    if focus and focus in db.CATEGORIES:
        st.divider()
        st.markdown(f"##### Browsing: **{focus}**")
        c_clear, _ = st.columns([1, 3])
        with c_clear:
            if st.button("Clear category view", key="dash_clear_focus"):
                st.session_state.dashboard_focus_category = None
                st.rerun()
        cat_rows = db.list_items(category_filter=focus)
        if not cat_rows:
            st.warning("No items in this category (counts may be from earlier data). Refresh if needed.")
        else:
            show = []
            for r in cat_rows:
                show.append(
                    {
                        "Name": r["name"],
                        "Price": fmt_money(r["price"]),
                        "Priority": db.PRIORITY_LABELS[r["priority"]],
                        "Status": db.STATUS_LABELS[r["status"]],
                        "Notes": r["notes"] or "",
                        "URL": r["url"] or "",
                    }
                )
            st.dataframe(pd.DataFrame(show), use_container_width=True, hide_index=True)
        st.caption("Tip: edit items under **All Items** with the category filter set the same way.")

    st.divider()
    st.markdown("##### By priority")
    if stats["by_priority"]:
        df_p = pd.DataFrame([row_dict(row) for row in stats["by_priority"]])
        df_p["Priority"] = df_p["priority"].map(db.PRIORITY_LABELS)
        df_p = df_p[["Priority", "cnt", "total_price"]]
        df_p.rename(
            columns={"cnt": "Items", "total_price": "Estimated total"},
            inplace=True,
        )
        df_p["Estimated total"] = df_p["Estimated total"].map(lambda x: fmt_money(x))
        st.dataframe(df_p, use_container_width=True, hide_index=True)
    else:
        st.info("No items yet — your priority breakdown will appear here once you add a few.")


# --- Add Item ---
elif page == "Add Item":
    st.markdown('<p class="wish-section"><strong>Add item</strong></p>', unsafe_allow_html=True)

    name = st.text_input("Name *", placeholder="e.g. Desk lamp", key="add_name")
    price_in = st.text_input(
        "Estimated price (USD)", placeholder="Optional", key="add_price"
    )
    category = st.selectbox(
        "Category *",
        db.CATEGORIES,
        key="add_category_sel",
    )
    priority = st.selectbox(
        "Priority *",
        db.PRIORITIES,
        format_func=lambda p: db.PRIORITY_LABELS[p],
        key="add_priority_sel",
    )
    status = st.selectbox(
        "Status *",
        db.STATUSES,
        format_func=lambda s: db.STATUS_LABELS[s],
        key="add_status_sel",
    )
    notes = st.text_area("Notes", placeholder="Optional", key="add_notes")
    url = st.text_input("Link (URL)", placeholder="https://…", key="add_url")

    col_a, col_b = st.columns(2)
    with col_a:
        suggest_add = st.button("Suggest category + priority")
    with col_b:
        save_add = st.button("Save item", type="primary")

    if suggest_add:
        if not name or not str(name).strip():
            st.warning("Enter a name first so the AI has something to work with.")
        else:
            price, _err = db.parse_price(price_in)
            cat, pri, ai_err = ai_suggest.suggest_category_priority(
                str(name), notes, url, price
            )
            if ai_err:
                st.warning(ai_err)
            elif cat and pri:
                st.session_state.add_category_sel = cat
                st.session_state.add_priority_sel = pri
                st.success(f"Applied suggestion: **{cat}**, **{db.PRIORITY_LABELS[pri]}**.")
                st.rerun()

    if save_add:
        if not name or not str(name).strip():
            st.error("Name is required.")
        else:
            price, err = db.parse_price(price_in)
            if err:
                st.error(err)
            else:
                db.create_item(
                    name=str(name),
                    category=category,
                    priority=priority,
                    status=status,
                    price=price,
                    notes=(str(notes).strip() or None) if notes else None,
                    url=(str(url).strip() or None) if url else None,
                )
                st.success("Item saved.")
                for k in (
                    "add_name",
                    "add_price",
                    "add_notes",
                    "add_url",
                ):
                    if k in st.session_state:
                        st.session_state[k] = ""
                st.session_state.add_category_sel = db.CATEGORIES[0]
                st.session_state.add_priority_sel = db.PRIORITIES[0]
                st.session_state.add_status_sel = db.STATUSES[0]
                st.rerun()


# --- Backup & Import ---
elif page == "Backup & Import":
    st.markdown('<p class="wish-section"><strong>Backup & Import</strong></p>', unsafe_allow_html=True)
    st.markdown(
        """
Export your full wishlist as CSV, or import rows from a CSV file.

**Duplicate rule on import:** if a row has the same **name**, **category**, and **price**
(including blank price) as an item already in the database, that row is **skipped**.
        """
    )

    csv_data = db.export_csv_string()
    st.download_button(
        label="Download wishlist as CSV",
        data=csv_data.encode("utf-8"),
        file_name="wishlist_export.csv",
        mime="text/csv",
        type="primary",
    )

    st.divider()
    st.subheader("Import CSV")
    up = st.file_uploader("Choose a CSV file", type=["csv"])
    if up is not None:
        raw = up.getvalue()
        if st.button("Import into database"):
            imp, skip, msgs = import_csv_bytes(raw)
            st.success(f"Imported **{imp}** row(s). Skipped **{skip}** row(s).")
            if msgs:
                with st.expander("Skip / error details (first rows)"):
                    st.text("\n".join(msgs))


# --- AI Advisor ---
elif page == "AI Advisor":
    st.markdown('<p class="wish-section"><strong>AI Advisor</strong></p>', unsafe_allow_html=True)
    st.caption(
        "Ask budgeting and prioritization questions using your real wishlist. "
        "Examples: “I have €100 — what should I prioritize?”, "
        "“What should I buy now from Tech?”, “What can I postpone?”"
    )

    if not ai_suggest.api_key_configured():
        st.info(
            "**AI Advisor needs an API key.** Add `OPENAI_API_KEY` to your environment "
            "(or `.env` in this folder). Everything else in the app keeps working without it."
        )
    else:
        for msg in st.session_state.advisor_messages:
            with st.chat_message(msg["role"]):
                st.markdown(msg["content"])

        if st.button("Clear this chat", key="advisor_clear"):
            st.session_state.advisor_messages = []
            st.session_state.advisor_prev_response_id = None
            st.rerun()

        prompt = st.chat_input("Ask about your wishlist…")
        if prompt:
            st.session_state.advisor_messages.append({"role": "user", "content": prompt})
            with st.spinner("Thinking with your latest list…"):
                reply, new_id, err = ai_advisor.ask_advisor(
                    prompt,
                    st.session_state.advisor_prev_response_id,
                )
            if err:
                st.session_state.advisor_messages.append(
                    {"role": "assistant", "content": f"_{err}_"}
                )
            else:
                st.session_state.advisor_prev_response_id = new_id
                st.session_state.advisor_messages.append({"role": "assistant", "content": reply})
            st.rerun()


# --- All Items ---
elif page == "All Items":
    st.markdown('<p class="wish-section"><strong>All items</strong></p>', unsafe_allow_html=True)

    fc1, fc2, fc3 = st.columns(3)
    with fc1:
        cat_f = st.selectbox("Filter category", ["All"] + db.CATEGORIES)
    with fc2:
        pri_f = st.selectbox(
            "Filter priority",
            ["All"] + db.PRIORITIES,
            format_func=lambda x: "All" if x == "All" else db.PRIORITY_LABELS[x],
        )
    with fc3:
        stat_f = st.selectbox(
            "Filter status",
            ["All"] + db.STATUSES,
            format_func=lambda x: "All" if x == "All" else db.STATUS_LABELS[x],
        )

    rows = db.list_items(
        category_filter=cat_f,
        priority_filter=pri_f,
        status_filter=stat_f,
    )

    if not rows:
        st.info(
            "No items match these filters — try **All** for category, priority, or status, "
            "or add something new under **Add Item**."
        )
    else:
        display = []
        for r in rows:
            display.append(
                {
                    "id": r["id"],
                    "Name": r["name"],
                    "Price": fmt_money(r["price"]),
                    "Category": r["category"],
                    "Priority": db.PRIORITY_LABELS[r["priority"]],
                    "Status": db.STATUS_LABELS[r["status"]],
                    "Notes": r["notes"] or "",
                    "URL": r["url"] or "",
                }
            )
        st.dataframe(
            pd.DataFrame(display).drop(columns=["id"]),
            use_container_width=True,
            hide_index=True,
        )

        st.divider()
        st.subheader("Edit or delete")

        ids = [r["id"] for r in rows]
        labels = [f"{r['name']} (#{r['id']})" for r in rows]

        def label_for(i: int) -> str:
            return labels[i]

        idx = st.selectbox(
            "Choose item",
            range(len(rows)),
            format_func=label_for,
        )
        item_id = ids[idx]
        item = db.get_item(item_id)
        if item is None:
            st.warning("That item no longer exists. Refresh the page.")
        else:
            tab_e, tab_d = st.tabs(["Edit", "Delete"])
            with tab_e:
                en = st.text_input("Name *", value=item["name"], key=f"e_name_{item_id}")
                ep = st.text_input(
                    "Estimated price (USD)",
                    value="" if item["price"] is None else str(item["price"]),
                    key=f"e_price_{item_id}",
                )
                ec = st.selectbox(
                    "Category *",
                    db.CATEGORIES,
                    index=db.CATEGORIES.index(item["category"])
                    if item["category"] in db.CATEGORIES
                    else 0,
                    key=f"e_cat_{item_id}",
                )
                epriority = st.selectbox(
                    "Priority *",
                    db.PRIORITIES,
                    index=db.PRIORITIES.index(item["priority"])
                    if item["priority"] in db.PRIORITIES
                    else 0,
                    format_func=lambda p: db.PRIORITY_LABELS[p],
                    key=f"e_pri_{item_id}",
                )
                estatus = st.selectbox(
                    "Status *",
                    db.STATUSES,
                    index=db.STATUSES.index(item["status"])
                    if item["status"] in db.STATUSES
                    else 0,
                    format_func=lambda s: db.STATUS_LABELS[s],
                    key=f"e_stat_{item_id}",
                )
                enotes = st.text_area("Notes", value=item["notes"] or "", key=f"e_notes_{item_id}")
                eurl = st.text_input("Link (URL)", value=item["url"] or "", key=f"e_url_{item_id}")

                if st.button("Suggest category + priority", key=f"sug_{item_id}"):
                    price_try, _ = db.parse_price(ep)
                    cat, pri, ai_err = ai_suggest.suggest_category_priority(
                        en, enotes, eurl, price_try
                    )
                    if ai_err:
                        st.warning(ai_err)
                    elif cat and pri:
                        st.session_state[f"e_cat_{item_id}"] = cat
                        st.session_state[f"e_pri_{item_id}"] = pri
                        st.success(
                            f"Suggestion: **{cat}**, **{db.PRIORITY_LABELS[pri]}** — "
                            "values updated above."
                        )
                        st.rerun()

                if st.button("Update item", type="primary", key=f"upd_{item_id}"):
                    if not en or not en.strip():
                        st.error("Name is required.")
                    else:
                        price, err = db.parse_price(ep)
                        if err:
                            st.error(err)
                        else:
                            db.update_item(
                                item_id,
                                name=en,
                                category=ec,
                                priority=epriority,
                                status=estatus,
                                price=price,
                                notes=enotes.strip() or None,
                                url=eurl.strip() or None,
                            )
                            st.success("Item updated.")
                            st.rerun()

            with tab_d:
                st.write(f"Delete **{item['name']}**? This cannot be undone.")
                if st.button("Delete item permanently", key=f"del_{item_id}"):
                    db.delete_item(item_id)
                    st.success("Deleted.")
                    st.rerun()

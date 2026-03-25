# Wishlist Planner

A small **Next.js** wishlist app with **Prisma + SQLite**, optional **OpenAI** suggestions, and a **Tauri** desktop shell for macOS.

The same repo also includes a **Streamlit + SQLite** wishlist (`app.py`, `requirements.txt`) for a simple Python deployment path.

## Streamlit Community Cloud (Python app)

### Local (unchanged)

```bash
pip install -r requirements.txt
streamlit run app.py
```

Optional AI: set `OPENAI_API_KEY` in your shell or in a **local** `.env` file (gitignored). Do **not** commit API keys.

### Deploy on Streamlit Community Cloud

1. Push this repository to **GitHub** (keep `.env`, `wishlist.db`, and `.streamlit/secrets.toml` out of git — see `.gitignore`).
2. Open [Streamlit Community Cloud](https://share.streamlit.io) and create a **New app**.
3. Connect your GitHub repo, pick the branch, and set **Main file path** to **`app.py`**.
4. Under app **Settings → Secrets**, paste your secrets TOML (format below) if you want OpenAI features on the hosted app.
5. Deploy.

### Secrets TOML (paste into Community Cloud)

Use **either** a top-level key **or** a nested block (the app supports both):

```toml
OPENAI_API_KEY = "sk-your-key-here"
```

```toml
[openai]
api_key = "sk-your-key-here"
```

Resolution order: **`OPENAI_API_KEY` environment variable** first, then **`st.secrets`**. If the key is missing, CRUD, CSV, and the rest of the app still work; only AI buttons and the AI Advisor stay disabled.

### SQLite on Community Cloud

The app still uses a **`wishlist.db` file** next to the code. On Streamlit Community Cloud, **local file persistence is not guaranteed**: the database may reset or differ across restarts, sleeps, or scaled instances. Use the hosted app for demos or light personal use, or plan a **hosted database** later if you need durable shared data.

---

## Prerequisites

- **Node.js** 20+ (LTS recommended)
- **npm**
- **Rust** and **macOS Xcode Command Line Tools** — only if you use Tauri (`rustc`, `cargo`)

## Local web (browser)

```bash
npm install
npx prisma migrate dev
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

Copy `.env.example` to `.env` and adjust if needed.

| Variable            | Required | Purpose                                      |
| ------------------- | -------- | -------------------------------------------- |
| `DATABASE_URL`      | Yes      | SQLite file URL for Prisma (see `.env.example`) |
| `OPENAI_API_KEY`    | No       | Enables “Suggest with AI” on the item edit page |

If `OPENAI_API_KEY` is missing, the app runs normally; AI buttons show a clear message when used.

**Desktop release:** the bundled app does **not** read your project `.env`. It uses its own SQLite file under the app’s **Application Support** folder (see below).

## Tauri desktop (macOS)

### Install Rust (once)

Follow [https://www.rust-lang.org/tools/install](https://www.rust-lang.org/tools/install), then:

```bash
xcode-select --install
```

### First-time `npm install`

`postinstall` runs `prisma generate` and **`scripts/ensure-tauri-resources.mjs`**, which:

- Creates a small **`desktop-server/`** stub (so Tauri’s build can resolve bundle paths)
- Downloads a **macOS Node.js binary** into **`src-tauri/bundled-node/`** (needed for the self-contained `.app`)

You need network access on the first install (or first time those folders are missing).

### Development (Next + desktop window)

Starts the Next dev server and opens the Tauri window pointed at it (no bundled server):

```bash
npm run tauri:dev
```

### Self-contained release build (`.app` + `.dmg`)

```bash
npm run tauri:build
```

This runs **`build:desktop`** first (`next build` with **standalone** output, copies assets into **`desktop-server/`**, builds a **pre-migrated SQLite template** for the bundle, ensures **bundled Node**), then builds the Tauri app.

The **release** `.app`:

- On first launch, **copies** the bundled empty database into your app data directory if `wishlist.db` is not there yet (no **Prisma CLI** at runtime)
- Starts the **bundled Next.js server** automatically (random localhost port)
- Opens the webview only after the server responds (or shows an error page + dialog if startup fails)
- Writes **`server.log`** next to the database for debugging

You do **not** need to run `npm run start` separately.

If `tauri build` fails with an error about `--ci`, your environment may set `CI=1`. The `tauri:build` script clears it; you can also run `unset CI` before `tauri build`.

Artifacts appear under `src-tauri/target/release/bundle/`.

### Limitations (desktop)

- **Architecture:** the bundled Node binary matches the machine that ran `npm install` / `ensure-tauri-resources` (e.g. Apple Silicon vs Intel). Build the app on the architecture you ship to.
- **Size:** the `.app` includes Node, the traced Next server, and Prisma — it is large compared to a static site.
- **Logs / DB:** look under **`~/Library/Application Support/com.wishlist.planner/`** (or your bundle identifier) for `wishlist.db` and `server.log`.
- **Schema upgrades:** new Prisma migrations are applied when you **rebuild** the desktop bundle (fresh template). Existing installs keep their current `wishlist.db`; if the schema drifts, you may need to remove that file once or handle upgrades separately (there is no `migrate deploy` in the packaged app).

## Scripts summary

| Command                 | Description |
| ----------------------- | ----------- |
| `npm run dev`           | Next.js dev server |
| `npm run build`         | Next.js production build (standalone layout under `.next/standalone`) |
| `npm run start`         | Next.js production server (`next start`) — **browser / manual use** |
| `npm run build:desktop` | Next standalone + `desktop-server/` + Prisma CLI + bundled Node |
| `npm run tauri:dev`     | Tauri dev + Next dev |
| `npm run tauri:build`   | `build:desktop` then Tauri release (macOS `.dmg` target) |

## Tech stack

- Next.js App Router, TypeScript, Tailwind CSS  
- Prisma 7 + SQLite (`better-sqlite3` adapter)  
- Tauri 2  

## Learn more

- [Next.js](https://nextjs.org/docs)  
- [Prisma](https://www.prisma.io/docs)  
- [Tauri](https://v2.tauri.app/start/)  

/**
 * After `next build` with output: "standalone", copies traced server + static
 * assets into desktop-server/, builds a pre-migrated SQLite template for the
 * packaged app (no Prisma CLI at desktop runtime), and ensures bundled Node.
 */
import { execSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { downloadBundledNodeIfNeeded } from "./ensure-tauri-resources.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const standalone = join(root, ".next", "standalone");
const out = join(root, "desktop-server");

function ensureStandalone() {
  if (!existsSync(standalone)) {
    throw new Error(
      "Missing .next/standalone. Run `next build` with output: 'standalone' first.",
    );
  }
}

function copyServerTree() {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(standalone, out, { recursive: true });

  cpSync(join(root, ".next", "static"), join(out, ".next", "static"), {
    recursive: true,
  });

  const pub = join(root, "public");
  if (existsSync(pub)) {
    cpSync(pub, join(out, "public"), { recursive: true });
  }

  cpSync(join(root, "prisma"), join(out, "prisma"), { recursive: true });

  const prismaConfig = join(root, "prisma.config.ts");
  if (existsSync(prismaConfig)) {
    cpSync(prismaConfig, join(out, "prisma.config.ts"));
  }
}

/**
 * Fresh SQLite file with all migrations applied (build machine only).
 * Packaged app copies this into the user data dir on first launch.
 */
function buildBundledDbTemplate() {
  const tmplDir = join(out, "database-template");
  mkdirSync(tmplDir, { recursive: true });
  const tmplDb = join(tmplDir, "wishlist.db");
  if (existsSync(tmplDb)) {
    rmSync(tmplDb, { force: true });
  }

  const databaseUrl = pathToFileURL(tmplDb).href;
  console.log("Applying migrations to bundled DB template …");
  execSync("npx prisma migrate deploy", {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, CI: "", DATABASE_URL: databaseUrl },
  });

  if (!existsSync(tmplDb)) {
    throw new Error(`Expected template database at ${tmplDb}`);
  }
  console.log("Bundled DB template:", tmplDb);
}

function stripPostinstallHooks() {
  const pkgPath = join(out, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  delete pkg.scripts;
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));
}

async function main() {
  ensureStandalone();
  copyServerTree();
  stripPostinstallHooks();
  buildBundledDbTemplate();
  await downloadBundledNodeIfNeeded();

  const serverJs = join(out, "server.js");
  if (!existsSync(serverJs)) {
    throw new Error(
      `Tauri bundle prerequisite missing: ${serverJs}\n` +
        "The Next standalone output should include server.js.",
    );
  }
  const tmpl = join(out, "database-template", "wishlist.db");
  if (!existsSync(tmpl)) {
    throw new Error(`Missing bundled DB template: ${tmpl}`);
  }
  console.log("Verified:", serverJs);
  console.log("desktop-server ready at", out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

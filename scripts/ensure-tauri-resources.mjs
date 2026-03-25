/**
 * Ensures paths listed in tauri.conf.json bundle.resources exist so `cargo`/Tauri
 * can compile before the first full `npm run build:desktop`.
 *
 * - Creates a tiny desktop-server/ stub (overwritten by build:desktop).
 * - Downloads a macOS Node binary into src-tauri/bundled-node/bin/node.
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
import { createWriteStream } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { pipeline } from "node:stream/promises";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const tauriRoot = join(root, "src-tauri");
const bundledNodeDir = join(tauriRoot, "bundled-node");
const bundledNodeBin = join(bundledNodeDir, "bin", "node");

export const NODE_VERSION = "20.18.1";

export function ensureDesktopServerStub() {
  const out = join(root, "desktop-server");
  const serverJs = join(out, "server.js");
  if (existsSync(serverJs)) {
    return;
  }
  mkdirSync(out, { recursive: true });
  writeFileSync(
    join(out, "package.json"),
    JSON.stringify({ name: "desktop-server-stub", private: true }, null, 2),
  );
  writeFileSync(
    serverJs,
    `// Placeholder until \`npm run build:desktop\` runs.\n` +
      `require("http")\n` +
      `  .createServer((_, res) => {\n` +
      `    res.statusCode = 503;\n` +
      `    res.end("Run npm run build:desktop before tauri build.\\n");\n` +
      `  })\n` +
      `  .listen(Number(process.env.PORT) || 39999, "127.0.0.1");\n`,
  );
}

export async function downloadBundledNodeIfNeeded() {
  if (existsSync(bundledNodeBin)) {
    return;
  }

  const arch = process.arch === "arm64" ? "arm64" : "x64";
  const base = `node-v${NODE_VERSION}-darwin-${arch}`;
  const tarball = `${base}.tar.gz`;
  const url = `https://nodejs.org/dist/v${NODE_VERSION}/${tarball}`;
  const tmpDir = join(tauriRoot, ".node-download-tmp");
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });
  const tarPath = join(tmpDir, tarball);

  console.log("Downloading Node.js", NODE_VERSION, arch, "for Tauri bundle…");
  const res = await fetch(url);
  if (!res.ok || !res.body) {
    throw new Error(`Failed to download Node: ${url} (${res.status})`);
  }
  await pipeline(res.body, createWriteStream(tarPath));

  execSync(`tar -xzf "${tarPath}" -C "${tmpDir}"`, { stdio: "inherit" });

  const extracted = join(tmpDir, base, "bin", "node");
  if (!existsSync(extracted)) {
    throw new Error(`Expected Node binary at ${extracted}`);
  }

  rmSync(bundledNodeDir, { recursive: true, force: true });
  mkdirSync(join(bundledNodeDir, "bin"), { recursive: true });
  cpSync(extracted, bundledNodeBin);
  execSync(`chmod +x "${bundledNodeBin}"`);

  rmSync(tmpDir, { recursive: true, force: true });
  console.log("Bundled Node at", bundledNodeBin);
}

async function main() {
  ensureDesktopServerStub();
  await downloadBundledNodeIfNeeded();
}

const isMain =
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url;
if (isMain) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}


import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = SCRIPT_DIR;
const TARGET = path.join(BACKEND_ROOT, "src");
const BACKUP = path.join(BACKEND_ROOT, ".auctora-backup");

const IGNORE = new Set([
  "node_modules",
  ".git",
  ".auctora-backup"
]);

async function walk(dir, output = []) {
  const entries = await fs.readdir(dir, {
    withFileTypes: true
  });

  for (const entry of entries) {
    if (IGNORE.has(entry.name)) continue;

    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      await walk(full, output);
    } else {
      output.push(full);
    }
  }

  return output;
}

async function main() {
  console.log("AUCTORA: locating backend files...");

  await fs.access(BACKEND_ROOT);

  const allFiles = await walk(BACKEND_ROOT);
  const candidates = [];

  for (const file of allFiles) {
    if (path.basename(file) !== "index.js") continue;

    if (path.resolve(file) === path.resolve(TARGET, "index.js")) {
      continue;
    }

    const content = await fs.readFile(file, "utf8");

    if (
      content.includes('from "hono"') &&
      content.includes("./middleware/authentication.js") &&
      content.includes("./routes/health.js")
    ) {
      candidates.push(file);
    }
  }

  if (candidates.length === 0) {
    throw new Error("Server index.js was not found.");
  }

  candidates.sort((a, b) => b.length - a.length);

  const sourceDir = path.dirname(candidates[0]);

  console.log("Found:", candidates[0]);

  const sourceFiles = await walk(sourceDir);

  for (const file of sourceFiles) {
    const relative = path.relative(sourceDir, file);
    const destination = path.join(TARGET, relative);

    if (path.resolve(file) === path.resolve(destination)) {
      continue;
    }

    const incoming = await fs.readFile(file);

    let existing = null;

    try {
      existing = await fs.readFile(destination);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }

    if (existing && existing.equals(incoming)) {
      continue;
    }

    if (existing) {
      const backupPath = path.join(BACKUP, relative);

      await fs.mkdir(path.dirname(backupPath), {
        recursive: true
      });

      await fs.copyFile(destination, backupPath);
      console.log("Backup created:", relative);
    }

    await fs.mkdir(path.dirname(destination), {
      recursive: true
    });

    await fs.copyFile(file, destination);
    console.log("Copied:", relative);
  }

  const entry = path.join(TARGET, "index.js");

  await fs.access(entry);

  const entryContent = await fs.readFile(entry, "utf8");

  const importPattern =
    /\b(?:from\s*|import\s*)["'](\.[^"']+)["']/g;

  let match;

  while ((match = importPattern.exec(entryContent)) !== null) {
    const importedPath = path.resolve(TARGET, match[1]);

    await fs.access(importedPath);

    console.log("Import found:", match[1]);
  }

  const wranglerPath = path.join(
    BACKEND_ROOT,
    "wrangler.toml"
  );

  const wrangler = await fs.readFile(wranglerPath, "utf8");

  if (!wrangler.includes('main = "src/index.js"')) {
    throw new Error("Incorrect Wrangler entrypoint.");
  }

  console.log("SUCCESS: src/index.js is ready.");
}

main().catch(error => {
  console.error("Organizer failed:", error);
  process.exitCode = 1;
});

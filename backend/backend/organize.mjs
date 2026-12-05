
import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const TARGET = path.join(ROOT, "src");
const BACKUP = path.join(ROOT, ".auctora-backup");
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
  console.log("AUCTORA organizer started.");

  const allFiles = await walk(ROOT);
  const candidates = [];

  for (const file of allFiles) {
    const relative = path.relative(ROOT, file)
      .split(path.sep)
      .join("/");

    const parts = relative.split("/");
    const srcIndex = parts.lastIndexOf("src");

    if (srcIndex === -1) continue;

    const suffix = parts.slice(srcIndex + 1);

    if (suffix.length === 0) continue;

    candidates.push({
      file,
      destination: path.join(TARGET, ...suffix),
      relative
    });
  }

  const planned = new Map();

  for (const item of candidates) {
    const key = path.resolve(item.destination);

    if (planned.has(key)) {
      const first = planned.get(key);

      const a = await fs.readFile(first.file);
      const b = await fs.readFile(item.file);

      if (!a.equals(b)) {
        throw new Error(
          `Conflicting files:\n${first.relative}\n${item.relative}`
        );
      }
    } else {
      planned.set(key, item);
    }
  }

  const operations = [];

  for (const item of planned.values()) {
    if (path.resolve(item.file) === path.resolve(item.destination)) {
      continue;
    }

    try {
      const existing = await fs.readFile(item.destination);
      const incoming = await fs.readFile(item.file);

      if (!existing.equals(incoming)) {
        throw new Error(
          `Destination already exists with different content: ${item.destination}`
        );
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      operations.push(item);
    }
  }

  if (operations.length === 0) {
    console.log("No files need copying.");
  }

  for (const item of operations) {
    const relative = path.relative(ROOT, item.file);

    const backupPath = path.join(BACKUP, relative);

    await fs.mkdir(path.dirname(backupPath), {
      recursive: true
    });

    await fs.copyFile(item.file, backupPath);

    await fs.mkdir(path.dirname(item.destination), {
      recursive: true
    });

    await fs.copyFile(item.file, item.destination);

    console.log(
      `Copied ${relative} -> ${path.relative(ROOT, item.destination)}`
    );
  }

  const entry = path.join(TARGET, "index.js");

  await fs.access(entry);

  console.log("Found src/index.js.");

  console.log("AUCTORA structure check completed.");
}

main().catch(error => {
  console.error("Organizer stopped:", error.message);
  process.exitCode = 1;
});

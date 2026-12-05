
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
  console.log("AUCTORA: locating the real server entrypoint...");

  const files = await walk(ROOT);

  const entries = [];

  for (const file of files) {
    if (path.basename(file) !== "index.js") continue;

    const content = await fs.readFile(file, "utf8");

    if (
      content.includes('from "hono"') &&
      content.includes("./middleware/authentication.js") &&
      content.includes("./routes/health.js")
    ) {
      entries.push(file);
    }
  }

  if (entries.length !== 1) {
    throw new Error(
      `Expected exactly one Hono entrypoint, found ${entries.length}.`
    );
  }

  const sourceDir = path.dirname(entries[0]);

  console.log("Entrypoint found:", path.relative(ROOT, entries[0]));

  const sourceFiles = await walk(sourceDir);
  const plan = [];

  for (const file of sourceFiles) {
    const relative = path.relative(sourceDir, file);
    const destination = path.join(TARGET, relative);

    if (path.resolve(file) === path.resolve(destination)) continue;

    let existing;

    try {
      existing = await fs.readFile(destination);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }

    const incoming = await fs.readFile(file);

    if (existing && existing.equals(incoming)) continue;

    plan.push({
      file,
      destination,
      relative
    });
  }

  for (const item of plan) {
    const backupPath = path.join(
      BACKUP,
      "conflicts",
      item.relative
    );

    await fs.mkdir(path.dirname(backupPath), {
      recursive: true
    });

    try {
      await fs.copyFile(item.destination, backupPath);
      console.log("Backed up existing:", item.relative);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }

    await fs.mkdir(path.dirname(item.destination), {
      recursive: true
    });

    await fs.copyFile(item.file, item.destination);

    console.log("Installed:", item.relative);
  }

  await fs.access(path.join(TARGET, "index.js"));

  console.log("SUCCESS: src/index.js is ready.");
}

main().catch(error => {
  console.error("Organizer stopped:", error.message);
  process.exitCode = 1;
});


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

function isInside(parent, child) {
  const relative = path.relative(parent, child);
  return relative === "" ||
    (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function importPaths(content) {
  const results = new Set();
  const pattern =
    /\b(?:from\s*|import\s*)["'](\.{1,2}\/[^"']+)["']/g;

  let match;

  while ((match = pattern.exec(content)) !== null) {
    results.add(match[1]);
  }

  const dynamicPattern =
    /\bimport\s*\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g;

  while ((match = dynamicPattern.exec(content)) !== null) {
    results.add(match[1]);
  }

  return [...results];
}

async function exists(file) {
  try {
    return (await fs.stat(file)).isFile();
  } catch {
    return false;
  }
}

function normalizeSuffix(specifier) {
  return specifier
    .replace(/\\/g, "/")
    .replace(/^(\.\.\/|\.\/)+/, "");
}

async function resolveSource(specifier, importer, allFiles) {
  const direct = path.resolve(
    path.dirname(importer),
    specifier
  );

  if (await exists(direct)) {
    return direct;
  }

  const suffix = normalizeSuffix(specifier);

  let candidates = allFiles.filter(file => {
    const relative = path.relative(BACKEND_ROOT, file)
      .replace(/\\/g, "/");

    return relative.endsWith(suffix);
  });

  if (candidates.length === 0) {
    throw new Error(
      `Dependency not found: ${specifier} imported by ${importer}`
    );
  }

  if (candidates.length > 1) {
    const ranked = candidates.map(file => {
      const relative = path.relative(BACKEND_ROOT, file)
        .replace(/\\/g, "/");

      let score = 0;

      if (relative.startsWith("backend/src/")) score += 5;
      if (relative.includes("/backend/src/")) score += 4;
      if (relative.includes("/src/")) score += 1;

      return { file, score };
    });

    ranked.sort((a, b) => b.score - a.score);

    if (ranked[0].score === ranked[1].score) {
      throw new Error(
        `Ambiguous dependency: ${specifier}. Candidates:\n` +
        candidates.join("\n")
      );
    }

    return ranked[0].file;
  }

  return candidates[0];
}

async function copySafely(source, destination) {
  if (path.resolve(source) === path.resolve(destination)) {
    return;
  }

  const incoming = await fs.readFile(source);

  let existing = null;

  try {
    existing = await fs.readFile(destination);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  if (existing && existing.equals(incoming)) {
    return;
  }

  if (existing) {
    const relative = path.relative(TARGET, destination);
    const backupPath = path.join(BACKUP, relative);

    await fs.mkdir(path.dirname(backupPath), {
      recursive: true
    });

    await fs.copyFile(destination, backupPath);

    console.log("Backup:", relative);
  }

  await fs.mkdir(path.dirname(destination), {
    recursive: true
  });

  await fs.copyFile(source, destination);

  console.log(
    "Copied:",
    path.relative(TARGET, destination)
  );
}

async function main() {
  console.log("AUCTORA: starting dependency-based assembly");

  await fs.access(BACKEND_ROOT);
  await fs.access(path.join(BACKEND_ROOT, "wrangler.toml"));
  await fs.access(path.join(BACKEND_ROOT, "package.json"));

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

  if (candidates.length !== 1) {
    throw new Error(
      `Expected one original Hono entrypoint; found ${candidates.length}:\n` +
      candidates.join("\n")
    );
  }

  const originalEntry = candidates[0];

  console.log(
    "Server entrypoint:",
    path.relative(BACKEND_ROOT, originalEntry)
  );

  const queue = [{
    source: originalEntry,
    destination: path.join(TARGET, "index.js")
  }];

  const processed = new Set();

  while (queue.length > 0) {
    const current = queue.shift();

    const destination = path.resolve(current.destination);

    if (!isInside(TARGET, destination)) {
      throw new Error(
        `Unsafe destination path: ${destination}`
      );
    }

    if (processed.has(destination)) continue;
    processed.add(destination);

    const content = await fs.readFile(
      current.source,
      "utf8"
    );

    await copySafely(current.source, destination);

    const dependencies = importPaths(content);

    for (const specifier of dependencies) {
      const sourceDependency = await resolveSource(
        specifier,
        current.source,
        allFiles
      );

      const destinationDependency = path.resolve(
        path.dirname(destination),
        specifier
      );

      if (!isInside(TARGET, destinationDependency)) {
        throw new Error(
          `Import escapes backend source directory: ${specifier}`
        );
      }

      queue.push({
        source: sourceDependency,
        destination: destinationDependency
      });
    }
  }

  const entry = path.join(TARGET, "index.js");

  await fs.access(entry);

  const wrangler = await fs.readFile(
    path.join(BACKEND_ROOT, "wrangler.toml"),
    "utf8"
  );

  if (!/^\s*main\s*=\s*"src\/index\.js"/m.test(wrangler)) {
    throw new Error("Incorrect Wrangler main entrypoint.");
  }

  console.log("--------------------------------");
  console.log("SUCCESS: backend assembly completed.");
  console.log("Entry:", path.relative(BACKEND_ROOT, entry));
  console.log("Processed files:", processed.size);
  console.log("--------------------------------");
}

main().catch(error => {
  console.error("AUCTORA ASSEMBLY FAILED:");
  console.error(error);
  process.exitCode = 1;
});


import fs from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve("backend/backend");
const SOURCE = path.join(ROOT, "src");
const WRANGLER = path.join(ROOT, "wrangler.toml");

async function walk(dir) {
  const result = [];

  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return result;
  }

  for (const entry of entries) {
    if (
      entry.name === "node_modules" ||
      entry.name === ".git" ||
      entry.name === ".auctora-backup"
    ) continue;

    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      result.push(...await walk(full));
    } else {
      result.push(full);
    }
  }

  return result;
}

async function main() {
  console.log("AUCTORA: проверка структуры...");

  const files = await walk(ROOT);
  const plan = [];
  const conflicts = [];

  for (const file of files) {
    const relative = path.relative(ROOT, file);
    const marker = `${path.sep}src${path.sep}`;
    const index = relative.lastIndexOf(marker);

    if (index < 0) continue;

    const suffix = relative.slice(index + marker.length);
    const destination = path.join(SOURCE, suffix);

    if (path.resolve(file) === path.resolve(destination)) continue;

    const sourceContent = await fs.readFile(file);

    try {
      const existing = await fs.readFile(destination);

      if (!existing.equals(sourceContent)) {
        conflicts.push({
          source: relative,
          destination: path.relative(ROOT, destination)
        });
      }
    } catch {
      plan.push({ file, destination, relative });
    }
  }

  if (conflicts.length) {
    console.error("\nНайдены файлы с разным содержимым:");
    for (const item of conflicts) {
      console.error(`Источник: ${item.source}`);
      console.error(`Назначение: ${item.destination}\n`);
    }
    console.error("Ничего не перемещено. Нужна проверка конфликтов.");
    process.exitCode = 1;
    return;
  }

  for (const item of plan) {
    await fs.mkdir(path.dirname(item.destination), {
      recursive: true
    });

    await fs.copyFile(item.file, item.destination);

    console.log(
      "Скопирован:",
      item.relative,
      "→",
      path.relative(ROOT, item.destination)
    );
  }

  console.log("\nПроверка главного файла...");

  const entry = path.join(SOURCE, "index.js");

  try {
    await fs.access(entry);
    console.log("Найден: backend/backend/src/index.js");
  } catch {
    console.error("Главный src/index.js пока не найден.");
    process.exitCode = 1;
    return;
  }

  const source = await fs.readFile(entry, "utf8");
  const importPattern =
    /(?:from\s*|import\s*)["'](\.[^"']+)["']/g;

  let match;
  const missing = [];

  while ((match = importPattern.exec(source)) !== null) {
    const specifier = match[1];

    if (!path.extname(specifier)) continue;

    const target = path.resolve(
      path.dirname(entry),
      specifier
    );

    try {
      await fs.access(target);
    } catch {
      missing.push(specifier);
    }
  }

  if (missing.length) {
    console.error("\nНе найдены файлы импортов:");
    missing.forEach(item => console.error("-", item));
    process.exitCode = 1;
    return;
  }

  console.log("Импорты главного файла проверены.");

  const config = await fs.readFile(WRANGLER, "utf8");
  const mainSetting = config.match(/^\s*main\s*=\s*"([^"]+)"/m);

  if (!mainSetting || mainSetting[1] !== "src/index.js") {
    console.error(
      'В wrangler.toml должно быть: main = "src/index.js"'
    );
    process.exitCode = 1;
    return;
  }

  console.log("Настройка Wrangler проверена.");
  console.log("Проверка завершена.");
}

main().catch(error => {
  console.error("Ошибка:", error);
  process.exitCode = 1;
});

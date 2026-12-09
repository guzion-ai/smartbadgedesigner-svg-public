// Creates data/badge-designer.sqlite from scripts/schema.sql, which drops and
// recreates both tables and reloads the sample templates.
//
//   npm run db:init          # refuses to clobber an existing database
//   npm run db:init -- --force   # delete it first, then rebuild
//
// Uses better-sqlite3 (already a dependency) so no sqlite3 CLI is needed.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import Database from "better-sqlite3";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const dataDir = path.join(root, "data");
const dbPath = path.join(dataDir, "badge-designer.sqlite");
const sqlPath = path.join(here, "schema.sql");

const force = process.argv.includes("--force");

if (fs.existsSync(dbPath) && !force) {
  console.error(
    `Refusing to overwrite ${path.relative(root, dbPath)}.\n` +
      "Re-run with --force to delete it and rebuild from scripts/schema.sql.",
  );
  process.exit(1);
}

// The -wal and -shm siblings belong to the old database; leaving them behind
// would let SQLite replay a journal against the file we just recreated.
for (const suffix of ["", "-wal", "-shm"]) {
  fs.rmSync(`${dbPath}${suffix}`, { force: true });
}

fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(dbPath);
db.exec(fs.readFileSync(sqlPath, "utf8"));

const { count } = db.prepare("SELECT COUNT(*) AS count FROM cardtemplate").get();
db.close();

console.log(
  `Created ${path.relative(root, dbPath)} with ${count} sample template${count === 1 ? "" : "s"}.`,
);

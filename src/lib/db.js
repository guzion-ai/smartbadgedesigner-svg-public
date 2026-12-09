import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { SEED_TEMPLATES } from "./seedTemplates";

const dataDir = path.join(process.cwd(), "data");
fs.mkdirSync(dataDir, { recursive: true });

const openDb = () => {
  const database = new Database(path.join(dataDir, "badge-designer.sqlite"));
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");

  database.exec(`
    CREATE TABLE IF NOT EXISTS cardtemplate (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      svg TEXT,
      front_svg TEXT,
      back_svg TEXT,
      width REAL,
      height REAL,
      width_unit TEXT DEFAULT 'px',
      height_unit TEXT DEFAULT 'px',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Migrate the original single-SVG schema if this database already exists.
  const columns = new Set(
    database.prepare("PRAGMA table_info(cardtemplate)").all().map((column) => column.name),
  );

  if (!columns.has("front_svg")) {
    database.exec("ALTER TABLE cardtemplate ADD COLUMN front_svg TEXT");
  }

  if (!columns.has("back_svg")) {
    database.exec("ALTER TABLE cardtemplate ADD COLUMN back_svg TEXT");
  }

  if (columns.has("svg")) {
    database
      .prepare(
        `
        UPDATE cardtemplate
        SET front_svg = COALESCE(front_svg, svg),
            back_svg = COALESCE(back_svg, '')
        WHERE front_svg IS NULL OR back_svg IS NULL
      `,
      )
      .run();
  }

  // The database file is not committed, so a fresh clone starts empty. Insert
  // the sample templates once to give the editor something to open; a user who
  // deletes them keeps an empty list, since this only fires on a zero-row table.
  const { count } = database.prepare("SELECT COUNT(*) AS count FROM cardtemplate").get();

  if (count === 0) {
    const insert = database.prepare(
      `
      INSERT INTO cardtemplate
        (id, name, description, front_svg, back_svg)
      VALUES (?, ?, ?, ?, ?)
    `,
    );

    const insertAll = database.transaction((templates) => {
      for (const template of templates) {
        insert.run(
          crypto.randomUUID(),
          template.name,
          template.description,
          template.front_svg,
          template.back_svg,
        );
      }
    });

    insertAll(SEED_TEMPLATES);
  }

  return database;
};

// Cache on globalThis so Next.js dev-mode module reloads reuse the same
// connection instead of re-opening the sqlite file on every HMR pass.
const db = globalThis.__badgeDesignerDb ?? openDb();
if (process.env.NODE_ENV !== "production") {
  globalThis.__badgeDesignerDb = db;
}

export default db;

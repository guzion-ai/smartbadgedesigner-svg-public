// Regenerates scripts/schema.sql from src/lib/seedTemplates.js so the SQL
// script and the app's first-run seeding never drift apart.
//
//   node scripts/generate-sql.mjs

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SEED_TEMPLATES } from "../src/lib/seedTemplates.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.join(here, "schema.sql");

// SQLite string literal: wrap in single quotes, double any inside.
const quote = (value) => `'${String(value).replaceAll("'", "''")}'`;

const header = `-- schema.sql - create the badge-designer database from scratch.
--
-- Generated from src/lib/seedTemplates.js. Regenerate with:
--   npm run db:sql
--
-- Usage (from the project root):
--   sqlite3 data/badge-designer.sqlite < scripts/schema.sql
--
-- The app also creates and seeds this database on first start
-- (src/lib/db.js), so this script is only needed to build the database
-- without booting the app, or to reset it back to the sample data.
--
-- WARNING: this drops cardtemplate and users before recreating them.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS cardtemplate;
DROP TABLE IF EXISTS users;

CREATE TABLE cardtemplate (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT,
  svg         TEXT,
  front_svg   TEXT,
  back_svg    TEXT,
  width       REAL,
  height      REAL,
  width_unit  TEXT DEFAULT 'px',
  height_unit TEXT DEFAULT 'px',
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE users (
  id         TEXT PRIMARY KEY,
  data_json  TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

BEGIN TRANSACTION;
`;

const inserts = SEED_TEMPLATES.map(
  (template) => `
-- ${template.name}
INSERT INTO cardtemplate (id, name, description, front_svg, back_svg) VALUES (
  ${quote(crypto.randomUUID())},
  ${quote(template.name)},
  ${quote(template.description)},
  ${quote(template.front_svg)},
  ${quote(template.back_svg)}
);
`,
).join("");

fs.writeFileSync(target, `${header}${inserts}\nCOMMIT;\n`, "utf8");

console.log(
  `Wrote ${path.relative(process.cwd(), target)} (${SEED_TEMPLATES.length} templates).`,
);

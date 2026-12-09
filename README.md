# SmartBadge Designer-SVG

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)
![Next.js](https://img.shields.io/badge/next.js-16-000000.svg?logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/react-19-61dafb.svg?logo=react&logoColor=white)
![SQLite](https://img.shields.io/badge/sqlite-better--sqlite3-07405e.svg?logo=sqlite&logoColor=white)

A local web app for designing dual-sided (front/back) ID/visitor badge
templates as SVG, binding dynamic data (text, images, barcodes) into them,
previewing the result, and printing badge-sized output.

## Stack

- **Next.js (App Router)** — single app serving both the UI and the API.
- **Built-in SVG editor** — first-party, no third-party editor dependency.
- `react-to-print`, `react-toastify`, `bwip-js` (barcodes).
- `better-sqlite3` (embedded SQLite), used directly from Next.js Route
  Handlers under `src/app/api/`.

## Project Structure

```
src/
  app/            Pages (App Router) and API routes (app/api/**/route.js)
  components/     Shell, Templates list, Template Editor (incl. SVG editor)
  api/            Client-side fetch wrapper (api.js)
  config/         App-wide config (appConfig.js)
  utils/          SVG data-binding, path/transform math, barcode helpers
  css/            Theme (theme.css)
  lib/            SQLite db singleton, API error helpers
data/             SQLite database file (badge-designer.sqlite)
LICENSE
SOLUTION_DESIGN.md   Detailed architecture and design notes
```

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3010` in a browser. The UI and the `/api/*` routes
are served by the same Next.js process — no separate server or proxy
needed.

`better-sqlite3` is held at 12.x on purpose: the 13.x releases publish no
prebuilt binaries, so installing them compiles from source and needs a
local C++ toolchain. The 12.x line ships prebuilds for current Node
versions, which keeps `npm install` working without one.

### Database

The SQLite database is not committed. On first start, `src/lib/db.js`
creates `data/badge-designer.sqlite`, applies the schema, and seeds the
six sample badges in `src/lib/seedTemplates.js` so the editor has
something to open.

To build or reset the database without starting the app:

```bash
npm run db:init            # create data/badge-designer.sqlite
npm run db:init -- --force # delete an existing one first, then rebuild
```

Both run `scripts/schema.sql`, which drops and recreates the tables and
reloads the samples. With the `sqlite3` CLI installed you can apply the
same file directly:

```bash
sqlite3 data/badge-designer.sqlite < scripts/schema.sql
```

`scripts/schema.sql` is generated from `src/lib/seedTemplates.js`. After
editing the seed templates, regenerate it with `npm run db:sql` so the
script and the app's first-run seeding stay in step.

For a production build:

```bash
npm run build
npm start
```

## Features

- Create, edit, clone, and delete badge templates (front and back SVG).
- Edit templates visually with the built-in SVG editor, or as raw SVG source.
- Bind dynamic fields (text, image, barcode) to SVG elements by `id`, with a
  live preview.
- Move, edit, and restyle elements directly on the canvas — including path
  point editing, transform controls, and text/anchor/spacing controls.
- Upload images that are inlined as data URIs, keeping each template a
  single self-contained SVG.
- Fine-grained SVG attribute editor with apply/discard staging.
- Print a badge at actual size (55mm x 91mm) directly from the browser.

## Documentation

See [SOLUTION_DESIGN.md](SOLUTION_DESIGN.md) for the full architecture,
data model, and API reference.

## License

MIT — see [LICENSE](LICENSE).

# SmartBadge Designer-SVG Badge— Solution Design

## 1. Overview

SmartBadge Designer-SVG is a local-first web application for designing dual-sided
(front/back) ID/visitor badge templates as SVG, binding dynamic data
(text, images, barcodes) into those templates, previewing the result, and
printing badge-sized output. It is a single-tenant tool: one Next.js app
(App Router) serving both the UI and its own `/api/*` Route Handlers,
backed by an embedded SQLite database — one process, one port.

```
┌─────────────────────────────────────────────┐
│                Next.js app (port 3010)        │
│  ┌───────────────┐        ┌─────────────────┐ │
│  │  App Router    │  HTTP  │  Route Handlers  │ │
│  │  pages (React) │ ─────▶ │  (/api/*)         │ │
│  └───────────────┘        └────────┬─────────┘ │
└──────────────────────────────────────┼──────────┘
                                        ▼
                           ┌──────────────────────┐
                           │  SQLite (WAL mode)   │
                           │  better-sqlite3      │
                           │  data/*.sqlite       │
                           └──────────────────────┘
```

## 2. Goals / Non-Goals

**Goals**
- Let a user author front/back badge SVG templates visually (via the
  built-in SVG editor) or as raw SVG source.
- Bind dynamic fields (text, image, barcode) by SVG element `id` so the same
  template can be rendered for many data records.
- Provide a live preview of the bound result and a print path sized to
  physical badge stock.
- Persist templates and badge-holder (`users`) data locally.

**Non-Goals**
- Multi-tenancy, auth/authorization, or remote deployment concerns — this is
  a local/single-user tool today.
- Bulk/batch badge printing or a queueing system.
- Server-side SVG rendering (all preview/print rendering happens client-side
  in the browser).

## 3. High-Level Architecture

### 3.1 App (`src/`)
- **Stack:** Next.js 16 (App Router), React 19 (function components +
  hooks), `react-toastify` for notifications, `react-to-print` for print,
  `bwip-js` for barcode rendering, `better-sqlite3` (synchronous, embedded
  SQLite, WAL journal mode). The visual SVG editor is **first-party** —
  there is no third-party editor dependency (see §6).
- **Routing** (`src/app/`), file-system based:
  | Path | Page | Notes |
  |---|---|---|
  | `/` | `app/page.jsx` | Landing page (server component) |
  | `/templates` | `app/templates/page.jsx` | List, create, clone, delete templates (client component) |
  | `/templates/new` | `app/templates/new/page.jsx` | Create flow — renders shared `TemplateEditorPage` |
  | `/templates/[id]/edit` | `app/templates/[id]/edit/page.jsx` | Edit flow — renders shared `TemplateEditorPage` with `id` |

  The app shell (`app-shell`, header, theme) is skipped on the editor routes
  so the editor can use the full viewport. This chrome logic lives in
  `src/components/Shell.jsx`, a client component rendered from the root
  `app/layout.jsx`, using `usePathname()` to decide what to show.

- **API** (`src/app/api/**/route.js`): Route Handlers replace the old
  Express routes, exposing the same CRUD surface for `templates` and
  `users` under `/api/*` (see §5). Shared helpers in `src/lib/apiError.js`
  normalize errors into `{ error: { code, message } }`, mirroring the old
  centralized Express error middleware. `src/lib/db.js` opens/creates
  `data/badge-designer.sqlite`, enables WAL + foreign keys, and runs
  idempotent `CREATE TABLE IF NOT EXISTS` + lightweight in-place migrations
  on every boot (see §4), caching the connection on `globalThis` so dev-mode
  module reloads don't reopen the file.

- **Theming** (`src/css/theme.css`): a single hand-authored dark "midnight"
  theme, expressed entirely as CSS custom properties (`--k-*` tokens:
  backgrounds, panel/border colors, accent gradient, text tiers, status
  colors, serif/sans font stacks, a 4px base radius). No CSS framework, no light/dark toggle — one fixed theme
  consumed by shared classes (`.panel`, `.btn`, `.btn-primary`, `.page-header`,
  `.app-nav`, etc.) and by inline `style` objects in components that
  reference the same tokens (e.g. `TemplateEditorPage`'s `styles` object).
  Imported once, globally, from the root `app/layout.jsx`.

- **Client/server boundary:** Pages and components that use state, effects,
  or browser APIs are marked `'use client'` (`Templates`,
  `TemplateEditorPage` and its hooks, `Shell`). The editor relies on
  browser-only APIs (`DOMParser`, `XMLSerializer`, pointer events), so it
  lives entirely inside the client boundary; because it is first-party code
  rather than a vendored bundle, no `next/dynamic(..., { ssr: false })`
  escape hatch is needed.

## 4. Data Model (SQLite)

### `cardtemplate`
| Column | Type | Notes |
|---|---|---|
| `id` | TEXT PK | `crypto.randomUUID()` |
| `name` | TEXT NOT NULL | |
| `description` | TEXT | |
| `svg` | TEXT | legacy single-sided column, retained for migration only |
| `front_svg` | TEXT | current front-side SVG markup |
| `back_svg` | TEXT | current back-side SVG markup |
| `width`, `height`, `width_unit`, `height_unit` | REAL/TEXT | reserved; not yet populated by the API |
| `created_at`, `updated_at` | TEXT | `CURRENT_TIMESTAMP`, `updated_at` bumped on every `PUT` |

**Migration behavior:** on boot, `src/lib/db.js` inspects `PRAGMA
table_info` and adds `front_svg`/`back_svg` if missing, then backfills them
from the legacy `svg` column for any row where they're still null
(`front_svg = COALESCE(front_svg, svg)`, `back_svg = COALESCE(back_svg,
'')`) — a one-time, additive, non-destructive migration that runs safely on
every startup.

### `users`
| Column | Type | Notes |
|---|---|---|
| `id` | TEXT PK | client-supplied or generated UUID |
| `data_json` | TEXT NOT NULL | arbitrary JSON blob (badge-holder field values) serialized as text |
| `created_at`, `updated_at` | TEXT | |

`users` is intentionally schema-less at the column level — the shape of a
badge holder's data is whatever fields the active template's SVG defines
(see §6.2), so it's stored as opaque JSON and parsed/serialized at the API
boundary.

## 5. API Surface

All responses are JSON; errors use `{ error: { code, message } }` with an
appropriate HTTP status. Unknown routes under `/api` return `404
API_NOT_FOUND` instead of Express's default HTML 404 page.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness check |
| GET | `/api/templates` | List templates (id, name, description, svg fields, timestamps), newest first |
| GET | `/api/templates/:id` | Full template row |
| POST | `/api/templates` | Create (`name` required; `description`/`front_svg`/`back_svg` optional strings) |
| PUT | `/api/templates/:id` | Partial update; falls back to existing/legacy values for omitted fields |
| DELETE | `/api/templates/:id` | Delete; 404 if not found |
| GET | `/api/users` | List badge-holder records, each with `data` parsed from `data_json` |
| GET | `/api/users/:id` | Single record |
| POST | `/api/users` | Create (`data` object required; `id` optional) |
| PUT | `/api/users/:id` | Replace `data` for an existing record |
| DELETE | `/api/users/:id` | Delete; 404 if not found |

Validation is hand-rolled per route (type/shape checks on the request body)
rather than via a schema library — appropriate given the small, stable
surface area.

The client's API layer (`src/api/api.js`) is a thin `fetch` wrapper
(`request()`) that: attaches `Content-Type: application/json` only when a
body is present, distinguishes network failures (`NETWORK_ERROR`, status 0)
from HTTP error responses, and normalizes both into `Error` objects carrying
`.code`/`.status`/`.body` so callers can branch on `error.code` uniformly.

## 6. Client Feature Design: Template Editor

`TemplateEditorPage.jsx` (`src/components/TemplateEditor/`) is the core
workspace, rendered by both the `/templates/new` and `/templates/[id]/edit`
pages. It composes focused hooks and presentational components rather than
one monolithic component:

```
TemplateEditorPage (shared client component)
├── useTemplatePersistence   — load-on-edit, save (create/update), error/success state
├── useSvgPlayground         — the visual editor engine: selection, drag, path/transform/text editing
├── useSvgAttributes         — parses current SVG into editable elements/attributes
├── usePreviewData           — derives bindable fields (text/image/barcode) from SVG ids
├── useSvgPreview            — renders bound SVG → data: URL for <img> preview
├── useTemplateEditor        — coordinates side (front/back) + editor mode switches
├── useTemplatePrint         — react-to-print integration, badge-sized page styles
│
├── EditorToolbar / SideTabs — mode radio (SVG editor vs Preview), front/back tabs, print/save/cancel
├── TemplateDetails          — name/description fields
├── SvgPlayground            — first-party visual editor shell, composing:
│   ├── SvgPathEditor / SvgPathHandles — path segment list + draggable on-canvas points
│   ├── SvgTransformEditor            — decomposed transform parts (translate/scale/rotate)
│   ├── SvgTextAttributes             — anchor, spacing, and text-specific toggles
│   └── SvgControlGroup               — shared labelled control container
├── SvgElementList / SvgAttributeDetails / SvgAttributeFooter — attribute editor UI
├── PreviewDataEditor / PreviewJsonEditor — form vs raw-JSON editing of bound data
├── PreviewPanel             — renders the live preview image
└── TemplatePrintTarget      — off-screen DOM node that react-to-print captures
```

### 6.1 Two editing modes, one source of truth
`editorMode` toggles between:
- **`svg`** — the first-party `SvgPlayground` visual editor is shown and is
  the active source of truth for `currentSvg`.
- **`text`** — a secondary set of views (`previewEditorView`, defaulting to
  `attributes`): raw SVG source textarea, a generated data-binding form,
  raw preview JSON, or an element/attribute inspector.

The single source of truth is the SVG **string** (`frontSvg`/`backSvg`),
not editor-internal state. `useSvgPlayground` parses that string on demand
(`DOMParser`), applies an edit, and serializes it straight back — so every
surface (playground, attribute editor, raw source, preview) reads and
writes the same markup, and switching modes or sides cannot lose work.
This string-as-state design is what removed the need for the previous
third-party editor's mount-preservation workaround: there is no hidden
internal state to protect.

Selection is tracked by a structural `tag:nth` reference rather than a
node pointer, so it survives the parse/serialize round trip that each edit
performs.

### 6.2 Data binding model
Bindable fields are discovered by scanning the current SVG for elements
with an `id`:
- `<text id="...">` → **text** field, default value = current text content.
- `<image id="...">` → **image** field, or **barcode** field if it carries
  `data-editor-type="barcode"` (barcode format read from
  `data-barcode-format`, default `CODE_128A`).

This schema (`usePreviewData`) is merged with any user-supplied preview
JSON so edits survive re-derivation, and unrecognized keys (e.g.
`__icons`, `__privilegeLabel` — used for optional icon-list and
privilege-label injection) pass through untouched. `useSvgPreview` applies
that data to the SVG via `utils/svgDataBinding.js` and encodes the result
as a `data:image/svg+xml` URL for the `<img>` preview — no server round
trip is needed to see bound output.

### 6.3 Visual editor (`useSvgPlayground`)
The visual editing surface is first-party (~1.1k LOC in
`hooks/useSvgPlayground.js`) rather than a vendored editor. It renders the
live SVG and layers editing affordances on top of the real markup:

- **Selection & drag** — clicking an element selects it; dragging moves it
  via whichever positioning idiom that element uses. `useSvgPlayground`
  resolves a per-tag strategy (`x`/`y` for rect and text, `cx`/`cy` for
  circle and ellipse, point pairs for line/polygon, otherwise a
  `transform: translate`), so dragging edits the attribute an author would
  have edited by hand instead of blanket-wrapping everything in a
  transform.
- **Path editing** — path `d` data is parsed into segments and resolved
  points, exposed both as an editable segment list (`SvgPathEditor`) and as
  draggable on-canvas handles (`SvgPathHandles`); segments can be moved or
  deleted and are reserialized back into `d`.
- **Transform editing** — an element's `transform` is decomposed into
  individual parts that can be edited independently (`SvgTransformEditor`).
- **Text editing** — content, anchor, and letter/word spacing are edited
  through dedicated controls (`SvgTextAttributes`).
- **Image upload** — bitmap uploads are inlined as data URIs, keeping a
  template a single self-contained SVG string with no external asset
  references to resolve at print time.

Raw source editing stays available alongside the canvas: `sourceEdited`
tracks when the user has hand-edited the markup, and invalid SVG surfaces
a parse error (`previewError`) rather than silently discarding the edit.

### 6.4 Attribute editor
`useSvgAttributes` offers a second, lower-level editing surface: every
`[id]` element in the SVG, categorized via a `data-editor-element-datacategory`
attribute (default category `Card`; elements explicitly marked `Identity`
are flagged editable/highlighted first). Selecting an element exposes a
curated, type-dependent attribute allowlist (text/image/barcode/other) plus
category and "show all attributes" filters. Attribute edits apply to an
in-memory working copy (`currentSvg`) with an explicit **Apply /
Discard** step against a last-known-good `appliedSvg` baseline per side —
so accidental edits can be discarded, and "Apply" is a conscious
checkpoint before "Save" persists to the database.

### 6.5 Print
`useTemplatePrint` prepares a print-ready SVG (reusing the same
`svgDataBinding` pipeline as preview) and feeds it to `react-to-print`
against an off-screen `TemplatePrintTarget`, with a fixed `@page` size
(55mm × 91mm — standard ID-card-ish badge stock) and `print-color-adjust:
exact` so backgrounds/colors survive printing.

## 7. Cross-Cutting Concerns

- **Error/notification display** is centrally configured
  (`src/config/appConfig.js`: `API_ERROR_DISPLAY`, `API_SAVE_DISPLAY`) so
  each surface (inline banner vs. toast) can be toggled app-wide without
  touching call sites.
- **Resilience to duplicate submits:** `useTemplatePersistence` guards
  `save()` with a `useRef` flag (not state, to avoid a stale-closure race)
  so rapid double-submits are ignored.
- **Backward compatibility in the API:** `PUT /templates/:id` falls back
  through `front_svg ?? existing.front_svg ?? existing.svg` so templates
  created under the old single-SVG schema keep working without a forced
  data migration.

## 8. Known Gaps / Future Considerations

- `width`/`height`/`width_unit`/`height_unit` columns exist in the schema
  but are not yet read or written by any route — either wire them up (e.g.
  to drive the print `@page` size per-template instead of a fixed 55×91mm)
  or drop them.
- No authentication/authorization layer — acceptable for a local tool, but
  a blocker before any shared/hosted deployment.
- No automated test suite (unit or integration) currently covers the API
  routes or the SVG data-binding/preview pipeline. There is no test runner
  in `devDependencies` and no `test` script — adding one is the first step.
- The first-party editor (`useSvgPlayground`, ~1.1k LOC) is now the single
  largest and least-tested module in the codebase, and owns correctness for
  path serialization, transform decomposition, and per-tag drag strategies.
  It is the highest-value target for the test suite above, and a candidate
  for being split along the lines of the components it already feeds.
- The `users` table's schema-less `data_json` design trades structure for
  flexibility; if cross-template querying/reporting on badge-holder fields
  becomes a requirement, this will need a more structured model.
- Only a single fixed theme exists; if multi-theme support is ever desired,
  the token layer in `theme.css` (`--k-*`) is already structured to support
  swapping a palette without touching component code — for example by
  serving the token block from object storage and loading it at runtime.

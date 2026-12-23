# Biome Track

A fast, local-first native desktop task tracker built with **Tauri v2**, **Rust**, **SQLite (WAL + FTS5)**, and **React + TypeScript**.

## Features

- **Local-First SQLite Storage** — All data stays on your machine in an embedded SQLite database with full-text search (FTS5) and online `.sqlite3` backups.
- **Multi-Workspace Support** — Create, rename, delete workspaces, and customize task ID prefixes (e.g. `TSK-001`, `OPS-001`) with automatic ID updates.
- **Modules Organization** — Create, rename, delete, and drag-to-reorder modules directly in the sidebar or inline while creating tasks.
- **Fast Keyboard Workflow** — Press `C` for a new task, `/` to search, and `Tab` + `↑/↓` to navigate dropdown fields.
- **Task Inspector** — Multi-line tasks, status, priority, category, module, custom date picker, time estimates, notes, checklists, file attachments, comments, and activity history.
- **30-Day Bin** — Deleted tasks move to the Bin with a 30-day retention countdown, restore, and permanent delete options.
- **Analytics & Audit** — Completion ring, status distribution bar, priority and module workload breakdowns, and searchable audit trail.
- **Exports & Customization** — Export to styled `.xlsx` or `.csv`, switch Light/Dark themes, font families, row density, and UI scale.

## Tech Stack

- **Desktop Runtime:** Tauri v2 (Rust)
- **Database:** SQLite (`rusqlite` + `r2d2`, WAL mode, FTS5)
- **Frontend:** React 18, TypeScript, Zustand, Vite, Lucide Icons
- **Export:** `rust_xlsxwriter`, `csv`

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://rustup.rs/) (latest stable)
- **Windows:** [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (Desktop development with C++) and WebView2 Runtime

## Getting Started

```bash
# Install frontend dependencies
npm install

# Run in desktop development mode
npm run tauri:dev

# Run browser preview only (uses localStorage)
npm run dev
```

## Building Native Installers

```bash
npm run tauri:build
```

Generated Windows installers:
- **NSIS Setup:** `src-tauri/target/release/bundle/nsis/Biome Track_1.0.0_x64-setup.exe`
- **MSI Installer:** `src-tauri/target/release/bundle/msi/Biome Track_1.0.0_x64_en-US.msi`

## Local Data Location

- **Windows:** `%APPDATA%\com.biometrack.desktop\biome-track.sqlite3`
- **Attachments:** `%APPDATA%\com.biometrack.desktop\attachments\`

## Project Structure

```text
biome-track/
├── src/
│   ├── components/     # UI components (Sidebar, Toolbar, TableView, InspectorPanel, BinView, AnalyticsView)
│   ├── services/       # Tauri IPC & browser fallback API
│   ├── store/          # Zustand state & preferences
│   ├── styles/         # Theme tokens & layout styles
│   └── types/          # TypeScript models
└── src-tauri/
    ├── capabilities/   # Tauri v2 window & plugin permissions
    ├── icons/          # Native application icons
    └── src/            # Rust backend (SQLite schema, commands, Excel/CSV export)
```

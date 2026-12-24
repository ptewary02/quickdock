<p align="center">
  <img src="icons/icon-128.png" alt="QuickDock logo" width="88" height="88" />
</p>

<h1 align="center">QuickDock</h1>

<p align="center">
  <strong>A fast, privacy-first Chrome extension that acts as a handy clipboard & quick-fill dock for job applications.</strong><br />
  Keep your LinkedIn, GitHub, resume, portfolio, and project links one click away — zero backend, zero tracking, zero copy-paste hunting.
</p>

<p align="center">
  <img alt="Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest%20V3-0F2A44?style=flat-square" />
  <img alt="Zero dependencies" src="https://img.shields.io/badge/Dependencies-None-7A8CA3?style=flat-square" />
  <img alt="Privacy" src="https://img.shields.io/badge/Storage-Local%20%2F%20Chrome%20Sync-F26430?style=flat-square" />
</p>

---

## Why QuickDock?

Applying for jobs means pasting the exact same URLs dozens of times a day — LinkedIn, GitHub, resume PDF link, portfolio, and your best project demos — across Greenhouse, Lever, Workday, Ashby, Google Forms, and cold emails.

**QuickDock** parks all of those links inside a compact toolbar popup (`Alt+Shift+Q` / `Option+Shift+Q`) and right-click menu so you can **copy** or **insert directly into form fields** in one click.

## Features

- **Organized Sections**: Group links into **Profiles & Resume**, **Projects**, and **Other Links** with auto-detected platform icon badges (LinkedIn, GitHub, Resume/PDF/Drive, Portfolio, Email, LeetCode, Project).
- **One-Click Copy**: Click any row (or copy icon) to copy the URL with instant checkmark highlight and toast confirmation.
- **Direct Form Fill**: Click the insert icon (`↓`) or right-click any editable field on a job application page and select **QuickDock — Insert link** (works with React, Vue, and Angular controlled inputs). If no field is focused, it gracefully copies to your clipboard instead.
- **Copy Core Bundle**: Grab all your profile links formatted as a clean multi-line block (`Label: URL`) for emails or "Additional Info" boxes.
- **Drag-and-Drop Reordering**: Put your strongest project first inside each section.
- **Quick-Start Presets & Smart URL Normalization**: Add essentials in seconds (`LinkedIn`, `GitHub`, `Resume`, `Portfolio`, `Email`, `LeetCode`, `Project`) — bare domains like `github.com/you` automatically normalize to `https://github.com/you`.
- **Undo Delete**: Accidental removals can be reversed immediately from the toast notification.
- **Live Filter & Keyboard Shortcuts**:
  - `Alt+Shift+Q` (`Option+Shift+Q` on Mac) — Open QuickDock from anywhere
  - `/` — Filter links by label, URL, or note
  - `N` — Add a new link
  - `Esc` — Clear filter or close modal
- **Sync & JSON Backup**: Automatically syncs via `chrome.storage.sync` (with automatic `chrome.storage.local` fallback), plus one-click JSON export and import.
- **Clean Warm Light UI**: Compact `352px` popup crafted with zero external fonts or network requests so it opens instantly.

---

## Architecture

QuickDock is a **100% client-side Manifest V3 extension** built with plain HTML, CSS, and JavaScript — no framework, no bundler, no backend server, and no external API calls.

```mermaid
flowchart LR
    U["User"] --> P["Popup UI<br/>(popup.html / css / js)"]
    U --> CM["Right-click Menu<br/>(on editable inputs)"]

    P -->|"Read / Write"| S[("Chrome Storage<br/>key: quickdock_data")]
    S -->|"chrome.storage.onChanged"| BG["Service Worker<br/>(background.js)"]
    BG -->|"Rebuilds menu items"| CM

    P -->|"Insert button<br/>(activeTab + scripting)"| PAGE["Active Webpage<br/>(Job Application Form)"]
    CM -->|"Menu click<br/>(activeTab + scripting)"| PAGE
```

### Project Structure

```text
quickdock/
├── manifest.json          # MV3 manifest, minimal permissions, keyboard shortcut, strict CSP
├── background.js          # Event-driven service worker (context menu sync + field injection)
├── icons/                 # Anti-aliased PNG icons (12, 16, 32, 48, 128px)
└── popup/
    ├── popup.html         # Accessible popup markup, Add/Edit sheet, Settings & Backup sheet
    ├── popup.css          # Warm light design tokens & compact 352px layout
    └── popup.js           # Storage adapter, rendering, drag-and-drop, clipboard, fill, backup
```

---

## How It Works Under the Hood

### 1. Event-Driven Context Menus (`background.js`)
- Whenever you add, edit, reorder, or delete a link in the popup, Chrome fires `chrome.storage.onChanged`.
- The service worker listens for changes to `quickdock_data` and calls `rebuildContextMenus()` inside a **serialized promise queue** (`menuRebuildChain`) so rapid updates never race or produce duplicate menu ID errors.
- Right-clicking any text input, textarea, or `contenteditable` field displays a clean **QuickDock — Insert link** submenu grouped by section (*Profiles*, *Projects*, *Other*).

### 2. Framework-Friendly Form Insertion (`activeTab` + `scripting`)
Many modern ATS forms (Greenhouse, Lever, Workday, Ashby) are built with React, Vue, or Angular, where simply setting `el.value = "..."` doesn't trigger internal state updates.
When inserting a link (from either the popup `↓` button or the right-click menu), QuickDock injects a small self-contained helper into the active field that:
1. Inserts the link at the current cursor position or replaces the selected text.
2. Uses the native prototype setter (`HTMLInputElement.prototype.value` / `HTMLTextAreaElement.prototype.value`) so framework change detection picks it up.
3. Dispatches bubbling `input` and `change` events so validation and submit buttons update immediately.
4. Supports `contenteditable` fields via `Selection` / `Range` manipulation.

### 3. Three-Tier Storage Adapter (`loadData` / `saveData`)
All links are stored solely in Chrome's built-in extension storage under the key `quickdock_data`:

| Priority | Storage API | Behavior |
| --- | --- | --- |
| **1 (Primary)** | `chrome.storage.sync` | Saved locally in Chrome and synced across signed-in devices automatically (~8 KB per item quota). |
| **2 (Fallback)** | `chrome.storage.local` | Used automatically if `sync` fails or hits quota. On load, both `sync` and `local` are compared by `updatedAt` timestamp so the newest snapshot always wins. |
| **3 (Preview)** | `window.localStorage` | Only used when opening `popup.html` as a plain webpage outside Chrome for UI testing. |

Stored JSON shape:

```json
{
  "links": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "label": "LinkedIn",
      "url": "https://linkedin.com/in/your-id",
      "category": "profile",
      "note": ""
    }
  ],
  "updatedAt": 1766600000000
}
```

### 4. Security & Minimal Permissions
- **Strict MV3 CSP**: `script-src 'self'; object-src 'self';` — zero remote code, zero inline scripts, and safe DOM rendering via `textContent` / `createElement` (no `innerHTML` with user data).
- **Minimal Permissions**:
  - `storage` — Persist and sync saved links locally.
  - `activeTab` & `scripting` — Inject into the active field *only* when you explicitly click Insert or choose a menu item.
  - `contextMenus` — Register the **QuickDock — Insert link** submenu on editable fields.
- **No external servers, no telemetry, no accounts.**

---

## Install in Chrome (Developer Mode)

1. Clone this repository or click **Code → Download ZIP** and unzip it.
2. Open `chrome://extensions/` in Chrome (or any Chromium browser: Brave, Arc, Edge, Opera).
3. Toggle **Developer mode** on (top right).
4. Click **Load unpacked** and select the `quickdock` folder (the folder containing `manifest.json`).
5. Pin **QuickDock** from the toolbar puzzle icon, or press **`Alt+Shift+Q`** (`Option+Shift+Q` on Mac).

To customize the keyboard shortcut, visit `chrome://extensions/shortcuts`.

---

## Contributing

Issues and pull requests are welcome! A few easy ideas for future enhancements:
- Quick-paste text snippets (e.g., short bio or cover-letter blurbs)
- Optional multi-field auto-fill profiles for Greenhouse / Lever / Workday
- Chrome Web Store publishing assets

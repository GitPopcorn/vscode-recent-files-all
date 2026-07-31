# Recent Files (All) -- VSCode Extension

Records recently accessed files across all workspaces. Invoke via Command Palette or keyboard shortcut `Recent Files (All)` to show a searchable dropdown list.

## Tech Stack

- **Runtime:** VSCode Extension API (`vscode` namespace)
- **Storage:** `context.globalState` (ExtensionContext built-in KV store)
- **Language:** JavaScript (CommonJS)
- **Dependencies:** None (uses only Node.js built-in modules `fs`, `path`)

## Entry Point

- `extension.js` -- main entry, exports `activate` / `deactivate`

## File Structure

| File | Purpose |
|------|---------|
| `extension.js` | Entry point: activation/deactivation, event listeners, QuickPick display |
| `sidebarProvider.js` | Sidebar TreeDataProvider: favorites/sort/delete |
| `iconUtil.js` | Icon utility functions (Material SVG / Codicon) |

## Commands

| Command | Title | Usage |
|---------|-------|-------|
| `recentFilesAll.show` | Recent Files (All) | Open searchable recent file list |
| `recentFilesAll.clearAllMissing` | Recent Files (All): Clear All Missing Files | Remove records whose files no longer exist (History/Favorites/Both) |
| `recentFilesAll.clearAllRecords` | Recent Files (All): Clear All Records | Clear History / Favorites / All (with confirm dialog) |
| `recentFilesAll.toggleFavorite` | Toggle Favorite | Toggle file favorite status |
| `recentFilesAll.deleteRecord` | Delete Record | Delete single history record |
| `recentFilesAll.sortAscending` | Sort by oldest first | Sort by oldest first |
| `recentFilesAll.sortDescending` | Sort by newest first | Sort by newest first |
| `recentFilesAll.searchInSidebar` | Search | Toggle sidebar search mode |
| `recentFilesAll.refresh` | Refresh | Refresh sidebar |
| `recentFilesAll.toggleMatchCase` | Match Case | Toggle search case sensitivity |
| `recentFilesAll.toggleMatchWholeWord` | Match Whole Word | Toggle search whole-word matching |
| `recentFilesAll.toggleUseRegexp` | Use Regular Expression | Toggle search regex mode |

## Views

| View ID | Location | Description |
|---------|----------|-------------|
| `recentFilesAll.sidebar` | Activity Bar -> Sidebar | Tree list grouped by Favorites/History, supports drag to Explorer panel |

Sidebar top buttons: Sort Ascending up-arrow / Sort Descending down-arrow / Clear All Missing Files clear-all / Clear All Records trash / Search magnifier / Refresh cycle

Search mode extra buttons: Match Case Aa / Match Whole Word ab / Use Regex .*

Sidebar row actions (hover): star Favorite / trash Delete

## Configuration

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `recentFilesAll.maxItems` | number | 500 | Max stored items |
| `recentFilesAll.icon` | string | `"material"` | Icon style: `material` / `codicon` / `none` |
| `recentFilesAll.showTimestamp` | boolean | true | Show access timestamp |
| `recentFilesAll.maxSearchHistory` | number | 50 | Max search history entries |

## Core Flow

1. **Recording:** `onDidChangeActiveTextEditor` event + scan open editors on startup -> `addPathToHistory()`
2. **Path Normalization:** `normalizePath()` -- uppercase drive letter in absolute paths (e.g. `c:\` -> `C:\`)
3. **Dedup:** Case-insensitive path comparison (Windows), newest access on top
4. **Pruning:** Check file existence before each add; **favorited files skip pruning**
5. **Display:**
   - QuickPick popup (`showRecentFiles`) -- real-time filtering
   - Sidebar tree view (`recentFilesAll.sidebar`) -- Favorites group + Recent Files group, supports favorite/delete/sort
6. **Icons:** Load Material SVG / Codicon / none based on `recentFilesAll.icon` config

## Conventions

- File naming: `kebab-case`
- Code style: tabs for indentation
- Strings: single quotes only
- Terminators: semicolons
- Functions: `function name() { ... }` form
- Variable declarations: `var`

## Common Commands

```bash
# Install dependencies (none currently)
npm install

# Package vsix
npx vsce package

# Local test
# Press F5 to start Extension Development Host
```

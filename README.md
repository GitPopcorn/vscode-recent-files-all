# Recent Files (All)

A global Recent Files list for Visual Studio Code.

Unlike VS Code's built-in recent file history, Recent Files (All) maintains a single Most Recently Used (MRU) list across all workspaces and windows.

Files are always displayed in reverse chronological order, even while filtering.

---

## Features

- Global recent files list across all workspaces
- True MRU ordering (most recent first)
- Live filtering while preserving chronological order
- Tracks normal file activity automatically
- Supports programmatic addition of files via command API
- Resolves symlinks to their real filesystem paths
- Stores history locally using VS Code global extension storage
- No telemetry
- No external services
- No file contents are read or transmitted

---

## Commands

### `Recent Files (All)`

Displays the global recent files list.

Start typing to filter the list while preserving MRU order.

### `Recent Files (All): Clear History`

Clear the recent files list.

---

## Settings

### `recentFilesAll.maxItems`

Maximum number of recent files to retain.

Default:

```json
"recentFilesAll.maxItems": 500
```

---

## Programmatic Usage

Other extensions or scripts can add files to the recent-files history:

```js
vscode.commands.executeCommand(
	'recentFilesAll.addFile',
	filePath
);
```

Example use cases:

- backup scripts
- save-a-copy workflows
- generated files
- export tools

---

## Privacy

Recent Files (All):

- stores file paths locally inside VS Code extension storage
- does not transmit any data
- does not collect telemetry
- does not access file contents beyond receiving file paths from VS Code events or commands

---

## Requirements

- Visual Studio Code 1.80.0 or later

---

## Known Limitations

- Untitled editors and non-filesystem documents are ignored
- Remote filesystem behavior may vary depending on VS Code remote extensions
- Very large histories may slightly impact filtering responsiveness

---

## Release Notes

### 1.0.0

Initial public release.

Features include:

- Global MRU tracking across workspaces
- Live filtering with preserved chronological ordering
- Programmatic file registration API
- Configurable history size

---

## License

MIT
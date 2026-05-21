# Changelog

All notable changes to this project will be documented in this file.

The format is loosely based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [1.0.0] - 2026-05-14

### Added

- Initial public release
- Global recent-files tracking across all VS Code workspaces and windows
- Most Recently Used (MRU) ordering
- Live filtering while preserving chronological ordering
- Automatic tracking of active and opened files
- Configurable maximum history size via:
  
  ```json
  "recentFilesAll.maxItems"
  ```

- Command:
  
  ```text
  Recent Files (All)
  ```

- Programmatic API for external scripts/extensions:
  
  ```js
  vscode.commands.executeCommand(
  	'recentFilesAll.addFile',
  	filePath
  );
  ```

- Symlink resolution using real filesystem paths
- Local-only storage using VS Code global extension storage
- MIT license

### Notes

- Untitled editors and non-filesystem documents are ignored
- No telemetry or external services are used
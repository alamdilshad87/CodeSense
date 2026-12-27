# Changelog

## Unreleased
- Security: the AI API key now lives in VS Code's secret storage. A key in your user settings is moved there automatically
- Security: `codesense.llm.baseUrl` can only be set in user settings, so a project can't redirect your code or key
- Fixed folder imports (`./utils` → `utils/index.ts`) missing from the Project Map on Windows
- Added `.mts` and `.cts` files, `.d.ts` and `.jsx` → `.tsx` imports, and `import x = require()`
- The Project Map now notices files changed outside the editor, such as by a Git checkout
- AI answers show numbered lists and rules properly, and connection errors are clearer
- Fixed the Project Map tab icon using an API missing from VS Code 1.85
- Smaller package; updated to TypeScript 6

## 0.1.1
- Added extension icon
- Simplified Marketplace page

## 0.1.0
- Initial release
- Project Map: interactive dependency graph with entry points, core modules, circular dependencies and unused files
- Explain This File: role, exports, dependencies and importers
- Explain Selection: declarations, calls and imports used
- Optional AI explanations via Ollama or any OpenAI-compatible API

import * as vscode from 'vscode';
import { SOURCE_GLOB } from './analysis/paths';
import { ProjectIndex } from './analysis/projectIndex';
import { explainFile } from './commands/explainFile';
import { explainSelection } from './commands/explainSelection';
import { ApiKeyStore } from './llm/apiKey';
import { ProjectMapPanel } from './ui/projectMap';

export function activate(context: vscode.ExtensionContext): void {
  const index = new ProjectIndex();
  const keys = new ApiKeyStore(context.secrets);
  void keys.migrateFromSettings();

  // Keep the index fresh without re-scanning the whole workspace. Changes are
  // batched so "Save All" or a Git checkout redraws the map once, not 20 times.
  const pending = new Map<string, vscode.Uri>();
  let timer: NodeJS.Timeout | undefined;
  const flush = async () => {
    const uris = [...pending.values()];
    pending.clear();
    if (await index.sync(uris)) { ProjectMapPanel.refresh(); }
  };
  const queue = (uri: vscode.Uri) => {
    pending.set(uri.toString(), uri);
    clearTimeout(timer);
    timer = setTimeout(flush, 400);
  };
  // Folder moves and deletes are not reported file by file, so rescan.
  const rescan = async () => {
    if (await index.rebuildIfBuilt()) { ProjectMapPanel.refresh(); }
  };
  const watcher = vscode.workspace.createFileSystemWatcher(SOURCE_GLOB);

  context.subscriptions.push(
    vscode.commands.registerCommand('codesense.explainSelection', () => explainSelection(keys)),
    vscode.commands.registerCommand('codesense.explainFile', (uri?: vscode.Uri) => explainFile(index, keys, uri)),
    vscode.commands.registerCommand('codesense.showProjectMap', () => ProjectMapPanel.show(context, index)),
    vscode.commands.registerCommand('codesense.setApiKey', () => keys.prompt()),
    vscode.commands.registerCommand('codesense.clearApiKey', () => keys.clear()),
    watcher,
    watcher.onDidCreate(queue),
    watcher.onDidChange(queue),
    watcher.onDidDelete(queue),
    vscode.workspace.onDidDeleteFiles(rescan),
    vscode.workspace.onDidRenameFiles(rescan),
    { dispose: () => clearTimeout(timer) },
  );
}

export function deactivate(): void {}

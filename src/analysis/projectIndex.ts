import * as vscode from 'vscode';
import { analyzeFile, FileAnalysis } from './fileAnalyzer';
import { Adjacency } from './graph';
import { EXCLUDE_GLOB, isIndexable, resolveImport, SOURCE_GLOB } from './paths';

const MAX_FILES = 5000;

/**
 * Project-wide index: every source file's analysis plus the resolved
 * dependency graph (file -> local files it imports).
 */
export class ProjectIndex {
  private files = new Map<string, FileAnalysis>();
  private deps: Adjacency = new Map();
  private built = false;
  private building: Promise<void> | undefined;

  /** Full scan of the workspace. Concurrent callers share one scan. */
  build(): Promise<void> {
    if (!this.building) {
      this.building = this.doBuild().finally(() => { this.building = undefined; });
    }
    return this.building;
  }

  private async doBuild(): Promise<void> {
    const uris = await vscode.workspace.findFiles(SOURCE_GLOB, EXCLUDE_GLOB, MAX_FILES);
    const files = new Map<string, FileAnalysis>();

    await Promise.all(uris.map(async uri => {
      const analysis = await readAnalysis(uri);
      // Unreadable file: skip it rather than failing the whole index.
      if (analysis) { files.set(uri.fsPath, analysis); }
    }));

    this.files = files;
    this.relinkAll();
    this.built = true;
  }

  async ensureBuilt(): Promise<void> {
    if (!this.built) { await this.build(); }
  }

  /** Full rescan, but only if someone has already needed the index. */
  async rebuildIfBuilt(): Promise<boolean> {
    if (!this.built) { return false; }
    await this.build();
    return true;
  }

  /**
   * Incremental update for files that were created, changed or deleted.
   * Returns whether the index changed.
   */
  async sync(uris: Iterable<vscode.Uri>): Promise<boolean> {
    await this.building;
    if (!this.built) { return false; }

    const relevant = [...uris].filter(u => isIndexable(vscode.workspace.asRelativePath(u, false)));
    if (!relevant.length) { return false; }

    let filesAddedOrRemoved = false;
    await Promise.all(relevant.map(async uri => {
      const file = uri.fsPath;
      const analysis = await readAnalysis(uri);
      if (analysis) {
        if (!this.files.has(file)) { filesAddedOrRemoved = true; }
        this.files.set(file, analysis);
      } else if (this.files.delete(file)) {
        filesAddedOrRemoved = true;
      }
    }));

    // Adding or removing a file can change what other files' imports resolve to.
    if (filesAddedOrRemoved) {
      this.relinkAll();
    } else {
      for (const uri of relevant) { if (this.files.has(uri.fsPath)) { this.linkFile(uri.fsPath); } }
    }
    return true;
  }

  importersOf(fsPath: string): string[] {
    const result: string[] = [];
    for (const [from, targets] of this.deps) {
      if (targets.has(fsPath)) { result.push(from); }
    }
    return result;
  }

  get adjacency(): Adjacency { return this.deps; }
  get fileCount(): number { return this.files.size; }
  analysisOf(fsPath: string): FileAnalysis | undefined { return this.files.get(fsPath); }

  private relinkAll(): void {
    this.deps = new Map();
    for (const file of this.files.keys()) { this.linkFile(file); }
  }

  private linkFile(file: string): void {
    const analysis = this.files.get(file);
    const targets = new Set<string>();
    for (const imp of analysis?.imports ?? []) {
      if (!imp.isRelative) { continue; }
      const target = resolveImport(file, imp.from, f => this.files.has(f));
      if (target) { targets.add(target); }
    }
    this.deps.set(file, targets);
  }
}

/** Undefined when the file is gone or can't be read. */
async function readAnalysis(uri: vscode.Uri): Promise<FileAnalysis | undefined> {
  try {
    const bytes = await vscode.workspace.fs.readFile(uri);
    return analyzeFile(uri.fsPath, Buffer.from(bytes).toString('utf8'));
  } catch {
    return undefined;
  }
}

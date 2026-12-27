import * as vscode from 'vscode';
import { escape, mdToHtml } from './markdown';

/**
 * A single reusable side panel that shows explanations.
 * Content is plain markdown-ish text rendered safely (escaped, minimal formatting).
 */
export class ExplanationPanel {
  private static current: ExplanationPanel | undefined;
  private readonly panel: vscode.WebviewPanel;

  private constructor() {
    this.panel = vscode.window.createWebviewPanel(
      'codesense.explanation', 'CodeSense', vscode.ViewColumn.Beside,
      { enableScripts: false },
    );
    this.panel.onDidDispose(() => { ExplanationPanel.current = undefined; });
  }

  static show(title: string, markdown: string): void {
    if (!ExplanationPanel.current) { ExplanationPanel.current = new ExplanationPanel(); }
    const p = ExplanationPanel.current.panel;
    p.title = `CodeSense: ${title}`;
    p.webview.html = render(title, markdown);
    p.reveal(vscode.ViewColumn.Beside, true);
  }

  static loading(title: string): void {
    ExplanationPanel.show(title, '_Analyzing…_');
  }
}

function render(title: string, md: string): string {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';">
<style>
  body { font-family: var(--vscode-font-family); color: var(--vscode-foreground);
         padding: 0 16px 24px; line-height: 1.55; }
  h1 { font-size: 1.3em; border-bottom: 1px solid var(--vscode-panel-border); padding-bottom: 6px; }
  h2, h3, h4 { margin-top: 1.2em; }
  code { font-family: var(--vscode-editor-font-family);
         background: var(--vscode-textCodeBlock-background); padding: 1px 4px; border-radius: 3px; }
  pre { background: var(--vscode-textCodeBlock-background); padding: 10px; border-radius: 4px; overflow-x: auto; }
  pre code { background: none; padding: 0; }
</style></head>
<body><h1>${escape(title)}</h1>${mdToHtml(md)}</body></html>`;
}

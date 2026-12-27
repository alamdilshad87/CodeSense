import * as vscode from 'vscode';

const SECRET_ID = 'codesense.llm.apiKey';

/** The AI API key, kept in VS Code's encrypted secret storage instead of settings.json. */
export class ApiKeyStore {
  constructor(private readonly secrets: vscode.SecretStorage) {}

  async get(): Promise<string> {
    await this.migrateFromSettings();
    return await this.secrets.get(SECRET_ID) ?? '';
  }

  /** Command: prompt for a key and store it. */
  async prompt(): Promise<void> {
    const key = await vscode.window.showInputBox({
      title: 'CodeSense: Set AI API Key',
      prompt: 'Stored in VS Code\'s secret storage, not in your settings.',
      password: true,
      ignoreFocusOut: true,
      validateInput: v => v.trim() ? undefined : 'Enter a key, or press Escape to cancel.',
    });
    if (!key?.trim()) { return; }
    await this.secrets.store(SECRET_ID, key.trim());
    await this.clearSetting();
    vscode.window.showInformationMessage('CodeSense: API key saved.');
  }

  /** Command: forget the key. */
  async clear(): Promise<void> {
    await this.clearSetting();
    await this.secrets.delete(SECRET_ID);
    vscode.window.showInformationMessage('CodeSense: API key removed.');
  }

  /** Versions up to 0.1.1 kept the key as plain text in user settings: move it out. */
  async migrateFromSettings(): Promise<void> {
    // Only the user's own settings count: a repo must not be able to plant a key.
    const legacy = legacySetting()?.trim();
    if (!legacy) { return; }
    await this.secrets.store(SECRET_ID, legacy);
    if (await this.clearSetting()) {
      vscode.window.showInformationMessage('CodeSense: moved your API key from settings to secret storage.');
    }
  }

  private async clearSetting(): Promise<boolean> {
    if (legacySetting() === undefined) { return true; }
    try {
      await vscode.workspace.getConfiguration('codesense.llm')
        .update('apiKey', undefined, vscode.ConfigurationTarget.Global);
      return true;
    } catch {
      vscode.window.showWarningMessage(
        'CodeSense: could not remove "codesense.llm.apiKey" from your settings. Please delete it by hand.');
      return false;
    }
  }
}

function legacySetting(): string | undefined {
  return vscode.workspace.getConfiguration('codesense.llm').inspect<string>('apiKey')?.globalValue;
}

import * as vscode from 'vscode';
import { ApiKeyStore } from './apiKey';

/** Generous, because local models can be slow. */
const TIMEOUT_MS = 4 * 60_000;

export interface LlmConfig {
  enabled: boolean;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export async function readLlmConfig(keys: ApiKeyStore): Promise<LlmConfig> {
  const c = vscode.workspace.getConfiguration('codesense.llm');
  const enabled = c.get<boolean>('enabled', false);
  return {
    enabled,
    baseUrl: c.get<string>('baseUrl', 'http://localhost:11434/v1'),
    model: c.get<string>('model', 'llama3.1'),
    apiKey: enabled ? await keys.get() : '',
  };
}

const SYSTEM_PROMPT = `You are CodeSense, a patient senior engineer explaining code to a developer
who is new to this codebase. Explain clearly and concretely. Use short sections and bullet points.
Do not rewrite or improve the code unless asked. If something is ambiguous, say so.`;

/**
 * Calls any OpenAI-compatible chat endpoint (OpenAI, Ollama, LM Studio, Groq, ...).
 * One small function = easy to swap providers later.
 */
export async function explainWithLlm(cfg: LlmConfig, userPrompt: string): Promise<string> {
  const res = await request(`${cfg.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: cfg.model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`LLM request failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json() as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? '(empty response)';
}

/** fetch with a time limit and errors that say what to do. */
async function request(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    if ((err as Error).name === 'TimeoutError') {
      throw new Error(`No answer from ${url} within ${TIMEOUT_MS / 60_000} minutes.`);
    }
    throw new Error(`Could not reach ${url}. Is the server running, and is codesense.llm.baseUrl right?`);
  }
}

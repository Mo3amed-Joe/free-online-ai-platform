import { accessSync, constants, statSync } from "node:fs";
import { delimiter, join } from "node:path";
import { execFile } from "node:child_process";

/**
 * Coding agents are not model providers: they are executables that act on a workspace. This module only
 * DETECTS them (looks for an executable on PATH). It never launches an agent on a task. `--version` probing
 * runs a fixed argument vector with no shell and a short timeout, and only when the caller asks for it.
 *
 * Command names below are the ones these projects publish. Agents without a confidently known command
 * (Roo Code and Kilo are editor extensions, DeepSeek Harness, MiMo Code, OpenClaw, Reasonix, Pi, Hermes,
 * ZCode) are deliberately absent: they stay UNKNOWN instead of guessing.
 */
export interface AgentDefinition { id: string; name: string; commands: readonly string[] }

export const AGENT_DEFINITIONS: readonly AgentDefinition[] = [
  { id: "claude-code", name: "Claude Code", commands: ["claude"] },
  { id: "codex-cli", name: "Codex CLI", commands: ["codex"] },
  { id: "opencode", name: "OpenCode", commands: ["opencode"] },
  { id: "goose", name: "Goose", commands: ["goose"] },
  { id: "crush", name: "Crush", commands: ["crush"] },
  { id: "qwen-code", name: "Qwen Code", commands: ["qwen"] },
  { id: "cline", name: "Cline", commands: ["cline"] },
  { id: "cursor", name: "Cursor", commands: ["cursor-agent", "cursor"] },
];

export interface DetectedAgent {
  id: string;
  name: string;
  installed: boolean;
  command: string | null;
  /** Only filled when probeVersion was requested and the probe succeeded; otherwise null (never invented). */
  version: string | null;
  authentication: "UNKNOWN";
  headless: "UNKNOWN";
  /** Detection is all that exists. Running a task needs a sandbox, permission policy and operator approval. */
  execution: "AWAITING_RUNTIME_APPROVAL";
  scope: "API_HOST_PATH";
}

function findExecutable(command: string, pathValue: string): string | null {
  if (!/^[A-Za-z0-9._-]+$/.test(command)) return null;
  for (const directory of pathValue.split(delimiter)) {
    if (!directory) continue;
    const candidate = join(directory, command);
    try {
      if (!statSync(candidate).isFile()) continue;
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch { /* not here */ }
  }
  return null;
}

function probeVersion(file: string, timeoutMs: number): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(file, ["--version"], { timeout: timeoutMs, windowsHide: true, maxBuffer: 16 * 1024, env: { PATH: process.env.PATH ?? "" } }, (error, stdout) => {
      const first = String(stdout ?? "").split("\n")[0]?.trim() ?? "";
      resolve(!error && first && first.length <= 120 ? first : null);
    });
  });
}

export async function detectCodingAgents(options: { pathValue?: string; probeVersions?: boolean; definitions?: readonly AgentDefinition[]; timeoutMs?: number } = {}): Promise<DetectedAgent[]> {
  const pathValue = options.pathValue ?? process.env.PATH ?? "";
  const timeoutMs = Math.min(Math.max(options.timeoutMs ?? 2000, 200), 5000);
  return Promise.all((options.definitions ?? AGENT_DEFINITIONS).map(async (definition): Promise<DetectedAgent> => {
    let file: string | null = null;
    for (const command of definition.commands) { file = findExecutable(command, pathValue); if (file) break; }
    const version = file && options.probeVersions ? await probeVersion(file, timeoutMs) : null;
    return { id: definition.id, name: definition.name, installed: file !== null, command: file ? file.split(/[\\/]/).pop() ?? null : null, version, authentication: "UNKNOWN", headless: "UNKNOWN", execution: "AWAITING_RUNTIME_APPROVAL", scope: "API_HOST_PATH" };
  }));
}

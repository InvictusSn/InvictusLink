import { spawn, type ChildProcess, type SpawnOptions } from "node:child_process";
import path from "node:path";

type SpawnHiddenOptions = Omit<SpawnOptions, "shell" | "windowsHide">;

function resolvePowershellPath(): string {
  const systemRoot = process.env.SystemRoot || "C:\\Windows";
  return path.join(systemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
}

/**
 * Spawn PowerShell on Windows without flashing a console window on the desktop.
 */
export function spawnHiddenPowershellFile(
  scriptPath: string,
  scriptArgs: string[] = [],
  options: SpawnHiddenOptions = {},
): ChildProcess {
  return spawn(
    resolvePowershellPath(),
    [
      "-NoProfile",
      "-WindowStyle",
      "Hidden",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      scriptPath,
      ...scriptArgs,
    ],
    {
      ...options,
      shell: false,
      windowsHide: true,
      stdio: options.stdio ?? ["ignore", "pipe", "pipe"],
    },
  );
}

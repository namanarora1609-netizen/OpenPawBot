// Shell execution - only ever invoked AFTER an explicit Allow on a card,
// and only when the operator turned shell tools on in Settings -> Security.
import { exec } from 'node:child_process';

export function execCommand(command, timeoutMs = 30000) {
  return new Promise((resolve) => {
    exec(command, { timeout: timeoutMs, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      const parts = [];
      if (stdout) parts.push(stdout.toString().slice(0, 4000));
      if (stderr) parts.push('stderr: ' + stderr.toString().slice(0, 2000));
      if (err && err.killed) parts.push('(killed after 30s timeout)');
      else if (err) parts.push(`exit code: ${err.code ?? 'unknown'}`);
      resolve(parts.join('\n') || '(no output)');
    });
  });
}

// Runs the Electron app against the Vite dev server (pnpm dev).
// Cross-platform way to set OPENPAWBOT_DEV_URL without extra deps.
import electron from 'electron';
import { spawn } from 'node:child_process';

const child = spawn(electron, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, OPENPAWBOT_DEV_URL: 'http://localhost:5199' },
});
child.on('exit', (code) => process.exit(code ?? 0));

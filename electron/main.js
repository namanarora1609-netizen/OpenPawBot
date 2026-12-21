// OpenPawBot desktop shell (Electron main process).
// Spawns the local harness server, waits until it is healthy, then shows it
// in a real window. Local-first: everything still lives in ~/.openpawbot.
import { app, BrowserWindow, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = app.isPackaged ? app.getAppPath() : path.join(__dirname, '..');

// Dev mode: point the window at the Vite dev server instead of the built UI.
// In dev the harness server is started separately (pnpm dev runs both).
const DEV_URL = process.env.OPENPAWBOT_DEV_URL || '';
// Smoke test hooks (used by CI/sandbox, harmless in normal runs).
const SMOKE_SHOT = process.env.OPENPAWBOT_SMOKE || '';
const SMOKE_TEXT = process.env.OPENPAWBOT_SMOKE_TEXT || '';

let win = null;
let serverProc = null;
let quitting = false;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

// ---------- window state persistence ----------
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

function loadWindowState() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    return {
      width: s.width || 1280,
      height: s.height || 800,
      x: Number.isFinite(s.x) ? s.x : undefined,
      y: Number.isFinite(s.y) ? s.y : undefined,
      maximized: Boolean(s.maximized),
    };
  } catch {
    return { width: 1280, height: 800, maximized: false };
  }
}

function saveWindowState() {
  if (!win) return;
  const bounds = win.isMaximized() ? win.getNormalBounds() : win.getBounds();
  const state = { ...bounds, maximized: win.isMaximized() };
  try {
    fs.mkdirSync(path.dirname(stateFile()), { recursive: true });
    fs.writeFileSync(stateFile(), JSON.stringify(state, null, 2));
  } catch { /* best effort */ }
}

// ---------- server plumbing ----------
function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

function startServer(port) {
  const entry = path.join(ROOT, 'server', 'index.js');
  serverProc = spawn(process.execPath, [entry], {
    cwd: ROOT,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const log = (buf) => {
    for (const line of buf.toString().split('\n')) if (line.trim()) console.log('[harness]', line);
  };
  serverProc.stdout.on('data', log);
  serverProc.stderr.on('data', log);
  serverProc.on('exit', (code) => {
    serverProc = null;
    if (!quitting && win && !win.isDestroyed()) {
      win.webContents.executeJavaScript(
        `document.title = 'OpenPawBot (server stopped)'`
      ).catch(() => {});
      console.error(`harness exited unexpectedly (code ${code})`);
    }
  });
}

function stopServer() {
  quitting = true;
  if (!serverProc) return;
  const proc = serverProc;
  serverProc = null;
  try {
    proc.kill('SIGTERM');
  } catch { /* already gone */ }
  const killTimer = setTimeout(() => {
    try { proc.kill('SIGKILL'); } catch { /* gone */ }
  }, 2500);
  killTimer.unref();
}

function waitForHttp(url, timeoutMs = 30000) {
  const started = Date.now();
  const attempt = (resolve, reject) => {
    const req = http.get(url, { timeout: 1500 }, (res) => {
      res.resume();
      if ((res.statusCode || 500) < 500) return resolve();
      retry(resolve, reject);
    });
    req.on('error', () => retry(resolve, reject));
    req.on('timeout', () => { req.destroy(); retry(resolve, reject); });
  };
  const retry = (resolve, reject) => {
    if (Date.now() - started > timeoutMs) return reject(new Error(`nothing answered on ${url} within ${timeoutMs}ms`));
    setTimeout(() => attempt(resolve, reject), 250);
  };
  return new Promise((resolve, reject) => attempt(resolve, reject));
}

// ---------- window ----------
function createWindow() {
  const state = loadWindowState();
  win = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 940,
    minHeight: 600,
    title: 'OpenPawBot',
    backgroundColor: '#0e0f10',
    show: false,
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });

  if (state.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', saveWindowState);
  win.on('closed', () => { win = null; });

  // Keep external links in the user's real browser, not in the app window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.loadFile(path.join(__dirname, 'loading.html'));
  return win;
}

async function smokeTest() {
  if (!SMOKE_SHOT) return;
  try {
    if (SMOKE_TEXT) {
      // Wait until the UI has rendered a composer, then send the smoke message.
      const result = await win.webContents.executeJavaScript(`(async () => {
        for (let i = 0; i < 40; i++) {
          const ta = document.querySelector('.composer textarea');
          if (ta) {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
            setter.call(ta, ${JSON.stringify(SMOKE_TEXT)});
            ta.dispatchEvent(new Event('input', { bubbles: true }));
            await new Promise((r) => setTimeout(r, 150));
            document.querySelector('.send-btn')?.click();
            return 'sent';
          }
          await new Promise((r) => setTimeout(r, 250));
        }
        return 'no composer';
      })()`);
      console.log('[smoke] send result:', result);
    }
    await new Promise((r) => setTimeout(r, SMOKE_TEXT ? 4000 : 1200));
    const image = await win.webContents.capturePage();
    fs.mkdirSync(path.dirname(SMOKE_SHOT), { recursive: true });
    fs.writeFileSync(SMOKE_SHOT, image.toPNG());
    console.log(`[smoke] screenshot saved: ${SMOKE_SHOT}`);
  } catch (err) {
    console.error('[smoke] failed:', err.message);
    app.exit(1);
    return;
  }
  app.exit(0);
}

// ---------- lifecycle ----------
app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(async () => {
  app.setAppUserModelId('com.namanarora1609.openpawbot');
  createWindow();

  try {
    let mainUrl;
    if (DEV_URL) {
      mainUrl = DEV_URL;
      await waitForHttp(new URL('api/health', DEV_URL).href);
    } else {
      const port = await freePort();
      startServer(port);
      mainUrl = `http://127.0.0.1:${port}`;
      await waitForHttp(`${mainUrl}/api/health`);
    }
    await win.loadURL(mainUrl);
    smokeTest();
  } catch (err) {
    console.error('[desktop] failed to start:', err.message);
    if (win && !win.isDestroyed()) {
      win.loadFile(path.join(__dirname, 'loading.html'), {
        search: `error=${encodeURIComponent(err.message)}`,
      }).catch(() => {});
    }
  }
});

app.on('before-quit', () => {
  saveWindowState();
  stopServer();
});

app.on('window-all-closed', () => app.quit());

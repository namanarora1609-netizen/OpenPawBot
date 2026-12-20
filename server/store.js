// Local-first JSON persistence. Everything lives in one data dir
// (default ~/.openpawbot) - no cloud database, no telemetry.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export const DATA_DIR = process.env.OPENPAWBOT_DATA_DIR
  ? path.resolve(process.env.OPENPAWBOT_DATA_DIR)
  : path.join(os.homedir(), '.openpawbot');

function full(file) {
  return path.join(DATA_DIR, file);
}

export function loadJSON(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(full(file), 'utf8'));
  } catch {
    return fallback;
  }
}

export function saveJSON(file, data) {
  fs.mkdirSync(path.dirname(full(file)), { recursive: true });
  const tmp = full(file) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, full(file)); // atomic write
}

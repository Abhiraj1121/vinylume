// Starts two copies of the app with separate profiles and checks that they see each other (needs a network)
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const electron = createRequire(import.meta.url)('electron');
const script = fileURLToPath(new URL('./drop-main.cjs', import.meta.url));
const flags = ['--disable-gpu', ...(process.platform === 'linux' ? ['--no-sandbox'] : [])];
const dirs = [1, 2].map(() => mkdtempSync(path.join(tmpdir(), 'vinylume-two-')));
const codes = await Promise.all(dirs.map((dir) => new Promise((done) => {
  spawn(electron, [...flags, script], { stdio: 'inherit', env: { ...process.env, DROP_DIR: dir }, timeout: 60000 }).on('exit', done);
})));
dirs.forEach((d) => rmSync(d, { recursive: true, force: true }));
process.exit(codes.every((c) => c === 0) ? 0 : 1);

// Starts the real app with a temporary profile and checks the main paths
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { wav } from './fixtures.mjs';

const root = mkdtempSync(path.join(tmpdir(), 'vinylume-smoke-'));
wav(path.join(root, 'Smoke Test.wav'));
writeFileSync(path.join(root, 'Smoke Test.lrc'), '[00:00.00]smoke line');
const electron = createRequire(import.meta.url)('electron');
const flags = ['--disable-audio-output', '--disable-gpu', ...(process.platform === 'linux' ? ['--no-sandbox'] : [])];
const script = fileURLToPath(new URL('./smoke-main.cjs', import.meta.url));
const run = spawnSync(electron, [...flags, script], { stdio: 'inherit', timeout: 90000, env: { ...process.env, SMOKE_DIR: root } });
rmSync(root, { recursive: true, force: true });
process.exit(run.status ?? 1);

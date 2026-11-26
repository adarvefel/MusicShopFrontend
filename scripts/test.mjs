// Runs `ng test` from a canonically-cased cwd.
// On Windows, starting from "c:\..." (lowercase drive) makes Vitest resolve two copies of itself
// ("Vitest failed to find the runner"). realpath.native returns the canonical "C:\..." form.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = realpathSync.native(join(dirname(fileURLToPath(import.meta.url)), '..'));
const ngBin = join(root, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
const r = spawnSync(process.execPath, [ngBin, 'test', ...process.argv.slice(2)], { cwd: root, stdio: 'inherit' });
process.exit(r.status ?? 1);

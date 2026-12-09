// Builds the frozen v2 app (git tag v2-final) and puts it in dist/v2/, so one deploy folder has
// V3 at / and v2 at /v2/.
//   npm run build:v2    only v2 (run after the normal build, or use build:all)
//   npm run build:all   normal build, then this
// The tag is checked out in a temporary worktree in the OS temp folder, built with `--base /v2/`
// (the PWA scope and start_url follow the base), and the worktree is removed at the end.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const TAG = process.env.V2_TAG || 'v2-final';
const BASE = '/v2/';
const root = resolve(process.cwd());
const target = join(root, 'dist', 'v2');

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (${r.status})`);
}

const parent = mkdtempSync(join(tmpdir(), 'soloquest-v2-'));
const work = join(parent, 'src');
let added = false;
try {
  run('git', ['worktree', 'add', '--detach', work, TAG], root);
  added = true;
  run('npm', ['ci', '--no-audit', '--no-fund'], work);
  run('npx', ['vite', 'build', '--base', BASE, '--outDir', 'out', '--emptyOutDir'], work);
  const out = join(work, 'out');
  if (!existsSync(join(out, 'index.html'))) throw new Error('v2 build has no index.html');
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  cpSync(out, target, { recursive: true });
  const sw = readFileSync(join(target, 'sw.js'), 'utf8');
  if (!sw.includes('index.html')) throw new Error('v2 service worker looks wrong');
  console.log(`v2 (${TAG}) built into ${target}`);
} finally {
  if (added) spawnSync('git', ['worktree', 'remove', '--force', work], { cwd: root });
  spawnSync('git', ['worktree', 'prune'], { cwd: root });
  rmSync(parent, { recursive: true, force: true });
}

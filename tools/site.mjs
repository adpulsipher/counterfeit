/** Puts the built game on GitHub Pages: npm run site. It replaces the gh-pages branch, which only ever holds the finished site. */
import { execFileSync } from 'node:child_process'; import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
if (!existsSync('dist/index.html')) { console.error('Run "npm run build" first.'); process.exit(1); }
const remote = git('.', 'remote', 'get-url', 'origin'), from = git('.', 'rev-parse', '--short', 'HEAD'), name = git('.', 'config', 'user.name'), email = git('.', 'config', 'user.email'), dir = mkdtempSync(join(tmpdir(), 'toybox-site-'));
try {
  cpSync('dist', dir, { recursive: true }); writeFileSync(join(dir, '.nojekyll'), '');
  git(dir, 'init', '-q', '-b', 'gh-pages'); git(dir, 'config', 'user.name', name); git(dir, 'config', 'user.email', email); git(dir, 'config', 'core.autocrlf', 'false'); git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', `Site built from ${from}`); git(dir, 'push', '-q', '--force', remote, 'gh-pages');
  console.log('Sent. The site updates in about a minute.');
} finally { rmSync(dir, { recursive: true, force: true }); }

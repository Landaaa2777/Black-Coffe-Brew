// Builds the site and publishes dist/ to the gh-pages branch, which GitHub Pages serves.
// Usage: npm run deploy
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, cpSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });
const out = (cmd, cwd) => execSync(cmd, { cwd }).toString().trim();

run('npm run build');
const remote = out('git remote get-url origin');
const name = out('git config user.name');
const email = out('git config user.email');
const sha = out('git rev-parse --short HEAD');
const dir = mkdtempSync(join(tmpdir(), 'pages-'));
try {
  run('git init -q -b gh-pages', dir);
  for (const f of readdirSync('dist')) cpSync(join('dist', f), join(dir, f), { recursive: true });
  writeFileSync(join(dir, '.nojekyll'), '');
  run('git add -A', dir);
  run(`git -c user.name="${name}" -c user.email="${email}" commit -q -m "Publish site from ${sha}"`, dir);
  run(`git push -f "${remote}" gh-pages`, dir);
  console.log('Published. GitHub Pages updates in a minute or two.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}

// PreToolUse (Bash/PowerShell): before `git commit` or `git push`, looks for API keys and .env files in what is about to go up.
// Found one → denies the command and says what. No LLM: regex + git, runs in milliseconds.
// Also enforces the project's git rules in .helena/git, which change from project to project:
//   main: no             direct commits on main/master are denied (merge and push stay free)
//   never: *.mp4 videos/ these paths never go into a commit (no slash matches the name in any folder, like .gitignore)
// The Portuguese spelling from v0.4 (`main: não`, `nunca:`) is still accepted.
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const { audit } = require('./paths');
if (process.env.HELENA_DISTILLING) process.exit(0);

// same pattern as helena/distill.py (SECRET)
const SECRET = /\b(sk[_-][A-Za-z0-9_-]{16,}|[a-f0-9]{40,}|(pk|rk)_(live|test)_[A-Za-z0-9]{10,}|AIza[0-9A-Za-z_-]{30,}|gh[pousr]_[A-Za-z0-9]{30,}|\d{8,}:[A-Za-z0-9_-]{30,}|(AKIA|ASIA)[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
const ENV = /(^|\/)\.env(\.[\w-]+)?$/;
const ENV_OK = /\.env\.(example|sample|template)$/;
// a lockfile checksum or a commit id is 40+ hex chars too: a bare hex string counts only when its line names a key
const ALL = new RegExp(SECRET.source, 'g'), NAMED = /(key|secret|token|passw|auth|cred)\w*["']?\s*[:=]/i;
const leak = text => {
  for (const line of text.split('\n'))
    for (const m of line.matchAll(ALL)) if (!/^[a-f0-9]+$/.test(m[0]) || NAMED.test(line)) return m[0];
  return '';
};

let input = '';
process.stdin.on('data', d => (input += d)).on('end', () => {
  let ev;
  try { ev = JSON.parse(input); } catch { return; }
  const cmd = (ev.tool_input && ev.tool_input.command) || '';
  const commit = /\bgit\b[^;&|]*\bcommit\b/.test(cmd), push = /\bgit\b[^;&|]*\bpush\b/.test(cmd);
  if (!commit && !push) return;

  // the folder each git call runs in: `cd <dir>` moves the parts after it, `git -C <dir>` moves that one call. Checking the
  // session's folder instead let `cd sub && git commit` and `git -C sub commit` through (issue #1). A folder that is not
  // there ($VAR, one this same command creates) leaves the folder as it was, so the check runs where it ran before.
  const go = (from, p) => {
    if (process.platform === 'win32') p = p.replace(/^\/([a-z])(\/|$)/i, '$1:/');  // Git Bash spells C:\x as /c/x
    const to = path.resolve(from, p.replace(/^~(?=[\\/]|$)/, () => os.homedir()));
    return fs.existsSync(to) ? to : from;
  };
  const calls = [];
  let dir = ev.cwd || process.cwd();
  for (const part of cmd.split(/&&|\|\||[;&|\n]/)) {
    const w = [...part.replace(/^[\s({]+/, '').matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(m => m[1] ?? m[2] ?? m[3]);
    if (/^(cd|pushd|chdir|set-location|sl)$/i.test(w[0] || '')) {
      const to = w.slice(1).find(x => !x.startsWith('-'));
      if (to) dir = go(dir, to);
      continue;
    }
    const g = w.findIndex(x => /(^|[\\/"'])git(\.exe)?$/i.test(x));  // also `env X=1 git`, /usr/bin/git, bash -c "git …
    if (g < 0) continue;
    let at = dir, i = g + 1;
    for (; i < w.length && w[i].startsWith('-'); i++) {
      if (w[i] === '-C' && i + 1 < w.length) at = go(at, w[++i]);
      else if (w[i] === '-c') i++;  // -c name=value
    }
    calls.push({ dir: at, sub: w[i] || '', args: w.slice(i + 1) });
  }
  // ponytail: checks the repo of the first commit/push only; loop over the calls if one command ever commits to two repos
  const target = calls.find(c => c.sub === 'commit' || c.sub === 'push');
  let at = target ? target.dir : dir;

  const git = a => { try { return execSync(`git ${a}`, { cwd: at, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }); } catch { return ''; } };
  const root = git('rev-parse --show-toplevel').trim();
  if (!root) return;
  at = root;  // from here git lists paths from the root, the way `git add -A` sees the tree and the reads below expect them

  // what goes in: what is already staged + what this same command's `git add` will add (it has not run yet)
  const adds = calls.filter(c => c.sub === 'add');
  const all = adds.some(c => c.args.some(x => ['-A', '--all', '.', '*'].includes(x)));
  const tracked = all || adds.some(c => c.args.includes('-u')) || /\bcommit\b[^;&|]*\s-[a-z]*a[a-z]*\b/.test(cmd); // -u / commit -a: tracked files only
  const named = adds.flatMap(c => c.args.filter(x => !x.startsWith('-') && !['.', '*'].includes(x))  // as git names them: from the root
    .map(x => path.relative(root, path.resolve(c.dir, x)).split(path.sep).join('/')));
  const ignoringEnv = /\.env[^;&|]*>>?\s*\.gitignore/.test(cmd); // the command itself adds .env to .gitignore
  const files = new Set([
    ...git('diff --cached --name-only').split('\n'),
    ...(commit && tracked ? git('diff --name-only').split('\n') : []),
    ...(commit && all ? git('ls-files --others --exclude-standard').split('\n') : []),
    ...(commit ? named : []),
    ...(push ? git('diff --name-only @{u}..HEAD').split('\n') : []),
  ].filter(f => f && !(ignoringEnv && ENV.test(f))));

  const secrets = [];
  for (const f of files) {
    if (ENV.test(f) && !ENV_OK.test(f)) { secrets.push(`${f}: .env file (keep it out of git; add it to .gitignore)`); continue; }
    let text = '';
    try { text = fs.readFileSync(path.join(root, f), 'utf8'); } catch {}
    if (push && !text) text = git(`show HEAD:"${f}"`);
    const m = leak(text);
    if (m) secrets.push(`${f}: looks like a key/secret (${m.slice(0, 6)}…)`);
  }
  if (push) {  // only the lines the unpushed commits add: a line they remove sends nothing out (no header: a commit id is 40 hex too)
    const m = leak(git('log -p --format= @{u}..HEAD').split('\n').filter(l => l[0] === '+').join('\n'));
    if (m && !secrets.length) secrets.push(`an unpushed commit contains a secret (${m.slice(0, 6)}…): rewrite that commit before pushing`);
  }

  // gitleaks, only if installed (v8): adds its findings on the staged changes. Missing, failing or slow = ignored. Prints file + rule, never the value.
  if (commit) {
    const exe = (process.env.PATH || '').split(path.delimiter).filter(Boolean).map(d => path.join(d, process.platform === 'win32' ? 'gitleaks.exe' : 'gitleaks')).find(p => fs.existsSync(p));
    // the report goes to a file outside the repo: every v8 writes one, and a stray report must never land in the commit
    const out = path.join(os.tmpdir(), `helena-gitleaks-${process.pid}.json`);
    if (exe) try {
      const r = require('child_process').spawnSync(exe, ['protect', '--staged', '--no-banner', '--redact', '--report-format', 'json', '--report-path', out],
        { cwd: root, timeout: 5000, stdio: 'ignore', windowsHide: true });
      if (!r.error && (r.status === 0 || r.status === 1))  // 1 = leaks found
        for (const x of JSON.parse(fs.readFileSync(out, 'utf8') || '[]')) secrets.push(`${x.File}: gitleaks rule ${x.RuleID}`);
    } catch {} finally { fs.rmSync(out, { force: true }); }
  }

  const broken = [];
  let rules = '';
  try { rules = fs.readFileSync(path.join(root, '.helena', 'git'), 'utf8'); } catch {}
  const switching = /\bgit\s+(checkout|switch)\b/.test(cmd) || calls.some(c => c.sub === 'checkout' || c.sub === 'switch');  // git -C <dir> switch too
  if (commit && /^main:\s*(no|n[aã]o)\b/mi.test(rules) && !switching &&
      ['main', 'master'].includes(git('rev-parse --abbrev-ref HEAD').trim()))
    broken.push('this project does not commit straight to main: create a branch (git switch -c <name>) and commit there');
  const never = ((rules.match(/^(never|nunca):(.*)$/mi) || [])[2] || '').trim().split(/\s+/).filter(Boolean).map(g => {
    const dir = g.endsWith('/'), body = g.replace(/\/$/, '');
    const re = body.replace(/^\//, '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
    return new RegExp((body.includes('/') ? '^' : '(^|/)') + re + (dir ? '/' : '$'), 'i');
  });
  if (commit) for (const f of files) if (never.some(r => r.test(f))) broken.push(`${f}: stays out of commits in this project`);
  if (!secrets.length && !broken.length) return;

  const reason = [];
  if (secrets.length) reason.push('Helena / secrets: this would send a secret to git.\n- ' + secrets.join('\n- ') +
    '\nTake it out of the commit (git rm --cached / .gitignore), move the value to an environment variable and run again. ' +
    'If it is a false positive (e.g. a test hash), tell the user and ask them to confirm.');
  if (broken.length) reason.push('Helena / this project\'s git rules (.helena/git, agreed with the user):\n- ' + broken.join('\n- ') +
    '\nAdjust and run again (git restore --staged <file> takes it out of the commit). Only change .helena/git if the user asks.');
  audit(ev, 'guard', 'deny', reason.join(' '));
  console.log(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason.join('\n\n') },
  }));
});

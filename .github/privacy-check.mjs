#!/usr/bin/env node
// Looks for private details in what a pull request adds: file contents, file
// names, commit messages, commit authors and committers, the branch name, and
// the pull request's title and description. Text already on the base branch is
// not looked at.
//
// A hit prints where it is and which rule it broke, never the matched text:
// the log is public too.
//
// The private words are not in this file. They come from the PRIVATE_WORDS
// environment variable (the repository secret of that name in CI), one a line:
//   word                  whole word, any case
//   *word*                also inside a longer word
//   word | path/to/file   allowed in that one file
//   allow-email: address  an address that commits and files may use
//   # comment
//
// Before a push: node .github/privacy-check.mjs [base, default origin/main]
// PR_TITLE and PR_BODY add the pull request's text to a local run.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PUBLIC_REPOS = ['crate-night', 'flagstone-engine'];
const OWNER = 'djcrafter999';
// The one file that may name a private repository: it holds the plugin setting.
const PLUGIN_SETTINGS = '.claude/settings.json';

const { words, allowedEmails } = readWords(process.env.PRIVATE_WORDS ?? '');

const RULES = [
  { name: 'a private key', re: /-----BEGIN [A-Z ]*PRIVATE KEY/ },
  {
    name: 'an access key or token',
    re: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|glpat-[\w-]{20,}|sk-[\w-]{24,}|[sr]k_live_\w{20,}|npm_[A-Za-z0-9]{36}|(?:AKIA|ASIA)[A-Z0-9]{16}|AIza[\w-]{35}|xox[abeoprs]-[\w-]{10,}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,})/,
  },
  { name: 'a webhook address', re: /hooks\.slack\.com\/services\/\w|discord(?:app)?\.com\/api\/webhooks\/\d/i },
  { name: 'a password in a link', re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@"'`$<{]+:[^\s/@"'`$<{]+@/i },
  {
    name: 'a password or key written in the text',
    re: /(?:password|passwd|secret|token|api[_-]?key|access[_-]?key)["']?\s*[:=]\s*["'`](?![^"'`]*\$\{)[^\s"'`]{12,}["'`]/i,
  },
  {
    name: 'a link to a private Claude page',
    // The bare product address (claude.ai/code) is fine.
    re: /claude\.ai\/(?!code(?![\w/?#-]))[\w?#]|\.claude\.site\b|\b(?:session|cse|cmsg|chan)_01[A-Za-z0-9]{16,}/i,
  },
  { name: 'an automatic credit line that points at a private page or person', re: /claude-projects-[a]ttribution|claude-session\s*:|requested by \*\*/i },
  { name: 'a home folder that names its user', re: /(?:\/Users\/|[A-Z]:\\+Users\\+)(?!Shared\b|Public\b)\w/ },
];

const EMAIL = /[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}/g;
// In a picture or sound, random bytes can look like a short address.
const EMAIL_IN_BINARY = /[A-Za-z0-9._%+-]{3,}@[A-Za-z0-9-]{3,}\.(?:com|org|net|io|dev|co|me|app|ai)\b/g;
const REPO = new RegExp(`\\b${OWNER}/([A-Za-z0-9._-]+)`, 'gi');

const hits = new Set();

function readWords(text) {
  const words = [];
  const allowedEmails = new Set();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const allow = /^allow-email:\s*(\S+)$/i.exec(line);
    if (allow) {
      allowedEmails.add(allow[1].toLowerCase());
      continue;
    }
    const [pattern, path] = line.split('|').map((s) => s.trim());
    const word = pattern.replace(/^\*|\*$/g, '');
    if (!word) continue;
    const literal = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const before = pattern.startsWith('*') ? '' : '(?<![\\p{L}\\p{N}])';
    const after = pattern.endsWith('*') ? '' : '(?![\\p{L}\\p{N}])';
    words.push({ re: new RegExp(before + literal + after, 'iu'), path });
  }
  return { words, allowedEmails };
}

function commitEmailAllowed(email) {
  const e = email.toLowerCase();
  return e.endsWith('@users.noreply.github.com') || e === 'noreply@github.com' || allowedEmails.has(e);
}

function emailAllowed(email) {
  const e = email.toLowerCase();
  return (
    commitEmailAllowed(e) ||
    e === 'noreply@anthropic.com' ||
    e === 'git@github.com' ||
    /[@.]example\.(?:com|org|net)$|\.(?:example|test|invalid|localhost)$/.test(e) ||
    // art@2x.png is a file, not an address.
    /\.(?:png|jpe?g|gif|webp|svg|ogg|json|js|mjs|ts|css|html|md)$/.test(e)
  );
}

/** The names of the rules that `text` breaks. */
function broken(text, { path, binary = false } = {}) {
  const found = RULES.filter((r) => r.re.test(text)).map((r) => r.name);
  if ([...text.matchAll(binary ? EMAIL_IN_BINARY : EMAIL)].some((m) => !emailAllowed(m[0]))) found.push('an email address');
  if (path !== PLUGIN_SETTINGS) {
    const repos = [...text.matchAll(REPO)].map((m) => m[1].toLowerCase().replace(/\.git$|\.+$/g, ''));
    if (repos.some((r) => !PUBLIC_REPOS.includes(r))) found.push('a repository that is not on the public list');
  }
  if (words.some((w) => w.re.test(text) && !(w.path && w.path === path))) found.push('a word on the private list');
  return found;
}

function check(where, text, options) {
  for (const rule of broken(text, options)) hits.add(`${where}: ${rule}`);
}

function checkLines(where, text) {
  text.split('\n').forEach((line, i) => check(`${where}, line ${i + 1}`, line));
}

function git(...args) {
  return execFileSync('git', args, { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'inherit'] });
}

const isBinary = (blob) => blob.subarray(0, 8000).includes(0);

/** Checks the names and added lines of the files that differ between two trees. */
function checkFiles(label, treeArgs) {
  const fields = git('diff-tree', '-r', '-z', '-M', '--raw', '--no-commit-id', '--no-abbrev', ...treeArgs).toString().split('\0');
  let n = 0;
  for (let i = 0; i < fields.length - 1; ) {
    const [, mode, oldId, newId, status] = fields[i++].split(' ');
    let path = fields[i++];
    if (/^[RC]/.test(status)) path = fields[i++];
    n++;
    if (status === 'D') continue;

    // A name that breaks a rule must not reach the log either.
    const badName = broken(path, { path });
    const shown = badName.length ? `changed file ${n}` : path.replace(/[^\x20-\x7e]/g, '?');
    if (!/^[MT]/.test(status)) for (const rule of badName) hits.add(`${label}, name of ${shown}: ${rule}`);
    if (mode === '160000' || oldId === newId) continue;

    const blob = git('cat-file', 'blob', newId);
    if (isBinary(blob)) {
      check(`${label}, ${shown} (inside the file)`, blob.toString('latin1'), { path, binary: true });
    } else if (/^0+$/.test(oldId)) {
      blob.toString().split('\n').forEach((line, k) => check(`${label}, ${shown}:${k + 1}`, line, { path }));
    } else {
      let at = 0;
      let inHunk = false;
      for (const line of git('diff', '--no-color', '--no-ext-diff', '--text', '-U0', oldId, newId).toString().split('\n')) {
        const hunk = /^@@ -\S+ \+(\d+)/.exec(line);
        if (hunk) {
          at = Number(hunk[1]);
          inHunk = true;
        } else if (inHunk && line.startsWith('+')) {
          check(`${label}, ${shown}:${at++}`, line.slice(1), { path });
        }
      }
    }
  }
}

const event = process.env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')) : undefined;
if (event && !event.pull_request) throw new Error('This check runs on pull requests only.');
const pr = event?.pull_request;
const base = pr ? `origin/${pr.base.ref}` : (process.argv[2] ?? 'origin/main');
const head = pr ? pr.head.sha : 'HEAD';

checkLines('pull request title', pr?.title ?? process.env.PR_TITLE ?? '');
checkLines('pull request description', pr?.body ?? process.env.PR_BODY ?? '');
check('branch name', pr?.head.ref ?? git('rev-parse', '--abbrev-ref', 'HEAD').toString().trim());

// Every commit is public, also one that a later commit corrects.
const commits = git('rev-list', '--reverse', `${base}..${head}`).toString().split('\n').filter(Boolean);
let merges = false;
for (const sha of commits) {
  const label = `commit ${sha.slice(0, 7)}`;
  const [parents, an, ae, cn, ce, ...message] = git('show', '-s', '--format=%P%n%an%n%ae%n%cn%n%ce%n%B', sha).toString().split('\n');
  for (const [role, name, email] of [['author', an, ae], ['committer', cn, ce]]) {
    if (!commitEmailAllowed(email)) hits.add(`${label}, ${role}: not a GitHub no-reply address`);
    check(`${label}, ${role} name`, name);
  }
  checkLines(`${label}, message`, message.join('\n'));
  if (parents.includes(' ')) merges = true;
  else checkFiles(label, ['--root', sha]);
}
// What a merge commit itself changed shows only in the whole difference.
if (merges) checkFiles('all changes together', [git('merge-base', base, head).toString().trim(), head]);

console.log(`Checked ${commits.length} commit(s) and the pull request's text.`);
if (words.length === 0) {
  console.log(`${pr ? '::warning::' : ''}No private word list here (PRIVATE_WORDS is empty), so only the general rules ran.`);
}
if (hits.size) {
  console.log(`\nFound ${hits.size} private detail(s). The matched text is left out on purpose.`);
  for (const hit of hits) console.log(`- ${hit}`);
  console.log('\nTake each one out. A later commit does not remove it from an earlier one: rewrite your own branch, then push it again.');
  console.log('If it is a key, token or password, replace it at its service first.');
  process.exitCode = 1;
} else {
  console.log('No private details found.');
}

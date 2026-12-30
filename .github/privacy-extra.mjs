#!/usr/bin/env node
// This game's additions to the shared privacy check (privacy-check.mjs, a copy
// that is not edited here). It finds what the shared check does not look for:
// email addresses in files and texts, automatic credit lines, home folder
// paths that name a user, private Claude sites, and passwords without a digit
// or shorter than the shared check's limit.
//
//   node .github/privacy-extra.mjs [--base <ref>]  the commits on this branch (default origin/main)
//   node .github/privacy-extra.mjs --text <file>   a text before you post it
//
// In GitHub Actions it reads the pull request from the event. Like the shared
// check, it says where a match is and never prints it. "allow-email:" lines in
// PRIVATE_WORDS allow an address here too.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { addedLines, parseWords, readConfig, Scanner } from './privacy-check.mjs';

const RULES = [
  { name: 'a password in a link', re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@"'`$<{]+:[^\s/@"'`$<{]+@/i },
  {
    name: 'a password or key written in the text',
    re: /(?:password|passwd|secret|token|api[_-]?key|access[_-]?key)["']?\s*[:=]\s*["'`](?![^"'`]*\$\{)[^\s"'`]{12,}["'`]/i,
  },
  { name: 'a private Claude site', re: /\.claude\.site\b/i },
  { name: 'an automatic credit line that points at a private page or person', re: /claude-projects-[a]ttribution|claude-session\s*:|requested by \*\*/i },
  { name: 'a home folder that names its user', re: /(?:\/Users\/|[A-Z]:\\+Users\\+)(?!Shared\b|Public\b)\w/ },
];

const EMAIL = /[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}/g;
// In a picture or sound, random bytes can look like a short address.
const EMAIL_IN_BINARY = /[A-Za-z0-9._%+-]{3,}@[A-Za-z0-9-]{3,}\.(?:com|org|net|io|dev|co|me|app|ai)\b/g;

const { words, emails } = parseWords(process.env.PRIVATE_WORDS);
// Only used to keep a file name out of the log when the shared check hides it.
const shared = new Scanner({
  repo: process.env.GITHUB_REPOSITORY ?? 'djcrafter999/crate-night',
  config: readConfig('{}'),
  words,
  emails,
});
const hits = new Set();

function emailAllowed(email) {
  const e = email.toLowerCase();
  return (
    emails.includes(e) ||
    e.endsWith('@users.noreply.github.com') ||
    ['noreply@github.com', 'noreply@anthropic.com', 'git@github.com'].includes(e) ||
    /[@.]example\.(?:com|org|net)$|\.(?:example|test|invalid|localhost)$/.test(e) ||
    // art@2x.png is a file, not an address.
    /\.(?:png|jpe?g|gif|webp|svg|ogg|json|js|mjs|ts|css|html|md)$/.test(e)
  );
}

/** The names of the rules that `text` breaks. */
function broken(text, binary = false) {
  const found = RULES.filter((r) => r.re.test(text)).map((r) => r.name);
  if ([...text.matchAll(binary ? EMAIL_IN_BINARY : EMAIL)].some((m) => !emailAllowed(m[0]))) found.push('an email address');
  return found;
}

function check(where, text, binary) {
  for (const rule of broken(text, binary)) hits.add(`${where}: ${rule}`);
}

function checkLines(where, text) {
  text.split('\n').forEach((line, i) => check(`${where}, line ${i + 1}`, line));
}

function git(...args) {
  return execFileSync('git', args, { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] });
}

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
    const badName = broken(path);
    const hide = badName.length > 0 || shared.rules(path).length > 0;
    const shown = `${label}, ${hide ? `changed file ${n}` : path.replace(/[^\x20-\x7e]/g, '?')}`;
    if (!/^[MT]/.test(status)) for (const rule of badName) hits.add(`${shown}: ${rule}, in its name`);
    if (mode === '160000' || oldId === newId) continue;

    const blob = git('cat-file', 'blob', newId);
    if (blob.subarray(0, 8000).includes(0)) check(`${shown} (inside the file)`, blob.toString('latin1'), true);
    else if (/^0+$/.test(oldId)) checkLines(shown, blob.toString());
    else {
      const patch = git('diff', '--no-color', '--no-ext-diff', '--text', '-U0', oldId, newId).toString();
      for (const { line, text } of addedLines(patch)) check(`${shown}, line ${line}`, text);
    }
  }
}

function checkCommits(base, head) {
  const commits = git('rev-list', '--reverse', `${base}..${head}`, '--').toString().split('\n').filter(Boolean);
  let merges = false;
  for (const sha of commits) {
    const label = `commit ${sha.slice(0, 10)}`;
    const [parents, ...message] = git('show', '-s', '--format=%P%n%B', sha).toString().split('\n');
    checkLines(`${label}, message`, message.join('\n'));
    if (parents.includes(' ')) merges = true;
    else checkFiles(label, ['--root', sha]);
  }
  // What a merge commit itself changed shows only in the whole difference.
  if (merges) checkFiles('all changes together', [git('merge-base', base, head).toString().trim(), head]);
  console.log(`Checked ${commits.length} commit(s).`);
}

try {
  const [mode, value] = process.argv.slice(2);
  if ((mode && !['--base', '--text'].includes(mode)) || (mode && !value)) throw new Error('usage');
  if (mode === '--text') checkLines('the text', readFileSync(value, 'utf8'));
  else if (process.env.GITHUB_ACTIONS === 'true' && !mode) {
    const { pull_request: pull } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
    checkLines('the title', pull.title);
    checkLines('the description', pull.body ?? '');
    check('the branch name', pull.head.ref);
    checkCommits(`origin/${pull.base.ref}`, pull.head.sha);
  } else {
    check('the branch name', git('rev-parse', '--abbrev-ref', 'HEAD').toString().trim());
    checkCommits(value ?? 'origin/main', 'HEAD');
  }
  for (const hit of hits) console.log(`- ${hit}`);
  if (hits.size) {
    console.log(`\nExtra privacy check: ${hits.size} match(es). The text itself is not shown.`);
    console.log('A later commit does not remove a match: rewrite the commit it is in.');
    process.exitCode = 1;
  } else console.log('Extra privacy check: nothing found.');
} catch (error) {
  // An error's message can quote a file, so only its kind is printed.
  console.log(`Extra privacy check could not run: ${error.name} ${error.code ?? ''}`.trim());
  process.exitCode = 2;
}

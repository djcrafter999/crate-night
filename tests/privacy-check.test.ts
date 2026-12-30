import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';

// .github/privacy-check.mjs, run on a small repository of its own. The bad
// samples are put together here, so that this file passes the check itself.
const script = resolve('.github/privacy-check.mjs');
const noReply = '1+someone@users.noreply.github.com';
const at = (name: string, host: string) => `${name}@${host}`;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'privacy-'));
  git('init', '-q', '-b', 'main');
  // Old text that breaks a rule: it must not turn a pull request red.
  commit({ 'old.md': `Write to ${at('old', 'corp.com')}\nline two\n` }, 'start');
  git('checkout', '-q', '-b', 'work');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function git(...args: string[]) {
  return gitAs(noReply, ...args);
}

/** Sets both addresses, so that ones in the environment don't replace them. */
function gitAs(email: string, ...args: string[]) {
  const who = { GIT_AUTHOR_NAME: 'someone', GIT_AUTHOR_EMAIL: email, GIT_COMMITTER_NAME: 'someone', GIT_COMMITTER_EMAIL: email };
  return execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...who } });
}

function commit(files: Record<string, string | Buffer>, message: string, email = noReply) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  git('add', '-A');
  gitAs(email, 'commit', '-q', '-m', message);
}

function run(env: Record<string, string> = {}) {
  const { GITHUB_EVENT_PATH: _event, PRIVATE_WORDS: _words, ...rest } = process.env;
  const r = spawnSync('node', [script, 'main'], { cwd: dir, encoding: 'utf8', env: { ...rest, ...env } });
  return { ok: r.status === 0, out: r.stdout + r.stderr };
}

test('privacy check: a clean change passes, next to old text that would not', () => {
  commit({ 'old.md': `Write to ${at('old', 'corp.com')}\nline 2\n`, 'a.ts': 'const icon = "art@2x.png";\n' }, 'maps: add the mill');
  git('mv', 'old.md', 'moved.md');
  commit({}, 'docs: move a file');
  const r = run({ PR_TITLE: 'Add the mill', PR_BODY: 'Generated with [Claude Code](https://claude.ai/code)' });
  expect(r.out).toContain('No private details found.');
  expect(r.ok).toBe(true);
});

test('privacy check: finds each kind of detail and never prints it', () => {
  const samples: [string, string][] = [
    ['a private key', `-----BEGIN OPENSSH ${'PRIVATE'} KEY-----`],
    ['an access key or token', `ghp_${'a1B2'.repeat(9)}`],
    ['a webhook address', `https://hooks.slack.com/${'services'}/T000/B000`],
    ['a password in a link', `postgres://admin:${'hunter22'}@db.internal/x`],
    ['a password or key written in the text', `password${' = '}"correct-horse-battery"`],
    ['a link to a private Claude page', `https://claude.ai/${'artifact'}/abc`],
    ['an automatic credit line', `Claude-${'Session'}: x`],
    ['an automatic credit line', `<!-- claude-projects-${'attribution'}: {} -->`],
    ['a home folder', `/${'Users'}/someone/game`],
    ['an email address', at('person', 'corp.com')],
    ['a repository that is not on the public list', `djcrafter999/${'hidden-game'}#12`],
  ];
  commit({ 'notes.md': samples.map(([, text]) => text).join('\n') }, 'docs: add notes');
  const r = run();
  expect(r.ok).toBe(false);
  samples.forEach(([rule, text], i) => {
    expect(r.out).toMatch(new RegExp(`notes\\.md:${i + 1}: ${rule}`));
    expect(r.out).not.toContain(text);
  });
});

test('privacy check: reads messages, addresses, title, description and earlier commits', () => {
  const mail = at('person', 'corp.com');
  commit({ 'b.md': mail }, 'docs: add b');
  commit({ 'b.md': 'fixed' }, `docs: fix b\n\nThanks to ${mail}`, mail);
  const r = run({ PR_TITLE: `Ask ${mail}`, PR_BODY: `fine\n${mail}` });
  expect(r.ok).toBe(false);
  for (const where of ['b.md:1: an email', 'message, line 3: an email', 'author: not a GitHub', 'committer: not a GitHub', 'title, line 1', 'description, line 2']) {
    expect(r.out).toContain(where);
  }
  expect(r.out).not.toContain(mail);
});

test('privacy check: uses the private word list without printing a word, also in file names and pictures', () => {
  const words = '# names\nZorblax\n*quibnix*\nmarbo | ok.md\n';
  commit(
    {
      'zorblax.md': 'x\n',
      'c.md': 'the zorblax plan\nzorblaxes are fine\nMyQuibnixClient\n',
      'ok.md': 'marbo\n',
      'd.md': 'marbo\n',
      'e.png': Buffer.concat([Buffer.from([137, 80, 0, 1]), Buffer.from('Author\0Zorblax\0')]),
    },
    'docs: add files',
  );
  const r = run({ PRIVATE_WORDS: words });
  expect(r.ok).toBe(false);
  expect(r.out).toMatch(/name of changed file \d: a word on the private list/);
  for (const where of ['c.md:1:', 'c.md:3:', 'd.md:1:', 'e.png (inside the file):']) expect(r.out).toContain(where);
  for (const where of ['c.md:2:', 'ok.md:']) expect(r.out).not.toContain(where);
  expect(r.out).not.toMatch(/zorblax|quibnix|marbo/i);
  expect(run().out).toContain('No private word list here');
});

test('privacy check: an address on the allow list may commit, and text that a merge adds is read', () => {
  const mail = at('public', 'studio.dev');
  commit({ 'f.md': 'x\n' }, 'docs: add f', mail);
  expect(run({ PRIVATE_WORDS: `allow-email: ${mail}` }).ok).toBe(true);
  git('checkout', '-q', 'main');
  commit({ 'g.md': `${mail}\n` }, 'docs: add g');
  git('checkout', '-q', 'work');
  git('merge', '-q', '--no-commit', '--no-ff', 'main');
  commit({ 'f.md': `${at('person', 'corp.com')}\n` }, 'merge main', noReply);
  const r = run({ PRIVATE_WORDS: `allow-email: ${mail}` });
  expect(r.out).toContain('all changes together, f.md:1: an email address');
  expect(r.out).not.toContain('g.md');
});

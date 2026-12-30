import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';

// The shared .github/privacy-check.mjs and this game's privacy-extra.mjs, run
// together on a small repository of their own. The bad samples are put
// together here, so that this file passes the checks itself.
const scripts = ['privacy-check.mjs', 'privacy-extra.mjs'].map((name) => resolve('.github', name));
const noReply = '1+someone@users.noreply.github.com';
const at = (name: string, host: string) => `${name}@${host}`;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'privacy-'));
  git('init', '-q', '-b', 'main');
  git('remote', 'add', 'origin', 'https://github.com/someone/game.git');
  // Old text that breaks a rule: it must not turn a pull request red.
  commit({ 'old.md': `Write to ${at('old', 'corp.com')} or /${'Users'}/old\nline two\n` }, 'start');
  git('update-ref', 'refs/remotes/origin/main', 'main');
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

/** Runs both checks: on the branch, or on a pull request with this text. */
function run(words = '', pull?: { title: string; body: string }) {
  const env: Record<string, string | undefined> = { ...process.env, HOME: dir, PRIVATE_WORDS: words };
  for (const name of ['GITHUB_ACTIONS', 'GITHUB_EVENT_PATH']) delete env[name];
  env.GITHUB_REPOSITORY = 'someone/game';
  const args = ['--base', 'main'];
  if (pull) {
    const repo = { full_name: 'someone/game' };
    const sha = (ref: string) => git('rev-parse', ref).trim();
    const event = { pull_request: { ...pull, head: { sha: sha('HEAD'), ref: 'work', repo }, base: { sha: sha('main'), ref: 'main', repo } } };
    env.GITHUB_EVENT_PATH = join(dir, '.git', 'event.json');
    env.GITHUB_ACTIONS = 'true';
    writeFileSync(env.GITHUB_EVENT_PATH, JSON.stringify(event));
    args.length = 0;
  }
  const runs = scripts.map((script) => spawnSync('node', [script, ...args], { cwd: dir, encoding: 'utf8', env }));
  return { status: runs.map((r) => r.status), out: runs.map((r) => r.stdout + r.stderr).join('') };
}

test('privacy checks: a clean change passes, next to old text that would not', () => {
  commit({ 'old.md': `Write to ${at('old', 'corp.com')} or /${'Users'}/old\nline 2\n`, 'a.ts': 'const icon = "art@2x.png";\n// zod@4.1.0-beta.rc\n' }, 'maps: add the mill');
  git('mv', 'old.md', 'moved.md');
  commit({}, 'docs: move a file');
  const r = run('', { title: 'Add the mill', body: 'Generated with [Claude Code](https://claude.ai/code)' });
  expect(r.out).toContain('Privacy check: nothing found.');
  expect(r.out).toContain('Extra privacy check: nothing found.');
  expect(r.status).toEqual([0, 0]);
});

test('privacy checks: find each kind of detail and never print it', () => {
  const samples: [string, string][] = [
    ['a key, token', `-----BEGIN OPENSSH ${'PRIVATE'} KEY-----`],
    ['a key, token', `ghp_${'a1B2'.repeat(9)}`],
    ['a key, token', `https://hooks.slack.com/${'services'}/T000/B000/x000`],
    ['a key, token', `postgres://admin:${'hunter22'}@db.internal/x`],
    ['a password in a link', `postgres://admin:${'p}w'}@localhost/x`],
    ['a key, token', `postgres://admin:${'pw'}@db.internal/x`],
    ['a key, token', `password${' = '}"correct-horse-battery"`],
    ['a password or key written in the text', `secret${' = '}"correct-horse-battery"`],
    ['a password or key written in the text', `password${' = '}\`correct-horse-battery\``],
    ['a private claude.ai link', `https://${'claude'}.ai/artifact/abc`],
    ['a private claude.ai link', `https://abc.${'claude'}.site/`],
    ['a private claude.ai link', `Claude-${'Session'}: x`],
    ['an automatic credit line', `<!-- claude-projects-${'attribution'}: {} -->`],
    ['a "Requested by" line', `Requested ${'by'} **Someone**`],
    ['a home folder', `/${'Users'}/someone/game`],
    ['a home folder', `C:\\${'Users'}\\someone`],
    ['an email address', at('person', 'corp.com')],
    ['an email address', at('person', 'corp.com_old')],
    ["a repository that .github/privacy-check.json doesn't list", 'someone/hidden-game#12'],
  ];
  commit({ 'notes.md': samples.map(([, text]) => text).join('\n') }, 'docs: add notes');
  const r = run();
  expect(r.status).toEqual([1, 1]);
  samples.forEach(([rule, text], i) => {
    expect(r.out).toContain(`notes.md, line ${i + 1}: ${rule}`);
    expect(r.out).not.toContain(text);
  });
});

test('privacy checks: read messages, addresses, title, description and earlier commits', () => {
  const mail = at('person', 'corp.com');
  commit({ 'b.md': mail }, 'docs: add b');
  commit({ 'b.md': 'fixed' }, `docs: fix b\n\nThanks to ${mail}`, mail);
  const r = run('', { title: `Ask ${mail}`, body: `fine\n${mail}` });
  expect(r.status).toEqual([1, 1]);
  for (const where of ['b.md, line 1: an email', 'message, line 3: an email', 'the author address is not', 'the committer address is not', 'the title, line 1', 'the description, line 2']) {
    expect(r.out).toContain(where);
  }
  expect(r.out).not.toContain(mail);
});

test('privacy checks: use the private word list without printing a word, also in file names and pictures', () => {
  const words = '# names\nZorblax\nmarb\n';
  const allowed = 'marb is a harbour here';
  const exception = { rule: 'private-word', file: 'ok.md', sha256: createHash('sha256').update(allowed).digest('hex'), why: 'a harbour that shares the word' };
  commit(
    {
      '.github/privacy-check.json': JSON.stringify({ exceptions: [exception] }),
      'zorblax.md': `x\n${at('person', 'corp.com')}\n`,
      'c.md': 'the zorblax plan\nmarbled is fine\nMyZorblaxClient\n',
      'ok.md': `${allowed}\nmarb\n`,
      'e.png': Buffer.concat([Buffer.from([137, 80, 0, 1]), Buffer.from('Author\0Zorblax\0')]),
    },
    'docs: add files',
  );
  const r = run(words);
  expect(r.status).toEqual([1, 1]);
  expect(r.out).toContain("private word, entry 1, in a file's name");
  for (const where of ['c.md, line 1:', 'c.md, line 3:', 'ok.md, line 2:', 'e.png: private word']) expect(r.out).toContain(where);
  for (const where of ['c.md, line 2:', 'ok.md, line 1:']) expect(r.out).not.toContain(where);
  expect(r.out).toMatch(/changed file \d, line 2: an email address/);
  expect(r.out).not.toMatch(/zorblax|marb/i);
  expect(run().out).toContain('No private words were given');
});

test('privacy checks: an address on the allow list may commit, and text that a merge adds is read', () => {
  const mail = at('public', 'studio.dev');
  const words = `zorblax\nallow-email: ${mail}`;
  commit({ 'f.md': `${mail}\n` }, 'docs: add f', mail);
  expect(run(words).status).toEqual([0, 0]);
  git('checkout', '-q', 'main');
  commit({ 'g.md': `${at('main', 'corp.com')}\n` }, 'docs: add g');
  git('checkout', '-q', 'work');
  git('merge', '-q', '--no-commit', '--no-ff', 'main');
  commit({ 'f.md': `${at('person', 'corp.com')} zorblax\n` }, 'merge main');
  const r = run(words);
  expect(r.out).toContain('all changes together, f.md, line 1: an email address');
  expect(r.out).toContain('f.md, line 1: private word, entry 1');
  expect(r.out).not.toContain('g.md');
});

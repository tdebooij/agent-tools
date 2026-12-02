// The review the card shows (T3 Code, Codex): the same rules as the Claude mod's own tools
// (hooks/register.tsx), kept in a file per working folder, since T3 Code starts a fresh process for each turn.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const SEVERITIES = ['blocking', 'major', 'minor'];
export const STATUSES = ['open', 'fixed', 'skipped', 'backend'];
export const VERDICTS = ['ready', 'fix-issues', 'redo'];
export const PHASES = ['fetching', 'reviewing', 'walkthrough', 'done'];
const PHASE_LABEL = { fetching: 'Fetching PR', reviewing: 'Reviewing', walkthrough: 'Walkthrough', done: 'Done' };

const str = v => (typeof v === 'string' && v.trim() !== '' ? v : undefined);
const pick = (v, allowed) => (typeof v === 'string' && allowed.includes(v) ? v : undefined);
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const obj = v => (typeof v === 'object' && v !== null && !Array.isArray(v) ? v : undefined);

// ---------- storage ----------

// Shared by the hosts that draw the card (T3 Code, Codex): XDG state, not tied to either.
const dataDir = () => process.env.PR_REVIEW_HUD_DATA || join(process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state'), 'pr-review-hud', 'reviews');
const fileFor = folder => join(dataDir(), createHash('sha256').update(folder).digest('hex').slice(0, 16) + '.json');

export function load(folder = process.cwd()) {
  try { return JSON.parse(readFileSync(fileFor(folder), 'utf8')); } catch { return null; }
}

export function save(review, folder = process.cwd()) {
  const file = fileFor(folder);
  if (review === null) { rmSync(file, { force: true }); return; }
  mkdirSync(dataDir(), { recursive: true, mode: 0o700 });
  writeFileSync(file + '.tmp', JSON.stringify(review), { mode: 0o600 });
  renameSync(file + '.tmp', file);
}

// ---------- parsing ----------

function parseSnippet(raw) {
  const r = obj(raw);
  const source = str(r?.source);
  return source === undefined ? undefined : { source, path: str(r.path), startLine: num(r.startLine) };
}

function parseOptions(raw) {
  if (!Array.isArray(raw)) return undefined;
  const options = raw
    .map(o => {
      const r = obj(o);
      const label = str(r?.label);
      if (label === undefined) return undefined;
      return { label, description: str(r.description), diff: str(r.diff), isRecommended: r.isRecommended === true || undefined };
    })
    .filter(Boolean)
    .slice(0, 6);
  return options.length > 0 ? options : undefined;
}

function parseIssue(raw, index, prev) {
  const r = obj(raw);
  if (r === undefined) return undefined;
  const severity = pick(r.severity, SEVERITIES) ?? prev?.severity;
  const title = str(r.title) ?? prev?.title;
  if (severity === undefined || title === undefined) return undefined;
  return {
    id: str(r.id) ?? prev?.id ?? String(index + 1),
    severity,
    title,
    file: str(r.file) ?? prev?.file,
    line: num(r.line) ?? prev?.line,
    what: str(r.what) ?? prev?.what ?? '',
    fix: str(r.fix) ?? prev?.fix ?? '',
    status: pick(r.status, STATUSES) ?? prev?.status ?? 'open',
    note: str(r.note) ?? prev?.note,
    code: parseSnippet(r.code) ?? prev?.code,
    options: parseOptions(r.options) ?? prev?.options,
    decision: prev?.decision,
  };
}

const bySeverity = (a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity);

export function summary(r) {
  const counts = SEVERITIES.map(sev => `${r.issues.filter(i => i.severity === sev).length} ${sev}`).join(', ');
  const handled = r.issues.filter(i => i.status !== 'open').length;
  return (
    `HUD: PR ${r.pr} · ${PHASE_LABEL[r.phase]} · ${r.issues.length} issues (${counts}) · ` +
    `${handled}/${r.issues.length} handled` +
    (r.verdict ? ` · verdict ${r.verdict}` : '') +
    (r.currentId ? ` · current ${r.currentId}` : '')
  );
}

// ---------- the tools ----------

/** review_start: start or replace the review. Answers { review } or { error }. */
export function start(prev, r) {
  const pr = str(r.pr);
  const title = str(r.title);
  if (pr === undefined || title === undefined) return { error: 'pr and title are required.' };
  const same = prev !== null && prev.pr === pr ? prev : null;
  const issues = Array.isArray(r.issues)
    ? r.issues
        .map((raw, i) => parseIssue(raw, i, same?.issues.find(old => old.id === str(obj(raw)?.id))))
        .filter(Boolean)
        .sort(bySeverity)
    : (same?.issues ?? []);
  const phase = pick(r.phase, PHASES) ?? (issues.length > 0 || r.verdict ? 'walkthrough' : 'fetching');
  return {
    review: {
      pr,
      title,
      url: str(r.url) ?? same?.url,
      phase,
      problem: str(r.problem) ?? same?.problem,
      approach: str(r.approach) ?? same?.approach,
      verdict: pick(r.verdict, VERDICTS) ?? same?.verdict,
      verdictReason: str(r.verdictReason) ?? same?.verdictReason,
      issues,
      currentId: str(r.currentIssueId) ?? same?.currentId,
    },
  };
}

/** review_update: present an issue, settle statuses, move the phase. Answers { review, presented?, settled, warn? } or { error }. */
export function update(prev, r) {
  if (prev === null) return { error: 'No review in the HUD yet: call review_start first.' };

  // One question at a time is the plugin's core: an open issue is only presented with choices.
  const presenting = str(r.currentIssueId);
  const target = prev.issues.find(i => i.id === presenting);
  const settles = Array.isArray(r.statuses) && r.statuses.some(x => str(obj(x)?.id) === presenting);
  const given = parseOptions(r.options);
  if (given !== undefined && given.length < 2) return { error: 'Give at least 2 options, for example the fix and "leave as-is".' };
  if (target !== undefined && target.status === 'open' && !settles) {
    const options = given ?? target.options;
    if (options === undefined || options.length < 2) {
      return {
        error:
          `Present issue ${presenting} with \`code\` and 2-4 \`options\` (recommended first; add a diff ` +
          'where it helps the choice). The user picks one in the card.',
      };
    }
  }

  const unknownIds = [];
  const settled = [];
  let issues = prev.issues;
  if (Array.isArray(r.statuses)) {
    for (const raw of r.statuses) {
      const s = obj(raw) ?? {};
      const id = str(s.id);
      const status = pick(s.status, STATUSES);
      if (id === undefined || status === undefined) continue;
      if (!issues.some(i => i.id === id)) { unknownIds.push(id); continue; }
      issues = issues.map(i => (i.id === id ? { ...i, status, note: str(s.note) ?? i.note } : i));
      settled.push(id);
    }
  }
  if (Array.isArray(r.addIssues)) {
    const added = r.addIssues
      .map((raw, i) => parseIssue(raw, issues.length + i))
      .filter(Boolean)
      .filter(i => !issues.some(old => old.id === i.id));
    issues = [...issues, ...added].sort(bySeverity);
  }
  const currentId = presenting ?? prev.currentId;
  const code = parseSnippet(r.code);
  let presented;
  if (currentId !== undefined && (code !== undefined || given !== undefined)) {
    issues = issues.map(i => {
      if (i.id !== currentId) return i;
      // New options mean a new question: clear an earlier pick.
      return { ...i, code: code ?? i.code, options: given ?? i.options, decision: given !== undefined ? undefined : i.decision };
    });
    if (given !== undefined) presented = currentId;
  }
  return {
    review: {
      ...prev,
      issues,
      phase: pick(r.phase, PHASES) ?? prev.phase,
      currentId,
      verdict: pick(r.verdict, VERDICTS) ?? prev.verdict,
      verdictReason: str(r.verdictReason) ?? prev.verdictReason,
    },
    presented,
    settled,
    warn: unknownIds.length > 0 ? ` (unknown ids: ${unknownIds.join(', ')})` : '',
  };
}

/** The card's own pick, kept so every card of that issue shows it. Answers { review, isNew }. */
export function choose(prev, issueId, label) {
  const issue = prev?.issues.find(i => i.id === issueId);
  if (!issue || issue.decision !== undefined || issue.status !== 'open') return { review: prev, isNew: false };
  return { review: { ...prev, issues: prev.issues.map(i => (i.id === issueId ? { ...i, decision: label } : i)) }, isNew: true };
}

// The standup file as data: parse the checklist the standup skill writes, sort it, write it back as
// Markdown, and turn it into Slack text. Shared by the server and its tests; the card only sees the data.
import { mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';

// Item: { id, text, done: true | false | null (a plain bullet, e.g. a blocker), children: Item[] }
// Group: { name: string | null (the **Project** line), items: Item[] }
// Section: { heading, notes: string[], groups: Group[] }
// Doc: { title, sections: Section[] }

const CHECK = /^(\s*)[-*] \[([ xX])\] (.*)$/;
const PLAIN = /^(\s*)[-*] (.*)$/;
const GROUP = /^\*\*(.+)\*\*\s*$/;

export function parse(markdown) {
  const doc = { title: '', sections: [] };
  let section = null, group = null, last = null, n = 0;
  const nextId = () => `i${++n}`;
  const sectionFor = () => section ?? (section = doc.sections[doc.sections.push({ heading: '', notes: [], groups: [] }) - 1]);
  const groupFor = () => group ?? (group = sectionFor().groups[sectionFor().groups.push({ name: null, items: [] }) - 1]);

  for (const raw of String(markdown).replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    if (/^# /.test(line) && !doc.title && doc.sections.length === 0) { doc.title = line.slice(2).trim(); continue; }
    if (/^## /.test(line)) {
      section = { heading: line.slice(3).trim(), notes: [], groups: [] };
      doc.sections.push(section);
      group = null; last = null;
      continue;
    }
    const g = GROUP.exec(line);
    if (g) {
      group = { name: g[1].trim(), items: [] };
      sectionFor().groups.push(group);
      last = null;
      continue;
    }
    const c = CHECK.exec(line), p = c ? null : PLAIN.exec(line);
    if (c || p) {
      const indent = (c ?? p)[1].length;
      const item = { id: nextId(), text: (c ? c[3] : p[2]).trim(), done: c ? c[2] !== ' ' : null, children: [] };
      if (indent >= 2 && last) last.children.push(item);
      else { groupFor().items.push(item); last = item; }
      continue;
    }
    sectionFor().notes.push(line);
  }
  return doc;
}

// Ticked items first, then open ones, then plain bullets; otherwise the order stays as it was.
const rank = item => (item.done === true ? 0 : item.done === false ? 1 : 2);
export function sortItems(items) {
  return items
    .map((item, index) => ({ item: { ...item, children: sortItems(item.children ?? []) }, index }))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index)
    .map(({ item }) => item);
}

export function sortDoc(doc) {
  return { ...doc, sections: doc.sections.map(s => ({ ...s, groups: s.groups.map(g => ({ ...g, items: sortItems(g.items) })) })) };
}

const box = item => (item.done === true ? '[x] ' : item.done === false ? '[ ] ' : '');
const hasContent = s => s.notes.length > 0 || s.groups.some(g => g.items.length > 0);

export function render(doc) {
  const out = [];
  if (doc.title) out.push(`# ${doc.title}`);
  for (const section of doc.sections.filter(hasContent)) {
    if (out.length) out.push('');
    if (section.heading) out.push(`## ${section.heading}`);
    out.push(...section.notes);
    section.groups.filter(g => g.items.length).forEach((group, i) => {
      if (i > 0 && group.name) out.push('');
      if (group.name) out.push(`**${group.name}**`);
      for (const item of group.items) {
        out.push(`- ${box(item)}${item.text}`);
        for (const child of item.children ?? []) out.push(`  - ${box(child)}${child.text}`);
      }
    });
  }
  return out.join('\n') + '\n';
}

// Slack mrkdwn: no checkboxes or [text](url) links, and &, <, > must be escaped outside links.
const escSlack = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function slackInline(text) {
  const links = [];
  const held = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t, u) => { links.push(`<${u}|${escSlack(t).replace(/\|/g, '¦')}>`); return `\u0000${links.length - 1}\u0000`; });
  return escSlack(held).replace(/\*\*([^*]+)\*\*/g, '*$1*').replace(/\u0000(\d+)\u0000/g, (_, i) => links[i]);
}
const mark = item => (item.done === true ? '☑️ ' : item.done === false ? '🔲 ' : '• ');

export function slackText(doc) {
  const out = [];
  if (doc.title) out.push(`*${slackInline(doc.title)}*`);
  for (const section of doc.sections.filter(hasContent)) {
    if (out.length) out.push('');
    if (section.heading) out.push(`*${slackInline(section.heading)}*`);
    out.push(...section.notes.map(slackInline));
    section.groups.filter(g => g.items.length).forEach((group, i) => {
      if (i > 0 && group.name) out.push('');
      if (group.name) out.push(`_${slackInline(group.name)}_`);
      for (const item of group.items) {
        out.push(`${mark(item)}${slackInline(item.text)}`);
        for (const child of item.children ?? []) out.push(`  ${mark(child)}${slackInline(child.text)}`);
      }
    });
  }
  return out.join('\n');
}

// Plain text for a Workflow Builder webhook, which shows its variables as plain text:
// no bold, no PR or issue links.
// "Topic ([#521](url), [#522](url))" → "Topic": the link list goes, other links keep their label.
const LINK_LIST = /\s*\((?:\s*\[[^\]]+\]\([^)\s]+\)\s*,?)+\)/g;
const plainInline = text => text.replace(LINK_LIST, '').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`/g, '');
export function plainText(doc) {
  const out = [];
  if (doc.title) out.push(plainInline(doc.title));
  for (const section of doc.sections.filter(hasContent)) {
    if (out.length) out.push('');
    if (section.heading) out.push(plainInline(section.heading).toUpperCase());
    out.push(...section.notes.map(plainInline));
    section.groups.filter(g => g.items.length).forEach((group, i) => {
      if (i > 0 && group.name) out.push('');
      if (group.name) out.push(`${plainInline(group.name)}:`);
      for (const item of group.items) {
        out.push(`${mark(item)}${plainInline(item.text)}`);
        for (const child of item.children ?? []) out.push(`  ${mark(child)}${plainInline(child.text)}`);
      }
    });
  }
  return out.join('\n');
}

// ---------- checking what the card sends ----------

const str = (v, max) => (typeof v === 'string' && v.length <= max ? v : null);
function cleanItem(raw, depth) {
  const text = str(raw?.text, 2000)?.replace(/\s*\n\s*/g, ' ').trim();
  if (!text) return null;
  const done = raw.done === true || raw.done === false ? raw.done : null;
  const children = depth === 0 && Array.isArray(raw.children) ? raw.children.map(c => cleanItem(c, 1)).filter(Boolean) : [];
  return { id: str(raw.id, 64) ?? '', text, done, children };
}

/** The doc the card sent back, or null when it isn't one. */
export function cleanDoc(raw) {
  if (typeof raw !== 'object' || raw === null || !Array.isArray(raw.sections) || raw.sections.length > 50) return null;
  return {
    title: str(raw.title, 500)?.trim() ?? '',
    sections: raw.sections.map(s => ({
      heading: str(s?.heading, 500)?.trim() ?? '',
      notes: Array.isArray(s?.notes) ? s.notes.map(n => str(n, 2000)).filter(Boolean) : [],
      groups: Array.isArray(s?.groups) ? s.groups.map(g => ({
        name: str(g?.name, 500)?.trim() || null,
        items: Array.isArray(g?.items) ? g.items.slice(0, 500).map(i => cleanItem(i, 0)).filter(Boolean) : [],
      })) : [],
    })),
  };
}

// ---------- files ----------

export const standupDir = () => process.env.STANDUP_DIR || join(homedir(), 'standups');

/** The absolute path of a standup .md file inside the standups folder, or an error. */
export function standupFile(file) {
  if (typeof file !== 'string' || !file.endsWith('.md')) return { error: 'file must be a .md file in the standups folder' };
  const dir = resolve(standupDir().replace(/^~(?=$|\/)/, homedir()));
  const path = resolve(dir, file.replace(/^~(?=$|\/)/, homedir()));
  let real;
  try { real = join(realpathSync(dirname(path)), path.slice(dirname(path).length + 1)); } catch { return { error: `No folder for ${path}` }; }
  let realDir;
  try { realDir = realpathSync(dir); } catch { return { error: `No standups folder at ${dir}` }; }
  const rel = relative(realDir, real);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return { error: `${file} is not in ${dir}` };
  return { path: real };
}

export const readStandup = path => readFileSync(path, 'utf8');

export function writeStandup(path, markdown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path + '.tmp', markdown);
  renameSync(path + '.tmp', path);
}

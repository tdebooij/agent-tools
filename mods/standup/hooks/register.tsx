import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Doc, Group, Item, Standup } from '../types'

// The standup checklist as a Claude Code pane. The bundled standup-card server (t3-card/, synced from
// plugins/standup) still reads, writes and sends the standup; the mod calls it through the engine, which
// works where the desktop app's MCP App bridge cannot call tools ("IPC not available for MCP tool call").
// In T3 Code the server draws its own card instead, and the mod stays out of the way.

const PANE = 'standup'
const TITLE = 'Standup'
const SERVER = 'standup-card'
const SHOW = 'mcp__plugin_standup_standup-card__standup_show'

// Bump the tag when Standup's fields change: older stored values are then read as null.
const current = atom({ plugin: 'standup', key: 'current' } as const, null, { shape: 'standup-1' })

type Raw = Record<string, unknown>
type Out = { file?: string; doc?: Doc; slack?: { sent?: boolean; reason?: string; text?: string } }

const inT3 = async ($: EngineInterface) => (await $.env.get('CLAUDE_CODE_ENTRYPOINT')) === 't3-code'

// ---------- the doc ----------

// Ticked first, then open, then plain bullets: the order the standup skill writes and the server keeps.
const rank = (i: Item) => (i.done === true ? 0 : i.done === false ? 1 : 2)
const sortItems = (items: Item[]): Item[] =>
  items
    .map((item, n) => ({ item: { ...item, children: sortItems(item.children) }, n }))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.n - b.n)
    .map(x => x.item)

const mapItems = (doc: Doc, fn: (items: Item[], group: Group, s: number, g: number) => Item[]): Doc => ({
  ...doc,
  sections: doc.sections.map((section, s) => ({
    ...section,
    groups: section.groups.map((group, g) => ({ ...group, items: fn(group.items, group, s, g) })),
  })),
})

const walk = (items: Item[], fn: (item: Item) => Item | null): Item[] =>
  items.flatMap(item => {
    const next = fn(item)
    return next === null ? [] : [{ ...next, children: walk(next.children, fn) }]
  })

const allItems = (doc: Doc): Item[] =>
  doc.sections.flatMap(s => s.groups.flatMap(g => g.items.flatMap(i => [i, ...i.children])))

// As the card does: ticking a parent ticks its sub-items, and a parent is done once all its sub-items are.
function toggleIn(items: Item[], id: string): Item[] {
  return items.map(item => {
    if (item.id === id && item.done !== null) {
      const done = !item.done
      return { ...item, done, children: item.children.map(c => (c.done === null ? c : { ...c, done })) }
    }
    if (!item.children.some(c => c.id === id)) return item
    const children = toggleIn(item.children, id)
    const checks = children.filter(c => c.done !== null)
    return { ...item, children, done: item.done === null ? null : checks.every(c => c.done) }
  })
}
const toggle = (doc: Doc, id: string) => mapItems(doc, items => sortItems(toggleIn(items, id)))
const remove = (doc: Doc, id: string) => mapItems(doc, items => walk(items, i => (i.id === id ? null : i)))
function add(doc: Doc, s: number, g: number, text: string): Doc {
  const used = new Set(allItems(doc).map(i => i.id))
  let n = used.size + 1
  while (used.has(`n${n}`)) n++
  // A section of plain bullets (Blockers) gets another bullet; the rest get an open checkbox.
  const plain = doc.sections[s]?.groups.every(gr => gr.items.every(i => i.done === null)) ?? false
  const section = doc.sections[s]
  const isPlain = plain && (section?.groups.some(gr => gr.items.length > 0) ?? false)
  const item: Item = { id: `n${n}`, text, done: isPlain ? null : false, children: [] }
  return mapItems(doc, (items, _group, si, gi) => (si === s && gi === g ? sortItems([...items, item]) : items))
}

// Item texts hold [links](url), **bold** and `code`; the pane shows their words.
const plain = (s: string) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '')

// ---------- the server ----------

async function callServer($: EngineInterface, tool: string, args: Raw) {
  const link = await $.mcp.connect(SERVER)
  if (!link.isConnected) throw new Error(`the standup server is not connected (${link.message})`)
  // $.mcp.call passes no structuredContent on: { as: 'json' } has the server put it in the text.
  const r = await $.mcp.call(link.server, tool, { ...args, as: 'json' })
  const text = r.content.map(b => (b.type === 'text' ? b.text : '')).join('').trim()
  if (r.isError) throw new Error(text || 'the server refused it')
  if (r.structuredContent !== undefined) return { text, out: r.structuredContent as Out }
  try {
    return { text, out: JSON.parse(text) as Out }
  } catch {
    throw new Error(`the standup server answered something else: ${text.slice(0, 120)}`)
  }
}

async function finalize($: EngineInterface) {
  const s = await read($, current)
  if (s === null || s.status.kind === 'busy') return
  const set = (status: Standup['status'], doc?: Doc) =>
    update($, current, x => (x === null ? x : { ...x, doc: doc ?? x.doc, status }))
  await set({ kind: 'busy', text: 'Finalizing…' })
  try {
    const { out } = await callServer($, 'standup_finalize', { file: s.file, doc: s.doc })
    if (out.slack?.sent) {
      await set({ kind: 'ok', text: 'Saved · sent to your Slack DM' }, out.doc)
      return
    }
    // No Slack webhook or token (or it failed): Claude sends it with its own Slack tools.
    const text =
      `Standup finalized and saved to ${s.file}. The standup pane could not send it to Slack (${out.slack?.reason ?? 'unknown'}). ` +
      'Send the text below to me as a Slack DM to myself, unchanged, and reply only with whether it was sent.\n\n' +
      (out.slack?.text ?? '')
    $.clock.after(50, () => void $.prompt.submit({ text }))
    await set({ kind: 'ok', text: 'Saved · asked Claude to send it on Slack' }, out.doc)
  } catch (error) {
    await set({ kind: 'bad', text: `Not saved: ${error instanceof Error ? error.message : String(error)}` })
  }
}

// ---------- the mod ----------

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const s = await read($, current)
    if (s !== null && s.status.kind !== 'ok' && !(await inT3($))) void $.ui.open({ id: PANE, title: TITLE })
    return next(e)
  })

  // The skill calls standup_show after saving the file. The model still gets the Markdown; the pane gets the doc.
  on('tool.call', { tool: SHOW }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError || (await inT3($))) return ran
    try {
      const { out } = await callServer($, 'standup_show', { file: String((e as unknown as Raw).file ?? '') })
      if (out.file && out.doc) {
        const file = out.file
        const doc = out.doc
        await update($, current, prev =>
          // Showing the same file again keeps unsaved edits.
          prev !== null && prev.file === file && prev.status.kind === 'dirty'
            ? prev
            : { file, doc, status: { kind: '' as const, text: '' } },
        )
        void $.ui.open({ id: PANE, title: TITLE })
      }
    } catch (error) {
      // The model has the Markdown either way; say why the pane stayed shut.
      $.ui.toast(`Standup pane: ${error instanceof Error ? error.message : String(error)}`)
    }
    return ran
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Input } = $.ui.resolve(e)
    const s = await read($, current)

    if (s === null) {
      return (
        <Box flexDirection="column">
          <Text bold>Standup</Text>
          <Text dimColor>No standup open. Ask Claude to make your standup.</Text>
        </Box>
      )
    }

    const checks = allItems(s.doc).filter(i => i.done !== null)
    const done = checks.filter(i => i.done).length
    const name = s.file.split('/').pop() ?? s.file
    const busy = s.status.kind === 'busy'
    const edit = (fn: (doc: Doc) => Doc) =>
      void update($, current, x =>
        x === null ? x : { ...x, doc: fn(x.doc), status: { kind: 'dirty' as const, text: 'Not finalized yet' } },
      )
    const statusColor = s.status.kind === 'bad' ? 'error' : s.status.kind === 'ok' ? 'success' : 'subtle'

    const head = (
      <Box flexDirection="column">
        <Text bold wrap="wrap">
          {s.doc.title || 'Standup'}
        </Text>
        <Text dimColor>
          {done} of {checks.length} done · {name}
        </Text>
      </Box>
    )

    if (e.props.placement === 'widget') return head

    const row = (item: Item, depth: number) => (
      <Box flexDirection="column">
        <Box flexDirection="row" columnGap={1} paddingLeft={depth * 2}>
          {item.done === null ? (
            <Text wrap="wrap">• {plain(item.text)}</Text>
          ) : (
            <Button key={item.id} plain onPress={() => edit(doc => toggle(doc, item.id))}>
              {item.done ? '☑' : '☐'}{' '}
              <Text dimColor={item.done} strikethrough={item.done}>
                {plain(item.text)}
              </Text>
            </Button>
          )}
          <Button key={`rm-${item.id}`} label="✕" plain dimColor onPress={() => edit(doc => remove(doc, item.id))} />
        </Box>
        {item.children.map(child => row(child, depth + 1))}
      </Box>
    )

    return (
      <Box flexDirection="column" rowGap={1}>
        {head}
        {s.doc.sections.map((section, si) => (
          <Box flexDirection="column">
            {section.heading !== '' && (
              <Text bold color="subtle">
                {section.heading.toUpperCase()}
              </Text>
            )}
            {section.notes.map(note => (
              <Text dimColor wrap="wrap">
                {plain(note)}
              </Text>
            ))}
            {section.groups.map((group, gi) => (
              <Box flexDirection="column">
                {group.name !== null && <Text bold>{plain(group.name)}</Text>}
                {group.items.map(item => row(item, 0))}
                <Input
                  key={`add-${si}-${gi}-${group.items.length}`}
                  placeholder="+ Add item"
                  submitLabel="add"
                  onSubmit={value => {
                    const text = value.replace(/\s*\n\s*/g, ' ').trim()
                    if (text !== '') edit(doc => add(doc, si, gi, text))
                  }}
                />
              </Box>
            ))}
          </Box>
        ))}
        <Box flexDirection="row" columnGap={2}>
          <Button
            key="finalize"
            variant="primary"
            label={busy ? 'Finalizing…' : s.status.kind === 'ok' ? 'Finalize again' : 'Finalize'}
            onPress={() => {
              if (!busy) void finalize($)
            }}
          />
          {s.status.text !== '' && (
            <Text color={statusColor} wrap="wrap">
              {s.status.text}
            </Text>
          )}
        </Box>
      </Box>
    )
  })
}

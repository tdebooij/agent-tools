import { expect, test } from 'claude-code/testing'

const SHOW = 'mcp__plugin_standup_standup-card__standup_show'
const FILE = '/Users/me/standups/2026-12-04.md'

const doc = () => ({
  title: 'Standup Friday 4 Dec',
  sections: [
    {
      heading: 'Yesterday',
      notes: [],
      groups: [
        {
          name: 'OmgevingsAlert',
          items: [
            { id: 'i1', text: 'Bekendmaking ([website#210](https://example.com/210))', done: true, children: [] },
            { id: 'i2', text: 'Homepage redesign', done: false, children: [{ id: 'i4', text: 'Hero', done: false, children: [] }] },
          ],
        },
      ],
    },
    { heading: 'Blockers', notes: [], groups: [{ name: null, items: [{ id: 'i3', text: 'Mocked data', done: null, children: [] }] }] },
  ],
})

const PANE = {
  plugin: 'standup',
  component: 'Pane',
  requestId: 'standup',
  props: {
    title: 'Standup',
    isFocused: true,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

type Call = { tool: string; args: Record<string, unknown> }

test('standup_show opens the pane; ticking, adding and Finalize go to the server', async ($, on) => {
  const calls: Call[] = []
  on('env.get', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('tool.call', () => ({ result: {} }))
  on('mcp.connect', () => ({ value: { isConnected: true, server: 'plugin:standup:standup-card' } }))
  on('mcp.call', (_, e) => {
    const { tool, args } = e as unknown as Call
    calls.push({ tool, args: args ?? {} })
    const structuredContent =
      tool === 'standup_show'
        ? { file: FILE, doc: doc() }
        : { file: FILE, doc: (args as { doc: unknown }).doc, saved: true, slack: { sent: true, via: 'webhook' } }
    // As Claude Code's $.mcp.call answers: the JSON the mod asked for in the text, no structuredContent.
    expect(args?.as).toBe('json')
    return { value: { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], isError: false } }
  })

  await $.tool.call({ tool: SHOW, file: '2026-12-04.md' } as never)
  expect(calls[0]?.tool).toBe('standup_show')

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /1 of 3 done/ }))?.text).toContain('2026-12-04.md')
    await ui.unmount()
  }

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'i2' })
  expect((await ui.find({ type: 'Text', text: /3 of 3 done/ })) !== undefined).toBe(true)
  await ui.input({ key: 'add-0-0-2', text: 'Reply Lindsey' })
  expect((await ui.find({ type: 'Text', text: /3 of 4 done/ })) !== undefined).toBe(true)
  await ui.input({ key: 'add-1-0-1', text: 'Needs backend' })
  await ui.press({ key: 'rm-i1' })
  await ui.press({ key: 'finalize' })
  await ui.unmount()

  const sent = calls.find(c => c.tool === 'standup_finalize')
  expect(sent?.args.file).toBe(FILE)
  const groups = (sent?.args.doc as ReturnType<typeof doc>).sections.map(s => s.groups[0]!.items)
  expect(groups[0]![0]!.children.map(c => c.done)).toEqual([true])
  expect(groups[0]!.map(i => [i.text, i.done])).toEqual([
    ['Homepage redesign', true],
    ['Reply Lindsey', false],
  ])
  // A blocker list gets another plain bullet.
  expect(groups[1]!.map(i => i.done)).toEqual([null, null])

  const after = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await after.find({ type: 'Text', text: /Saved · sent to your Slack DM/ })) !== undefined).toBe(true)
  await after.unmount()
})

test('in T3 Code the card shows the standup and the pane stays shut', async ($, on) => {
  let opened = 0
  on('env.get', () => ({ value: 't3-code' }))
  on('ui.open', () => {
    opened++
    return { value: { isPlaced: true } }
  })
  on('tool.call', () => ({ result: {} }))

  await $.tool.call({ tool: SHOW, file: '2026-12-04.md' } as never)
  expect(opened).toBe(0)
})

test('a server error shows on the pane instead of losing the edits', async ($, on) => {
  on('env.get', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('tool.call', () => ({ result: {} }))
  on('mcp.connect', () => ({ value: { isConnected: true, server: 'plugin:standup:standup-card' } }))
  on('mcp.call', (_, e) =>
    (e as unknown as Call).tool === 'standup_show'
      ? { value: { content: [{ type: 'text', text: JSON.stringify({ file: FILE, doc: doc() }) }], isError: false } }
      : { value: { content: [{ type: 'text', text: 'disk full' }], isError: true } },
  )

  await $.tool.call({ tool: SHOW, file: '2026-12-04.md' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  // Ticking the only sub-item ticks its parent too.
  await ui.press({ key: 'i4' })
  await ui.press({ key: 'finalize' })
  expect((await ui.find({ type: 'Text', text: /Not saved: disk full/ })) !== undefined).toBe(true)
  expect((await ui.find({ type: 'Text', text: /3 of 3 done/ })) !== undefined).toBe(true)
  await ui.unmount()
})

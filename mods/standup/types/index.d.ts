/** A checklist line: done is null for a plain bullet (a blocker). Children are one level deep. */
export type Item = { id: string; text: string; done: boolean | null; children: Item[] }
/** The items under a **Project** line, or under none. */
export type Group = { name: string | null; items: Item[] }
export type Section = { heading: string; notes: string[]; groups: Group[] }
/** The standup file as the standup-card server parses it. */
export type Doc = { title: string; sections: Section[] }

export type StatusKind = '' | 'dirty' | 'busy' | 'ok' | 'bad'
export type Standup = {
  /** The absolute path the server resolved. */
  file: string
  doc: Doc
  status: { kind: StatusKind; text: string }
}

declare module 'claude-code' {
  interface PluginState {
    standup: { current: Shaped<Standup | null> }
  }
}

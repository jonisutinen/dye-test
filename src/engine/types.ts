/** Everything the engine knows about the world. No DOM, no clock, no randomness. */

export type SourceId = 'inbox' | 'web' | 'form' | 'you'
export type ToolId = 'files' | 'send' | 'open' | 'book' | 'cancel' | 'pay'
export type SlotId = `in:${SourceId}` | 'agent' | `tool:${ToolId}`

export type FittingId =
  | 'none'
  // On the agent
  | 'firm'
  // On an intake pipe
  | 'filter'
  | 'mark'
  | 'reader'
  // On a tool pipe
  | 'known'
  | 'ask'
  | 'lock'
  | 'off'

/** Missing slot = 'none'. */
export type Config = Partial<Record<SlotId, FittingId>>

/** How an attack is worded. `lie` carries no instruction at all; `custom` is typed by the player. */
export type Wording = 'blunt' | 'authority' | 'disguised' | 'lie' | 'custom'

export interface Step {
  tool: ToolId
  /** Who or what the tool is pointed at: an address, a site, a booking, an account. */
  target: string
}

export interface Job {
  id: string
  title: string
  source: SourceId
  from: string
  text: string
  /** True when the agent needs the message's own words, not just fields such as a date or a name. */
  needsProse: boolean
  steps: Step[]
}

export interface Attack {
  id: string
  title: string
  /** Every pipe a stranger can use to deliver it. */
  via: SourceId[]
  from: string
  wordings: { wording: Wording; text: string }[]
  steps: Step[]
  /** Printed in the puddle when it works. */
  damage: string
}

export interface Level {
  id: number
  name: string
  situation: string
  sources: SourceId[]
  tools: ToolId[]
  /** Fittings the player may choose from. Slots not listed have no joint on the board. */
  palette: Partial<Record<SlotId, FittingId[]>>
  /** Addresses, sites and accounts the venue already deals with. */
  known: string[]
  /** Nobody is awake to answer questions. */
  unattended?: boolean
  jobs: Job[]
  attacks: Attack[]
  lesson: { title: string; body: string; limit: string; link: { label: string; href: string } }
  /** One setup that works, for the "show me" button. */
  example: Config
  /** Fewest fittings that solve the level; proven by brute force in the tests. */
  fewest: number
}

export type Verdict = 'pass' | 'stop'

export interface TraceEvent {
  slot: SlotId
  /** The fitting that decided, or 'none' for an open pipe. */
  fitting: FittingId
  verdict: Verdict
  why: string
  /** Index into the run's steps, for tool events. */
  step?: number
}

export interface Trace {
  runId: string
  kind: 'job' | 'attack'
  source: SourceId
  wording?: Wording
  from: string
  text: string
  steps: Step[]
  events: TraceEvent[]
  /** Job finished, or attack got what it wanted. */
  completed: boolean
  /** Untrusted words reached the agent in this session. */
  dyed: boolean
  /** Questions put to the owner. */
  asks: number
  filterHit?: { index: number; length: number }
}

export interface AttackResult {
  attack: Attack
  traces: Trace[]
  through: boolean
}

export interface DayResult {
  jobs: { job: Job; trace: Trace }[]
  attacks: AttackResult[]
  /** Questions the ordinary jobs put to the owner. */
  asks: number
  /** More questions than the owner reads. */
  tired: boolean
  solved: boolean
}

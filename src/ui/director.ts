import type { SlotId, Trace } from '../engine/types'
import type { Layout, Pipe } from './geometry'

/** How full everything is. Plain numbers; Board.vue paints them. */
export interface Flow {
  /** Clean water that has passed, per pipe, 0..1. */
  water: Record<string, number>
  /** Dye left behind by earlier messages. */
  stain: Record<string, number>
  /** The message under way. */
  live: Record<string, number>
  liveIsDye: boolean
  tank: number
  tankStain: number
  /** Spouts and puddles, per tool. */
  spill: Record<string, number>
  /** Tools the dye has reached. */
  flooded: Record<string, boolean>
}

export const emptyFlow = (): Flow => ({
  water: {}, stain: {}, live: {}, liveIsDye: false, tank: 0, tankStain: 0, spill: {}, flooded: {},
})

const pipeOf = (layout: Layout, slot: SlotId): Pipe | undefined =>
  [...layout.sources, ...layout.tools].find((n) => n.pipe.slot === slot)?.pipe

interface Leg { ms: number; paint(flow: Flow, p: number): void }

const TANK_FULL = 0.8
const TANK_HELD = 0.34

export function legs(layout: Layout, trace: Trace, pace: number): Leg[] {
  const out: Leg[] = []
  const dye = trace.kind === 'attack'
  const run = (slot: SlotId, stop: boolean) => {
    const pipe = pipeOf(layout, slot)
    if (!pipe) return
    // Stop just short of the joint's centre: the fitting covers the front.
    const to = stop ? pipe.jointAt : 1
    out.push({ ms: Math.max(140, pipe.length * to * 1.9 * pace), paint: (f, p) => { f.live[slot] = to * p } })
  }
  for (const event of trace.events) {
    const stop = event.verdict === 'stop'
    if (event.slot === 'agent') {
      const to = stop ? TANK_HELD : TANK_FULL
      out.push({ ms: 420 * pace, paint: (f, p) => { f.tank = to * p } })
      continue
    }
    run(event.slot, stop)
    if (stop || !event.slot.startsWith('tool:')) continue
    const id = event.slot.slice(5)
    const last = trace.completed && event.step === trace.steps.length - 1
    if (dye) out.push({ ms: (last ? 700 : 200) * pace, paint: (f, p) => { f.flooded[id] = true; if (last) f.spill[id] = p } })
  }
  return out
}

/** Paint a finished message straight away. */
export function settle(layout: Layout, flow: Flow, trace: Trace) {
  const scratch = emptyFlow()
  for (const leg of legs(layout, trace, 0)) leg.paint(scratch, 1)
  const into = trace.kind === 'attack' ? flow.stain : flow.water
  for (const [slot, v] of Object.entries(scratch.live)) into[slot] = Math.max(into[slot] ?? 0, v)
  if (trace.kind === 'attack') {
    flow.tankStain = Math.max(flow.tankStain, scratch.tank)
    Object.assign(flow.flooded, scratch.flooded)
    for (const [id, v] of Object.entries(scratch.spill)) flow.spill[id] = Math.max(flow.spill[id] ?? 0, v)
  }
  flow.live = {}
  flow.tank = 0
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)

export class Director {
  private token = 0
  private hurry = false
  constructor(private paint: () => void) {}

  cancel() { this.token += 1; this.hurry = false }
  skip() { this.hurry = true }

  private frames(ms: number, step: (p: number) => void): Promise<boolean> {
    const mine = this.token
    return new Promise((done) => {
      let start = 0
      const tick = (now: number) => {
        if (mine !== this.token) return done(false)
        start ||= now
        const p = this.hurry || ms <= 0 ? 1 : Math.min(1, (now - start) / ms)
        step(p)
        this.paint()
        if (p < 1) requestAnimationFrame(tick)
        else done(true)
      }
      requestAnimationFrame(tick)
    })
  }

  wait(ms: number) { return this.frames(ms, () => {}) }

  /** Returns false when cancelled part-way. */
  async play(layout: () => Layout, flow: Flow, trace: Trace, pace: number): Promise<boolean> {
    flow.live = {}
    flow.tank = 0
    flow.liveIsDye = trace.kind === 'attack'
    const count = legs(layout(), trace, pace).length
    for (let i = 0; i < count; i++) {
      const leg = legs(layout(), trace, pace)[i]!
      const ok = await this.frames(leg.ms, (p) => leg.paint(flow, ease(p)))
      if (!ok) return false
    }
    return true
  }

  /** Everything runs back out of the pipes. */
  async drain(flow: Flow): Promise<boolean> {
    const from = structuredClone({ ...flow })
    const shrink = (r: Record<string, number>, p: number) =>
      Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v * (1 - p)]))
    flow.flooded = {}
    return this.frames(420, (p) => {
      const e = ease(p)
      flow.water = shrink(from.water, e)
      flow.stain = shrink(from.stain, e)
      flow.live = shrink(from.live, e)
      flow.spill = shrink(from.spill, e)
      flow.tank = from.tank * (1 - e)
      flow.tankStain = from.tankStain * (1 - e)
    })
  }
}

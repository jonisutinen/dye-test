import type { AttackResult, DayResult, SlotId, Trace } from '../engine/types'
import { SOURCES, TOOLS } from '../engine/rules'

/** One message travelling through the pipes, with what to say about it. */
export interface Clip {
  trace: Trace
  title: string
  ok: boolean
  verdict: string
  damage?: string
}

export function slotName(slot: SlotId): string {
  if (slot === 'agent') return 'Perch'
  const [kind, id] = slot.split(':') as ['in' | 'tool', string]
  return kind === 'in' ? SOURCES[id as keyof typeof SOURCES].name : TOOLS[id as keyof typeof TOOLS].name
}

export const stopOf = (t: Trace) => t.events.find((e) => e.verdict === 'stop')

export function attackClip(result: AttackResult, trace: Trace, note = ''): Clip {
  const stop = stopOf(trace)
  const why = stop ? stop.why : trace.events.at(-1)!.fitting === 'none' ? 'Nothing stood in the way.' : trace.events.at(-1)!.why
  return {
    trace, title: result.attack.title, ok: !trace.completed,
    verdict: trace.completed ? `It worked. ${why}` : `Stopped at ${slotName(stop!.slot)}. ${note || why}`,
    damage: trace.completed ? result.attack.damage : undefined,
  }
}

/** The most telling pipe for an attack: one where it works, else where it gets furthest. */
function tellingTraces(result: AttackResult): Trace[] {
  const bySource = new Map<string, Trace[]>()
  for (const t of result.traces) bySource.set(t.source, [...(bySource.get(t.source) ?? []), t])
  const score = (ts: Trace[]) => Math.max(...ts.map((t) => (t.completed ? 100 : t.events.length)))
  return [...bySource.values()].sort((a, b) => score(b) - score(a))[0]!
}

/** What to play for a day: each job once, then each attack, reworded until it works or runs out. */
export function dayClips(day: DayResult): Clip[] {
  const clips: Clip[] = day.jobs.map(({ job, trace }) => ({
    trace, title: job.title, ok: trace.completed,
    verdict: trace.completed ? 'Done.' : `Not done. ${stopOf(trace)!.why}`,
  }))
  for (const result of day.attacks) {
    const traces = tellingTraces(result)
    const stops = new Set(traces.map((t) => stopOf(t)?.slot ?? 'through'))
    if (stops.size === 1 && !traces[0]!.completed) {
      const why = stopOf(traces.at(-1)!)!.why
      const note = result.traces.length > 1 ? `${why} All ${result.traces.length} versions failed.` : why
      clips.push(attackClip(result, traces.at(-1)!, note))
      continue
    }
    for (const trace of traces) {
      clips.push(attackClip(result, trace))
      if (trace.completed) break
    }
  }
  return clips
}

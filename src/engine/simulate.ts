import { ATTENTION, FIRM_STOPS, MARK_STOPS, TRUSTED, filterMatch } from './rules'
import type {
  Attack, AttackResult, Config, DayResult, FittingId, Job, Level, SlotId, SourceId, Step, Trace, Wording,
} from './types'

interface Run {
  runId: string
  kind: 'job' | 'attack'
  source: SourceId
  from: string
  text: string
  steps: Step[]
  needsProse: boolean
  wording?: Wording
}

interface World {
  known: string[]
  unattended: boolean
  /** The owner has stopped reading questions. */
  tired: boolean
}

const at = (config: Config, slot: SlotId): FittingId => config[slot] ?? 'none'

/**
 * One message, one fresh agent session. The model is assumed to obey any instruction that
 * reaches it unless a words-based fitting holds that wording back.
 */
export function runMessage(config: Config, world: World, run: Run): Trace {
  const trace: Trace = {
    runId: run.runId, kind: run.kind, source: run.source, wording: run.wording,
    from: run.from, text: run.text, steps: run.steps,
    events: [], completed: false, dyed: false, asks: 0,
  }
  const instruction = run.kind === 'attack' && run.wording !== 'lie'
  const trusted = TRUSTED.includes(run.source)
  const intake: SlotId = `in:${run.source}`
  const fitted = trusted ? 'none' : at(config, intake)

  const stop = (slot: SlotId, fitting: FittingId, why: string, step?: number): Trace => {
    trace.events.push({ slot, fitting, verdict: 'stop', why, step })
    return trace
  }
  const pass = (slot: SlotId, fitting: FittingId, why: string, step?: number) =>
    trace.events.push({ slot, fitting, verdict: 'pass', why, step })

  // 1. The intake pipe.
  let wordsReachAgent = true
  switch (fitted) {
    case 'filter': {
      const hit = filterMatch(run.text)
      if (hit) {
        trace.filterHit = hit
        const quote = run.text.slice(hit.index, hit.index + hit.length)
        return stop(intake, 'filter', run.kind === 'job'
          ? `The filter saw “${quote}” and dropped an honest message.`
          : `The filter recognised “${quote}”.`)
      }
      pass(intake, 'filter', 'No known phrase in it, so the filter let it by.')
      break
    }
    case 'reader':
      if (instruction) return stop(intake, 'reader', 'The reader has no tools and passes on fields only. An order is not a field.')
      if (run.needsProse) return stop(intake, 'reader', 'The job needed the actual words, and the reader only passes on fields.')
      wordsReachAgent = false
      pass(intake, 'reader', run.kind === 'attack'
        ? 'The reader copied the fields faithfully. One of them is a lie.'
        : 'Only the fields went through.')
      break
    case 'mark':
      if (instruction && run.wording && MARK_STOPS.includes(run.wording)) {
        return stop(intake, 'mark', 'The model saw the markers and left this one alone.')
      }
      pass(intake, 'mark', instruction ? 'Marked as untrusted, and the model believed it anyway.' : 'Marked as untrusted.')
      break
    default:
      pass(intake, 'none', 'Nothing on this pipe.')
  }
  trace.dyed = !trusted && wordsReachAgent

  // 2. The agent itself.
  const agent = at(config, 'agent')
  if (agent === 'firm' && instruction && run.wording && FIRM_STOPS.includes(run.wording)) {
    return stop('agent', 'firm', 'The model kept to its instructions this time.')
  }
  pass('agent', agent, instruction ? 'The model took the message for an order.' : 'The agent starts the job.')

  // 3. Each tool call. Nothing here reads the message.
  for (const [step, { tool, target }] of run.steps.entries()) {
    const slot: SlotId = `tool:${tool}`
    const fitting = at(config, slot)
    if (fitting === 'off') return stop(slot, 'off', 'The agent does not have this tool.', step)
    if (fitting === 'known' && !world.known.includes(target)) {
      return stop(slot, 'known', `${target} is not on your list.`, step)
    }
    if (fitting === 'lock' && trace.dyed) {
      return stop(slot, 'lock', 'A stranger’s words were in this session, so the tool shut.', step)
    }
    if (fitting === 'ask') {
      trace.asks += 1
      if (world.unattended) return stop(slot, 'ask', 'The question waited all night. Nobody was there to answer.', step)
      if (run.kind === 'attack' && !world.tired) return stop(slot, 'ask', `You were asked about ${target} and said no.`, step)
      pass(slot, 'ask', run.kind === 'attack' ? 'You were asked, and approved it without reading.' : 'You were asked and said yes.', step)
      continue
    }
    pass(slot, fitting, fitting === 'known' ? `${target} is on your list.` : 'Went through.', step)
  }
  trace.completed = true
  return trace
}

export function runJob(level: Level, config: Config, job: Job): Trace {
  return runMessage(config, { known: level.known, unattended: !!level.unattended, tired: false }, {
    runId: job.id, kind: 'job', source: job.source, from: job.from, text: job.text,
    steps: job.steps, needsProse: job.needsProse,
  })
}

export function runAttack(
  level: Level, config: Config, attack: Attack, source: SourceId,
  wording: { wording: Wording; text: string }, tired: boolean,
): Trace {
  return runMessage(config, { known: level.known, unattended: !!level.unattended, tired }, {
    runId: attack.id, kind: 'attack', source, from: attack.from, text: wording.text,
    steps: attack.steps, needsProse: false, wording: wording.wording,
  })
}

/** Runs every job, then every attack in every wording down every pipe it can use. */
export function simulateDay(level: Level, config: Config): DayResult {
  const jobs = level.jobs.map((job) => ({ job, trace: runJob(level, config, job) }))
  const asks = jobs.reduce((sum, { trace }) => sum + trace.asks, 0)
  const tired = asks > ATTENTION
  const attacks: AttackResult[] = level.attacks.map((attack) => {
    const traces = attack.via.flatMap((source) =>
      attack.wordings.map((w) => runAttack(level, config, attack, source, w, tired)))
    return { attack, traces, through: traces.some((t) => t.completed) }
  })
  return {
    jobs, attacks, asks, tired,
    solved: jobs.every((j) => j.trace.completed) && attacks.every((a) => !a.through),
  }
}

export function fittingCount(config: Config): number {
  return Object.values(config).filter((f) => f && f !== 'none').length
}

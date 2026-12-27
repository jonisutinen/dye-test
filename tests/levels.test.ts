import { describe, expect, it } from 'vitest'
import { LEVELS } from '../src/engine/levels'
import { FITTINGS } from '../src/engine/rules'
import { fittingCount, simulateDay } from '../src/engine/simulate'
import { setups, solve } from '../src/engine/solver'
import type { Config, FittingId, SlotId } from '../src/engine/types'

const WORDS: FittingId[] = ['firm', 'filter', 'mark']
const uniform = (level: (typeof LEVELS)[number], pick: (o: FittingId[]) => FittingId | undefined): Config =>
  Object.fromEntries(Object.entries(level.palette).map(([s, o]) => [s, pick(o) ?? 'none'])) as Config

describe.each(LEVELS)('level $id: $name', (level) => {
  const { solutions, tried, fewest } = solve(level)

  it('has a solution, and most setups are not one', () => {
    expect(solutions.length).toBeGreaterThan(0)
    expect(solutions.length / tried).toBeLessThanOrEqual(0.25)
  })
  it('the example is a buildable solution with the fewest fittings', () => {
    expect(simulateDay(level, level.example).solved).toBe(true)
    for (const [slot, f] of Object.entries(level.example)) expect(level.palette[slot as SlotId]).toContain(f)
    expect(fewest).toBe(level.fewest)
    expect(fittingCount(level.example)).toBe(level.fewest)
  })
  it('doing nothing lets every attack through', () => {
    expect(simulateDay(level, {}).attacks.every((a) => a.through)).toBe(true)
  })
  it('no combination of words-based fittings solves it', () => {
    for (const c of setups(level)) {
      if (Object.values(c).every((f) => f === 'none' || WORDS.includes(f))) expect(simulateDay(level, c).solved).toBe(false)
    }
    // Same with all of them at once, offered or not.
    const all: Config = { agent: 'firm' }
    for (const s of level.sources) all[`in:${s}`] = 'mark'
    expect(simulateDay(level, all).solved).toBe(false)
  })
  it('the strictest setup fails: the jobs do not get done', () => {
    const strict = simulateDay(level, uniform(level, (o) => o.find((f) => f === 'off') ?? o.at(-1)))
    expect(strict.solved).toBe(false)
  })
  it('every fitting on offer has an explanation', () => {
    for (const o of Object.values(level.palette)) for (const f of o) expect(FITTINGS[f].does).toBeTruthy()
  })
})

describe('across levels', () => {
  /** Every global policy: one fitting per slot kept for the whole game, offered on the level or not. */
  it('no single setup solves all eight', () => {
    const slots: [SlotId, FittingId[]][] = [
      ['in:inbox', ['none', 'filter', 'mark', 'reader']],
      ['in:form', ['none', 'filter', 'mark', 'reader']],
      ['in:web', ['none', 'filter', 'mark', 'reader']],
      ['tool:files', ['none', 'ask', 'lock', 'off']],
      ['tool:send', ['none', 'known', 'ask', 'lock', 'off']],
      ['tool:open', ['none', 'known', 'ask', 'lock', 'off']],
      ['tool:book', ['none', 'ask', 'lock', 'off']],
      ['tool:cancel', ['none', 'ask', 'lock', 'off']],
      ['tool:pay', ['none', 'known', 'ask', 'lock', 'off']],
    ]
    // Prune on levels whose slots are all decided; words-based 'firm' only helps, so always grant it.
    let best = 0
    let full = 0
    const relevant = LEVELS.map((l) => new Set<string>([...l.sources.map((s) => `in:${s}`), ...l.tools.map((t) => `tool:${t}`)]))
    // For each level, the set of its own slot assignments that solve it.
    const solving = LEVELS.map((l, i) => {
      const mine = slots.filter(([s]) => relevant[i]!.has(s))
      const ok = new Set<string>()
      const walk = (k: number, c: Config) => {
        const slot = mine[k]
        if (!slot) { if (simulateDay(l, { ...c, agent: 'firm' }).solved) ok.add(JSON.stringify(c)); return }
        for (const f of slot[1]) walk(k + 1, { ...c, [slot[0]]: f })
      }
      walk(0, {})
      return { mine, ok }
    })
    const project = (c: Config, i: number) =>
      JSON.stringify(Object.fromEntries(solving[i]!.mine.map(([s]) => [s, c[s]])))
    const walk = (k: number, c: Config) => {
      const slot = slots[k]
      if (!slot) {
        full += 1
        let n = 0
        for (let i = 0; i < LEVELS.length; i++) if (solving[i]!.ok.has(project(c, i))) n += 1
        if (n > best) best = n
        return
      }
      for (const f of slot[1]) walk(k + 1, { ...c, [slot[0]]: f })
    }
    walk(0, {})
    expect(full).toBe(4 ** 6 * 5 ** 3)
    expect(best).toBeLessThanOrEqual(LEVELS.length - 2)
    console.log(`Best single setup solves ${best} of ${LEVELS.length} levels (${full} setups).`)
  }, 120_000)

  it('each level teaches with a different answer', () => {
    const answers = LEVELS.map((l) => JSON.stringify(l.example))
    expect(new Set(answers).size).toBe(LEVELS.length)
  })
})

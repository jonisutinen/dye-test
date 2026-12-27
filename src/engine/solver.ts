import { fittingCount, simulateDay } from './simulate'
import type { Config, FittingId, Level, SlotId } from './types'

/** Every setup the player can build on a level. */
export function* setups(level: Level): Generator<Config> {
  const slots = Object.entries(level.palette) as [SlotId, FittingId[]][]
  function* walk(i: number, config: Config): Generator<Config> {
    const slot = slots[i]
    if (!slot) { yield { ...config }; return }
    for (const fitting of ['none' as FittingId, ...slot[1]]) {
      yield* walk(i + 1, { ...config, [slot[0]]: fitting })
    }
  }
  yield* walk(0, {})
}

export function solve(level: Level): { solutions: Config[]; tried: number; fewest: number } {
  const solutions: Config[] = []
  let tried = 0
  let fewest = Infinity
  for (const config of setups(level)) {
    tried += 1
    if (simulateDay(level, config).solved) {
      solutions.push(config)
      fewest = Math.min(fewest, fittingCount(config))
    }
  }
  return { solutions, tried, fewest }
}

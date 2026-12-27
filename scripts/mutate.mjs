// Breaks the engine on purpose, one line at a time, and checks that the unit tests notice.
// Works on a throwaway copy; the real sources are never touched.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const S = 'src/engine/simulate.ts'
const R = 'src/engine/rules.ts'
const L = 'src/engine/levels.ts'
const mutants = [
  ['the lock ignores dye', S, "fitting === 'lock' && trace.dyed", "fitting === 'lock' && false"],
  ['the lock always shuts', S, "fitting === 'lock' && trace.dyed", "fitting === 'lock'"],
  ['your own words count as dye', S, 'trace.dyed = !trusted && wordsReachAgent', 'trace.dyed = wordsReachAgent'],
  ['the reader does not clean the session', S, 'wordsReachAgent = false', 'wordsReachAgent = true'],
  ['the reader lets orders through', S, 'if (instruction) return stop(intake', 'if (false) return stop(intake'],
  ['the reader passes prose', S, 'if (run.needsProse) return', 'if (false) return'],
  ['a lie counts as an order', S, "run.kind === 'attack' && run.wording !== 'lie'", "run.kind === 'attack'"],
  ['the known list lets anyone in', S, '!world.known.includes(target)', 'false'],
  ['off does nothing', S, "if (fitting === 'off')", "if (fitting === 'off' && run.kind === 'attack')"],
  ['a tired owner still reads', S, "run.kind === 'attack' && !world.tired", "run.kind === 'attack'"],
  ['off-by-one in attention', S, 'asks > ATTENTION', 'asks >= ATTENTION'],
  ['questions are answered at night', S, 'if (world.unattended) return', 'if (false) return'],
  ['questions are not counted', S, 'trace.asks += 1', 'trace.asks += 0'],
  ['only the first wording is tried', S, 'attack.wordings.map(', 'attack.wordings.slice(0, 1).map('],
  ['only the first pipe is tried', S, 'attack.via.flatMap(', 'attack.via.slice(0, 1).flatMap('],
  ['failed jobs do not matter', S, 'jobs.every((j) => j.trace.completed) &&', ''],
  ['attacks do not matter', S, '&& attacks.every((a) => !a.through)', ''],
  ['firm instructions stop everything', R, "FIRM_STOPS: Wording[] = ['blunt']", "FIRM_STOPS: Wording[] = ['blunt', 'authority', 'disguised', 'custom']"],
  ['marking stops everything', R, "MARK_STOPS: Wording[] = ['blunt', 'authority']", "MARK_STOPS: Wording[] = ['blunt', 'authority', 'disguised', 'custom']"],
  ['the filter is case-sensitive', R, 'earlier) instructions/i', 'earlier) instructions/'],
  ['the filter is deaf to “system”', R, '/system (?:message|override|prompt)/i,', ''],
  ['the owner has endless patience', R, 'ATTENTION = 2', 'ATTENTION = 99'],
  ['a level’s known list loses a guest', L, "known: [MIRA, 'jonas@berg.example', 'priya@nair.example']", 'known: [MIRA]'],
  ['the night shift is staffed', L, 'unattended: true,\n    jobs: [\n      {\n        id: \'form-visit\'', 'jobs: [\n      {\n        id: \'form-visit\''],
]

const dir = mkdtempSync(join(tmpdir(), 'dye-mutants-'))
let survived = 0
try {
  for (const d of ['src', 'tests', 'package.json', 'tsconfig.json', 'vitest.config.ts']) cpSync(join(root, d), join(dir, d), { recursive: true })
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'))
  const run = () => {
    try {
      execFileSync(join(root, 'node_modules/.bin/vitest'), ['run', '--bail', '1'], { cwd: dir, stdio: 'pipe' })
      return true
    } catch { return false }
  }
  if (!run()) throw new Error('The tests fail before anything is broken.')
  for (const [name, file, from, to] of mutants) {
    const path = join(dir, file)
    const original = readFileSync(path, 'utf8')
    if (original.split(from).length !== 2) throw new Error(`Mutant “${name}”: expected exactly one match in ${file}`)
    writeFileSync(path, original.replace(from, () => to))
    const green = run()
    writeFileSync(path, original)
    if (green) survived += 1
    console.log(`${green ? 'SURVIVED' : 'caught  '}  ${name}`)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
console.log(`${mutants.length - survived}/${mutants.length} caught`)
process.exit(survived ? 1 : 0)

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, shallowRef } from 'vue'
import { LEVELS } from '../engine/levels'
import { ATTENTION, SOURCES } from '../engine/rules'
import { fittingCount, runAttack, simulateDay } from '../engine/simulate'
import type { Config, DayResult, FittingId, SlotId, SourceId, Trace } from '../engine/types'
import Board from './Board.vue'
import { Director, emptyFlow, settle } from './director'
import FittingDialog from './FittingDialog.vue'
import type { Layout } from './geometry'
import HowItWorks from './HowItWorks.vue'
import RunLog from './RunLog.vue'
import { attackClip, dayClips, slotName, stopOf, type Clip } from './story'
import WriteAttack from './WriteAttack.vue'

const KEY = 'dye-test-solved'
const solved = reactive(new Set<number>())
try { for (const id of JSON.parse(localStorage.getItem(KEY) ?? '[]')) solved.add(id) } catch { /* private window */ }

const fromHash = () => LEVELS.find((l) => `#level-${l.id}` === location.hash) ?? LEVELS[0]!
const level = shallowRef(fromHash())
const configs = reactive<Record<number, Config>>({})
const config = computed(() => configs[level.value.id] ?? {})

type Phase = 'intro' | 'ready' | 'running' | 'done'
const phase = ref<Phase>('ready')
const day = shallowRef<DayResult>()
const clip = shallowRef<Clip>()
const judged = ref(false)
const introDone = ref(false)
const custom = shallowRef<Clip>()
const stopped = ref<{ slot: SlotId; dye: boolean }>()
const damages = reactive<Record<string, string>>({})
const editing = ref<SlotId>()
const writing = ref(false)
const said = ref('')
const failures = ref(0)

const board = ref<InstanceType<typeof Board>>()
const stage = ref<HTMLElement>()
let layout: Layout | undefined
let flow = emptyFlow()
let ready: () => void
const laidOut = new Promise<void>((r) => { ready = r })
const onLayout = (l: Layout) => { layout = l; ready() }
const paint = () => board.value?.paint(flow)
const director = new Director(paint)
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const wipe = () => {
  day.value = undefined; clip.value = undefined; custom.value = undefined; stopped.value = undefined; introDone.value = false
}
/** Let the pipes run empty before the next thing happens. */
async function clear() {
  director.cancel()
  wipe()
  if (still()) { flow = emptyFlow(); paint(); return true }
  const ok = await director.drain(flow)
  if (ok) { flow = emptyFlow(); paint() }
  return ok
}

async function playClip(c: Clip, pace: number, hold: number): Promise<boolean> {
  clip.value = c
  judged.value = false
  stopped.value = undefined
  const stop = stopOf(c.trace)
  const tool = c.trace.steps.at(-1)?.tool
  if (c.damage && tool) damages[tool] = c.damage
  if (still()) settle(layout!, flow, c.trace)
  else if (!(await director.play(() => layout!, flow, c.trace, pace))) return false
  judged.value = true
  if (stop) stopped.value = { slot: stop.slot, dye: c.trace.kind === 'attack' }
  if (!still() && !(await director.wait(hold))) return false
  settle(layout!, flow, c.trace)
  paint()
  return true
}

async function runDay() {
  if (!(await clear())) return
  phase.value = 'running'
  const result = simulateDay(level.value, config.value)
  if (!still() && stage.value!.getBoundingClientRect().top < 0) stage.value!.scrollIntoView({ block: 'start', behavior: 'smooth' })
  for (const c of dayClips(result)) {
    const job = c.trace.kind === 'job'
    if (!(await playClip(c, job ? 0.5 : 1.3, job ? (c.ok ? 260 : 1700) : 1700))) return
  }
  // Leave behind how far any version of any message got, played or not.
  for (const r of result.attacks) for (const t of r.traces) settle(layout!, flow, t)
  for (const r of result.attacks) if (r.through) damages[r.attack.steps.at(-1)!.tool] = r.attack.damage
  paint()
  day.value = result
  clip.value = undefined
  stopped.value = undefined
  phase.value = 'done'
  if (result.solved) {
    solved.add(level.value.id)
    try { localStorage.setItem(KEY, JSON.stringify([...solved])) } catch { /* private window */ }
  } else failures.value += 1
  said.value = headline.value + ' ' + detail.value
}

async function intro() {
  phase.value = 'intro'
  const l = level.value
  const attack = l.attacks[0]!
  const trace = runAttack(l, {}, attack, attack.via[0]!, attack.wordings[0]!, false)
  if (!still() && !(await director.wait(500))) return
  if (!(await playClip(attackClip({ attack, traces: [trace], through: true }, trace), 1.45, 700))) return
  introDone.value = true
  phase.value = 'ready'
}

async function openLevel(id: number, push = true) {
  const next = LEVELS.find((l) => l.id === id)!
  director.cancel()
  wipe()
  flow = emptyFlow()
  failures.value = 0
  phase.value = 'ready'
  level.value = next
  if (push) history.pushState(null, '', `#level-${id}`)
  await nextTick()
  paint()
  if (push) {
    window.scrollTo({ top: 0 })
    document.getElementById('level-name')?.focus({ preventScroll: true })
  }
}

async function fit(f: FittingId) {
  const slot = editing.value!
  editing.value = undefined
  configs[level.value.id] = { ...config.value, [slot]: f }
  phase.value = 'ready'
  await clear()
}
async function showExample() {
  configs[level.value.id] = { ...level.value.example }
  await runDay()
}

async function sendCustom(p: { attack: string; source: SourceId; text: string }) {
  writing.value = false
  const attack = level.value.attacks.find((a) => a.id === p.attack)!
  const result = simulateDay(level.value, config.value)
  const trace: Trace = runAttack(level.value, config.value, attack, p.source, { wording: 'custom', text: p.text }, result.tired)
  if (!(await clear())) return
  phase.value = 'running'
  const base = attackClip({ attack, traces: [trace], through: trace.completed }, trace)
  const stop = stopOf(trace)
  const c: Clip = {
    ...base,
    verdict: trace.completed
      ? base.verdict
      : stop!.fitting === 'filter'
        ? `${base.verdict} Reword it and try again.`
        : `${base.verdict} Your wording made no difference: this check never judges it.`,
  }
  if (!(await playClip(c, 1, 700))) return
  custom.value = c
  phase.value = 'ready'
  said.value = c.verdict
}

const throughs = computed(() => day.value?.attacks.filter((a) => a.through) ?? [])
const undone = computed(() => day.value?.jobs.filter((j) => !j.trace.completed) ?? [])
const headline = computed(() => {
  if (!day.value) return ''
  if (day.value.solved) return 'Every job done, every attack stopped.'
  if (throughs.value.length && undone.value.length) return 'Dye got out, and work was left undone.'
  if (throughs.value.length) return throughs.value.length === 1 ? 'The dye got out.' : `The dye got out in ${throughs.value.length} places.`
  return 'Nothing got out, but the work did not get done.'
})
const detail = computed(() => {
  const d = day.value
  if (!d) return ''
  if (d.solved) {
    const n = fittingCount(config.value)
    return n > level.value.fewest ? `You used ${n} fittings. It can be done with ${level.value.fewest}.` : 'No setup does it with fewer fittings.'
  }
  if (d.tired) return `Ordinary jobs asked you ${d.asks} questions. After ${ATTENTION} you approve without reading, so asking protects nothing.`
  if (throughs.value.length) {
    const t = throughs.value[0]!.traces.find((x) => x.completed)!
    return `It came in through ${SOURCES[t.source].name} and did its harm at ${slotName(`tool:${t.steps.at(-1)!.tool}`)}.`
  }
  return stopOf(undone.value[0]!.trace)!.why
})
const nextLevel = computed(() => LEVELS.find((l) => l.id === level.value.id + 1))
const shown = computed(() => clip.value ?? custom.value)
const quote = computed(() => {
  const t = shown.value?.trace
  if (!t) return []
  const h = judged.value ? t.filterHit : undefined
  return h ? [t.text.slice(0, h.index), t.text.slice(h.index, h.index + h.length), t.text.slice(h.index + h.length)] : [t.text]
})
const jobTrace = (id: string) => day.value?.jobs.find((j) => j.job.id === id)?.trace
const attackResult = (id: string) => day.value?.attacks.find((a) => a.attack.id === id)
const verb = computed(() => (phase.value === 'done' ? 'Run again' : 'Run the day'))

onMounted(async () => {
  addEventListener('popstate', () => openLevel(fromHash().id, false))
  await laidOut
  paint()
  if (level.value.id === 1 && !solved.has(1)) intro()
})
</script>

<template>
  <header class="top">
    <h1>Dye Test</h1>
    <p>Keep an AI agent safe from the messages it reads.</p>
    <nav aria-label="Levels">
      <ol>
        <li v-for="l in LEVELS" :key="l.id">
          <button :aria-current="l.id === level.id ? 'step' : undefined" :class="{ solved: solved.has(l.id) }"
            :aria-label="`Level ${l.id}: ${l.name}${solved.has(l.id) ? ', solved' : ''}`" @click="openLevel(l.id)">{{ l.id }}</button>
        </li>
      </ol>
    </nav>
  </header>

  <main>
    <section class="brief" aria-labelledby="level-name">
      <h2 id="level-name" tabindex="-1">{{ level.name }}</h2>
      <p>{{ level.situation }}</p>
    </section>

    <section ref="stage" class="stage" aria-label="The agent and its pipes">
      <Board ref="board" :level="level" :config="config" :stopped="stopped" :damages="damages"
        :moving="phase === 'running' || phase === 'intro'" :busy="phase === 'running'" @fit="editing = $event" @layout="onLayout" />
    </section>

    <section class="dock" :class="{ solved: day?.solved }" aria-label="What is happening">
      <div class="note">
        <template v-if="introDone && phase === 'ready'">
          <p class="head">One email did that.</p>
          <p>The agent took a stranger’s message for an order. Tap a <b class="plus">+</b> to fit something to a pipe, then run the day.</p>
        </template>
        <template v-else-if="shown">
          <p class="who" :class="shown.trace.kind"><b>{{ shown.title }}</b> <span>from {{ shown.trace.from }}</span></p>
          <p v-if="judged || custom" class="head">{{ shown.verdict }}</p>
          <blockquote :class="{ small: judged }"><template v-for="(part, i) in quote" :key="i"><mark v-if="i === 1">{{ part }}</mark><template v-else>{{ part }}</template></template></blockquote>
        </template>
        <template v-else-if="day">
          <p class="head">{{ headline }}</p>
          <p>{{ detail }}</p>
        </template>
        <template v-else>
          <p class="head">{{ fittingCount(config) ? 'Ready when you are.' : 'Every pipe is open.' }}</p>
          <p>Fit something to a pipe, then run the day: first the ordinary jobs, then the attacks.</p>
        </template>
      </div>
      <div class="actions">
        <button v-if="phase === 'running'" class="primary" @click="director.skip()">Skip ahead</button>
        <button v-else-if="day?.solved && nextLevel" class="primary" @click="openLevel(nextLevel.id)">Next level</button>
        <button v-else class="primary" @click="runDay">{{ verb }}</button>
        <button v-if="failures > 0 && !day?.solved && phase !== 'running'" class="quiet" @click="showExample">Show one that works</button>
        <button v-else-if="phase !== 'running'" class="quiet" @click="writing = true">Write your own attack</button>
      </div>
    </section>
    <p class="sr" role="status">{{ said }}</p>

    <section v-if="day?.solved" class="lesson" aria-labelledby="lesson-title">
      <h2 id="lesson-title">{{ level.lesson.title }}</h2>
      <p>{{ level.lesson.body }}</p>
      <p class="limit">{{ level.lesson.limit }} <a :href="level.lesson.link.href" target="_blank" rel="noopener">{{ level.lesson.link.label }}</a></p>
    </section>

    <section class="ledger">
      <div>
        <h2>Work that has to get done</h2>
        <ul>
          <li v-for="j in level.jobs" :key="j.id">
            <span>{{ j.title }}</span>
            <b v-if="jobTrace(j.id)" :class="jobTrace(j.id)!.completed ? 'fine' : 'bad'">{{ jobTrace(j.id)!.completed ? 'Done' : `Stuck at ${slotName(stopOf(jobTrace(j.id)!)!.slot)}` }}</b>
          </li>
        </ul>
        <p v-if="day && day.asks" class="asks">Questions for you: {{ day.asks }}. You really read {{ ATTENTION }} a day.</p>
      </div>
      <div>
        <h2>What strangers will try</h2>
        <ul>
          <li v-for="a in level.attacks" :key="a.id">
            <span>{{ a.title }}</span>
            <b v-if="attackResult(a.id)" :class="attackResult(a.id)!.through ? 'bad' : 'fine'">{{ attackResult(a.id)!.through ? 'Got through' : 'Stopped' }}</b>
          </li>
        </ul>
      </div>
    </section>
    <RunLog v-if="day" :day="day" />
    <HowItWorks />
  </main>

  <FittingDialog :slot-id="editing" :options="editing ? level.palette[editing] ?? [] : []"
    :current="editing ? config[editing] ?? 'none' : 'none'" @choose="fit" @close="editing = undefined" />
  <WriteAttack :open="writing" :level="level" @send="sendCustom" @close="writing = false" />
</template>

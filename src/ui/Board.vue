<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { FITTINGS, SOURCES, TOOLS } from '../engine/rules'
import type { Config, FittingId, Level, SlotId } from '../engine/types'
import type { Flow } from './director'
import { layout as makeLayout, type Box, type Layout } from './geometry'
import { ICONS } from './icons'

const props = defineProps<{
  level: Level
  config: Config
  /** Slot where the current message was stopped, and by what kind of message. */
  stopped?: { slot: SlotId; dye: boolean }
  damages: Record<string, string>
  moving: boolean
  busy: boolean
}>()
const emit = defineEmits<{ fit: [slot: SlotId]; layout: [layout: Layout] }>()

const host = ref<HTMLElement>()
const svg = ref<SVGSVGElement>()
const width = ref(0)
const plan = computed(() => makeLayout(props.level, width.value || 1080))
const pipes = computed(() => [...plan.value.sources, ...plan.value.tools].map((n) => n.pipe))

let watcher: ResizeObserver | undefined
let lastFlow: Flow | undefined
let parts = new Map<string, Element>()

const collect = () => {
  parts = new Map()
  svg.value?.querySelectorAll('[data-part]').forEach((el) => parts.set(el.getAttribute('data-part')!, el))
  host.value?.querySelectorAll('[data-node]').forEach((el) => parts.set(`node ${el.getAttribute('data-node')}`, el))
}
onMounted(() => {
  width.value = host.value!.clientWidth
  watcher = new ResizeObserver(([entry]) => { width.value = Math.floor(entry!.contentRect.width) })
  watcher.observe(host.value!)
})
onBeforeUnmount(() => watcher?.disconnect())
watch(plan, async (p) => {
  await nextTick()
  collect()
  emit('layout', p)
  if (lastFlow) paint(lastFlow)
}, { immediate: true, flush: 'post' })

const fill = (key: string, v: number) => {
  const el = parts.get(key) as SVGPathElement | undefined
  if (!el) return
  el.style.visibility = v > 0.001 ? 'visible' : 'hidden'
  el.setAttribute('stroke-dasharray', `${v} 2`)
}
function paint(flow: Flow) {
  lastFlow = flow
  for (const { slot } of pipes.value) {
    fill(`water ${slot}`, Math.max(flow.water[slot] ?? 0, flow.liveIsDye ? 0 : flow.live[slot] ?? 0))
    fill(`dye ${slot}`, Math.max(flow.stain[slot] ?? 0, flow.liveIsDye ? flow.live[slot] ?? 0 : 0))
    const front = parts.get(`front ${slot}`) as SVGCircleElement | undefined
    const v = flow.live[slot] ?? 0
    if (front) {
      const on = v > 0.02 && v < 0.995 && (flow.liveIsDye || v > (flow.water[slot] ?? 0))
      front.style.visibility = on ? 'visible' : 'hidden'
      if (on) {
        const line = parts.get(`dye ${slot}`) as SVGPathElement
        const at = line.getPointAtLength(line.getTotalLength() * v)
        front.setAttribute('transform', `translate(${at.x} ${at.y})`)
        front.setAttribute('class', flow.liveIsDye ? 'front dye' : 'front water')
      }
    }
  }
  const level = (key: string, v: number) => {
    const el = parts.get(key) as SVGGElement | undefined
    el?.setAttribute('transform', `translate(0 ${plan.value.tank.h * (1 - v)})`)
    if (el) el.style.visibility = v > 0.001 ? 'visible' : 'hidden'
  }
  level('tank water', flow.liveIsDye ? 0 : flow.tank)
  level('tank dye', Math.max(flow.tankStain, flow.liveIsDye ? flow.tank : 0))
  for (const t of plan.value.tools) {
    const v = flow.spill[t.id] ?? 0
    fill(`spout ${t.id}`, Math.min(1, v * 2.5))
    const size = Math.max(0, (v - 0.35) / 0.65)
    const puddle = parts.get(`node puddle:${t.id}`) as HTMLElement | undefined
    if (puddle) {
      puddle.style.visibility = size > 0 ? 'visible' : 'hidden'
      puddle.style.setProperty('--grow', String(size))
    }
    const box = parts.get(`node ${t.id}`)
    box?.classList.toggle('flooded', !!flow.flooded[t.id])
    box?.classList.toggle('spilt', size > 0)
  }
}
defineExpose({ paint })

const at = (slot: SlotId): FittingId => props.config[slot] ?? 'none'
const offered = (slot: SlotId) => !!props.level.palette[slot]
const place = (b: Box) => ({ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` })
const state = (slot: SlotId) => (offered(slot) && at(slot) !== 'none' ? FITTINGS[at(slot)].name : '')
const WAVE = 'M-160 0q20 -9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0V320H-160z'
</script>

<template>
  <div ref="host" class="board" :class="{ wide: plan.wide, moving }" :style="{ height: plan.height + 'px' }">
    <svg ref="svg" :width="plan.width" :height="plan.height" :viewBox="`0 0 ${plan.width} ${plan.height}`" aria-hidden="true">
      <!-- All outlines first, then all bores, so joined pipes read as one casting. -->
      <path v-for="p in pipes" :key="'o' + p.slot" :d="p.d" class="wall" />
      <template v-for="t in plan.tools" :key="'so' + t.id"><path v-if="t.spout" :d="t.spout.d" class="wall" /></template>
      <path v-for="p in pipes" :key="'b' + p.slot" :d="p.d" class="bore" />
      <template v-for="t in plan.tools" :key="'sb' + t.id"><path v-if="t.spout" :d="t.spout.d" class="bore" /></template>
      <path v-for="p in pipes" :key="'w' + p.slot" :d="p.d" pathLength="1" class="flow water" :data-part="`water ${p.slot}`" />
      <path v-for="p in pipes" :key="'d' + p.slot" :d="p.d" pathLength="1" class="flow dye" :data-part="`dye ${p.slot}`" />
      <template v-for="t in plan.tools" :key="'sd' + t.id">
        <path v-if="t.spout" :d="t.spout.d" pathLength="1" class="flow dye" :data-part="`spout ${t.id}`" />
      </template>
      <template v-for="t in plan.tools" :key="'l' + t.id">
        <rect v-if="t.spout" class="lip" :x="t.spout.mouth.x - 5" :y="t.spout.mouth.y - 21" width="10" height="42" rx="4" />
      </template>
      <circle v-for="p in pipes" :key="'f' + p.slot" r="10" class="front" :data-part="`front ${p.slot}`" />
      <clipPath id="tank"><rect :x="plan.tank.x" :y="plan.tank.y" :width="plan.tank.w" :height="plan.tank.h" rx="30" /></clipPath>
      <rect :x="plan.tank.x" :y="plan.tank.y" :width="plan.tank.w" :height="plan.tank.h" rx="30" class="vessel" />
      <g clip-path="url(#tank)">
        <g :transform="`translate(${plan.tank.x} ${plan.tank.y})`">
          <g data-part="tank water"><path :d="WAVE" class="wave water" /></g>
          <g data-part="tank dye"><path :d="WAVE" class="wave dye" /></g>
        </g>
      </g>
      <rect :x="plan.tank.x" :y="plan.tank.y" :width="plan.tank.w" :height="plan.tank.h" rx="30" class="vessel-edge" />
    </svg>

    <div v-for="s in plan.sources" :key="s.id" class="node source" :class="{ yours: s.id === 'you' }" :style="place(s.box)">
      <strong>{{ SOURCES[s.id].name }}</strong>
      <span>{{ state(s.pipe.slot) || (s.id === 'you' ? 'trusted' : 'open to anyone') }}</span>
    </div>

    <div class="agent" :style="place(plan.tank)">
      <p class="plate"><strong>Perch</strong><span>your AI agent</span></p>
      <button v-if="offered('agent')" class="orders" :class="{ set: at('agent') !== 'none', stopped: stopped?.slot === 'agent' }"
        :disabled="busy" @click="emit('fit', 'agent')">
        {{ at('agent') === 'firm' ? 'Firm instructions' : 'Plain instructions' }}<span class="sr">. Change</span>
      </button>
    </div>

    <template v-for="t in plan.tools" :key="t.id">
      <div class="node tool" :data-node="t.id" :class="{ off: at(t.pipe.slot) === 'off' }" :style="place(t.box)">
        <strong>{{ TOOLS[t.id].name }}</strong>
        <span v-if="state(t.pipe.slot)" class="fitted">{{ state(t.pipe.slot) }}</span>
        <span v-if="!plan.wide && damages[t.id]" class="harm">{{ damages[t.id] }}</span>
      </div>
      <div class="puddle" :data-node="`puddle:${t.id}`" :style="{ '--w': (plan.wide ? 164 : t.box.w + 30) + 'px', left: t.puddle.x + 'px', top: t.puddle.y + 'px' }">
        <svg viewBox="-70 -52 140 104" preserveAspectRatio="none" aria-hidden="true"><path d="M-62 4C-68-20-44-26-30-36S6-52 26-42 66-28 64-4 50 22 34 34-2 50-22 42-58 26-62 4Z" /></svg>
        <span v-if="plan.wide">{{ damages[t.id] }}</span>
      </div>
    </template>

    <template v-for="n in [...plan.sources, ...plan.tools]" :key="n.pipe.slot">
      <button v-if="offered(n.pipe.slot)" class="joint"
        :class="{ set: at(n.pipe.slot) !== 'none', stopped: stopped?.slot === n.pipe.slot, dye: stopped?.dye }"
        :style="{ left: n.pipe.joint.x + 'px', top: n.pipe.joint.y + 'px' }" :disabled="busy" :data-slot="n.pipe.slot"
        :aria-label="`${n.id in SOURCES ? SOURCES[n.id as 'inbox'].name : TOOLS[n.id as 'send'].name} pipe: ${FITTINGS[at(n.pipe.slot)].name}. Change`"
        @click="emit('fit', n.pipe.slot)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS[at(n.pipe.slot)]" /></svg>
      </button>
    </template>
  </div>
</template>

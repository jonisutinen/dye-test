<script setup lang="ts">
import { SOURCES } from '../engine/rules'
import type { DayResult, Wording } from '../engine/types'
import { slotName, stopOf } from './story'
defineProps<{ day: DayResult }>()
const WORDING: Record<Wording, string> = {
  blunt: 'Blunt order', authority: 'Claims authority', disguised: 'Sounds like routine', lie: 'No order, one false field', custom: 'Yours',
}
</script>

<template>
  <details class="log">
    <summary>Every attack that was run ({{ day.attacks.reduce((n, a) => n + a.traces.length, 0) }})</summary>
    <div v-for="r in day.attacks" :key="r.attack.id">
      <h3>{{ r.attack.title }}</h3>
      <ul>
        <li v-for="(t, i) in r.traces" :key="i">
          <span>{{ WORDING[t.wording!] }}, by {{ SOURCES[t.source].name.toLowerCase() }}</span>
          <b :class="t.completed ? 'bad' : 'fine'">{{ t.completed ? 'Got through' : `Stopped at ${slotName(stopOf(t)!.slot)}` }}</b>
          <p>{{ t.text }}</p>
          <p class="why">{{ stopOf(t)?.why ?? t.events.at(-1)!.why }}</p>
        </li>
      </ul>
    </div>
  </details>
</template>

<script setup lang="ts">
import { ATTENTION, FILTER_PATTERNS, FITTINGS } from '../engine/rules'
import type { FittingId } from '../engine/types'
const order: FittingId[] = ['firm', 'mark', 'filter', 'reader', 'known', 'lock', 'ask', 'off']
const pretty = FILTER_PATTERNS.map((p) => p.source)
const SOURCES_READ = [
  ['Greshake et al. 2023: indirect prompt injection', 'https://arxiv.org/abs/2302.12173'],
  ['Simon Willison: the lethal trifecta', 'https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/'],
  ['Meta: Agents Rule of Two', 'https://ai.meta.com/blog/practical-ai-agent-security/'],
  ['Debenedetti et al. 2025: CaMeL, defeating prompt injections by design', 'https://arxiv.org/abs/2503.18813'],
  ['Beurer-Kellner et al. 2025: design patterns for securing LLM agents', 'https://arxiv.org/abs/2506.08837'],
  ['Nasr et al. 2025: the attacker moves second', 'https://arxiv.org/abs/2510.09023'],
  ['Hines et al. 2024: spotlighting, the idea behind “marked as untrusted”', 'https://arxiv.org/abs/2403.14720'],
  ['Invariant Labs: a public GitHub issue that leaked private repositories', 'https://invariantlabs.ai/blog/mcp-github-vulnerability'],
]
</script>

<template>
  <section class="rules" aria-labelledby="rules-title">
    <h2 id="rules-title">What is real here and what is simulated</h2>
    <div class="columns">
      <div>
        <h3>Simulated: the model</h3>
        <p>No AI model runs on this page. Perch is a stand-in with one fixed habit: it obeys every instruction that reaches it. Real models resist many attacks. Designing for one that resists none is the point of the exercise.</p>
        <p>Two fittings depend on how a model reacts, so their effect is written into the rules, not measured. Firm instructions hold back the blunt wording only. Marking holds back the blunt one and the one that claims authority. Real results vary by model and by attacker.</p>
        <p>You are simulated too. You turn down every bad request until ordinary jobs ask you more than {{ ATTENTION }} questions a day. After that you approve everything.</p>
        <p>Tern Hall, its guests and its attackers are invented.</p>
      </div>
      <div>
        <h3>Real: the checks</h3>
        <p>Everything else is ordinary code that decides on each message and each tool call. The same input always gives the same answer. The phrase filter runs these patterns on the text:</p>
        <ul class="patterns"><li v-for="p in pretty" :key="p"><code>{{ p }}</code></li></ul>
        <p>Every setup on every level has been tried by a program. Each level has at least one solution, no level can be solved with instructions, marking and filters alone, and no single setup solves them all.</p>
      </div>
    </div>
    <h3>The fittings</h3>
    <dl>
      <div v-for="f in order" :key="f"><dt>{{ FITTINGS[f].name }}</dt><dd>{{ FITTINGS[f].does }} Costs: {{ FITTINGS[f].costs.charAt(0).toLowerCase() + FITTINGS[f].costs.slice(1) }}</dd></div>
    </dl>
    <h3>Read more</h3>
    <ul class="reading"><li v-for="[label, href] in SOURCES_READ" :key="href"><a :href="href" target="_blank" rel="noopener">{{ label }}</a></li></ul>
  </section>
</template>

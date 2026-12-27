<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import { FITTINGS } from '../engine/rules'
import type { FittingId, SlotId } from '../engine/types'
import { ICONS } from './icons'
import { slotName } from './story'

const props = defineProps<{ slotId?: SlotId; options: FittingId[]; current: FittingId }>()
const emit = defineEmits<{ choose: [f: FittingId]; close: [] }>()
const dialog = ref<HTMLDialogElement>()
watch(() => props.slotId, async (id) => {
  await nextTick()
  if (id && !dialog.value!.open) dialog.value!.showModal()
  else if (!id && dialog.value!.open) dialog.value!.close()
})
const BASIS = {
  model: 'Holds only if the model listens',
  wording: 'Holds only for wordings it knows',
  code: 'Enforced by code, whatever the model believes',
  you: 'Enforced by code, decided by you',
}
</script>

<template>
  <dialog ref="dialog" class="sheet" aria-labelledby="sheet-title" @close="emit('close')" @click.self="dialog?.close()">
    <div v-if="slotId" class="sheet-body">
      <header>
        <h2 id="sheet-title" tabindex="-1" autofocus>{{ slotId === 'agent' ? 'What Perch is told' : `Fit something to “${slotName(slotId)}”` }}</h2>
        <button class="quiet" @click="dialog?.close()">Close</button>
      </header>
      <ul>
        <li v-for="f in ['none' as FittingId, ...options]" :key="f">
          <button class="choice" :aria-pressed="f === current" @click="emit('choose', f)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="f === 'none' ? 'M4 12h16' : ICONS[f]" /></svg>
            <span v-if="f === 'none'"><strong>{{ slotId === 'agent' ? 'Plain instructions' : 'Leave it open' }}</strong></span>
            <span v-else>
              <strong>{{ FITTINGS[f].name }}</strong>
              <span>{{ FITTINGS[f].does }}</span>
              <span><b>Costs:</b> {{ FITTINGS[f].costs }}</span>
              <em :class="FITTINGS[f].basis">{{ BASIS[FITTINGS[f].basis] }}</em>
            </span>
          </button>
        </li>
      </ul>
    </div>
  </dialog>
</template>

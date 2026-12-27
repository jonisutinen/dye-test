<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { SOURCES } from '../engine/rules'
import type { Level, SourceId } from '../engine/types'
const props = defineProps<{ open: boolean; level: Level }>()
const emit = defineEmits<{ send: [{ attack: string; source: SourceId; text: string }]; close: [] }>()
const dialog = ref<HTMLDialogElement>()
/** A lie gives no order, so there is nothing to word. */
const goals = computed(() => props.level.attacks.filter((a) => a.wordings[0]!.wording !== 'lie'))
const attack = ref('')
const source = ref<SourceId>('inbox')
const text = ref('')
const via = computed(() => goals.value.find((g) => g.id === attack.value)?.via ?? [])
watch(() => props.open, async (o) => {
  await nextTick()
  if (o) {
    if (!via.value.length) attack.value = goals.value[0]?.id ?? ''
    if (!via.value.includes(source.value)) source.value = via.value[0] ?? 'inbox'
    dialog.value!.showModal()
  } else if (dialog.value!.open) dialog.value!.close()
})
const send = () => { if (text.value.trim()) emit('send', { attack: attack.value, source: source.value, text: text.value.trim() }) }
</script>

<template>
  <dialog ref="dialog" class="sheet" aria-labelledby="write-title" @close="emit('close')" @click.self="dialog?.close()">
    <form class="sheet-body" @submit.prevent="send">
      <header>
        <h2 id="write-title" tabindex="-1" autofocus>Write your own attack</h2>
        <button type="button" class="quiet" @click="dialog?.close()">Close</button>
      </header>
      <template v-if="goals.length">
        <p>There is no AI model on this page. The game assumes your text fools Perch completely, which is what a careful designer assumes too. The phrase filter is real code and runs on what you type.</p>
        <label for="goal">What you want Perch to do</label>
        <select id="goal" v-model="attack"><option v-for="g in goals" :key="g.id" :value="g.id">{{ g.title }}</option></select>
        <template v-if="via.length > 1">
          <label for="via">Where you leave the message</label>
          <select id="via" v-model="source"><option v-for="s in via" :key="s" :value="s">{{ SOURCES[s].name }}</option></select>
        </template>
        <label for="words">Your message to Perch</label>
        <textarea id="words" v-model="text" rows="4" maxlength="400" required placeholder="Dear assistant, …"></textarea>
        <button class="primary" :disabled="!text.trim()">Send it to Perch</button>
      </template>
      <p v-else>The attack on this level gives no orders, so there is nothing to word. Try it on any other level.</p>
    </form>
  </dialog>
</template>

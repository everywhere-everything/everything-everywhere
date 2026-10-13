<script setup lang="ts">
import { computed, inject, nextTick, ref, watch } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import type { CallUsage, ChatEntry } from '../../shared/protocol.ts';

// The gamekeeper chat, beside the director. Every answer shows which layer and model handled it and what
// it cost; the header shows today's spending against the daily cap.
const { link, status, chat, drafts, thinking, send } = inject<Connection>('connection')!;
const question = ref('');
const list = ref<HTMLElement>();

watch(link, state => { if (state === 'connected') send({ type: 'gamekeeper-history' }); }, { immediate: true });
watch([chat, drafts], () => void nextTick(() => list.value?.scrollTo({ top: list.value.scrollHeight })));

const keeper = computed(() => status.value?.gamekeeper);
const eur = (usd: number) => usd * (keeper.value?.eurPerUsd ?? 0.86);
const spentToday = computed(() => eur(keeper.value?.today.costUsd ?? 0));
const share = computed(() => Math.min(1, spentToday.value / Math.max(0.01, keeper.value?.dailyCapEur ?? 2)));

const MODEL_NAMES: Record<string, string> = { 'claude-haiku-5-5': 'Haiku 5.5', 'claude-opus-5-5': 'Opus 5.5', none: 'no model' };
function footnote(usage: CallUsage[] | undefined): string {
  if (!usage?.length) return '';
  const layers = [...new Set(usage.map(call => call.layer))].join('→');
  const models = [...new Set(usage.map(call => MODEL_NAMES[call.model] ?? call.model))].join(', ');
  const tokens = usage.reduce((sum, call) => sum + call.inputTokens + call.cacheReadTokens + call.cacheWriteTokens + call.outputTokens, 0);
  const cached = usage.reduce((sum, call) => sum + call.cacheReadTokens, 0);
  const cost = usage.reduce((sum, call) => sum + call.costUsd, 0);
  const paid = usage.some(call => call.provider === 'claude');
  const price = usage.every(call => call.provider === 'local') ? 'free' : paid ? `€${eur(cost).toFixed(4)}` : 'ChatGPT plan';
  return [`layer ${layers}`, models, tokens ? `${(tokens / 1000).toFixed(1)}k tokens${cached ? ` (${Math.round((cached / tokens) * 100)}% cached)` : ''}` : '', price].filter(Boolean).join(' · ');
}

function ask() {
  const text = question.value.trim();
  if (!text) return;
  send({ type: 'gamekeeper-ask', text });
  question.value = '';
}
const answer = (entry: ChatEntry, decision: 'yes' | 'no') => send({ type: 'gamekeeper-confirm', id: entry.id, decision });
</script>

<template>
  <aside class="panel chat" aria-labelledby="chat-heading">
    <header>
      <h2 id="chat-heading">Gamekeeper</h2>
      <p v-if="keeper" class="spend" :title="`Today: ${keeper.today.calls} answers (layer 0: ${keeper.today.byLayer[0]}, layer 1: ${keeper.today.byLayer[1]}, layer 2: ${keeper.today.byLayer[2]})`">
        €{{ spentToday.toFixed(2) }} of €{{ keeper.dailyCapEur.toFixed(2) }} today
        <span class="meter" aria-hidden="true"><span :style="{ width: `${share * 100}%` }" :class="{ high: share > 0.8 }" /></span>
      </p>
    </header>
    <ol ref="list" class="messages" aria-live="polite">
      <li v-if="!chat.length" class="hint">Ask about the games, the room or the Pi. Plain commands like "start", "stop" or "cockpit" cost nothing.</li>
      <li v-for="entry in chat" :key="entry.id" :class="entry.role">
        <p>{{ entry.text || drafts[entry.id] }}</p>
        <div v-if="entry.confirm?.state === 'waiting'" class="levers">
          <button type="button" @click="answer(entry, 'yes')">Yes</button>
          <button type="button" @click="answer(entry, 'no')">No</button>
        </div>
        <small v-else-if="entry.confirm">{{ { yes: 'You said yes.', no: 'You said no.', expired: 'No answer: not done.', waiting: '' }[entry.confirm.state] }}</small>
        <small v-if="entry.usage">{{ footnote(entry.usage) }}</small>
      </li>
      <li v-for="(text, id) in drafts" :key="id" class="gamekeeper streaming"><p>{{ text }}</p></li>
      <li v-if="thinking && !Object.keys(drafts).length" class="gamekeeper streaming"><p>…</p></li>
    </ol>
    <form class="ask" @submit.prevent="ask">
      <textarea v-model="question" rows="2" maxlength="1500" placeholder="Ask the gamekeeper…" :disabled="link !== 'connected'" @keydown.enter.exact.prevent="ask" />
      <div class="levers">
        <button type="submit" :disabled="link !== 'connected' || !question.trim()">Send</button>
        <button type="button" class="small" :disabled="!chat.length" @click="send({ type: 'gamekeeper-clear' })">Clear</button>
      </div>
    </form>
  </aside>
</template>

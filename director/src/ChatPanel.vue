<script setup lang="ts">
import { computed, inject, nextTick, ref, watch } from 'vue';
import type { Connection } from '../../shared/connection.ts';
import type { CallUsage, ChatEntry, StoryMode } from '../../shared/protocol.ts';
import PlanProposal from './PlanProposal.vue';
import Dots from './Dots.vue';
import Markdown from './Markdown.vue';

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

const MODEL_NAMES: Record<string, string> = {
  'claude-haiku-5-5': 'Haiku 5.5', 'claude-opus-5-5': 'Opus 5.5', 'gpt-6-luna': 'GPT-6 Luna', 'gpt-6.1-sol': 'GPT-6.1 Sol', none: 'no model',
};
function footnote(usage: CallUsage[] | undefined): string {
  if (!usage?.length) return '';
  const layers = [...new Set(usage.map(call => call.layer))].join('→');
  const models = [...new Set(usage.map(call => MODEL_NAMES[call.model] ?? call.model))].join(', ');
  const tokens = usage.reduce((sum, call) => sum + call.inputTokens + call.cacheReadTokens + call.cacheWriteTokens + call.outputTokens, 0);
  const cached = usage.reduce((sum, call) => sum + call.cacheReadTokens, 0);
  const cost = usage.reduce((sum, call) => sum + call.costUsd, 0);
  const price = usage.every(call => call.provider === 'local') ? 'free' : `€${eur(cost).toFixed(4)}`;
  return [`layer ${layers}`, models, tokens ? `${(tokens / 1000).toFixed(1)}k tokens${cached ? ` (${Math.round((cached / tokens) * 100)}% cached)` : ''}` : '', price].filter(Boolean).join(' · ');
}

function ask() {
  const text = question.value.trim();
  if (!text) return;
  send({ type: 'gamekeeper-ask', text });
  question.value = '';
}
const answer = (entry: ChatEntry, decision: 'yes' | 'no') => send({ type: 'gamekeeper-confirm', id: entry.id, decision });

// The story the gamekeeper runs while the games are played.
const story = computed(() => status.value?.story);
const steer = ref('');
function sendSteer() {
  if (!steer.value.trim()) return;
  send({ type: 'story-steer', text: steer.value.trim() });
  steer.value = '';
}
const time = (at: string) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const MODES: { mode: StoryMode; label: string }[] = [{ mode: 'on', label: 'Run' }, { mode: 'paused', label: 'Pause' }, { mode: 'off', label: 'Off' }];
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
    <div v-if="story" class="story-strip">
      <p>
        <strong>Story</strong>
        <template v-if="story.chapter">: chapter {{ story.chapter.number }}, {{ story.chapter.title }}</template>
        <template v-else-if="story.mode === 'off'">: off. Run it to let the gamekeeper tell a story across the games.</template>
        <span v-if="story.thinking" class="hint"> writing <Dots label="Writing the next chapter" /></span>
      </p>
      <div class="levers" role="group" aria-label="Story">
        <button v-for="item in MODES" :key="item.mode" type="button" class="small" :aria-pressed="story.mode === item.mode" :disabled="link !== 'connected'"
          @click="send({ type: 'story-mode', mode: item.mode })">{{ item.label }}</button>
      </div>
      <template v-if="story.mode !== 'off'">
        <p v-if="story.chapter"><strong>Chapter {{ story.chapter.number }}: {{ story.chapter.title }}.</strong> {{ story.chapter.goal }}</p>
        <ol v-if="story.lines.length || story.moves.length" class="said">
          <li v-for="line in story.lines.slice(0, 3)" :key="line.at + line.text"><time>{{ time(line.at) }}</time> “{{ line.text }}”</li>
          <li v-for="move in story.moves.slice(0, 3)" :key="move.at + move.text"><time>{{ time(move.at) }}</time> {{ move.text }}</li>
        </ol>
        <form class="steer" @submit.prevent="sendSteer">
          <input v-model="steer" maxlength="200" placeholder="Steer the story: “make it calmer”…" :disabled="link !== 'connected'">
          <button type="submit" :disabled="link !== 'connected' || !steer.trim()">Steer</button>
        </form>
      </template>
    </div>
    <ol ref="list" class="messages" aria-live="polite">
      <li v-if="!chat.length" class="hint">Tell the gamekeeper what tonight should be ("30 minutes, three kids, something calm") and it proposes a game. Ask it to steer the story, change the mood or music, or check the Pi. Plain commands like "start", "stop" or "cockpit" cost nothing.</li>
      <li v-for="entry in chat" :key="entry.id" :class="entry.role">
        <Markdown v-if="entry.role === 'gamekeeper'" :text="entry.text || drafts[entry.id] || ''" />
        <p v-else>{{ entry.text || drafts[entry.id] }}</p>
        <div v-if="entry.confirm?.state === 'waiting'" class="levers">
          <button type="button" @click="answer(entry, 'yes')">Yes</button>
          <button type="button" @click="answer(entry, 'no')">No</button>
        </div>
        <small v-else-if="entry.confirm">{{ { yes: 'You said yes.', no: 'You said no.', expired: 'No answer: not done.', waiting: '' }[entry.confirm.state] }}</small>
        <small v-if="entry.usage">{{ footnote(entry.usage) }}</small>
      </li>
      <li v-for="(text, id) in drafts" :key="id" class="gamekeeper streaming"><Markdown :text="text" /></li>
      <li v-if="thinking && !Object.keys(drafts).length" class="gamekeeper streaming"><Dots label="The gamekeeper is thinking" /></li>
    </ol>
    <PlanProposal />
    <form class="ask" @submit.prevent="ask">
      <textarea v-model="question" rows="2" maxlength="1500" placeholder="Ask the gamekeeper…" :disabled="link !== 'connected'" @keydown.enter.exact.prevent="ask" />
      <div class="levers">
        <button type="submit" :disabled="link !== 'connected' || !question.trim()">Send</button>
        <button type="button" class="small" :disabled="!chat.length" @click="send({ type: 'gamekeeper-clear' })">Clear</button>
      </div>
    </form>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { Command, EngineState, GamekeeperProvider, GamekeeperStatus, UsageTotals } from '../../shared/protocol.ts';

// Setting up the gamekeeper's models, its budget, and what it has used so far.
const props = defineProps<{ status: GamekeeperStatus | undefined; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

const keys = ref<Record<GamekeeperProvider, string>>({ claude: '', openai: '' });
const provider = ref<GamekeeperProvider>('claude');
const cap = ref(2);
const rate = ref(0.86);
watch(() => props.status, status => {
  if (!status) return;
  provider.value = status.provider; cap.value = status.dailyCapEur; rate.value = status.eurPerUsd;
}, { immediate: true });

const WORDS: Record<EngineState, string> = { ready: 'ready', missing: 'missing', 'not-set-up': 'not set up', failing: 'failing' };
const PROVIDERS: { id: GamekeeperProvider; name: string; console: string; save: 'setup-anthropic' | 'setup-openai'; forget: 'setup-anthropic-forget' | 'setup-openai-forget' }[] = [
  { id: 'claude', name: 'Claude (Anthropic)', console: 'https://console.anthropic.com', save: 'setup-anthropic', forget: 'setup-anthropic-forget' },
  { id: 'openai', name: 'OpenAI', console: 'https://platform.openai.com/api-keys', save: 'setup-openai', forget: 'setup-openai-forget' },
];
function saveKey(item: typeof PROVIDERS[number]) {
  emit('send', { type: item.save, apiKey: keys.value[item.id].trim() });
  keys.value[item.id] = '';
}
const saveSettings = () => emit('send', { type: 'setup-gamekeeper', provider: provider.value, dailyCapEur: Number(cap.value), eurPerUsd: Number(rate.value) });

const periods = computed(() => props.status ? [['Today', props.status.today], ['7 days', props.status.week], ['30 days', props.status.month]] as [string, UsageTotals][] : []);
const eur = (usd: number) => usd * (props.status?.eurPerUsd ?? 0.86);
const cachedShare = (totals: UsageTotals) => {
  const read = totals.inputTokens + totals.cacheReadTokens;
  return read ? `${Math.round((totals.cacheReadTokens / read) * 100)}%` : '–';
};
</script>

<template>
  <section class="panel gamekeeper-setup" aria-labelledby="gamekeeper-setup-heading">
    <h2 id="gamekeeper-setup-heading">Gamekeeper</h2>
    <p class="hint">
      The gamekeeper answers in layers: plain commands without a model (free), then a fast model with the game tools,
      which hands harder questions to the main model. Only the main model may restart or reboot the Pi, and only after you say yes in the chat.
    </p>

    <form v-for="item in PROVIDERS" :key="item.id" @submit.prevent="saveKey(item)">
      <fieldset :disabled="disabled">
        <legend>{{ item.name }}</legend>
        <p class="hint">
          Status: <strong>{{ status ? WORDS[status[item.id]] : '…' }}</strong>{{ status?.keyEndings[item.id] ? ` (key …${status.keyEndings[item.id]})` : '' }}.
          An API key from <a :href="item.console" target="_blank" rel="noopener">{{ item.console.replace('https://', '') }}</a>, paid per use:
          {{ status ? `${status.models[item.id].fast} for quick moves, ${status.models[item.id].main} for hard ones` : '' }}.
        </p>
        <label><span>API key</span><input v-model="keys[item.id]" type="password" autocomplete="off" required></label>
        <div class="levers">
          <button type="submit">Save</button>
          <button type="button" :disabled="!status?.keyEndings[item.id]" @click="emit('send', { type: item.forget })">Forget the key</button>
        </div>
      </fieldset>
    </form>

    <form @submit.prevent="saveSettings">
      <fieldset :disabled="disabled">
        <legend>Budget</legend>
        <label class="assign"><span>Ask first</span>
          <select v-model="provider"><option value="claude">Claude</option><option value="openai">OpenAI</option></select>
        </label>
        <label><span>Daily cap (€)</span><input v-model.number="cap" type="number" min="0" max="1000" step="0.5"></label>
        <label><span>€ per $</span><input v-model.number="rate" type="number" min="0.1" max="10" step="0.01"></label>
        <p class="hint">Both bill in dollars; the euro amounts use this rate. The cap covers both providers and the storyteller together. Once today's spending reaches it, the gamekeeper answers only plain commands and the storyteller rests until midnight. If the first provider fails, the other one answers.</p>
        <div class="levers"><button type="submit">Save</button></div>
      </fieldset>
    </form>

    <h3>Usage</h3>
    <table class="usage">
      <thead><tr><th /><th>Answers</th><th>Layer 0 / 1 / 2</th><th>Tokens in / out</th><th>Cached</th><th>Cost</th></tr></thead>
      <tbody>
        <tr v-for="[label, totals] in periods" :key="label">
          <th>{{ label }}</th>
          <td>{{ totals.calls }}</td>
          <td>{{ totals.byLayer[0] }} / {{ totals.byLayer[1] }} / {{ totals.byLayer[2] }}</td>
          <td>{{ (totals.inputTokens / 1000).toFixed(1) }}k / {{ (totals.outputTokens / 1000).toFixed(1) }}k</td>
          <td>{{ cachedShare(totals) }}</td>
          <td>€{{ eur(totals.costUsd).toFixed(2) }} (${{ totals.costUsd.toFixed(2) }})</td>
        </tr>
      </tbody>
    </table>
    <p v-if="status?.byPurpose.length" class="hint">
      Last 30 days: {{ status.byPurpose.map(item => `${{ chat: 'chat', story: 'storyteller', design: 'game designer' }[item.purpose]} ${item.calls}× €${eur(item.costUsd).toFixed(2)}`).join(' · ') }}
    </p>
    <p v-if="status?.byModel.length" class="hint">
      Last 30 days by model: {{ status.byModel.map(item => `${item.model} ${item.calls}× €${eur(item.costUsd).toFixed(2)}`).join(' · ') }}
    </p>
    <p class="hint">Pi helper: <strong>{{ status?.helper === 'ready' ? 'connected' : 'not installed (deploy with --setup)' }}</strong>.</p>
  </section>
</template>

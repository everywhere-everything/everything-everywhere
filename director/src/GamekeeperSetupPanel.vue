<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { Command, EngineState, GamekeeperProvider, GamekeeperStatus, UsageTotals } from '../../shared/protocol.ts';

// Setting up the gamekeeper's models, its budget, and what it has used so far.
const props = defineProps<{ status: GamekeeperStatus | undefined; disabled: boolean }>();
const emit = defineEmits<{ send: [command: Command] }>();

const apiKey = ref('');
const pasted = ref('');
const provider = ref<GamekeeperProvider>('claude');
const cap = ref(2);
const rate = ref(0.86);
const fast = ref('');
const main = ref('');
watch(() => props.status, status => {
  if (!status) return;
  provider.value = status.provider; cap.value = status.dailyCapEur; rate.value = status.eurPerUsd;
  if (status.provider === 'chatgpt') { fast.value = status.models.fast; main.value = status.models.main; }
}, { immediate: true });

const WORDS: Record<EngineState, string> = { ready: 'ready', missing: 'missing', 'not-set-up': 'not set up', failing: 'failing' };
const saveKey = () => { emit('send', { type: 'setup-anthropic', apiKey: apiKey.value.trim() }); apiKey.value = ''; };
const finish = () => { emit('send', { type: 'setup-chatgpt-finish', url: pasted.value.trim() }); pasted.value = ''; };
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

    <form @submit.prevent="saveKey">
      <fieldset :disabled="disabled">
        <legend>Claude (API key)</legend>
        <p class="hint">
          Status: <strong>{{ status ? WORDS[status.claude] : '…' }}</strong>{{ status?.keyEnding ? ` (key …${status.keyEnding})` : '' }}.
          Anthropic does not let other apps sign in with a Claude subscription, so this uses an API key from
          <a href="https://console.anthropic.com" target="_blank" rel="noopener">console.anthropic.com</a>, paid per use:
          Haiku 5.5 for quick answers, Opus 5.5 for hard ones.
        </p>
        <label><span>API key</span><input v-model="apiKey" type="password" autocomplete="off" required></label>
        <div class="levers">
          <button type="submit">Save</button>
          <button type="button" :disabled="!status?.keyEnding" @click="emit('send', { type: 'setup-anthropic-forget' })">Forget the key</button>
        </div>
      </fieldset>
    </form>

    <form @submit.prevent="finish">
      <fieldset :disabled="disabled">
        <legend>ChatGPT (sign in)</legend>
        <p class="hint">
          Status: <strong>{{ status ? WORDS[status.chatgpt] : '…' }}</strong>. Uses your ChatGPT plan instead of an API bill.
          OpenAI sends the sign-in back to "127.0.0.1", so the last page will not load: copy its whole address and paste it here.
        </p>
        <div class="levers"><a class="button" :href="status?.chatgptLoginUrl || '/setup/chatgpt/login'" target="_blank" rel="noopener">Sign in with ChatGPT</a></div>
        <label><span>Address</span><input v-model="pasted" autocomplete="off" placeholder="http://127.0.0.1:1455/auth/callback?code=…" required></label>
        <div class="levers">
          <button type="submit">Finish sign-in</button>
          <button type="button" :disabled="status?.chatgpt === 'not-set-up'" @click="emit('send', { type: 'setup-chatgpt-forget' })">Sign out</button>
        </div>
        <template v-if="status?.chatgptModels.length">
          <label><span>Fast model</span><select v-model="fast"><option v-for="model in status.chatgptModels" :key="model">{{ model }}</option></select></label>
          <label><span>Main model</span><select v-model="main"><option v-for="model in status.chatgptModels" :key="model">{{ model }}</option></select></label>
          <div class="levers"><button type="button" @click="emit('send', { type: 'setup-chatgpt-models', fast, main })">Save models</button></div>
        </template>
      </fieldset>
    </form>

    <form @submit.prevent="saveSettings">
      <fieldset :disabled="disabled">
        <legend>Budget</legend>
        <label class="assign"><span>Ask first</span>
          <select v-model="provider"><option value="claude">Claude</option><option value="chatgpt">ChatGPT</option></select>
        </label>
        <label><span>Daily cap (€)</span><input v-model.number="cap" type="number" min="0" max="1000" step="0.5"></label>
        <label><span>€ per $</span><input v-model.number="rate" type="number" min="0.1" max="10" step="0.01"></label>
        <p class="hint">Claude bills in dollars; the euro amounts use this rate. Once today's Claude spending reaches the cap, the gamekeeper switches to ChatGPT if it is signed in, or answers only plain commands until midnight. The ChatGPT plan has its own limits and shows no price.</p>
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
    <p v-if="status?.byModel.length" class="hint">
      Last 30 days by model: {{ status.byModel.map(item => `${item.model} ${item.calls}× €${eur(item.costUsd).toFixed(2)}`).join(' · ') }}
    </p>
    <p class="hint">Pi helper: <strong>{{ status?.helper === 'ready' ? 'connected' : 'not installed (deploy with --setup)' }}</strong>.</p>
  </section>
</template>

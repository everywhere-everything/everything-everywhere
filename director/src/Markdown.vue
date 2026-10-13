<script setup lang="ts">
import { computed, h, type VNode } from 'vue';
import { parseBlocks, type Inline } from './markdown.ts';

// A gamekeeper answer, drawn from the parsed tree as elements; never as HTML.
const props = defineProps<{ text: string }>();
const blocks = computed(() => parseBlocks(props.text));

function inline(nodes: Inline[]): (VNode | string)[] {
  return nodes.map(node => {
    switch (node.kind) {
      case 'text': return node.text;
      case 'code': return h('code', node.text);
      case 'strong': return h('strong', inline(node.children));
      case 'em': return h('em', inline(node.children));
      case 'link': return h('a', { href: node.href, target: '_blank', rel: 'noopener noreferrer' }, inline(node.children));
    }
  });
}
const Rendered = () => blocks.value.map(block => {
  switch (block.kind) {
    case 'paragraph': return h('p', inline(block.children));
    case 'heading': return h('p', { class: 'heading' }, [h('strong', inline(block.children))]);
    case 'code': return h('pre', [h('code', block.text)]);
    case 'list': return h(block.ordered ? 'ol' : 'ul', block.items.map(item => h('li', inline(item))));
  }
});
</script>

<template>
  <div class="markdown"><Rendered /></div>
</template>

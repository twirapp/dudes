<script setup lang="ts">
import { computed } from 'vue'
import type { Editor } from '../composables/useEditor.js'

const props = defineProps<{ editor: Editor }>()

const hasColoredBody = computed(() =>
  props.editor.issues.value.some((issue) => issue.code === 'body-not-grayscale')
)
</script>

<template>
  <div v-if="props.editor.issues.value.length > 0" class="panel-block">
    <h2>Issues</h2>
    <ul class="issue-list">
      <li
        v-for="(issue, index) in props.editor.issues.value"
        :key="index"
        :class="issue.severity"
      >
        {{ issue.message }}
        <span v-if="issue.layer" class="meta">
          {{ issue.layer
          }}{{ issue.frame !== undefined ? ` #${issue.frame}` : '' }}
        </span>
      </li>
    </ul>

    <button
      v-if="hasColoredBody"
      type="button"
      class="fix-button"
      @click="props.editor.fixBodyGrayscale()"
    >
      Convert body to grayscale
    </button>
  </div>
</template>

<style scoped>
.issue-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 11px;
  line-height: 1.35;
}

.issue-list li {
  padding: 6px 8px;
  border-radius: 6px;
}

.issue-list li.error {
  border: 1px solid rgb(248 113 113 / 35%);
  background: rgb(248 113 113 / 10%);
  color: #fca5a5;
}

.issue-list li.warning {
  border: 1px solid rgb(250 204 21 / 30%);
  background: rgb(250 204 21 / 8%);
  color: #fde68a;
}

.meta {
  display: block;
  margin-top: 2px;
  font-family: var(--mono);
  font-size: 10px;
  opacity: 0.75;
}

.fix-button {
  width: 100%;
  margin-top: 8px;
  padding: 6px 8px;
  border: 1px solid rgb(250 204 21 / 45%);
  border-radius: 6px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.fix-button:hover {
  background: rgb(250 204 21 / 20%);
}
</style>

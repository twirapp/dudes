<script setup lang="ts">
import { computed, ref } from 'vue'

import { LAYERS } from '@twirapp/dudes-sprite'
import type { Layer } from '@twirapp/dudes-sprite'
import type { Editor } from '../composables/useEditor.js'
import {
  downloadBytes,
  exportLayerStripBytes,
  readFileBytes
} from '../lib/files.js'

const props = defineProps<{ editor: Editor }>()

const layers = computed<Layer[]>(() => [...LAYERS].reverse())
const stripInput = ref<HTMLInputElement | null>(null)
const stripError = ref('')

const labels: Record<Layer, string> = {
  body: 'Body',
  eyes: 'Eyes',
  mouth: 'Mouth',
  hat: 'Hat',
  cosmetics: 'Cosmetics'
}

function onTintChange(layer: Layer, event: Event): void {
  const value = (event.target as HTMLInputElement).value
  props.editor.setLayerColor(layer, value)
}

function downloadActiveStrip(): void {
  stripError.value = ''
  const layer = props.editor.activeLayer.value
  const bytes = exportLayerStripBytes(props.editor.doc.value, layer)
  downloadBytes(bytes, `${layer}.png`, 'image/png')
}

async function importStrip(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  stripError.value = ''
  try {
    const bytes = await readFileBytes(file)
    props.editor.importActiveLayerStrip(bytes)
  } catch (cause) {
    stripError.value = cause instanceof Error ? cause.message : String(cause)
  } finally {
    input.value = ''
  }
}
</script>

<template>
  <div class="panel-block">
    <h2>Layers</h2>
    <div class="layer-list">
      <div
        v-for="layer in layers"
        :key="layer"
        class="layer-row"
        :class="{
          active: props.editor.activeLayer.value === layer,
          hidden: !props.editor.visibleLayers.value[layer]
        }"
      >
        <button
          type="button"
          class="vis-button"
          :title="props.editor.visibleLayers.value[layer] ? 'Hide layer' : 'Show layer'"
          :aria-label="`Toggle ${labels[layer]} visibility`"
          @click="props.editor.toggleLayerVisibility(layer)"
        >
          {{ props.editor.visibleLayers.value[layer] ? '●' : '○' }}
        </button>

        <button
          type="button"
          class="layer-select"
          @click="props.editor.setLayer(layer)"
        >
          <span class="layer-index">{{ LAYERS.indexOf(layer) + 1 }}</span>
          <span>{{ labels[layer] }}</span>
        </button>

        <input
          type="color"
          class="tint-picker"
          :value="props.editor.doc.value.colors[layer]"
          :title="`${labels[layer]} preview tint`"
          :aria-label="`${labels[layer]} tint color`"
          @input="onTintChange(layer, $event)"
        />
      </div>
    </div>

    <div class="strip-actions">
      <button
        type="button"
        class="strip-button"
        title="Export active layer as 288×32 PNG strip"
        @click="downloadActiveStrip"
      >
        Export PNG
      </button>
      <button
        type="button"
        class="strip-button"
        title="Import 288×32 PNG strip into active layer"
        @click="stripInput?.click()"
      >
        Import PNG
      </button>
      <input
        ref="stripInput"
        type="file"
        accept="image/png,.png"
        class="hidden-input"
        @change="importStrip"
      />
    </div>

    <p v-if="stripError" class="strip-error">{{ stripError }}</p>
  </div>
</template>

<style scoped>
.layer-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.layer-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
}

.layer-row:hover {
  background: var(--surface-2);
}

.layer-row.active {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.layer-row.hidden {
  opacity: 0.45;
}

.vis-button {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--muted);
  font-size: 12px;
  cursor: pointer;
}

.vis-button:hover {
  color: var(--text);
}

.layer-select {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  padding: 4px 2px;
  border: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.layer-index {
  width: 14px;
  font-family: var(--mono);
  font-size: 11px;
  color: var(--muted);
}

.layer-row.active .layer-index {
  color: var(--accent);
}

.tint-picker {
  width: 22px;
  height: 22px;
  padding: 1px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--surface-2);
  cursor: pointer;
}

.strip-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  margin-top: 10px;
}

.strip-button {
  padding: 6px 6px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.strip-button:hover {
  border-color: var(--muted);
}

.hidden-input {
  display: none;
}

.strip-error {
  margin: 8px 0 0;
  color: #fca5a5;
  font-size: 11px;
  line-height: 1.35;
}
</style>

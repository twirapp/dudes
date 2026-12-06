<script setup lang="ts">
import { computed, ref } from 'vue'

import {
  FRAME_COUNT,
  FRAME_TAGS,
  isCelEmpty,
  LAYERS
} from '@twirapp/dudes-sprite'
import type { FrameTag, Layer } from '@twirapp/dudes-sprite'
import type { Editor } from '../composables/useEditor.js'
import {
  downloadBytes,
  exportLayerStripBytes,
  readFileBytes
} from '../lib/files.js'
import FrameThumb from './FrameThumb.vue'

const props = defineProps<{
  editor: Editor
  collapsed?: boolean
}>()

const emit = defineEmits<{
  toggleCollapse: []
}>()

const stripInput = ref<HTMLInputElement | null>(null)
const stripError = ref('')

const layersTopDown = computed<Layer[]>(() => [...LAYERS].reverse())
const frames = Array.from({ length: FRAME_COUNT }, (_, i) => i)

const layerLabels: Record<Layer, string> = {
  body: 'Body',
  eyes: 'Eyes',
  mouth: 'Mouth',
  hat: 'Hat',
  cosmetics: 'Cosmetics'
}

const tagColors: Record<FrameTag, string> = {
  idle: '#22c55e',
  jump: '#38bdf8',
  fall: '#a855f7',
  land: '#f59e0b',
  run: '#14b8a6'
}

const celFilledMap = computed(() => {
  props.editor.revision.value
  const map = {} as Record<Layer, boolean[]>
  for (const layer of LAYERS) {
    map[layer] = frames.map((frame) => !isCelEmpty(props.editor.doc.value, layer, frame))
  }
  return map
})

const isLastFrame = computed(() => props.editor.activeFrame.value === FRAME_COUNT - 1)

function onEyeClick(layer: Layer, event: MouseEvent): void {
  if (event.altKey) {
    props.editor.soloLayer(layer)
    return
  }
  props.editor.toggleLayerVisibility(layer)
}

function onTintInput(layer: Layer, event: Event): void {
  const value = (event.target as HTMLInputElement).value
  props.editor.setLayerColor(layer, value)
}

function selectTag(tag: FrameTag, firstFrame: number): void {
  props.editor.setFrame(firstFrame)
  if (props.editor.previewMode.value === tag) {
    props.editor.previewMode.value = 'all'
    return
  }
  props.editor.previewMode.value = tag
  props.editor.isPlaying.value = true
}

function exportActiveStrip(): void {
  stripError.value = ''
  const layer = props.editor.activeLayer.value
  const bytes = exportLayerStripBytes(props.editor.doc.value, layer)
  downloadBytes(bytes, `${layer}.png`, 'image/png')
}

async function importActiveStrip(event: Event): Promise<void> {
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
  <section class="timeline" data-tour="timeline">
    <div class="timeline-bar">
      <div class="bar-group">
        <button type="button" class="tb-btn" title="Previous frame (,)" @click="props.editor.stepFrame(-1)">◀</button>
        <button
          type="button"
          class="tb-btn"
          :class="{ active: props.editor.isPlaying.value }"
          title="Play / Pause preview (Enter)"
          @click="props.editor.isPlaying.value = !props.editor.isPlaying.value"
        >
          {{ props.editor.isPlaying.value ? '⏸' : '▶' }}
        </button>
        <button type="button" class="tb-btn" title="Next frame (.)" @click="props.editor.stepFrame(1)">▶|</button>
      </div>

      <span class="divider" />

      <div class="bar-group">
        <button
          type="button"
          class="tb-btn"
          :class="{ active: props.editor.onionSkin.value }"
          title="Onion skin previous frame (red)"
          @click="props.editor.onionSkin.value = !props.editor.onionSkin.value"
        >
          Onion −1
        </button>
        <button
          type="button"
          class="tb-btn"
          :class="{ active: props.editor.onionSkinNext.value }"
          title="Onion skin next frame (blue)"
          @click="props.editor.onionSkinNext.value = !props.editor.onionSkinNext.value"
        >
          +1
        </button>
        <button
          v-if="props.editor.onionSkin.value || props.editor.onionSkinNext.value"
          type="button"
          class="tb-btn"
          :class="{ active: props.editor.onionSkinTint.value }"
          title="Red/Blue tint for onion skin"
          @click="props.editor.onionSkinTint.value = !props.editor.onionSkinTint.value"
        >
          R/B
        </button>
      </div>

      <span class="divider" />

      <div class="bar-group">
        <button
          type="button"
          class="tb-btn accent"
          :disabled="isLastFrame"
          title="Copy all layers to next frame and advance"
          @click="props.editor.saveFrameAndNext()"
        >
          Frame → Next
        </button>
        <button
          type="button"
          class="tb-btn"
          :disabled="isLastFrame"
          title="Copy only active layer cel to next frame"
          @click="props.editor.duplicateCelToNext()"
        >
          Cel → Next
        </button>
        <button type="button" class="tb-btn" title="Copy active cel" @click="props.editor.copyActiveCel()">Copy Cel</button>
        <button
          type="button"
          class="tb-btn"
          :disabled="!props.editor.hasClipboardCel.value"
          title="Paste cel into active cell"
          @click="props.editor.pasteActiveCel()"
        >
          Paste Cel
        </button>
        <button type="button" class="tb-btn" title="Clear active cel" @click="props.editor.clearActiveLayerFrame()">Clear Cel</button>
      </div>

      <div class="bar-group right">
        <button
          type="button"
          class="tb-btn"
          title="Export active layer as 288×32 PNG strip"
          @click="exportActiveStrip"
        >
          Export {{ props.editor.activeLayer.value }}.png
        </button>
        <button
          type="button"
          class="tb-btn"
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
          @change="importActiveStrip"
        />
        <button
          type="button"
          class="tb-btn"
          :title="props.collapsed ? 'Развернуть таймлайн' : 'Свернуть таймлайн'"
          @click="emit('toggleCollapse')"
        >
          {{ props.collapsed ? '▴ Таймлайн' : '▾' }}
        </button>
      </div>
    </div>

    <p v-if="stripError" class="strip-error">{{ stripError }}</p>

    <div v-if="!props.collapsed" class="matrix-wrap">
      <div class="matrix">
        <!-- Row 1: Animation Tags -->
        <div class="corner-cell tag-corner">TAGS</div>
        <button
          v-for="tag in FRAME_TAGS"
          :key="tag.name"
          type="button"
          class="tag-bracket"
          :class="{ selected: props.editor.previewMode.value === tag.name }"
          :style="{
            gridColumn: `${tag.from + 2} / ${tag.to + 3}`,
            '--tag-color': tagColors[tag.name]
          }"
          :title="
            props.editor.previewMode.value === tag.name
              ? `Снять фильтр «${tag.name}» и вернуть все кадры в превью`
              : `Проигрывать в превью только «${tag.name}» (кадры ${tag.from}–${tag.to})`
          "
          @click="selectTag(tag.name, tag.from)"
        >
          <span>{{ tag.name }}</span>
          <span v-if="props.editor.previewMode.value === tag.name" class="tag-loop" aria-hidden="true">↻</span>
        </button>

        <!-- Row 2: Composite Frame Thumbnails -->
        <div class="corner-cell frame-corner">LAYERS \ FRAMES</div>
        <button
          v-for="frame in frames"
          :key="`head-${frame}`"
          type="button"
          class="frame-head"
          :class="{ active: props.editor.activeFrame.value === frame }"
          @click="props.editor.setFrame(frame)"
        >
          <span class="thumb-box">
            <FrameThumb :editor="props.editor" :frame="frame" />
          </span>
          <span class="frame-num">{{ frame }}</span>
        </button>

        <!-- Rows 3..7: Layer Rows x 9 Cels -->
        <template v-for="layer in layersTopDown" :key="layer">
          <div
            class="layer-header"
            :class="{
              active: props.editor.activeLayer.value === layer,
              hidden: !props.editor.visibleLayers.value[layer]
            }"
          >
            <button
              type="button"
              class="icon-btn"
              :title="props.editor.visibleLayers.value[layer] ? 'Hide layer (Alt+click to solo)' : 'Show layer (Alt+click to solo)'"
              @click="onEyeClick(layer, $event)"
            >
              {{ props.editor.visibleLayers.value[layer] ? '👁' : '·' }}
            </button>
            <button
              type="button"
              class="icon-btn"
              :class="{ locked: props.editor.lockedLayers.value[layer] }"
              :title="props.editor.lockedLayers.value[layer] ? 'Unlock layer' : 'Lock layer'"
              @click="props.editor.toggleLayerLock(layer)"
            >
              {{ props.editor.lockedLayers.value[layer] ? '🔒' : '○' }}
            </button>
            <button
              type="button"
              class="layer-name"
              @click="props.editor.setLayer(layer)"
            >
              {{ layerLabels[layer] }}
            </button>
            <input
              type="color"
              class="tint-swatch"
              :value="props.editor.doc.value.colors[layer]"
              :title="`${layerLabels[layer]} tint preview color`"
              @input="onTintInput(layer, $event)"
            />
          </div>

          <button
            v-for="frame in frames"
            :key="`${layer}-${frame}`"
            type="button"
            class="cel-cell"
            :class="{
              active:
                props.editor.activeLayer.value === layer &&
                props.editor.activeFrame.value === frame,
              activeRow: props.editor.activeLayer.value === layer,
              activeCol: props.editor.activeFrame.value === frame,
              filled: celFilledMap[layer][frame]
            }"
            :title="`${layerLabels[layer]} · frame ${frame}`"
            @click="props.editor.setCel(layer, frame)"
          >
            <span class="cel-dot" />
          </button>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.timeline {
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  min-height: 0;
  background: var(--surface);
  user-select: none;
  overflow: hidden;
}

.timeline-bar {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--border);
  background: #101118;
}

.bar-group {
  display: flex;
  align-items: center;
  gap: 4px;
}

.bar-group.right {
  margin-left: auto;
}

.divider {
  width: 1px;
  height: 16px;
  background: var(--border);
  margin: 0 2px;
}

.tb-btn {
  padding: 5px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font-family: var(--mono);
  font-size: 12px;
  cursor: pointer;
}

.tb-btn:hover:not(:disabled) {
  border-color: var(--muted);
}

.tb-btn.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.tb-btn.accent {
  border-color: rgb(250 204 21 / 45%);
  color: var(--accent-strong);
}

.tb-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.strip-error {
  margin: 0;
  padding: 4px 12px;
  background: rgb(248 113 113 / 10%);
  color: #fca5a5;
  font-size: 11px;
}

.matrix-wrap {
  flex: 1;
  min-height: 0;
  overflow-x: auto;
  overflow-y: hidden;
  padding: 6px 12px 8px;
}

.matrix {
  display: grid;
  height: 100%;
  grid-template-columns: 196px repeat(9, minmax(56px, 1fr));
  grid-template-rows: 22px minmax(36px, 1.75fr) repeat(5, minmax(22px, 1fr));
  gap: 3px;
  min-width: 720px;
}

.corner-cell {
  display: flex;
  align-items: center;
  padding: 0 8px;
  font-family: var(--mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.tag-bracket {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 100%;
  border: 1px solid color-mix(in srgb, var(--tag-color) 45%, transparent);
  border-bottom: 2px solid var(--tag-color);
  border-radius: 4px 4px 0 0;
  background: color-mix(in srgb, var(--tag-color) 16%, transparent);
  color: var(--text);
  font-family: var(--mono);
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease;
}

.tag-bracket:hover {
  background: color-mix(in srgb, var(--tag-color) 28%, transparent);
  border-color: var(--tag-color);
}

.tag-bracket.selected {
  background: color-mix(in srgb, var(--tag-color) 36%, transparent);
  box-shadow: inset 0 0 0 1px var(--tag-color);
}

.tag-loop {
  font-size: 11px;
  opacity: 0.9;
}

.frame-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  height: 100%;
  min-height: 0;
  padding: 3px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: var(--surface-2);
  color: var(--muted);
  cursor: pointer;
  overflow: hidden;
}

.frame-head.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.thumb-box {
  height: min(64px, calc(100% - 14px));
  min-height: 18px;
  aspect-ratio: 1;
  width: auto;
  flex-shrink: 0;
  border-radius: 4px;
  background: repeating-conic-gradient(#2a2a33 0% 25%, #1d1d24 0% 50%) 50% / 8px 8px;
  overflow: hidden;
}

.frame-num {
  flex-shrink: 0;
  font-family: var(--mono);
  font-size: 11px;
  line-height: 1;
}

.layer-header {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 100%;
  min-height: 0;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: var(--surface-2);
}

.layer-header.active {
  border-color: rgb(250 204 21 / 55%);
  background: var(--accent-soft);
}

.layer-header.hidden {
  opacity: 0.45;
}

.icon-btn {
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--muted);
  font-size: 11px;
  cursor: pointer;
}

.icon-btn:hover {
  color: var(--text);
  background: rgb(255 255 255 / 6%);
}

.icon-btn.locked {
  color: #fca5a5;
}

.layer-name {
  flex: 1;
  min-width: 0;
  padding: 0 4px;
  border: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.tint-swatch {
  width: 20px;
  height: 20px;
  padding: 1px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}

.cel-cell {
  display: grid;
  place-items: center;
  height: 100%;
  min-height: 0;
  padding: 0;
  border: 1px solid rgb(255 255 255 / 5%);
  border-radius: 4px;
  background: #14151c;
  cursor: pointer;
}

.cel-cell.activeRow,
.cel-cell.activeCol {
  background: #1b1c26;
}

.cel-cell:hover {
  border-color: var(--muted);
}

.cel-cell.active {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.cel-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1.5px solid #55586b;
  background: transparent;
}

.cel-cell.filled .cel-dot {
  border-color: #a1a1b5;
  background: #d4d4e2;
}

.cel-cell.active.filled .cel-dot {
  border-color: var(--accent);
  background: var(--accent);
}

.hidden-input {
  display: none;
}
</style>

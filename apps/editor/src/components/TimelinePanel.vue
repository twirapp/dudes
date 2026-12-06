<script setup lang="ts">
import { computed, ref } from 'vue'

import {
  FRAME_COUNT,
  FRAME_TAGS,
  isCelEmpty,
  LAYERS
} from '@twirapp/dudes-sprite'
import type { FrameTag, Layer } from '@twirapp/dudes-sprite'
import IconChevronDown from '~icons/lucide/chevron-down'
import IconChevronUp from '~icons/lucide/chevron-up'
import IconEye from '~icons/lucide/eye'
import IconEyeOff from '~icons/lucide/eye-off'
import IconLock from '~icons/lucide/lock'
import IconLockOpen from '~icons/lucide/lock-open'
import IconPause from '~icons/lucide/pause'
import IconPlay from '~icons/lucide/play'
import IconRepeat from '~icons/lucide/repeat'
import IconStepBack from '~icons/lucide/step-back'
import IconStepForward from '~icons/lucide/step-forward'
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
        <button
          type="button"
          class="tb-btn icon"
          title="Previous frame (,)"
          aria-label="Previous frame"
          @click="props.editor.stepFrame(-1)"
        >
          <IconStepBack class="ico" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="tb-btn icon"
          :class="{ active: props.editor.isPlaying.value }"
          title="Play / Pause preview (Enter)"
          :aria-label="props.editor.isPlaying.value ? 'Pause preview' : 'Play preview'"
          @click="props.editor.isPlaying.value = !props.editor.isPlaying.value"
        >
          <IconPause v-if="props.editor.isPlaying.value" class="ico" aria-hidden="true" />
          <IconPlay v-else class="ico" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="tb-btn icon"
          title="Next frame (.)"
          aria-label="Next frame"
          @click="props.editor.stepFrame(1)"
        >
          <IconStepForward class="ico" aria-hidden="true" />
        </button>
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
          :class="{ icon: !props.collapsed }"
          :title="props.collapsed ? 'Развернуть таймлайн' : 'Свернуть таймлайн'"
          :aria-label="props.collapsed ? 'Развернуть таймлайн' : 'Свернуть таймлайн'"
          @click="emit('toggleCollapse')"
        >
          <IconChevronDown v-if="props.collapsed" class="ico" aria-hidden="true" />
          <IconChevronUp v-else class="ico" aria-hidden="true" />
          <span v-if="props.collapsed">Таймлайн</span>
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
          <IconRepeat
            v-if="props.editor.previewMode.value === tag.name"
            class="ico tag-loop"
            aria-hidden="true"
          />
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
              :aria-label="props.editor.visibleLayers.value[layer] ? 'Hide layer' : 'Show layer'"
              @click="onEyeClick(layer, $event)"
            >
              <IconEye v-if="props.editor.visibleLayers.value[layer]" class="ico" aria-hidden="true" />
              <IconEyeOff v-else class="ico" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="icon-btn"
              :class="{ locked: props.editor.lockedLayers.value[layer] }"
              :title="props.editor.lockedLayers.value[layer] ? 'Unlock layer' : 'Lock layer'"
              :aria-label="props.editor.lockedLayers.value[layer] ? 'Unlock layer' : 'Lock layer'"
              @click="props.editor.toggleLayerLock(layer)"
            >
              <IconLock v-if="props.editor.lockedLayers.value[layer]" class="ico" aria-hidden="true" />
              <IconLockOpen v-else class="ico" aria-hidden="true" />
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
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 5px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font-family: var(--mono);
  font-size: 12px;
  cursor: pointer;
}

.tb-btn.icon {
  width: 28px;
  height: 28px;
  padding: 0;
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
  overflow: auto;
  padding: 6px 12px 10px;
}

.matrix {
  display: grid;
  grid-template-columns: 196px repeat(9, minmax(56px, 1fr));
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
  height: 24px;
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

.tag-bracket .tag-loop {
  width: 12px;
  height: 12px;
  opacity: 0.9;
}

.frame-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: var(--surface-2);
  color: var(--muted);
  cursor: pointer;
}

.frame-head.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.thumb-box {
  width: 36px;
  height: 36px;
  border-radius: 4px;
  background: repeating-conic-gradient(#2a2a33 0% 25%, #1d1d24 0% 50%) 50% / 8px 8px;
  overflow: hidden;
}

.frame-num {
  font-family: var(--mono);
  font-size: 11px;
}

.layer-header {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 30px;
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
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
}

.icon-btn .ico {
  width: 14px;
  height: 14px;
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
  height: 30px;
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

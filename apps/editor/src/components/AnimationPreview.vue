<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'

import {
  FRAME_TAG_NAMES,
  frameAt,
  frameAtTag,
  renderFrame
} from '@twirapp/dudes-sprite'
import type { FrameTag } from '@twirapp/dudes-sprite'
import type { Editor } from '../composables/useEditor.js'

const props = defineProps<{ editor: Editor }>()

type PreviewMode = 'all' | FrameTag

const canvas = ref<HTMLCanvasElement | null>(null)
const mode = ref<PreviewMode>('all')
const fps = ref(6)
const playing = ref(true)

let rafId = 0
let startedAt = 0
let lastFrame = 0
let offscreen: HTMLCanvasElement | null = null

function resolveFrame(elapsedMs: number): number {
  if (mode.value === 'all') return frameAt(elapsedMs)
  return frameAtTag(mode.value, elapsedMs, fps.value)
}

function draw(frame: number): void {
  const element = canvas.value
  if (!element) return
  const context = element.getContext('2d')
  if (!context) return

  if (!offscreen) {
    offscreen = document.createElement('canvas')
    offscreen.width = 32
    offscreen.height = 32
  }

  lastFrame = frame
  const image = new ImageData(
    new Uint8ClampedArray(
      renderFrame(
        props.editor.doc.value,
        frame,
        props.editor.doc.value.colors,
        props.editor.visibleLayers.value
      )
    ),
    32,
    32
  )
  offscreen.getContext('2d')!.putImageData(image, 0, 0)

  context.imageSmoothingEnabled = false
  context.clearRect(0, 0, element.width, element.height)
  context.drawImage(offscreen, 0, 0, element.width, element.height)
}

function loop(now: number): void {
  if (!startedAt) startedAt = now
  draw(resolveFrame(now - startedAt))
  rafId = requestAnimationFrame(loop)
}

function start(): void {
  if (rafId) return
  startedAt = 0
  rafId = requestAnimationFrame(loop)
}

function stop(): void {
  if (!rafId) return
  cancelAnimationFrame(rafId)
  rafId = 0
}

function togglePlay(): void {
  playing.value = !playing.value
  if (playing.value) start()
  else stop()
}

watch(
  [() => props.editor.revision.value, () => props.editor.visibleLayers.value],
  () => {
    if (playing.value && startedAt) {
      draw(resolveFrame(performance.now() - startedAt))
    } else {
      draw(lastFrame)
    }
  }
)

watch([mode, fps], () => {
  startedAt = 0
  draw(resolveFrame(0))
})

onMounted(start)
onUnmounted(stop)
</script>

<template>
  <div class="panel-block">
    <div class="preview-header">
      <h2>Preview</h2>
      <button type="button" class="play-toggle" @click="togglePlay">
        {{ playing ? 'Pause' : 'Play' }}
      </button>
    </div>

    <div class="preview-frame">
      <canvas ref="canvas" :width="128" :height="128" />
    </div>

    <div class="preview-controls">
      <select v-model="mode" class="tag-select" aria-label="Animation tag">
        <option value="all">all (engine)</option>
        <option v-for="tag in FRAME_TAG_NAMES" :key="tag" :value="tag">
          {{ tag }}
        </option>
      </select>

      <label v-if="mode !== 'all'" class="fps-row">
        <span>{{ fps }} fps</span>
        <input v-model.number="fps" type="range" min="1" max="20" step="1" />
      </label>
    </div>
  </div>
</template>

<style scoped>
.preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.preview-header h2 {
  margin: 0;
}

.play-toggle {
  padding: 2px 7px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--surface-2);
  color: var(--muted);
  font-family: var(--mono);
  font-size: 10px;
  cursor: pointer;
}

.play-toggle:hover {
  border-color: var(--muted);
  color: var(--text);
}

.preview-frame {
  display: grid;
  place-items: center;
  padding: 8px;
  border-radius: 8px;
  background: repeating-conic-gradient(
      #24242c 0% 25%,
      #16161c 0% 50%
    )
    50% / 16px 16px;
}

canvas {
  width: 100%;
  max-width: 128px;
  aspect-ratio: 1;
  image-rendering: pixelated;
}

.preview-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}

.tag-select {
  width: 100%;
  padding: 5px 7px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font-family: var(--mono);
  font-size: 11px;
}

.fps-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--mono);
  font-size: 10px;
  color: var(--muted);
}

.fps-row input {
  flex: 1;
  accent-color: var(--accent);
}
</style>

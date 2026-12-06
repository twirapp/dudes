<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'

import { FRAME_TAG_NAMES, renderFrame } from '@twirapp/dudes-sprite'
import type { Editor, PreviewMode } from '../composables/useEditor.js'
import {
  resolvePreviewState,
  type PreviewVisualState
} from '../lib/previewMotion.js'

const props = defineProps<{ editor: Editor }>()

const canvas = ref<HTMLCanvasElement | null>(null)
const actualCanvas = ref<HTMLCanvasElement | null>(null)

const quickAnimations: { mode: PreviewMode; label: string; title: string }[] = [
  { mode: 'walk-left', label: '← Идёт', title: 'Зацикленная ходьба влево' },
  { mode: 'walk-right', label: 'Идёт →', title: 'Зацикленная ходьба вправо' },
  { mode: 'jump-loop', label: '⤒ Прыгает', title: 'Зацикленный прыжок (jump → fall → land)' }
]

let rafId = 0
let startedAt = 0
let lastState: PreviewVisualState = {
  frame: 0,
  flipX: false,
  offsetY: 0,
  groundOffsetX: 0
}
let offscreen: HTMLCanvasElement | null = null

function drawToContext(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: PreviewVisualState,
  showGround: boolean
): void {
  const scale = width / 32
  context.imageSmoothingEnabled = false
  context.clearRect(0, 0, width, height)

  if (showGround) {
    const groundY = Math.round(28 * scale)
    context.fillStyle = 'rgba(255, 255, 255, 0.14)'
    context.fillRect(0, groundY, width, Math.max(1, Math.round(scale / 2)))

    if (state.groundOffsetX !== 0) {
      context.fillStyle = 'rgba(255, 255, 255, 0.25)'
      const step = 8
      for (let gx = -step; gx < 32 + step; gx += step) {
        const px = Math.round(((gx + state.groundOffsetX) % 32 + 32) % 32 * scale)
        context.fillRect(px, groundY, Math.max(2, Math.round(scale * 2)), Math.max(1, Math.round(scale / 2)))
      }
    }
  }

  context.save()
  const dy = Math.round(state.offsetY * scale)
  if (state.flipX) {
    context.translate(width, dy)
    context.scale(-1, 1)
    context.drawImage(offscreen!, 0, 0, width, height)
  } else {
    context.drawImage(offscreen!, 0, dy, width, height)
  }
  context.restore()
}

function draw(state: PreviewVisualState): void {
  const element = canvas.value
  if (!element) return
  const context = element.getContext('2d')
  if (!context) return

  if (!offscreen) {
    offscreen = document.createElement('canvas')
    offscreen.width = 32
    offscreen.height = 32
  }

  lastState = state
  const image = new ImageData(
    new Uint8ClampedArray(
      renderFrame(
        props.editor.doc.value,
        state.frame,
        props.editor.doc.value.colors,
        props.editor.visibleLayers.value
      )
    ),
    32,
    32
  )
  offscreen.getContext('2d')!.putImageData(image, 0, 0)

  const mode = props.editor.previewMode.value
  const showGround =
    mode === 'walk-left' || mode === 'walk-right' || mode === 'jump-loop'

  drawToContext(context, element.width, element.height, state, showGround)

  const mini = actualCanvas.value?.getContext('2d')
  if (mini) {
    drawToContext(mini, 32, 32, state, false)
  }
}

function selectQuickAnimation(mode: PreviewMode): void {
  props.editor.previewMode.value = mode
  props.editor.isPlaying.value = true
  startedAt = 0
  draw(resolvePreviewState(mode, 0, props.editor.previewFps.value))
}

function loop(now: number): void {
  if (!startedAt) startedAt = now
  draw(
    resolvePreviewState(
      props.editor.previewMode.value,
      now - startedAt,
      props.editor.previewFps.value
    )
  )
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

watch(
  () => props.editor.isPlaying.value,
  (playing) => {
    if (playing) start()
    else {
      stop()
      draw({
        frame: props.editor.activeFrame.value,
        flipX: props.editor.previewMode.value === 'walk-left',
        offsetY: 0,
        groundOffsetX: 0
      })
    }
  }
)

watch(
  [
    () => props.editor.revision.value,
    () => props.editor.visibleLayers.value,
    () => props.editor.activeFrame.value
  ],
  () => {
    if (props.editor.isPlaying.value && startedAt) {
      draw(
        resolvePreviewState(
          props.editor.previewMode.value,
          performance.now() - startedAt,
          props.editor.previewFps.value
        )
      )
    } else {
      draw(
        props.editor.isPlaying.value
          ? lastState
          : {
              frame: props.editor.activeFrame.value,
              flipX: props.editor.previewMode.value === 'walk-left',
              offsetY: 0,
              groundOffsetX: 0
            }
      )
    }
  }
)

watch(
  [() => props.editor.previewMode.value, () => props.editor.previewFps.value],
  () => {
    startedAt = 0
    draw(
      resolvePreviewState(
        props.editor.previewMode.value,
        0,
        props.editor.previewFps.value
      )
    )
  }
)

onMounted(() => {
  if (props.editor.isPlaying.value) start()
  else {
    draw({
      frame: props.editor.activeFrame.value,
      flipX: false,
      offsetY: 0,
      groundOffsetX: 0
    })
  }
})
onUnmounted(stop)
</script>

<template>
  <div class="panel-block">
    <div class="preview-header">
      <h2>Preview</h2>
      <button
        type="button"
        class="play-toggle"
        @click="props.editor.isPlaying.value = !props.editor.isPlaying.value"
      >
        {{ props.editor.isPlaying.value ? 'Pause' : 'Play' }}
      </button>
    </div>

    <div class="preview-row">
      <div class="preview-frame">
        <canvas ref="canvas" :width="128" :height="128" />
      </div>
      <div class="actual-box" title="Actual size 1:1 (32×32)">
        <canvas ref="actualCanvas" :width="32" :height="32" />
        <span>1:1</span>
      </div>
    </div>

    <div class="motion-buttons">
      <button
        v-for="item in quickAnimations"
        :key="item.mode"
        type="button"
        class="motion-btn"
        :class="{
          active:
            props.editor.isPlaying.value &&
            props.editor.previewMode.value === item.mode
        }"
        :title="item.title"
        @click="selectQuickAnimation(item.mode)"
      >
        {{ item.label }}
      </button>
    </div>

    <div class="preview-controls">
      <select
        v-model="props.editor.previewMode.value"
        class="tag-select"
        aria-label="Animation mode"
      >
        <option value="all">all (engine)</option>
        <option value="walk-left">walk left (loop)</option>
        <option value="walk-right">walk right (loop)</option>
        <option value="jump-loop">jump cycle (loop)</option>
        <option v-for="tag in FRAME_TAG_NAMES" :key="tag" :value="tag">
          tag: {{ tag }}
        </option>
      </select>

      <label v-if="props.editor.previewMode.value !== 'all'" class="fps-row">
        <span>{{ props.editor.previewFps.value }} fps</span>
        <input
          v-model.number="props.editor.previewFps.value"
          type="range"
          min="1"
          max="24"
          step="1"
        />
      </label>
    </div>
  </div>
</template>

<style scoped>
.preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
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

.preview-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.preview-frame {
  flex: 1;
  display: grid;
  place-items: center;
  padding: 6px;
  border-radius: 8px;
  background: repeating-conic-gradient(
      #24242c 0% 25%,
      #16161c 0% 50%
    )
    50% / 14px 14px;
}

.preview-frame canvas {
  width: 100%;
  max-width: 128px;
  aspect-ratio: 1;
  image-rendering: pixelated;
}

.actual-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px;
  border-radius: 6px;
  background: repeating-conic-gradient(
      #24242c 0% 25%,
      #16161c 0% 50%
    )
    50% / 8px 8px;
}

.actual-box canvas {
  width: 32px;
  height: 32px;
  image-rendering: pixelated;
}

.actual-box span {
  font-family: var(--mono);
  font-size: 9px;
  color: var(--muted);
}

.motion-buttons {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  margin-top: 8px;
}

.motion-btn {
  padding: 5px 4px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  font-size: 10px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}

.motion-btn:hover {
  border-color: var(--muted);
}

.motion-btn.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.preview-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 6px;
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

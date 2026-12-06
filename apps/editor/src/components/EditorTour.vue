<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import IconChevronLeft from '~icons/lucide/chevron-left'
import IconChevronRight from '~icons/lucide/chevron-right'
import { TOUR_STEPS } from '../lib/tour.js'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const stepIndex = ref(0)
const cardRef = ref<HTMLElement | null>(null)
const cardHeight = ref(280)
const spotRect = ref<{ top: number; left: number; width: number; height: number } | null>(null)

const currentStep = computed(() => TOUR_STEPS[stepIndex.value])
const isFirst = computed(() => stepIndex.value === 0)
const isLast = computed(() => stepIndex.value === TOUR_STEPS.length - 1)

const CARD_WIDTH = 440
const PAD = 8
const GAP = 18
const EDGE = 16

function updatePosition(): void {
  if (!props.open) return
  if (cardRef.value) {
    cardHeight.value = Math.ceil(cardRef.value.getBoundingClientRect().height) || 280
  }

  const step = currentStep.value
  const el = document.querySelector(step.target) as HTMLElement | null
  if (!el) {
    spotRect.value = null
    return
  }

  const rect = el.getBoundingClientRect()
  spotRect.value = {
    top: Math.max(4, rect.top - PAD),
    left: Math.max(4, rect.left - PAD),
    width: Math.min(window.innerWidth - 8, rect.width + PAD * 2),
    height: Math.min(window.innerHeight - 8, rect.height + PAD * 2)
  }
}

const cardStyle = computed<Record<string, string>>(() => {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const w = Math.min(CARD_WIDTH, vw - EDGE * 2)
  const h = cardHeight.value
  const rect = spotRect.value

  if (!rect) {
    return {
      width: `${w}px`,
      top: `${Math.max(EDGE, (vh - h) / 2)}px`,
      left: `${Math.max(EDGE, (vw - w) / 2)}px`
    }
  }

  const clampX = (x: number) => Math.max(EDGE, Math.min(vw - w - EDGE, x))
  const clampY = (y: number) => Math.max(EDGE, Math.min(vh - h - EDGE, y))

  const spaceRight = vw - (rect.left + rect.width)
  const spaceLeft = rect.left
  const spaceBottom = vh - (rect.top + rect.height)
  const spaceTop = rect.top

  if (spaceRight >= w + GAP + EDGE) {
    return {
      width: `${w}px`,
      top: `${clampY(rect.top + (rect.height - h) / 2)}px`,
      left: `${rect.left + rect.width + GAP}px`
    }
  }

  if (spaceLeft >= w + GAP + EDGE) {
    return {
      width: `${w}px`,
      top: `${clampY(rect.top + (rect.height - h) / 2)}px`,
      left: `${rect.left - w - GAP}px`
    }
  }

  if (spaceTop >= h + GAP + EDGE) {
    return {
      width: `${w}px`,
      top: `${clampY(rect.top - h - GAP)}px`,
      left: `${clampX(rect.left + (rect.width - w) / 2)}px`
    }
  }

  if (spaceBottom >= h + GAP + EDGE) {
    return {
      width: `${w}px`,
      top: `${clampY(rect.top + rect.height + GAP)}px`,
      left: `${clampX(rect.left + (rect.width - w) / 2)}px`
    }
  }

  return {
    width: `${w}px`,
    top: `${clampY((vh - h) / 2)}px`,
    left: `${clampX((vw - w) / 2)}px`
  }
})

function next(): void {
  if (isLast.value) {
    emit('close')
    return
  }
  stepIndex.value++
}

function prev(): void {
  if (isFirst.value) return
  stepIndex.value--
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    emit('close')
  } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
    event.preventDefault()
    event.stopPropagation()
    next()
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    event.stopPropagation()
    prev()
  }
}

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    stepIndex.value = 0
    await nextTick()
    updatePosition()
    await nextTick()
    updatePosition()
  }
)

watch(stepIndex, async () => {
  await nextTick()
  updatePosition()
})

onMounted(() => {
  window.addEventListener('resize', updatePosition)
  window.addEventListener('keydown', onKeydown, true)
  if (props.open) updatePosition()
})

onUnmounted(() => {
  window.removeEventListener('resize', updatePosition)
  window.removeEventListener('keydown', onKeydown, true)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="props.open" class="tour-root dudes-editor-portal" role="dialog" aria-modal="true" aria-label="Как пользоваться редактором">
      <div class="tour-click-shield" @click="emit('close')" />

      <div
        v-if="spotRect"
        class="tour-spotlight"
        :style="{
          top: `${spotRect.top}px`,
          left: `${spotRect.left}px`,
          width: `${spotRect.width}px`,
          height: `${spotRect.height}px`
        }"
      />

      <div ref="cardRef" class="tour-card" :style="cardStyle">
        <div class="tour-head">
          <span class="tour-counter">Шаг {{ stepIndex + 1 }} из {{ TOUR_STEPS.length }}</span>
          <button type="button" class="tour-skip" @click="emit('close')">
            Пропустить (Esc)
          </button>
        </div>

        <h3 class="tour-title">{{ currentStep.title }}</h3>
        <p class="tour-body">{{ currentStep.body }}</p>
        <p v-if="currentStep.tip" class="tour-tip">{{ currentStep.tip }}</p>

        <div class="tour-dots">
          <button
            v-for="(step, idx) in TOUR_STEPS"
            :key="step.id"
            type="button"
            class="dot"
            :class="{ active: idx === stepIndex }"
            :aria-label="`Шаг ${idx + 1}`"
            @click="stepIndex = idx"
          />
        </div>

        <div class="tour-actions">
          <button
            type="button"
            class="tour-btn"
            :disabled="isFirst"
            @click="prev"
          >
            <IconChevronLeft class="ico" aria-hidden="true" />
            Назад
          </button>
          <button
            type="button"
            class="tour-btn primary"
            @click="next"
          >
            {{ isLast ? 'Понятно, погнали!' : 'Далее' }}
            <IconChevronRight v-if="!isLast" class="ico" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.tour-root {
  position: fixed;
  inset: 0;
  z-index: 60;
}

.tour-click-shield {
  position: fixed;
  inset: 0;
}

.tour-spotlight {
  position: fixed;
  border: 2px solid var(--accent);
  border-radius: 10px;
  box-shadow:
    0 0 0 9999px rgb(6 7 11 / 72%),
    0 0 28px rgb(250 204 21 / 30%);
  pointer-events: none;
  transition: top 180ms ease, left 180ms ease, width 180ms ease, height 180ms ease;
}

.tour-card {
  position: fixed;
  padding: 22px 24px;
  border: 1.5px solid rgb(250 204 21 / 55%);
  border-radius: 14px;
  background: #171924;
  box-shadow: 0 24px 60px rgb(0 0 0 / 75%);
  z-index: 61;
  transition: top 180ms ease, left 180ms ease;
}

.tour-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.tour-counter {
  font-family: var(--mono);
  font-size: 13px;
  font-weight: 600;
  color: var(--accent);
}

.tour-skip {
  padding: 2px 6px;
  border: 0;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}

.tour-skip:hover {
  color: var(--text);
}

.tour-title {
  margin: 0 0 10px;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.25;
  color: #ffffff;
}

.tour-body {
  margin: 0;
  font-size: 15px;
  line-height: 1.55;
  color: #e4e6f2;
}

.tour-tip {
  margin: 14px 0 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgb(250 204 21 / 11%);
  border: 1px solid rgb(250 204 21 / 28%);
  font-size: 13px;
  line-height: 1.45;
  color: #fde68a;
}

.tour-dots {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin: 16px 0;
}

.dot {
  width: 9px;
  height: 9px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #3d4054;
  cursor: pointer;
}

.dot.active {
  background: var(--accent);
  transform: scale(1.25);
}

.tour-actions {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.tour-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 16px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.tour-btn:hover:not(:disabled) {
  border-color: var(--muted);
}

.tour-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.tour-btn.primary {
  flex: 1;
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-weight: 600;
}

.tour-btn.primary:hover {
  background: rgb(250 204 21 / 22%);
}
</style>

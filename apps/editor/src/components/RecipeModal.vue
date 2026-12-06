<script setup lang="ts">
import { ref, watch } from 'vue'

import {
  parseRecipe,
  SPRITE_RECIPE_GUIDE
} from '@twirapp/dudes-sprite'
import IconX from '~icons/lucide/x'
import type { Editor } from '../composables/useEditor.js'

const props = defineProps<{
  open: boolean
  editor: Editor
}>()

const emit = defineEmits<{ close: [] }>()

const jsonInput = ref('')
const mode = ref<'replace' | 'overlay'>('replace')
const includeCurrentSprite = ref(false)
const error = ref('')
const copiedNotice = ref('')

watch(
  () => props.open,
  (open) => {
    if (!open) return
    error.value = ''
    copiedNotice.value = ''
  }
)

async function copyText(text: string, label: string): Promise<void> {
  error.value = ''
  try {
    await navigator.clipboard.writeText(text)
    copiedNotice.value = label
    setTimeout(() => {
      if (copiedNotice.value === label) copiedNotice.value = ''
    }, 2200)
  } catch {
    error.value = 'Не удалось скопировать в буфер обмена — скопируй вручную из поля ниже.'
    jsonInput.value = text
  }
}

function copyPrompt(): void {
  const parts = [SPRITE_RECIPE_GUIDE]
  if (includeCurrentSprite.value) {
    const current = JSON.stringify(props.editor.exportRecipe())
    parts.push(
      '',
      'Current sprite (edit or add layers on top of it, or return a full replacement recipe):',
      '```json',
      current,
      '```'
    )
  }
  void copyText(parts.join('\n'), 'Промпт для AI скопирован')
}

function copyCurrentJson(): void {
  const json = JSON.stringify(props.editor.exportRecipe(), null, 2)
  void copyText(json, 'JSON спрайта скопирован')
}

function loadCurrentIntoTextarea(): void {
  error.value = ''
  jsonInput.value = JSON.stringify(props.editor.exportRecipe(), null, 2)
}

function applyJson(): void {
  error.value = ''
  const trimmed = jsonInput.value.trim()
  if (!trimmed) {
    error.value = 'Вставь JSON-рецепт от нейронки или Twir AI.'
    return
  }

  try {
    const recipe = parseRecipe(trimmed)
    props.editor.applySpriteRecipe(recipe, mode.value)
    emit('close')
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="props.open"
      class="modal-backdrop dudes-editor-portal"
      role="dialog"
      aria-modal="true"
      aria-label="AI / JSON рецепт спрайта"
      @click.self="emit('close')"
    >
      <div class="modal-card">
        <div class="modal-head">
          <div>
            <h2>AI / JSON рецепт</h2>
            <p class="subtitle">
              Скопируй промпт в любую нейронку (или Twir AI) и вставь JSON-ответ — спрайт сразу соберётся на холсте.
            </p>
          </div>
          <button type="button" class="close-btn" aria-label="Закрыть" @click="emit('close')">
            <IconX class="ico" aria-hidden="true" />
          </button>
        </div>

        <div class="prompt-box">
          <div class="prompt-actions">
            <button type="button" class="btn accent" @click="copyPrompt">
              Скопировать промпт для AI
            </button>
            <button type="button" class="btn" @click="copyCurrentJson">
              Скопировать JSON спрайта
            </button>
            <button type="button" class="btn" @click="loadCurrentIntoTextarea">
              Показать текущий JSON
            </button>
          </div>

          <label class="include-check">
            <input v-model="includeCurrentSprite" type="checkbox" />
            Приложить текущий спрайт к промпту (чтобы попросить дорисовать шапку, очки и т.д.)
          </label>

          <p v-if="copiedNotice" class="copied-notice">{{ copiedNotice }}</p>
        </div>

        <label class="field-label" for="recipe-json-input">
          Ответ от AI (JSON, можно прямо с ```json```)
        </label>
        <textarea
          id="recipe-json-input"
          v-model="jsonInput"
          class="json-area"
          rows="11"
          spellcheck="false"
          placeholder='{ "version": 1, "name": "Pirate", "palette": { ... }, "ops": [ ... ] }'
        />

        <p v-if="error" class="error-msg">{{ error }}</p>

        <div class="modal-foot">
          <div class="mode-group" role="radiogroup" aria-label="Режим применения">
            <label class="mode-option">
              <input v-model="mode" type="radio" value="replace" />
              Заменить спрайт
            </label>
            <label class="mode-option">
              <input v-model="mode" type="radio" value="overlay" />
              Наложить поверх
            </label>
          </div>

          <div class="foot-buttons">
            <button type="button" class="btn" @click="emit('close')">Отмена</button>
            <button type="button" class="btn primary" @click="applyJson">
              Применить (Ctrl+Z отменит)
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgb(6 7 11 / 78%);
}

.modal-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(680px, 100%);
  max-height: 90vh;
  padding: 20px 22px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: #141620;
  box-shadow: 0 24px 64px rgb(0 0 0 / 70%);
  overflow-y: auto;
}

.modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.modal-head h2 {
  margin: 0 0 4px;
  font-size: 18px;
  color: #ffffff;
}

.subtitle {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--muted);
}

.close-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--muted);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.close-btn:hover {
  color: var(--text);
  border-color: var(--muted);
}

.prompt-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: #0f1118;
}

.prompt-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.include-check {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--muted);
  cursor: pointer;
}

.include-check input {
  accent-color: var(--accent);
}

.copied-notice {
  margin: 0;
  font-size: 12px;
  color: #86efac;
}

.field-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
}

.json-area {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: #0b0c10;
  color: var(--text);
  font-family: var(--mono);
  font-size: 12px;
  line-height: 1.45;
  resize: vertical;
}

.json-area:focus {
  outline: none;
  border-color: var(--accent);
}

.error-msg {
  margin: 0;
  padding: 8px 10px;
  border: 1px solid rgb(248 113 113 / 35%);
  border-radius: 6px;
  background: rgb(248 113 113 / 10%);
  color: #fca5a5;
  font-family: var(--mono);
  font-size: 12px;
  word-break: break-word;
}

.modal-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.mode-group {
  display: flex;
  align-items: center;
  gap: 14px;
}

.mode-option {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text);
  cursor: pointer;
}

.mode-option input {
  accent-color: var(--accent);
}

.foot-buttons {
  display: flex;
  gap: 8px;
}

.btn {
  padding: 7px 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}

.btn:hover {
  border-color: var(--muted);
}

.btn.accent,
.btn.primary {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-weight: 600;
}

.btn.accent:hover,
.btn.primary:hover {
  background: rgb(250 204 21 / 22%);
}
</style>

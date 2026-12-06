import './style.css'

export { default as DudesEditor } from './DudesEditor.vue'
export type { DudesEditorProps } from './DudesEditor.vue'
export { default as RecipeModal } from './components/RecipeModal.vue'
export { useEditor, type Editor, type EditorTool } from './composables/useEditor.js'
export {
  getTemplates,
  loadTemplate,
  TEMPLATES,
  type TemplateId,
  type TemplateInfo
} from './lib/templates.js'
export {
  applyRecipe,
  createDocument,
  documentFromRecipe,
  documentToRecipe,
  parseRecipe,
  SPRITE_RECIPE_GUIDE,
  type SpriteDocument,
  type SpriteRecipe,
  type SpriteRecipeOp
} from '@twirapp/dudes-sprite'

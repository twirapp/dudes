import { readPackage } from '@twirapp/dudes-sprite'
import type { SpriteDocument } from '@twirapp/dudes-sprite'

export type TemplateId =
  | 'dude'
  | 'cat'
  | 'devil'
  | 'duck'
  | 'duck-evil'
  | 'nyan-cat'
  | 'owl'
  | 'sponge-bob'

export interface TemplateInfo {
  id: TemplateId
  name: string
  url: string
  preview: string
}

const TEMPLATE_DEFS: readonly { id: TemplateId; name: string }[] = [
  { id: 'dude', name: 'Dude' },
  { id: 'cat', name: 'Cat' },
  { id: 'devil', name: 'Devil' },
  { id: 'duck', name: 'Duck' },
  { id: 'duck-evil', name: 'Evil Duck' },
  { id: 'nyan-cat', name: 'Nyan Cat' },
  { id: 'owl', name: 'Owl' },
  { id: 'sponge-bob', name: 'Sponge Bob' }
]

function normalizeBase(baseUrl?: string): string {
  const raw =
    baseUrl !== undefined
      ? baseUrl
      : (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/'
  if (!raw) return './'
  return raw.endsWith('/') ? raw : `${raw}/`
}

export function getTemplates(baseUrl?: string): TemplateInfo[] {
  const base = normalizeBase(baseUrl)
  return TEMPLATE_DEFS.map((def) => ({
    id: def.id,
    name: def.name,
    url: `${base}templates/${def.id}.zip`,
    preview: `${base}templates/${def.id}.png`
  }))
}

export const TEMPLATES: TemplateInfo[] = getTemplates()

export async function loadTemplate(
  id: TemplateId,
  baseUrl?: string
): Promise<SpriteDocument> {
  const template = getTemplates(baseUrl).find((item) => item.id === id)
  if (!template) throw new Error(`Unknown template: ${id}`)

  const response = await fetch(template.url)
  if (!response.ok) {
    throw new Error(`Failed to load template ${id}: ${response.status}`)
  }

  return readPackage(new Uint8Array(await response.arrayBuffer()))
}

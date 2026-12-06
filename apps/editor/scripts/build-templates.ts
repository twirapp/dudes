import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  FRAME_COUNT,
  FRAME_SIZE,
  buildPackage,
  createDocument,
  decodePng,
  documentFromStrips,
  renderFramePng
} from '@twirapp/dudes-sprite'
import type { ColliderBox, Layer, SpriteDocument } from '@twirapp/dudes-sprite'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = join(here, '../../..')
const spritesDir = join(repoRoot, 'apps/playground/public/sprites')
const outputDir = join(here, '../public/templates')

const templates = [
  { id: 'dude', name: 'Dude', body: 'body/dude.png' },
  { id: 'cat', name: 'Cat', body: 'body/cat.png' },
  { id: 'devil', name: 'Devil', body: 'body/devil.png' }
] as const

// v2 stock sheets are 13×2 frames of 32px. Row 0 is the grayscale body fill,
// row 1 is the color overlay (outline, face, props). Frames 0–8 match the
// engine cycle; frames 9–12 are extra poses the 9-frame rig cannot play.
const STOCK_FRAMES = 13
const stockTemplates = [
  { id: 'duck', name: 'Duck', file: 'stock/duck.png' },
  { id: 'duck-evil', name: 'Evil Duck', file: 'stock/duck_evil.png' },
  { id: 'nyan-cat', name: 'Nyan Cat', file: 'stock/nyan_cat.png' },
  { id: 'owl', name: 'Owl', file: 'stock/owl.png' },
  { id: 'sponge-bob', name: 'Sponge Bob', file: 'stock/sponge_bob.png' }
] as const

await mkdir(outputDir, { recursive: true })

const eyes = new Uint8Array(
  await readFile(join(spritesDir, 'eyes/dude.png'))
)

for (const template of templates) {
  const body = new Uint8Array(
    await readFile(join(spritesDir, template.body))
  )

  const doc = documentFromStrips(template.name, { body, eyes })
  await writeFile(
    join(outputDir, `${template.id}.zip`),
    buildPackage(doc)
  )
  await writeFile(
    join(outputDir, `${template.id}.png`),
    renderFramePng(doc, 0, { scale: 4 })
  )
  console.log(`built ${template.id}`)
}

for (const template of stockTemplates) {
  const sheet = new Uint8Array(
    await readFile(join(spritesDir, template.file))
  )
  const doc = documentFromStockSheet(template.name, sheet)
  if (template.id === 'nyan-cat') {
    doc.collider = nyanCatCollider(doc)
    console.log('nyan collider', doc.collider)
  }
  await writeFile(join(outputDir, `${template.id}.zip`), buildPackage(doc))
  await writeFile(
    join(outputDir, `${template.id}.png`),
    renderFramePng(doc, 0, { scale: 4 })
  )
  console.log(`built ${template.id}`)
}

/** Cat body and face, leaving the rainbow trail outside the physics box. */
function nyanCatCollider(doc: SpriteDocument): ColliderBox {
  let minX = FRAME_SIZE
  let minY = FRAME_SIZE
  let maxX = -1
  let maxY = -1

  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    includePixels(doc.layers.body[frame], false)
    includePixels(doc.layers.eyes[frame], true)
  }

  if (maxX < 0) {
    return doc.collider
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1
  }

  function includePixels(data: Uint8Array, skipRainbow: boolean): void {
    for (let y = 0; y < FRAME_SIZE; y++) {
      for (let x = 0; x < FRAME_SIZE; x++) {
        const index = (y * FRAME_SIZE + x) * 4
        if (data[index + 3] < 128) continue
        if (
          skipRainbow &&
          isRainbowTrail(data[index], data[index + 1], data[index + 2])
        ) {
          continue
        }
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
    }
  }
}

function isRainbowTrail(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  if (max - min < 90) return false
  // Pink face and the tan pastry stay inside the box.
  if (r > 220 && b > 120 && g > 100 && g < 210) return false
  if (r > 220 && g > 160 && b > 100 && b < 190) return false
  return true
}

function documentFromStockSheet(
  name: string,
  png: Uint8Array
): SpriteDocument {
  const image = decodePng(png)
  const width = STOCK_FRAMES * FRAME_SIZE
  const height = 2 * FRAME_SIZE

  if (image.width !== width || image.height !== height) {
    throw new Error(
      `${name} sheet must be ${width}x${height}, got ${image.width}x${image.height}`
    )
  }

  const doc = createDocument(name)
  paintStockRow(doc, 'body', image.data, image.width, 0)
  paintStockRow(doc, 'eyes', image.data, image.width, 1)
  return doc
}

function paintStockRow(
  doc: SpriteDocument,
  layer: Layer,
  pixels: Uint8Array,
  width: number,
  row: number
): void {
  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    const target = doc.layers[layer][frame]

    for (let y = 0; y < FRAME_SIZE; y++) {
      const sourceRow = (row * FRAME_SIZE + y) * width * 4
      const sourceStart = sourceRow + frame * FRAME_SIZE * 4

      for (let x = 0; x < FRAME_SIZE; x++) {
        const source = sourceStart + x * 4
        const alpha = pixels[source + 3] >= 128 ? 255 : 0
        const targetIndex = (y * FRAME_SIZE + x) * 4
        if (alpha === 0) continue
        target[targetIndex] = pixels[source]
        target[targetIndex + 1] = pixels[source + 1]
        target[targetIndex + 2] = pixels[source + 2]
        target[targetIndex + 3] = alpha
      }
    }
  }
}

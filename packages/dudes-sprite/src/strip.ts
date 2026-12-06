import { FRAME_COUNT, FRAME_SIZE, LAYERS, STRIP_WIDTH } from './constants.js'
import { assertLayer, createDocument } from './document.js'
import { PackageError } from './errors.js'
import { isLayerEmpty } from './frames.js'
import { parseHexColor } from './color.js'
import { decodePng, encodePng } from './png.js'
import type {
  Colors,
  Layer,
  LayerVisibility,
  SpriteDocument,
  SpriteLayerSource
} from './types.js'

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

export function bytesToBase64(bytes: Uint8Array): string {
  let output = ''
  const len = bytes.length

  for (let i = 0; i < len; i += 3) {
    const a = bytes[i]
    const b = i + 1 < len ? bytes[i + 1] : 0
    const c = i + 2 < len ? bytes[i + 2] : 0
    const triple = (a << 16) | (b << 8) | c

    output += BASE64_ALPHABET[(triple >>> 18) & 0x3f]
    output += BASE64_ALPHABET[(triple >>> 12) & 0x3f]
    output += i + 1 < len ? BASE64_ALPHABET[(triple >>> 6) & 0x3f] : '='
    output += i + 2 < len ? BASE64_ALPHABET[triple & 0x3f] : '='
  }

  return output
}

export function emptyStrip(): Uint8Array {
  return encodePng(
    new Uint8Array(STRIP_WIDTH * FRAME_SIZE * 4),
    STRIP_WIDTH,
    FRAME_SIZE
  )
}

export function layerToStrip(doc: SpriteDocument, layer: Layer): Uint8Array {
  assertLayer(layer)
  const data = new Uint8Array(STRIP_WIDTH * FRAME_SIZE * 4)

  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    const frameData = doc.layers[layer][frame]
    for (let row = 0; row < FRAME_SIZE; row++) {
      const sourceStart = row * FRAME_SIZE * 4
      const targetStart = (row * STRIP_WIDTH + frame * FRAME_SIZE) * 4
      data.set(
        frameData.subarray(sourceStart, sourceStart + FRAME_SIZE * 4),
        targetStart
      )
    }
  }

  return encodePng(data, STRIP_WIDTH, FRAME_SIZE)
}

export function stripToLayer(
  doc: SpriteDocument,
  layer: Layer,
  png: Uint8Array
): void {
  assertLayer(layer)
  const image = decodePng(png)

  if (image.width !== STRIP_WIDTH || image.height !== FRAME_SIZE) {
    throw new PackageError(
      `Layer ${layer} must be ${STRIP_WIDTH}x${FRAME_SIZE}, got ${image.width}x${image.height}`
    )
  }

  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    const frameData = doc.layers[layer][frame]
    for (let row = 0; row < FRAME_SIZE; row++) {
      const sourceStart = (row * STRIP_WIDTH + frame * FRAME_SIZE) * 4
      const targetStart = row * FRAME_SIZE * 4
      frameData.set(
        image.data.subarray(sourceStart, sourceStart + FRAME_SIZE * 4),
        targetStart
      )
    }
  }
}

export function documentToStrips(
  doc: SpriteDocument
): Record<Layer, Uint8Array> {
  const strips = {} as Record<Layer, Uint8Array>

  for (const layer of LAYERS) {
    strips[layer] = layerToStrip(doc, layer)
  }

  return strips
}

export function documentToDataUrls(
  doc: SpriteDocument
): Record<Layer, string> {
  const strips = documentToStrips(doc)
  const urls = {} as Record<Layer, string>

  for (const layer of LAYERS) {
    urls[layer] = `data:image/png;base64,${bytesToBase64(strips[layer])}`
  }

  return urls
}

export function documentToSpriteLayers(
  doc: SpriteDocument,
  options: { includeEmpty?: boolean; visibleLayers?: LayerVisibility } = {}
): SpriteLayerSource[] {
  const layers: SpriteLayerSource[] = []

  for (const layer of LAYERS) {
    if (options.visibleLayers && options.visibleLayers[layer] === false) {
      continue
    }
    if (!options.includeEmpty && layer !== 'body' && isLayerEmpty(doc, layer)) {
      continue
    }
    layers.push({
      layer,
      src: `data:image/png;base64,${bytesToBase64(layerToStrip(doc, layer))}`
    })
  }

  return layers
}

export function documentFromStrips(
  name: string,
  strips: Partial<Record<Layer, Uint8Array>>,
  colors: Partial<Colors> = {}
): SpriteDocument {
  const validColors: Partial<Colors> = {}
  for (const layer of LAYERS) {
    const value = colors[layer]
    if (typeof value !== 'string') continue
    try {
      parseHexColor(value)
      validColors[layer] = value
    } catch {
      // ignore invalid manifest colors and keep the default
    }
  }

  const doc = createDocument(name, validColors)

  for (const layer of LAYERS) {
    const png = strips[layer]
    if (!png) continue
    stripToLayer(doc, layer, png)
  }

  return doc
}

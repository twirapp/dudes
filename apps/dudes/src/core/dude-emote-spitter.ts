import { AnimatedGIF } from '@pixi/gif'
import { Container, Sprite, Texture } from 'pixi.js'

import {
  ALPHA_SPEED,
  DELTA_TIME,
  MOVE_SPEED,
  ROUND,
  SCALE_SPEED
} from '../constants.js'
import { sleep } from '../helpers.js'

type EmoteSprite = Sprite | AnimatedGIF

const emotesCache = new Map<string, EmoteSprite>()

function isGif(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 6) return false
  const header = String.fromCharCode(...new Uint8Array(buffer, 0, 6))
  return header === 'GIF87a' || header === 'GIF89a'
}

function cloneEmote(emote: EmoteSprite): EmoteSprite {
  if (emote instanceof AnimatedGIF) return emote.clone()
  return new Sprite(Texture.from(emote.texture.source))
}

async function spriteFromBuffer(
  buffer: ArrayBuffer,
  contentType: string | null
): Promise<Sprite> {
  const mime = contentType?.split(';')[0]?.trim().toLowerCase()
  const blob = new Blob(
    [buffer],
    mime?.startsWith('image/') ? { type: mime } : undefined
  )
  const bitmap = await createImageBitmap(blob)
  return new Sprite(Texture.from(bitmap))
}

export class DudeEmoteSpitter {
  readonly view = new Container()

  private queueEmotes: EmoteSprite[] = []
  private currentGapTime = 0

  async add(urls: string[]): Promise<void> {
    for (const url of urls) {
      try {
        const emote = await this.loadEmote(url)
        this.addEmoteToQueue(emote)
        await sleep(400)
      } catch (err) {
        console.error(err)
      }
    }
  }

  private addEmoteToQueue(sprite: EmoteSprite): void {
    sprite.anchor.set(0.5, 0.5)
    sprite.scale.set(0, 0)
    this.queueEmotes.push(sprite)
  }

  private async loadEmote(url: string): Promise<EmoteSprite> {
    const emoteFromCache = emotesCache.get(url)
    if (emoteFromCache) return cloneEmote(emoteFromCache)

    const response = await fetch(url)
    if (!response.ok) {
      throw new Error(`Failed to load emote (${response.status}): ${url}`)
    }

    const buffer = await response.arrayBuffer()
    if (isGif(buffer)) {
      try {
        const emote = AnimatedGIF.fromBuffer(buffer, { fps: 60 })
        emotesCache.set(url, emote)
        return emote.clone()
      } catch (err) {
        console.error(err)
      }
    }

    const sprite = await spriteFromBuffer(
      buffer,
      response.headers.get('content-type')
    )
    emotesCache.set(url, sprite)
    return cloneEmote(sprite)
  }

  update(): void {
    for (const child of this.view.children) {
      child.position.y -= (DELTA_TIME * MOVE_SPEED) / ROUND
      child.scale.x += (DELTA_TIME * SCALE_SPEED) / ROUND
      child.scale.y += (DELTA_TIME * SCALE_SPEED) / ROUND

      if (child.scale.x >= 1) {
        child.alpha -= (DELTA_TIME * ALPHA_SPEED) / ROUND
      }

      if (child.alpha <= 0) {
        this.view.removeChild(child)
      }
    }

    if (this.currentGapTime >= 0) {
      this.currentGapTime -= DELTA_TIME
    } else {
      if (this.queueEmotes.length > 0) {
        const emote = this.queueEmotes.shift()
        if (!emote) return
        this.view.addChild(emote)
        this.currentGapTime = ROUND
      }
    }
  }
}

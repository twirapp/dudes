import { Container } from 'pixi.js'
import type { PointData } from 'pixi.js'

import {
  Collider,
  DELTA_TIME,
  Direction,
  ROUND,
  SPRITE_SIZE
} from '../constants.js'
import { isValidColor } from '../helpers.js'
import { DudeEmoteSpitter } from './dude-emote-spitter.js'
import { DudeMessageBox } from './dude-message-box.js'
import { DudeNameBox } from './dude-name-box.js'
import { DudeSpriteContainer } from './dude-sprite-container.js'
import { Sound } from './sounds-loader.js'
import {
  DudesFrameTags,
  DudesLayers,
  DudesLayersKeys
} from './texture-provider.js'
import type { DudesTypes } from '../types.js'
import type { DudeSettings } from './dude-settings.js'
import type { SoundsLoader } from './sounds-loader.js'
import type { SpriteLoader } from './sprite-loader.js'
import type {
  DudesLayer,
  DudeSpriteFrameTag,
  TextureProvider
} from './texture-provider.js'

export interface ViewportSize {
  width: number
  height: number
}

export class Dude {
  readonly view = new Container()

  private colors: Record<DudesLayer, string>
  private direction: number
  private currentFrameTag?: DudeSpriteFrameTag

  private sprite?: DudeSpriteContainer
  private nameBox: DudeNameBox
  private messageBox: DudeMessageBox
  private emoteSpitter: DudeEmoteSpitter

  private velocity: PointData = {
    x: 0,
    y: 0
  }

  private landAnimationTime: number | null = null
  private maxLandAnimationTime = 200

  private idleAnimationTime?: number
  private idleAnimationMaxTime?: number

  private isLeaving = false
  private isGrowing = false
  private growingTime: number

  private currentLifeTime: number
  private maxOpacityTime = 5000
  private currentOpacityTime = this.maxOpacityTime
  private scale: number

  private onRemoveCallbacks: (() => void)[] = []

  constructor(
    public readonly config: DudesTypes.DudeConfig,
    private readonly textureProvider: TextureProvider,
    private readonly spriteLoader: SpriteLoader,
    private readonly soundsLoader: SoundsLoader,
    private readonly settings: DudeSettings,
    private readonly viewport: () => ViewportSize = () => ({
      width: window.innerWidth,
      height: window.innerHeight
    })
  ) {
    this.jump = this.jump.bind(this)
  }

  async init(): Promise<void> {
    if (this.sprite) return

    await this.spriteLoader.loadSprite(this.config.sprite)

    this.colors = {
      body: this.settings.settings.dude.bodyColor,
      eyes: '#FFF',
      mouth: '#FFF',
      hat: '#FFF',
      cosmetics: '#FFF'
    }
    this.currentLifeTime = this.settings.settings.dude.maxLifeTime
    this.scale = this.settings.settings.dude.scale

    this.view.y = -this.feetOffset()
    this.view.x =
      Math.random() * (this.viewport().width - SPRITE_SIZE * this.scale) +
      (SPRITE_SIZE / 2) * this.scale

    this.nameBox = new DudeNameBox(
      this.config.name,
      this.settings,
      this.config.styles?.name
    )
    this.messageBox = new DudeMessageBox(
      this.settings,
      this.config.styles?.message
    )
    this.emoteSpitter = new DudeEmoteSpitter()

    this.view.addChild(this.nameBox.view)
    this.view.addChild(this.messageBox.view)
    this.view.addChild(this.emoteSpitter.view)

    this.updateDirection()
    this.updateIdleAnimationTime({ time: performance.now() })

    this.playAnimation(DudesFrameTags.idle)
  }

  jump(): void {
    if (this.currentFrameTag !== DudesFrameTags.jump) {
      this.velocity.x = this.direction * 100
      this.velocity.y = -300

      this.playAnimation(DudesFrameTags.jump)
      this.updateLifeTime()
      return
    }

    requestAnimationFrame(this.jump)
  }

  leave(): void {
    this.updateIdleAnimationTime()
    this.playAnimation(DudesFrameTags.run)

    if (!this.isLeaving) {
      this.isLeaving = true
      this.updateLifeTime({
        lifeTime: Number.MAX_SAFE_INTEGER,
        opacityTime: ROUND
      })
    }
  }

  addMessage(message: string): void {
    this.messageBox.add(message)
    if (this.isLeaving) return
    this.updateLifeTime()
  }

  addEmotes(emotes: string[]): void {
    if (!this.settings.settings.emotes.enabled) return
    this.emoteSpitter.add(emotes)
    this.updateLifeTime()
  }

  grow(): void {
    if (this.isGrowing) return
    this.growingTime = this.settings.settings.dude.growTime
    this.isGrowing = true
    this.updateLifeTime({ lifeTime: this.currentLifeTime + this.growingTime })
  }

  async playAnimation(
    frameTag: DudeSpriteFrameTag,
    force = false
  ): Promise<void> {
    if (this.currentFrameTag === frameTag && !force) return

    const dudeSprite = this.textureProvider.getTexture(
      this.config.sprite.name,
      frameTag
    )
    if (!dudeSprite) return

    this.currentFrameTag = frameTag

    if (this.sprite) {
      this.view.removeChild(this.sprite.view)
    }

    if (
      this.settings.settings.sounds.enabled &&
      frameTag === DudesFrameTags.jump
    ) {
      this.soundsLoader.play(Sound.Jump, this.settings.settings.sounds.volume)
    }

    this.sprite = new DudeSpriteContainer([
      dudeSprite[DudesLayers.body],
      dudeSprite[DudesLayers.eyes],
      dudeSprite[DudesLayers.mouth],
      dudeSprite[DudesLayers.hat],
      dudeSprite[DudesLayers.cosmetics]
    ])
    this.sprite.view.scale.set(this.direction * this.scale, this.scale)

    for (const layer of DudesLayersKeys) {
      const layerKey = layer as DudesLayer
      this.sprite?.setColor(DudesLayers[layerKey], this.colors[layerKey])
    }

    this.view.addChild(this.sprite.view)
  }

  update(): void {
    const now = performance.now()

    if (
      this.landAnimationTime &&
      now - this.landAnimationTime > this.maxLandAnimationTime
    ) {
      this.playAnimation(DudesFrameTags.idle)
      this.landAnimationTime = null
    }

    if (this.isLeaving) {
      this.leave()
    }

    if (
      this.idleAnimationTime &&
      this.idleAnimationMaxTime &&
      now - this.idleAnimationTime > this.idleAnimationMaxTime &&
      (this.currentFrameTag === DudesFrameTags.run ||
        this.currentFrameTag === DudesFrameTags.idle)
    ) {
      if (this.currentFrameTag === DudesFrameTags.idle) {
        this.playAnimation(DudesFrameTags.run)
      } else {
        this.playAnimation(DudesFrameTags.idle)
      }

      this.updateIdleAnimationTime({ time: now })
    }

    this.velocity.y =
      this.velocity.y +
      (this.settings.settings.dude.gravity * DELTA_TIME) / ROUND

    const newPosition = {
      x: this.view.position.x + (this.velocity.x * DELTA_TIME) / ROUND,
      y: this.view.position.y + (this.velocity.y * DELTA_TIME) / ROUND
    }

    const viewport = this.viewport()
    if (newPosition.y + this.feetOffset() > viewport.height) {
      this.velocity.y = 0
      this.velocity.x = 0

      newPosition.y = viewport.height - this.feetOffset()

      if (this.currentFrameTag === DudesFrameTags.fall) {
        this.playAnimation(DudesFrameTags.land)
        this.landAnimationTime = now
      }
    }

    this.view.position.set(newPosition.x, newPosition.y)

    if (
      this.velocity.y > 0 &&
      this.currentFrameTag !== DudesFrameTags.fall
    ) {
      this.playAnimation(DudesFrameTags.fall)
    }

    const width = viewport.width
    const right = this.edgeOffset('right')
    const left = this.edgeOffset('left')
    const isCollidingMore = this.view.x + right >= width
    const isCollidingLess = this.view.x + left <= 0

    if (this.isGrowing) {
      if (this.scale <= this.settings.settings.dude.growMaxScale) {
        this.updateScale(0.1)

        const grownRight = this.edgeOffset('right')
        const grownLeft = this.edgeOffset('left')
        const rightBound = this.view.x + grownRight
        const leftBound = this.view.x + grownLeft

        if (rightBound >= width) {
          this.view.x = width - grownRight
          this.updateDirection(Direction.Left)
        }

        if (leftBound <= 0) {
          this.view.x = -grownLeft
          this.updateDirection(Direction.Right)
        }
      }

      this.growingTime -= DELTA_TIME
    }

    if (
      this.growingTime <= 0 &&
      this.scale > this.settings.settings.dude.scale
    ) {
      this.isGrowing = false
      this.updateScale(-0.01)
    }

    if (newPosition.x < 0 || newPosition.x > width) {
      this.currentLifeTime = 0
    }

    if (isCollidingMore || isCollidingLess) {
      if (!this.isLeaving) {
        this.direction = -this.direction
      }

      this.velocity.x = -this.velocity.x
      this.view.position.x += (this.direction * DELTA_TIME * 60) / ROUND

      if (Math.random() >= 0.7) {
        this.updateScale()
      }
    }

    if (
      this.currentFrameTag !== DudesFrameTags.idle ||
      (this.isGrowing && this.scale < this.settings.settings.dude.growMaxScale)
    ) {
      this.view.position.x += (this.direction * DELTA_TIME * 60) / ROUND
    }

    if (this.currentLifeTime > 0) {
      this.currentLifeTime -= DELTA_TIME
    } else {
      if (this.currentOpacityTime > 0) {
        this.currentOpacityTime -= DELTA_TIME
        this.view.alpha = this.currentOpacityTime / this.maxOpacityTime
      } else {
        for (const onRemove of this.onRemoveCallbacks) {
          onRemove()
        }
        return
      }
    }

    this.sprite?.update((DELTA_TIME / ROUND) * 60)
    this.emoteSpitter.update()

    this.emoteSpitter.view.position.y =
      this.messageBox.view.position.y - this.messageBox.view.height

    this.messageBox.update()
    this.messageBox.view.position.y =
      this.nameBox.view.position.y - this.nameBox.view.height - 2 * this.scale

    this.nameBox.update(this.scale)
  }

  private colliderBox(): { x: number; y: number; width: number; height: number } {
    const box = this.config.sprite.collider
    if (
      box &&
      Number.isInteger(box.x) &&
      Number.isInteger(box.y) &&
      Number.isInteger(box.width) &&
      Number.isInteger(box.height) &&
      box.x >= 0 &&
      box.y >= 0 &&
      box.width >= 1 &&
      box.height >= 1 &&
      box.x + box.width <= SPRITE_SIZE &&
      box.y + box.height <= SPRITE_SIZE
    ) {
      return box
    }

    return {
      x: Collider.X,
      y: Collider.Y,
      width: Collider.Width,
      height: Collider.Height
    }
  }

  private feetOffset(): number {
    const box = this.colliderBox()
    return (box.y + box.height - SPRITE_SIZE / 2) * this.scale
  }

  private edgeOffset(edge: 'left' | 'right'): number {
    const box = this.colliderBox()
    const local = edge === 'left' ? box.x : box.x + box.width
    return (local - SPRITE_SIZE / 2) * this.scale
  }

  updateDirection(direction?: number): void {
    this.direction =
      direction ?? (Math.random() > 0.5 ? Direction.Right : Direction.Left)
  }

  updateColor(layer: DudesLayer, color: string): void {
    if (!isValidColor(color) || !this.sprite?.[layer]) return
    this.colors[layer] = color
    this.sprite.setColor(layer, color)
  }

  updateScale(scale?: number, force = false): void {
    if (scale) {
      if (force) {
        this.scale = scale
      } else {
        this.scale += scale
      }
    }

    this.sprite?.view.scale.set(this.direction * this.scale, this.scale)
  }

  updateIdleAnimationTime(
    { time, maxTime }: { time: number; maxTime?: number } = {
      time: Number.MAX_SAFE_INTEGER
    }
  ): void {
    this.idleAnimationTime = time
    this.idleAnimationMaxTime = maxTime ?? Math.random() * 5000
  }

  async updateSpriteData(spriteData: DudesTypes.SpriteData): Promise<void> {
    await this.spriteLoader.loadSprite(spriteData)
    this.textureProvider.unloadTextures(spriteData.name)
    this.config.sprite = spriteData
    this.playAnimation(DudesFrameTags.idle, true)
  }

  updateLifeTime({
    lifeTime,
    opacityTime
  }: { lifeTime?: number; opacityTime?: number } = {}): void {
    this.currentLifeTime = lifeTime ?? this.settings.settings.dude.maxLifeTime
    this.currentOpacityTime = opacityTime ?? this.maxOpacityTime
    this.view.alpha = 1
  }

  onRemove(callback: () => void) {
    this.onRemoveCallbacks.push(callback)
  }

  destroy(): void {
    this.messageBox?.destroy()
    this.view.destroy({ children: true })
  }
}

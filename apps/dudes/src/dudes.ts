import { Container, WebGLRenderer } from 'pixi.js'
import type { Renderer } from 'pixi.js'

import { DudeSettings } from './core/dude-settings.js'
import { Dude, type ViewportSize } from './core/dude.js'
import { RequestAnimationFrame } from './core/raf.js'
import { SoundsLoader } from './core/sounds-loader.js'
import { SpriteLoader } from './core/sprite-loader.js'
import { TextureProvider } from './core/texture-provider.js'
import type {
  AssetsLoaderOptions,
  DudePartialSettings,
  DudesTypes,
  SoundAsset
} from './types.js'

interface DudesParams {
  soundAssets: SoundAsset[]
  assetsLoaderOptions?: AssetsLoaderOptions
  settings?: DudePartialSettings
}

export class Dudes {
  private settings: DudeSettings
  private raf: RequestAnimationFrame
  private soundsLoader: SoundsLoader
  private spriteLoader: SpriteLoader
  private textureProvider: TextureProvider
  private renderer: Renderer | null = null

  private dudesMap = new Map<string, Dude>()
  private dudesContainer = new Container()
  private canvas: HTMLCanvasElement | null = null
  private resizeObserver: ResizeObserver | null = null
  private disposed = false

  private viewport = (): ViewportSize => {
    const parent = this.canvas?.parentElement
    return parent
      ? {
          width: Math.max(1, parent.clientWidth),
          height: Math.max(1, parent.clientHeight)
        }
      : { width: window.innerWidth, height: window.innerHeight }
  }

  constructor(params: DudesParams) {
    this.settings = new DudeSettings()
    if (params.settings) {
      this.settings.update(params.settings)
    }

    this.spriteLoader = new SpriteLoader(params.assetsLoaderOptions)
    this.textureProvider = new TextureProvider(this.spriteLoader)
    this.soundsLoader = new SoundsLoader(params.soundAssets)

    this.onResize = this.onResize.bind(this)
    this.update = this.update.bind(this)
    this.raf = new RequestAnimationFrame(this.update)
  }

  async init(canvas: HTMLCanvasElement): Promise<void> {
    this.canvas = canvas
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    await this.spriteLoader.init()
    await this.soundsLoader.init()
    if (this.disposed) return

    const { width, height } = this.viewport()
    const renderer = new WebGLRenderer()
    await renderer.init({
      width,
      height,
      backgroundAlpha: 0,
      canvas,
      antialias: true
    })
    if (this.disposed) {
      renderer.destroy()
      return
    }
    this.renderer = renderer

    if (canvas.parentElement && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.onResize)
      this.resizeObserver.observe(canvas.parentElement)
    }

    window.addEventListener('resize', this.onResize)
    this.raf.start()
  }

  dispose(): void {
    this.disposed = true
    this.raf.stop()
    if (this.resizeObserver) {
      this.resizeObserver.disconnect()
      this.resizeObserver = null
    }
    this.removeAllDudes()
    if (!this.renderer) return
    this.renderer.destroy()
    this.renderer = null
    window.removeEventListener('resize', this.onResize)
  }

  private onResize(): void {
    const { width, height } = this.viewport()
    this.renderer?.resize(width, height)
  }

  private update(): void {
    this.updateDudes()
    this.renderer?.render(this.dudesContainer)
  }

  private updateDudes(): void {
    for (const dude of this.dudesMap.values()) {
      dude.update()
    }
  }

  get dudes(): Map<string, Dude> {
    return this.dudesMap
  }

  updateSettings(settings: DudePartialSettings): void {
    this.settings.update(settings)
  }

  getDude(dudeId: string): Dude | undefined {
    return this.dudesMap.get(dudeId) as Dude
  }

  async createDude(config: DudesTypes.DudeConfig): Promise<Dude> {
    this.removeDude(config.id)

    const dude = new Dude(
      config,
      this.textureProvider,
      this.spriteLoader,
      this.soundsLoader,
      this.settings,
      this.viewport
    )
    dude.onRemove(() => this.removeDude(config.id))
    await dude.init()
    if (this.disposed) {
      dude.destroy()
      return dude
    }

    this.dudesMap.set(config.id, dude)
    this.dudesContainer.addChild(dude.view)

    return dude
  }

  removeDude(dudeId: string): void {
    const dude = this.dudesMap.get(dudeId)
    if (!dude) return

    this.dudesMap.delete(dude.config.id)
    this.dudesContainer.removeChild(dude.view)
    dude.destroy()

    // cleanup unused sprites
    const spriteName = dude.config.sprite.name
    const isSpriteUsed = Array.from(this.dudesMap.values()).some(
      (v) => v.config.sprite.name === spriteName
    )

    if (isSpriteUsed) return
    this.textureProvider.unloadTextures(spriteName)
    this.spriteLoader.unloadSprite(spriteName)
  }

  removeAllDudes(): void {
    for (const dudeId of this.dudesMap.keys()) {
      this.removeDude(dudeId)
    }
  }
}

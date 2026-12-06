export interface TourStep {
  id: string
  target: string
  title: string
  body: string
  tip?: string
}

export const TOUR_STORAGE_KEY = 'dudes-editor:tour-seen:v1'

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'canvas',
    target: '[data-tour="canvas"]',
    title: 'Начни с шаблона',
    body: 'Не обязательно рисовать с нуля: открой готовую болванку в Templates и просто поменяй форму или дорисуй шапку и очки. ЛКМ рисует, ПКМ стирает, колесо приближает.',
    tip: 'Ctrl+Z отменяет любой шаг.'
  },
  {
    id: 'tools',
    target: '[data-tour="tools"]',
    title: 'Базовые инструменты',
    body: 'Для старта хватит трёх: Карандаш (B), Ластик (E) и Заливка (G). Цвета — в колонке сразу справа от инструментов.',
    tip: '◐ Shading (D) осветляет и затемняет пиксели — удобно для теней.'
  },
  {
    id: 'context',
    target: '[data-tour="context"]',
    title: 'Размер кисти и зеркало',
    body: 'Здесь настраивается активный инструмент: толщина кисти (1–5) и симметрия «Зеркало ↔» — рисуешь одну половину чувачка, вторая повторяется сама.',
    tip: 'Справа здесь же включаются сетка, коллайдер и кнопки отмены ↶ / ↷.'
  },
  {
    id: 'palette',
    target: '[data-tour="palette"]',
    title: 'Цвета и перекраска тела',
    body: 'Основной и фоновый цвет стоят над палитрой: ЛКМ рисует передним, ПКМ — задним, X меняет их местами. Слой Body рисуется в оттенках серого (пресет Body Grayscale) — в оверлее бот сам красит его в цвет зрителя.',
    tip: 'Если на Body попали цветные пиксели — редактор подскажет и даст обесцветить их в один клик.'
  },
  {
    id: 'timeline',
    target: '[data-tour="timeline"]',
    title: 'Слои и 9 кадров анимации',
    body: 'Строки — слои, столбцы — 9 кадров (стоит, прыжок, падение, приземление, бег). Нарисовал кадр 0? Жми «Frame → Next» и слегка сдвинь пиксели.',
    tip: '«Onion −1» подсвечивает прошлый кадр, чтобы проще было попадать в движение.'
  },
  {
    id: 'preview',
    target: '[data-tour="preview"]',
    title: 'Проверка в движении',
    body: 'Кнопки «← Идёт», «Идёт →» и «⤒ Прыгает» крутят готовые циклы как в оверлее. В любом из них ползунком FPS можно замедлить анимацию и рассмотреть детали.',
    tip: 'В выпадающем списке ниже можно включить отдельный кусок анимации (например, только idle или run), а кнопка Pause (или Enter) ставит превью на паузу.'
  },
  {
    id: 'export',
    target: '[data-tour="export"]',
    title: 'Сохранение и экспорт',
    body: 'Проект сохраняется сам в браузере. Когда чувачок готов, жми Export — скачается .zip со всеми слоями и превью, готовый для бота.',
    tip: 'Тур можно открыть снова в любой момент кнопкой «? Тур» сверху.'
  }
]

export function hasSeenTour(storage: Pick<Storage, 'getItem'> | null = getSafeStorage()): boolean {
  try {
    return storage?.getItem(TOUR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function markTourSeen(storage: Pick<Storage, 'setItem'> | null = getSafeStorage()): void {
  try {
    storage?.setItem(TOUR_STORAGE_KEY, '1')
  } catch {
    // ignore storage quota/privacy errors
  }
}

function getSafeStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

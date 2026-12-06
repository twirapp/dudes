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
    title: 'Не обязательно рисовать с нуля',
    body: 'Проще всего открыть готовую болванку в Templates и дорисовать ей шапку, очки или поменять форму. ЛКМ рисует, ПКМ сразу стирает, колесо приближает.',
    tip: 'Ctrl+Z отменяет любой шаг — экспериментируй смело.'
  },
  {
    id: 'tools',
    target: '[data-tour="tools"]',
    title: 'Хватит 3 инструментов',
    body: 'Карандаш (B), Ластик (E) и Заливка (G) покроют 90% задач. В самом низу панели — два цвета для ЛКМ и ПКМ (клавиша X меняет их местами).',
    tip: 'Инструмент ◐ Shading (D) делает тени на теле в пару кликов.'
  },
  {
    id: 'context',
    target: '[data-tour="context"]',
    title: 'Зеркало и настройки кисти',
    body: 'В этой полоске настраивается выбранный инструмент: размер кисти (1–5) и главный чит для новичков — «Зеркало ↔». Включи его, и правая половина чувачка нарисуется сама.',
    tip: 'Справа здесь же включаются сетка, коллайдер и кнопки отмены ↶ / ↷.'
  },
  {
    id: 'palette',
    target: '[data-tour="palette"]',
    title: 'Главное правило Twir: тело серое',
    body: 'Слой Body рисуй оттенками серого (пресет Body Grayscale) — тогда бот сам перекрасит чувачка в цвет зрителя. Глаза, рот, шапку и косметику рисуй любыми цветами.',
    tip: 'Если случайно закрасил тело цветом — внизу появится кнопка авто-исправления.'
  },
  {
    id: 'timeline',
    target: '[data-tour="timeline"]',
    title: 'Слои × 9 кадров анимации',
    body: 'Строки — слои, столбцы — кадры (стоит, прыжок, падение, приземление, бег). Нарисовал кадр 0? Жми «Frame → Next» и чуть сдвинь пиксели.',
    tip: 'Включи «Onion −1», чтобы видеть прошлый кадр полупрозрачным.'
  },
  {
    id: 'preview',
    target: '[data-tour="preview"]',
    title: 'Сразу проверяй в движении',
    body: 'Кнопки «← Идёт», «Идёт →» и «⤒ Прыгает» крутят готовые циклы как в оверлее. Ползунком ниже можно замедлить скорость и рассмотреть детали.',
    tip: 'Клик по цветному тегу в таймлайне зациклит только его.'
  },
  {
    id: 'export',
    target: '[data-tour="export"]',
    title: 'Автосохранение и экспорт',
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

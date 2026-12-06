# Dudes Editor

Локальный редактор пиксельных дудесов для [Twir](https://github.com/twirapp/dudes). Рисует 32×32 покадрово по слоям и экспортирует пакет, совместимый с текущим движком оверлея.

## Запуск

```bash
pnpm install
pnpm --filter @twirapp/dudes-editor dev
```

Открыть `http://localhost:5173`.

Сборка библиотеки (`@twirapp/dudes-editor` ESM + CSS + `.d.ts`):

```bash
pnpm --filter @twirapp/dudes-editor build
# результат в apps/editor/dist
```

Сборка standalone-приложения:

```bash
pnpm --filter @twirapp/dudes-editor build:app
# результат в apps/editor/dist-app
```

## Встраивание в Vue 3 / Twir

```vue
<script setup lang="ts">
import { DudesEditor } from '@twirapp/dudes-editor'
import '@twirapp/dudes-editor/style.css'
</script>

<template>
  <div style="height: 800px">
    <DudesEditor
      embedded
      save-label="Сохранить"
      @save="({ doc, recipe, zipBytes }) => { /* ... */ }"
    />
  </div>
</template>
```

## Как рисовать

- Выбери болванку (`Dude`, `Cat`, `Devil`) или пустой холст.
- **Таймлайн-матрица в стиле Aseprite (слои × кадры):** строки — 5 слоёв (`Cosmetics`, `Hat`, `Mouth`, `Eyes`, `Body`) с глазиком (`Alt+клик` — solo), замком и пикером тестового `tint`-цвета; столбцы — 9 кадров (`idle 0–2`, `jump 3`, `fall 4`, `land 5`, `run 6–8`) с цветными тегами и индикаторами заполненных ячеек (cel).
- **Инструменты (горячие клавиши Aseprite):** `M` выделение области (с перетаскиванием, `Ctrl+C/X/V`, `Del`, `Ctrl+A`, `Esc`), `W` волшебная палочка, `V` перемещение слоя/выделения, `B` карандаш (размер 1–5 px + режим **Pixel-Perfect**), `E` ластик, `G` заливка (contiguous / global replace), `I` пипетка (или зажать `Alt`), `L` линия (`Shift` — 0°/45°/90°), `U` прямоугольник, `O` эллипс (`Shift` — квадрат/круг), `D` шейдинг (ЛКМ осветляет / ПКМ затемняет — удобно для Ч/Б `body`).
- **Цвета и симметрия:** `X` меняет FG/BG местами, ПКМ рисует вторичным цветом (по умолчанию стирает), `[` / `]` меняет размер кисти, пресеты палитр (`Twir Default`, `Body Grayscale`, `PICO-8`, `Endesga 32`) + извлечение палитры из спрайта, симметрия по осям `X` и `Y`.
- **Холст и анимация:** колесо — зум, `Space`+drag / СКМ — панорамирование, `,` / `.` — шаг по кадрам, `Enter` — Play/Pause превью (4× и 1:1), Onion Skin (`−1` красный / `+1` синий), сетка и гайд коллайдера.
- Проекты автоматически сохраняются в IndexedDB браузера.

## Важно для совместимости

- **Тело должно быть в градациях серого** (`R=G=B`): бот перекрашивает его через `tint`, цветное тело даст грязь. Редактор показывает ошибку, блокирует экспорт и предлагает кнопку «Convert body to grayscale».
- Остальные слои могут быть цветными.
- Используй полностью непрозрачные или полностью прозрачные пиксели: полупрозрачность даёт предупреждение.

## Экспорт и импорт

`Export` скачивает zip:

```
body.png        # 288×32, 9 кадров по 32×32
eyes.png
mouth.png
hat.png
cosmetics.png
dude.json       # имя, карта слоёв, цвета
preview.png     # контактный лист 3×3
```

Тот же пакет можно импортировать обратно через `Import`. Также в панели слоёв доступны `Export PNG` и `Import PNG` для отдельного стрипа `288×32` активного слоя.

## Болванки

Шаблоны собираются из спрайтов плейграунда:

```bash
pnpm --filter @twirapp/dudes-editor templates
```

Скрипт пишет `public/templates/<id>.zip` и `<id>.png` для `dude`, `cat`, `devil` и стоковых персонажей из `v2` (`duck`, `duck-evil`, `nyan-cat`, `owl`, `sponge-bob`). Стоковые листы лежат в `apps/playground/public/sprites/stock`: верхний ряд — тело, нижний — цветной оверлей на слой `eyes`, кадры `0–8`.

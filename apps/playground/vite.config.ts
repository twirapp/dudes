import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { createMpaPlugin } from 'vite-plugin-virtual-mpa'

export default defineConfig({
  base: './',
  plugins: [
    vue(),
    tailwindcss(),
    createMpaPlugin({
      htmlMinify: true,
      pages: [
        {
          name: 'index',
          filename: 'index.html',
          entry: '/src/pages/playground/index.ts',
          data: {
            title: 'Dudes Playground'
          }
        },
        {
          name: 'overlay',
          filename: 'overlay.html',
          entry: '/src/pages/overlay/index.ts',
          data: {
            title: 'Dudes Overlay'
          }
        },
        {
          name: 'dudes-demo',
          filename: 'dudes-demo.html',
          entry: '/src/pages/dudes-demo/index.ts',
          data: {
            title: 'Dudes Demo'
          }
        }
      ]
    })

  ],
  resolve: {
    alias: [
      {
        find: '@',
        replacement: fileURLToPath(new URL('./src', import.meta.url))
      }
    ]
  },
  build: {
    target: 'esnext'
  },
  optimizeDeps: {
    force: true
  }
})

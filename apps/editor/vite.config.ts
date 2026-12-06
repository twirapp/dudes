import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import Icons from 'unplugin-icons/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [vue(), Icons({ compiler: 'vue3', scale: 1 })],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  optimizeDeps: {
    exclude: ['@twirapp/dudes-sprite']
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts']
  }
})

/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  // No GitHub Pages o app mora em /100-mil-linhas/. Localmente fica na raiz.
  base: process.env.GITHUB_PAGES ? '/100-mil-linhas/' : '/',
  worker: { format: 'es' },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
})

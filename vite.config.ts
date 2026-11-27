/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative asset URLs: with the HashRouter the build then runs from any
  // path (a sub-folder, a static host, `vite preview`) without reconfiguring.
  base: './',
  build: {
    rollupOptions: {
      output: {
        // three.js is shared by every route's PrismStage; one chunk, fetched
        // once, kept out of the entry bundle.
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
  },
})

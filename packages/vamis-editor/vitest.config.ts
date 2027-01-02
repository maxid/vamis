import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'node',
    maxWorkers: 4,
    testTimeout: 30000,
    setupFiles: ['./vitest.setup.ts'],
  },
})

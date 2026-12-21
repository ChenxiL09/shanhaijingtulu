import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        // Keep the framework cacheable when only gameplay or the art changes.
        manualChunks(id) {
          if (id.includes('/node_modules/')) return 'framework'
        },
      },
    },
  },
})

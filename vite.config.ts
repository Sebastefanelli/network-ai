import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  appType: 'mpa',
  base: process.env.SITE_BASE ?? '/network-ai/',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'diagram', test: /node_modules\/@xyflow/ },
            { name: 'validation', test: /node_modules\/zod/ },
          ],
        },
      },
    },
  },
})

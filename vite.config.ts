import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base: the same build works on GitHub Pages (any repo name) and Vercel.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  // Pre-bundle up front: discovering it on first use reloads the dev page mid-download.
  optimizeDeps: { include: ['@huggingface/transformers'] },
})

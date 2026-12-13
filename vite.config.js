import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The backend (Astik Gate Pass API) runs on port 3000. Its login cookie is SameSite=strict and
// only sent to /api, so the browser must see the API on the SAME origin as the frontend:
// Vite forwards every /api request (including the live map stream) to the backend.
// In production, vercel.json forwards /api to the deployed backend the same way.
// `npm run preview` (the production build on your PC) forwards /api the same way.
const proxy = { '/api': 'http://localhost:3000' }

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
  build: {
    sourcemap: false, // don't publish the source code with the production site
  },
})

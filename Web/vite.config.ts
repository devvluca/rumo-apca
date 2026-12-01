import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// publicado em https://devvluca.github.io/rumo-apca/
export default defineConfig({
  plugins: [react()],
  base: '/rumo-apca/',
})

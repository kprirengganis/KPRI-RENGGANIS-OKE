import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// base './' agar jalan di GitHub Pages (https://user.github.io/nama-repo/) tanpa pengaturan tambahan
export default defineConfig({ plugins: [react()], base: './' })

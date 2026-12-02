/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// No GitHub Pages o app fica em https://<usuario>.github.io/<repositorio>/,
// então o build usa o nome do repositório como base. BASE_PATH permite trocar
// (ex.: BASE_PATH=/ para publicar num domínio próprio).
const REPO_BASE = '/react-financas/'

// O `vite preview` também roda com command 'serve'; isPreview garante que ele sirva o build no mesmo base.
export default defineConfig(({ command, isPreview }) => ({
  base: process.env.BASE_PATH ?? (command === 'build' || isPreview ? REPO_BASE : '/'),
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
    restoreMocks: true,
  },
}))

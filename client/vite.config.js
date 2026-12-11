import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

// dev-only Point tool (Alt+P): its files are gitignored, so a fresh clone runs without it
const POINT = fileURLToPath(new URL('./pointer.plugin.js', import.meta.url));
const point = existsSync(POINT) ? [(await import(pathToFileURL(POINT).href)).default()] : [];

export default defineConfig({
  plugins: [react(), tailwind(), ...point],
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000', '/uploads': 'http://localhost:4000' } },
});

import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // duas páginas: o sistema (index.html) e o formulário público de suprimentos (solicitar.html, sem login)
  build: { rollupOptions: { input: { main: 'index.html', solicitar: 'solicitar.html' } } },
  test: { environment: 'jsdom', include: ['test/**/*.test.js'] },
});

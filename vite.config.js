import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';
import { AREAS } from './src/versao.js';

// Versão do sistema: publicações (commits) desde a entrada da última área (src/versao.js). Sem git, fica sem o 2º número.
function infoBuild() {
  const git = (c) => execSync('git ' + c, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  try {
    const ult = AREAS[AREAS.length - 1];
    return { publicacoes: Number(git('rev-list --count ' + ult.commit + '..HEAD')), commit: git('rev-parse --short=7 HEAD'), data: git('log -1 --format=%cd --date=format:%d/%m/%Y') };
  } catch (e) { return {}; }
}

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(infoBuild()) },
  // duas páginas: o sistema (index.html) e o formulário público de suprimentos (solicitar.html, sem login)
  build: { rollupOptions: { input: { main: 'index.html', solicitar: 'solicitar.html' } } },
  test: { environment: 'jsdom', include: ['test/**/*.test.js'] },
});

import { describe, it, expect } from 'vitest';
import { arquivoDoSistema, livreParaRecarregar } from '../../src/app/versao-app.js';

describe('versão nova do sistema (17/12)', () => {
  it('acha o arquivo do sistema no index.html publicado', () => {
    expect(arquivoDoSistema('<script type="module" crossorigin src="/gestao-mrbl/assets/main-Bg4V8QsQ.js"></script>')).toBe('main-Bg4V8QsQ.js');
    expect(arquivoDoSistema('<link rel="stylesheet" href="/gestao-mrbl/assets/main-Bg4V8QsQ.css">')).toBe('');
    expect(arquivoDoSistema('')).toBe('');
  });
  it('só recarrega quando a pessoa não está no meio de algo', () => {
    const base = { salvando: false, modalAberto: false, digitando: false, oculta: false, parado: false };
    expect(livreParaRecarregar(base)).toBe(false); // na frente e mexendo: espera
    expect(livreParaRecarregar({ ...base, parado: true })).toBe(true);
    expect(livreParaRecarregar({ ...base, oculta: true })).toBe(true);
    expect(livreParaRecarregar({ ...base, oculta: true, salvando: true })).toBe(false);
    expect(livreParaRecarregar({ ...base, parado: true, modalAberto: true })).toBe(false);
    expect(livreParaRecarregar({ ...base, parado: true, digitando: true })).toBe(false);
  });
});

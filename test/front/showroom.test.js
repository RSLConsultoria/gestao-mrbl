import { describe, it, expect, beforeEach } from 'vitest';
import { criarShowroom, SHOW_TELAS, SHOW_TITULO } from '../../src/app/showroom.js';
import { telasDe, acessoPadrao } from '../../src/app/acessos.js';

// Catálogo fictício (repositório público: nenhum dado real).
const CAT = {
  atualizado_em: '2026-12-08T10:00:00.000Z',
  pecas: [
    { ref_mrbl: '900.01.00001X', descricao: 'CALÇA TESTE', cliente: 'MARCA A', valor_peca: 100, foto_frente: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', tecidos: ['LINHO'],
      materiais: [{ produto: 'TRAVETE', campos: [{ nome: 'Quantidade - Aviamento', valor: '12' }] }], cards: [] },
    { ref_mrbl: '900.01.00002X', descricao: 'CAMISA TESTE', cliente: 'MARCA B', valor_peca: null, foto_frente: '', tecidos: ['TRICOLINE'], materiais: [], cards: [] },
  ],
};
const espera = () => new Promise((r) => setTimeout(r, 0));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const apiFalsa = (resp) => { const chamadas = []; return { chamadas, chamar: (acao, d) => { chamadas.push(acao); return resp(acao, d); } }; };

describe('Showroom: acesso', () => {
  it('o perfil Diretoria vê o Showroom', () => {
    const A = acessoPadrao(['Cris'], []);
    A.usuarios.Cris = { perfil: 'dir', mods: null };
    expect(telasDe(A, 'Cris')).toContain('dirh');
    expect(SHOW_TELAS).toEqual(['dirh']);
    expect(SHOW_TITULO.dirh).toBe('Showroom');
  });
});

describe('Showroom: tela', () => {
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; });

  it('carrega pelo servidor, sem senha, filtra e abre a ficha', async () => {
    const api = apiFalsa(() => Promise.resolve(CAT));
    const S = criarShowroom({ view: { tela: 'dirh' }, esc, api });
    S.render(document.getElementById('app'));
    await espera(); await espera();
    expect(api.chamadas).toEqual(['showroom.carregar']);
    expect(document.getElementById('hubSenha')).toBeNull();
    expect(document.getElementById('hubCont').textContent).toBe('1 de 2 peças'); // só com foto, ligado por padrão
    document.getElementById('hubFoto').click();
    expect(document.getElementById('hubCont').textContent).toBe('2 de 2 peças');
    document.querySelector('#hubGrade .peca-botao').click();
    expect(document.getElementById('hubPainel').hidden).toBe(false);
    expect(document.getElementById('hubPainel').textContent).toContain('CALÇA TESTE');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.getElementById('hubPainel').hidden).toBe(true);
    document.querySelector('[data-hubf="atualizar"]').click();
    await espera(); await espera();
    expect(api.chamadas).toHaveLength(2);
  });

  it('sem permissão ou sem conexão mostra o erro e deixa tentar de novo', async () => {
    let n = 0;
    const api = apiFalsa(() => (++n === 1 ? Promise.reject(Object.assign(new Error('Só quem tem acesso à Diretoria vê o Showroom.'), { codigo: 'sem_permissao' })) : Promise.resolve(CAT)));
    const S = criarShowroom({ view: { tela: 'dirh' }, esc, api });
    S.render(document.getElementById('app'));
    await espera(); await espera();
    expect(document.getElementById('hubAviso').textContent).toContain('acesso à Diretoria');
    document.querySelector('[data-hubtentar]').click();
    await espera(); await espera();
    expect(document.getElementById('hubAviso').hidden).toBe(true);
    expect(document.getElementById('hubCont').textContent).toBe('1 de 2 peças');
  });
});

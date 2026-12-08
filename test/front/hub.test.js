import { describe, it, expect, beforeEach } from 'vitest';
import { criarHub, buscarCatalogo, HUB_TELAS } from '../../src/app/hub.js';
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
const resp = (status, corpo) => Promise.resolve({ status, ok: status >= 200 && status < 300, json: () => Promise.resolve(corpo) });
const espera = () => new Promise((r) => setTimeout(r, 0));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

describe('HUB de peças: acesso', () => {
  it('o perfil Diretoria vê o HUB', () => {
    const A = acessoPadrao(['Cris'], []);
    A.usuarios.Cris = { perfil: 'dir', mods: null };
    expect(telasDe(A, 'Cris')).toContain('dirh');
    expect(HUB_TELAS).toEqual(['dirh']);
  });
});

describe('HUB de peças: catálogo', () => {
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; });

  it('manda a senha no cabeçalho e separa senha errada de falta de rede', async () => {
    let cab = null;
    await buscarCatalogo('abc', (url, o) => { cab = o.headers; return resp(200, CAT); });
    expect(cab['X-Hub-Senha']).toBe('abc');
    await expect(buscarCatalogo('x', () => resp(403, {}))).rejects.toMatchObject({ tipo: 'senha' });
    await expect(buscarCatalogo('x', () => Promise.reject(new Error('cors')))).rejects.toMatchObject({ tipo: 'rede' });
    await expect(buscarCatalogo('x', () => resp(500, {}))).rejects.toMatchObject({ tipo: 'servidor' });
  });

  it('sem senha guardada pede a senha; com a senha carrega, filtra e abre a ficha', async () => {
    const view = { tela: 'dirh' };
    const app = document.getElementById('app');
    const H = criarHub({ view, esc, fetcher: () => resp(200, CAT) });
    H.render(app);
    expect(document.getElementById('hubSenha')).not.toBeNull();
    document.getElementById('hubSenha').value = 'abc';
    document.querySelector('.hubsenha').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await espera(); await espera();
    expect(localStorage.getItem('hubPecasSenha')).toBe('abc');
    expect(document.getElementById('hubCont').textContent).toBe('1 de 2 peças'); // só com foto, ligado por padrão
    document.getElementById('hubFoto').click();
    expect(document.getElementById('hubCont').textContent).toBe('2 de 2 peças');
    document.querySelector('#hubGrade .peca-botao').click();
    expect(document.getElementById('hubPainel').hidden).toBe(false);
    expect(document.getElementById('hubPainel').textContent).toContain('CALÇA TESTE');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.getElementById('hubPainel').hidden).toBe(true);
  });

  it('senha errada apaga a senha guardada e pede de novo', async () => {
    localStorage.setItem('hubPecasSenha', 'velha');
    const H = criarHub({ view: { tela: 'dirh' }, esc, fetcher: () => resp(403, {}) });
    H.render(document.getElementById('app'));
    await espera(); await espera();
    expect(localStorage.getItem('hubPecasSenha')).toBeNull();
    expect(document.getElementById('hubAviso').textContent).toContain('Senha incorreta');
    expect(document.getElementById('hubSenha')).not.toBeNull();
  });
});

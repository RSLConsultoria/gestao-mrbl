import { describe, it, expect, beforeEach } from 'vitest';
import { criarShowroom, SHOW_TELAS, SHOW_TITULO, SHOW_MODAL } from '../../src/app/showroom.js';
import { telasDe, acessoPadrao } from '../../src/app/acessos.js';

// Catálogo fictício (repositório público: nenhum dado real).
const CAT = {
  atualizado_em: '2026-12-08T10:00:00.000Z',
  pecas: [
    { ref_mrbl: '900.01.00003X', descricao: 'SAIA TESTE', cliente: 'MARCA A', valor_peca: 450, foto_frente: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', tecidos: ['CREPE'], materiais: [], cards: [] },
    { ref_mrbl: '900.01.00001X', descricao: 'CALÇA TESTE', cliente: 'MARCA A', valor_peca: 100, valor_mo: 90, valor_aviamentos: 10, produto: '02 - CALÇA', foto_frente: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', tecidos: ['LINHO'],
      materiais: [{ produto: 'TRAVETE', campos: [{ nome: 'Quantidade - Aviamento', valor: '12' }] }], cards: [{ funil: 'Produção', etapa: 'Corte', link: 'https://app10.ploomes.com/deal/1' }] },
    { ref_mrbl: '900.01.00002X', descricao: 'CAMISA TESTE', cliente: 'MARCA B', valor_peca: null, foto_frente: '', tecidos: ['TRICOLINE'], materiais: [], cards: [] },
  ],
};
const espera = () => new Promise((r) => setTimeout(r, 0));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const apiFalsa = (resp) => { const chamadas = []; return { chamadas, chamar: (acao, d) => { chamadas.push(acao); return resp(acao, d); } }; };

function montar(api) {
  const view = { tela: 'dirh', modal: null };
  const app = document.getElementById('app'), host = document.getElementById('modalHost');
  let S;
  const render = () => { S.render(app); host.innerHTML = view.modal === SHOW_MODAL ? S.modal() : ''; };
  S = criarShowroom({ view, esc, api, render });
  render();
  return { S, view, render };
}
const txt = (id) => document.getElementById(id).textContent;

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
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div><div id="modalHost"></div>'; });

  it('carrega pelo servidor, sem senha; foto, filtros da lista e ordem', async () => {
    const api = apiFalsa(() => Promise.resolve(CAT));
    const { S } = montar(api);
    await espera(); await espera();
    expect(api.chamadas).toEqual(['showroom.carregar']);
    expect(txt('shTit')).toBe('Peças · 2'); // só com foto, ligado por padrão
    document.querySelector('[data-shfoto="todas"]').click();
    expect(txt('shTit')).toBe('Peças · 3');
    // filtro de lista (o mesmo componente da Diretoria): opções com contagem e texto do botão
    const d = S.msfDef('show:cliente');
    expect(d.opts()).toEqual([['MARCA A', 'MARCA A (2)'], ['MARCA B', 'MARCA B (1)']]);
    d.set(['MARCA A']); S.render(document.getElementById('app'));
    expect(txt('shTit')).toBe('Peças · 2');
    expect(document.getElementById('shf-cliente').textContent).toContain('MARCA A');
    // faixa de valor e "Tem na peça"
    S.msfDef('show:valor').set(['ate100', '100a200']); S.render(document.getElementById('app'));
    expect(txt('shTit')).toBe('Peças · 1');
    S.msfDef('show:valor').set([]); S.msfDef('show:detalhes').set(['travete']); S.render(document.getElementById('app'));
    expect(document.getElementById('shQtd').hidden).toBe(false);
    expect([...document.querySelectorAll('.shref')].map((x) => x.textContent)).toEqual(['900.01.00001X']);
    // ordem por maior valor
    S.msfDef('show:detalhes').set([]); d.set([]); S.render(document.getElementById('app'));
    document.querySelector('[data-shordem="maior"]').click();
    expect([...document.querySelectorAll('.shref')].map((x) => x.textContent)).toEqual(['900.01.00003X', '900.01.00001X', '900.01.00002X']);
    // atualizar busca de novo no servidor
    document.querySelector('[data-sha="carregar"]').click();
    await espera(); await espera();
    expect(api.chamadas).toHaveLength(2);
  });

  it('abre a ficha no modal do sistema, com abas', async () => {
    const { view } = montar(apiFalsa(() => Promise.resolve(CAT)));
    await espera(); await espera();
    document.querySelector('[data-shref="900.01.00001X"]').click();
    expect(view.modal).toBe(SHOW_MODAL);
    const m = document.querySelector('#modalHost .shm');
    expect(m.querySelector('#shmt').textContent).toBe('CALÇA TESTE');
    expect(m.querySelector('.cpsobre').textContent).toBe('Showroom · MARCA A · 900.01.00001X');
    expect(m.querySelector('.shvals').textContent).toContain('R$ 100,00');
    expect(m.querySelector('[data-shaba="tem"]').getAttribute('aria-selected')).toBe('true');
    expect(m.querySelector('.shtem').textContent).toContain('Travete');
    m.querySelector('[data-shaba="plo"]').click();
    expect(document.querySelector('#modalHost .shplo a').getAttribute('href')).toBe('https://app10.ploomes.com/deal/1');
  });

  it('sem permissão mostra o erro e deixa tentar de novo', async () => {
    let n = 0;
    const api = apiFalsa(() => (++n === 1 ? Promise.reject(Object.assign(new Error('Só quem tem acesso à Diretoria vê o Showroom.'), { codigo: 'sem_permissao' })) : Promise.resolve(CAT)));
    montar(api);
    await espera(); await espera();
    expect(txt('shAviso')).toContain('acesso à Diretoria');
    document.querySelector('#shAviso [data-sha="carregar"]').click();
    await espera(); await espera();
    expect(document.getElementById('shAviso').hidden).toBe(true);
    expect(txt('shTit')).toBe('Peças · 2');
  });
});

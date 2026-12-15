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

function montar(api, extra) {
  const view = { tela: 'dirh', modal: null };
  const app = document.getElementById('app'), host = document.getElementById('modalHost');
  let S;
  const render = () => { S.render(app); host.innerHTML = view.modal === SHOW_MODAL ? S.modal() : ''; };
  S = criarShowroom({ view, esc, api, render, ...(extra || {}) });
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
    expect(api.chamadas).toEqual(['showroom.carregar', 'showroom.conferir']);   // depois de mostrar, confere os cards no Ploomes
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
    expect(api.chamadas.filter((c) => c === 'showroom.carregar')).toHaveLength(2);   // a conferência no Ploomes é uma vez só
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
    expect(m.querySelector('[data-shaba="tem"]')).toBeNull();          // saíram "Tem na peça" e "Ficha técnica"
    expect(m.querySelector('[data-shaba="ficha"]')).toBeNull();
    expect(m.querySelector('[data-shficha="abrir"]')).toBeNull();      // card sem id: não há de onde gerar a ficha
    m.querySelector('[data-shaba="plo"]').click();
    expect(document.querySelector('#modalHost .shplo a').getAttribute('href')).toBe('https://app10.ploomes.com/deal/1');
  });

  it('Gerar ficha lê a proposta no Ploomes pelo card da Produção e mostra a ficha do PCP', async () => {
    const cat = JSON.parse(JSON.stringify(CAT));
    cat.pecas[1].cards = [{ id: 30, funil: 'Desenvolvimento de Produto', link: 'x' }, { id: 20, funil: 'Produção', link: 'y' }, { id: 10, funil: 'Produção', link: 'z' }];
    let pedido = null, resolver;
    const api = apiFalsa((acao, d) => {
      if (acao === 'showroom.carregar') return Promise.resolve(cat);
      if (acao === 'showroom.anexos') return Promise.resolve({ fotos: [] });
      pedido = { acao, d }; return new Promise((r) => { resolver = r; });
    });
    const docs = [];
    const { view, render } = montar(api, { fichaDoc: (D, t) => { docs.push(t); return '<html>ficha ' + D.proposta.numero + '</html>'; } });
    await espera(); await espera();
    document.querySelector('[data-shref="900.01.00001X"]').click();
    document.querySelector('[data-shficha="abrir"]').click();
    expect(JSON.stringify(pedido)).toBe(JSON.stringify({ acao: 'showroom.ficha', d: { card: '20' } }));
    expect(document.querySelector('#modalHost .shm').textContent).toContain('Lendo a proposta no Ploomes');
    resolver({ proposta: { id: 5, numero: 77, card: 9 } });
    await espera(); await espera();
    expect(docs).toEqual(['Ficha 900.01.00001X CALÇA TESTE']);
    expect(document.querySelector('#modalHost #shFichaIf')).not.toBeNull();
    expect(document.querySelector('#modalHost [data-shficha="pdf"]').textContent).toBe('Baixar PDF');
    document.querySelector('[data-shficha="voltar"]').click();
    expect(document.querySelector('#modalHost .shvals')).not.toBeNull();
  });

  it('a peça cujo card não existe mais no Ploomes some da tela depois da conferência', async () => {
    const api = apiFalsa((acao) => Promise.resolve(acao === 'showroom.conferir' ? { removidas: ['900.01.00002X'] } : CAT));
    montar(api);
    await espera(); await espera(); await espera();
    expect(document.querySelector('[data-shref="900.01.00002X"]')).toBeNull();
    expect(document.querySelector('[data-shref="900.01.00001X"]')).not.toBeNull();
  });

  it('aba Produção: OS do PCP com quem produziu, e OS só do Ploomes sem produzido por', async () => {
    const cat = JSON.parse(JSON.stringify(CAT));
    cat.pecas[1].cards = [{ id: 20, funil: 'Produção', etapa: '19. Faturados', link: 'https://app10.ploomes.com/deal/20' }, { id: 21, funil: 'Produção', etapa: '17. Costura', link: 'https://app10.ploomes.com/deal/21' }];
    const api = apiFalsa((acao) => Promise.resolve(acao === 'showroom.carregar' ? cat : acao === 'showroom.anexos' ? { fotos: [] } : {}));
    const ped = [{ os: '76948', qtd: 300, oficina: 'ANA', saida: '2026-11-19', acordada: '2026-12-01', entrega: '', deal: '20' }, { os: '76948', qtd: 120, oficina: 'BRAGANÇA', saida: '2026-11-20', acordada: '', entrega: '2026-12-04', deal: '20' }];
    const pedidos = [];
    montar(api, { pedidosDaRef: (ref) => { pedidos.push(ref); return ped; } });
    await espera(); await espera();
    document.querySelector('[data-shref="900.01.00001X"]').click();
    await espera();
    const tabs = [...document.querySelectorAll('#modalHost [data-shaba]')].map((b) => b.dataset.shaba);
    expect(tabs).toEqual(['fotos', 'prod', 'plo']);   // sem parecidas neste catálogo pequeno: a aba some
    document.querySelector('#modalHost [data-shaba="prod"]').click();
    const linhas = [...document.querySelectorAll('#modalHost .shprod tbody tr')].map((tr) => [...tr.cells].slice(0, 6).map((c) => c.textContent));
    expect(linhas).toEqual([
      ['76948', '300', 'ANA', '19/11/2026', '01/12/2026', '—'],
      ['76948', '120', 'BRAGANÇA', '20/11/2026', '—', '04/12/2026'],
      ['—', '—', '—', '—', '—', '17. Costura'],
    ]);
    expect(pedidos[0]).toBe('900.01.00001X');
    expect(document.querySelector('#modalHost .shtopo [data-shficha="abrir"]')).not.toBeNull();   // Gerar ficha lá em cima
    expect(document.querySelector('#modalHost .cpinfo').textContent).not.toContain('Tecido');
  });

  it('a ficha mostra as outras fotos anexadas aos cards no Ploomes, sem repetir a frente', async () => {
    const cat = JSON.parse(JSON.stringify(CAT));
    const p = cat.pecas[1];
    p.foto_frente = 'https://exemplo.test/f1?sig=a';
    p.cards = [{ id: 11, funil: 'Produção', etapa: 'Corte', link: 'https://app10.ploomes.com/deal/11' }, { id: 22, funil: 'PCP', link: 'https://app10.ploomes.com/deal/22' }];
    let resolver;
    const api = apiFalsa((acao, d) => {
      if (acao === 'showroom.carregar') return Promise.resolve(cat);
      expect(d).toEqual({ cards: [11, 22] });
      return new Promise((r) => { resolver = r; });
    });
    const { view, render } = montar(api);
    await espera(); await espera();
    document.querySelector('[data-shref="900.01.00001X"]').click();
    expect(api.chamadas).toEqual(['showroom.carregar', 'showroom.conferir', 'showroom.anexos']);
    expect(document.querySelector('#modalHost .shanx').textContent).toContain('Buscando os anexos');
    resolver({ fotos: [{ id: 1, card: 11, nome: 'frente.jpeg', url: 'https://exemplo.test/f1?sig=b' }, { id: 2, card: 22, nome: 'lado.jpeg', url: 'https://exemplo.test/f2' }, { id: 3, card: 22, nome: 'detalhe.jpeg', url: 'https://exemplo.test/f3' }] });
    await espera(); await espera();
    const g = document.querySelector('#modalHost .shanx');
    expect(document.querySelector('#modalHost [data-shaba="fotos"]').textContent).toBe('Fotos da peça 2');   // primeira aba
    expect([...g.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['https://exemplo.test/f2', 'https://exemplo.test/f3']);
    view.modal = null; render();   // fecha e abre de novo: não lê o Ploomes outra vez
    document.querySelector('[data-shref="900.01.00001X"]').click();
    expect(document.querySelectorAll('#modalHost .shanx a')).toHaveLength(2);
    expect(api.chamadas.filter((c) => c === 'showroom.anexos')).toHaveLength(1);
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

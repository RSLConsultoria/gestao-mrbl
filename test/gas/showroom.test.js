import { describe, it, expect } from 'vitest';
import { carregarServidor, chamar } from './carregar.js';

// Dados fictícios (repositório público).
function logado() {
  const g = carregarServidor();
  for (const [n, c] of [['Lucca', 'L1'], ['Viviane', 'V1'], ['Cris', 'C1']]) g.Db.inserir('Usuarios', { nome: n, convite: c, ativo: true });
  const tok = {};
  for (const [n, c] of [['Lucca', 'L1'], ['Viviane', 'V1'], ['Cris', 'C1']]) tok[n] = chamar(g, 'auth.criarSenha', { nome: n, convite: c, senha: 'senha123' }).dados.token;
  return { g, tok };
}
const acesso = { perfis: [{ id: 'adm', nome: 'Administrador', mods: ['dir', 'fin', 'cfg'] }, { id: 'fin', nome: 'Financeiro', mods: ['fin'] }, { id: 'dir', nome: 'Diretoria', mods: ['dir'] }],
  usuarios: { Lucca: { perfil: 'adm', mods: null }, Viviane: { perfil: 'fin', mods: null }, Cris: { perfil: 'dir', mods: null } } };

// A aba como o n8n grava: colunas pelo nome, valores USER_ENTERED.
function abaShowroom(g) {
  const sh = g.SpreadsheetApp.getActive().insertSheet('Showroom');
  sh.appendRow(['ref_mrbl', 'descricao', 'cliente', 'valor_peca', 'tecidos', 'materiais_json', 'cards_json', 'atualizado_em', 'ref_colecao_ano', 'valor_mo', 'valor_aviamentos']);
  sh.appendRow(['226.01.00001X', 'CALÇA TESTE', 'MARCA A', 189.9, 'LINHO; VISCOSE', '[{"produto":"TRAVETE","campos":[]}]', '[{"id":1,"link":"https://app10.ploomes.com/deal/1"}]', '2026-12-08T10:00:00.000Z', 226, '', 0]);
  sh.appendRow(['227.01.00002X', 'CAMISA TESTE', 'MARCA B', '', '', 'quebrado', '', new Date('2026-12-08T11:00:00.000Z'), 227, '1.234,50', '']);
  sh.appendRow(['', 'LINHA VAZIA', '', '', '', '', '', '', '', '', '']);
}

describe('Showroom: catálogo pelo servidor', () => {
  it('monta o catálogo da aba Showroom: listas, números, JSON e mais nova primeiro', () => {
    const { g, tok } = logado();
    abaShowroom(g);
    const r = chamar(g, 'showroom.carregar', {}, tok.Lucca);
    expect(r.ok).toBe(true);
    const c = r.dados;
    expect(c.total).toBe(2);
    expect(c.pecas.map((p) => p.ref_mrbl)).toEqual(['227.01.00002X', '226.01.00001X']);
    const [b, a] = c.pecas;
    expect(a).toMatchObject({ descricao: 'CALÇA TESTE', valor_peca: 189.9, valor_mo: null, valor_aviamentos: 0, tecidos: ['LINHO', 'VISCOSE'], ref_colecao_ano: '226' });
    expect(a.materiais).toEqual([{ produto: 'TRAVETE', campos: [] }]);
    expect(a.cards[0].link).toContain('/deal/1');
    expect(b).toMatchObject({ valor_peca: null, valor_mo: 1234.5, tecidos: [], materiais: [], cards: [], atualizado_em: '2026-12-08T11:00:00.000Z' });
    expect(c.atualizado_em).toBe('2026-12-08T11:00:00.000Z');
  });

  it('só quem tem Diretoria (ou é administrador) recebe; sem a aba, catálogo vazio', () => {
    const { g, tok } = logado();
    g.Db.inserir('Config', { chave: 'acesso', valor: JSON.stringify(acesso) });
    expect(chamar(g, 'showroom.carregar', {}, tok.Cris).dados).toEqual({ atualizado_em: '', total: 0, pecas: [] });
    abaShowroom(g);
    expect(chamar(g, 'showroom.carregar', {}, tok.Cris).dados.total).toBe(2);
    const v = chamar(g, 'showroom.carregar', {}, tok.Viviane);
    expect(v.ok).toBe(false);
    expect(v.codigo).toBe('sem_permissao');
  });

  it('o catálogo não entra no dados.carregar', () => {
    const { g, tok } = logado();
    abaShowroom(g);
    const d = chamar(g, 'dados.carregar', {}, tok.Lucca).dados;
    expect(JSON.stringify(d)).not.toContain('CALÇA TESTE');
  });
});

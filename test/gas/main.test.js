import { describe, it, expect } from 'vitest';
import { carregarServidor, chamar } from './carregar.js';

function logado() {
  const g = carregarServidor();
  g.Db.inserir('Usuarios', { nome: 'Viviane', convite: 'V1', ativo: true });
  g.Db.inserir('Usuarios', { nome: 'Cris', convite: 'C1', ativo: true });
  const viv = chamar(g, 'auth.criarSenha', { nome: 'Viviane', convite: 'V1', senha: 'senha123' }).dados.token;
  const cris = chamar(g, 'auth.criarSenha', { nome: 'Cris', convite: 'C1', senha: 'senha123' }).dados.token;
  return { g, viv, cris };
}

describe('roteador e escrita', () => {
  it('ação desconhecida responde erro claro', () => {
    const { g } = logado();
    expect(chamar(g, 'nao.existe')).toMatchObject({ ok: false, codigo: 'acao_desconhecida' });
  });
  it('escrita registra log com o usuário da sessão', () => {
    const { g, viv } = logado();
    const r = chamar(g, 'config.definir', { chave: 'prazoOficinas', valor: 20 }, viv);
    expect(r.ok).toBe(true);
    expect(g.Db.pegar('Config', 'prazoOficinas').valor).toBe(20);
    const ult = g.Db.todos('Logs').at(-1);
    expect([ult.por, ult.tela, ult.txt]).toEqual(['Viviane', 'cfg', 'Configuração prazoOficinas alterada para 20']);
  });
  it('desfazer volta o valor e só vale para quem fez', () => {
    const { g, viv, cris } = logado();
    const { desfazer } = chamar(g, 'config.definir', { chave: 'prazoOficinas', valor: 20 }, viv).dados;
    expect(chamar(g, 'acao.desfazer', { id: desfazer }, cris).codigo).toBe('desfazer_outro');
    expect(chamar(g, 'acao.desfazer', { id: desfazer }, viv).ok).toBe(true);
    expect(g.Db.pegar('Config', 'prazoOficinas').valor).toBe(15);
    expect(chamar(g, 'acao.desfazer', { id: desfazer }, viv).codigo).toBe('desfazer_expirado');
  });
  it('erro no meio da escrita não deixa nada pela metade', () => {
    const { g, viv } = logado();
    g.acao_('teste.quebra', (d, s) => g.mutar_(s, 'cfg', () => {
      g.Db.inserir('Fornecedores', { id: 'f9', nome: 'X', cat: 'Y', sub: '' });
      throw new Error('falhou');
    }));
    expect(chamar(g, 'teste.quebra', {}, viv)).toMatchObject({ ok: false, erro: 'Erro no servidor: falhou' });
    expect(g.Db.todos('Fornecedores')).toEqual([]);
  });
  it('logs: 15 por página, mais recentes primeiro, com filtro', () => {
    const { g, viv } = logado();
    for (let i = 0; i < 20; i++) g.Logs.registrar(i % 2 ? 'Cris' : 'Viviane', 'pagar', 'Ação ' + i);
    const p0 = chamar(g, 'logs.listar', { pagina: 0 }, viv).dados;
    expect(p0.itens).toHaveLength(15);
    expect(p0.itens[0].txt).toBe('Ação 19');
    expect(p0.paginas).toBe(2);
    const cris = chamar(g, 'logs.listar', { usuario: 'Cris', busca: 'ação 1' }, viv).dados;
    expect(cris.itens.every((x) => x.por === 'Cris')).toBe(true);
    expect(cris.itens.map((x) => x.txt)).toEqual(['Ação 19', 'Ação 17', 'Ação 15', 'Ação 13', 'Ação 11', 'Ação 1']);
  });
});

// Atualização automática (15/12/2026): a versão soma a cada gravação e separa as gravações desta aba (cid) das outras
describe('versão dos dados', () => {
  const chamarCid = (g, acao, dados, token, cid) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify({ acao, dados, token, cid }) } }).getContent());
  it('gravação soma a versão e diz quem foi; a própria aba não conta como mudança', () => {
    const { g, viv, cris } = logado();
    const v0 = chamar(g, 'dados.carregar', {}, viv).dados.versao;
    const r = chamarCid(g, 'config.definir', { chave: 'prazoOficinas', valor: 20 }, viv, 'abaViv');
    expect(r.v).toBe(v0 + 1);
    expect(chamarCid(g, 'dados.versao', { desde: v0, cid: 'abaViv' }, viv).dados).toMatchObject({ n: v0 + 1, outros: 0 });
    expect(chamarCid(g, 'dados.versao', { desde: v0, cid: 'abaCris' }, cris).dados).toMatchObject({ n: v0 + 1, outros: 1, quem: ['Viviane'] });
  });
  it('leitura não soma a versão', () => {
    const { g, viv } = logado();
    const v0 = chamar(g, 'dados.carregar', {}, viv).dados.versao;
    chamar(g, 'dados.carregar', {}, viv); chamar(g, 'logs.listar', {}, viv);
    expect(chamar(g, 'dados.versao', { desde: v0, cid: 'x' }, viv).dados).toMatchObject({ n: v0, outros: 0 });
  });
  it('quem ficou muito tempo sem perguntar recarrega (histórico guardado é limitado)', () => {
    const { g, viv } = logado();
    for (let i = 0; i < 70; i++) chamarCid(g, 'config.definir', { chave: 'prazoOficinas', valor: 10 + (i % 5) }, viv, 'abaViv');
    expect(chamarCid(g, 'dados.versao', { desde: 0, cid: 'abaViv' }, viv).dados.outros).toBe(1);
  });
});

// Carregamento por partes (15/12/2026)
describe('carregar por partes', () => {
  const chamarCid = (g, acao, dados, token, cid) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify({ acao, dados, token, cid }) } }).getContent());
  it('sem partes lê só a base; com a parte, lê as abas dela; sem a lista, lê tudo', () => {
    const { g, viv } = logado();
    g.Db.inserir('Contas', { id: 'c1', data: '2026-12-01', forn: 'X', valor: 10 });
    g.Db.inserir('Fornecedores', { id: 'f1', nome: 'ENERGISA', cat: 'U', sub: '' });
    const base = chamar(g, 'dados.carregar', { partes: [] }, viv).dados;
    expect(base.contas).toBeUndefined();
    expect(base.fornecedores.length).toBe(1);
    expect(base.usuarios.length).toBeGreaterThan(0);
    expect(base.logs).toBeUndefined();
    expect(base.partes).toEqual([]);
    const fin = chamar(g, 'dados.carregar', { partes: ['fin'] }, viv).dados;
    expect(fin.contas.map((c) => c.id)).toEqual(['c1']);
    expect(fin.partes).toEqual(['fin']);
    const tudo = chamar(g, 'dados.carregar', {}, viv).dados;
    expect(tudo.contas.length).toBe(1);
    expect(Array.isArray(tudo.logs)).toBe(true);
  });
  it('parte sem permissão não vem (RH)', () => {
    const { g, viv } = logado();
    const d = chamar(g, 'dados.carregar', { partes: ['rh', 'fin'] }, viv).dados;
    expect(d.colaboradores).toBeUndefined();
    expect(d.partes).toEqual(['fin']);
  });
  it('a gravação marca só a parte que mudou; dados.versao diz quais partes outra aba mexeu', () => {
    const { g, viv, cris } = logado();
    const v0 = chamar(g, 'dados.carregar', { partes: [] }, viv).dados.versao;
    chamarCid(g, 'sync.aplicar', { tela: 'pagar', msg: 'x', mud: { Contas: { up: [{ id: 'c9', data: '2026-12-02', forn: 'Y', valor: 1 }], del: [] } } }, viv, 'abaViv');
    const r = chamarCid(g, 'dados.versao', { desde: v0, cid: 'abaCris' }, cris).dados;
    expect(r.partes.sort()).toEqual(['fin', 'logs']);
    expect(r.pn.fin).toBe(r.n);
    expect(r.pn.pcp).toBeUndefined();
    chamarCid(g, 'config.definir', { chave: 'prazoOficinas', valor: 18 }, viv, 'abaViv');
    expect(chamarCid(g, 'dados.versao', { desde: r.n, cid: 'abaCris' }, cris).dados.partes.sort()).toEqual(['base', 'logs']);
  });
});
describe('trava de exclusão em massa', () => {
  it('recusa apagar mais de 20 registros e 20% da aba de uma vez; deixa apagar poucos', () => {
    const { g, viv } = logado();
    for (let i = 0; i < 40; i++) g.Db.inserir('Contas', { id: 'c' + i, data: '2026-12-01', forn: 'X', valor: 1 });
    const muitos = chamar(g, 'sync.aplicar', { tela: 'pagar', msg: 'x', mud: { Contas: { up: [], del: Array.from({ length: 30 }, (_, i) => 'c' + i) } } }, viv);
    expect(muitos).toMatchObject({ ok: false, codigo: 'apagar_muito' });
    expect(g.Db.todos('Contas').length).toBe(40);
    const poucos = chamar(g, 'sync.aplicar', { tela: 'pagar', msg: 'x', mud: { Contas: { up: [], del: ['c1', 'c2'] } } }, viv);
    expect(poucos.ok).toBe(true);
    expect(g.Db.todos('Contas').length).toBe(38);
  });
});

import { describe, it, expect } from 'vitest';
import { carregarServidor, chamar } from './carregar.js';

// Dados fictícios (repositório público).
function logado() {
  const g = carregarServidor();
  for (const [n, c] of [['Lucca', 'L1'], ['Viviane', 'V1'], ['Fa', 'F1']]) g.Db.inserir('Usuarios', { nome: n, convite: c, ativo: true });
  const tok = {};
  for (const [n, c] of [['Lucca', 'L1'], ['Viviane', 'V1'], ['Fa', 'F1']]) tok[n] = chamar(g, 'auth.criarSenha', { nome: n, convite: c, senha: 'senha123' }).dados.token;
  const acesso = { perfis: [{ id: 'adm', nome: 'Administrador', mods: ['dir', 'fin', 'pcpsp', 'cmp', 'rh', 'cfg'] }, { id: 'fin', nome: 'Financeiro', mods: ['fin'] }, { id: 'cmp', nome: 'Compras', mods: ['cmp'] }],
    usuarios: { Lucca: { perfil: 'adm', mods: null }, Viviane: { perfil: 'fin', mods: null }, Fa: { perfil: 'cmp', mods: null } } };
  g.Db.inserir('Config', { chave: 'acesso', valor: JSON.stringify(acesso) });
  return { g, tok };
}
// planilha do almoxarifado (a que o n8n alimenta), com o cabeçalho real e linhas inventadas
function origem(g) {
  const o = g.SpreadsheetApp.create('Almox teste');
  g.props.set('CMP_ORIGEM_ID', o.id);
  const fal = o.insertSheet('FALTANTES');
  const cab = ['id', 'os', 'ciclo', 'referencia', 'descricao_peca', 'cliente', 'secao', 'cod_item', 'descricao_item', 'cor', 'nome_cor', 'tamanho', 'unidade', 'qtd_necessaria', 'qtd_separada', 'qtd_falta', 'status', 'data_separacao', 'data_atualizacao', 'data_resolucao', 'obs_almoxarifado', 'deal_id', 'link_negocio', 'sincronizado_em', 'responsavel', 'previsao', 'status_pcp', 'observacao_pcp', 'qtd_necessaria_g', 'qtd_separada_g', 'qtd_falta_g'];
  const L = (id, os, st, falta, extra = {}) => cab.map((c) => ({ id, os, ciclo: 'PEDIDO', referencia: 'REF.1', descricao_peca: 'PEÇA TESTE', cliente: 'CLIENTE X', secao: 'COSTURA', descricao_item: 'ZIPER TESTE', cor: '181', nome_cor: 'ocre', unidade: 'UN', qtd_necessaria: 10, qtd_falta: falta, status: st, data_separacao: '2026-12-01 10:05', deal_id: '9001', ...extra }[c] ?? ''));
  fal.rows = [cab, L('a|1', '0123', 'ABERTO', 4), L('a|2', '0123', 'PARCIAL', '2,5', { secao: 'ACABAMENTO', unidade: 'cones', qtd_falta_g: 125 }), L('a|3', '0124', 'RESOLVIDO', 0), L('a|4', '0125', 'ABERTO', 0)];
  const cx = o.insertSheet('CAIXAS GANHAS');
  cx.rows = [['data_ganho', 'os', 'caixa', 'saiu_com_falta'], ['2026-12-02 14:00', '0123', 'Caixa de costura', 'SIM'], ['2026-12-03 09:00', '0124', 'Caixa de acabamento', 'NÃO']];
  const ped = o.insertSheet('PEDIDOS');
  ped.rows = [['id', 'etapa', 'origem', 'quem', 'local', 'previsao', 'responsavel', 'criado_em', 'criado_por', 'baixado_em', 'atualizado_em', 'pai', 'concluido_em'],
    ['PED-0000', '', '', 'linha semente', '', '', '', '', 'sistema', '', '', '', ''],
    ['PED-0003', 'aguardando', 'FORNECEDOR', '', 'Bragança', '20/12/2026', 'Gi', '2026-11-10 09:00', 'Gi', '', '', '', '']];
  const its = o.insertSheet('PEDIDOS_ITENS');
  its.rows = [['id', 'pedido_id', 'item_id', 'deal_id', 'os', 'nome', 'un', 'qtd', 'fornecedor', 'previsao'], ['PED-0003|a|1', 'PED-0003', 'a|1', '9001', '0123', 'ZIPER TESTE', 'UN', 4, 'FORNECEDOR TESTE', '']];
  return o;
}

describe('Compras', () => {
  it('só quem tem o módulo Compras recebe as faltas da planilha do almoxarifado e grava nas abas Cmp*', () => {
    const { g, tok } = logado();
    origem(g);
    const d = chamar(g, 'dados.carregar', {}, tok.Fa).dados;
    expect(d.cmp).toBe(true);
    expect(d.cmpFaltasBase.map((f) => f.id)).toEqual(['a|1', 'a|2']);
    expect(d.cmpFaltasBase[0]).toMatchObject({ os: '0123', sec: 'COSTURA', item: 'ZIPER TESTE', cor: 'ocre', corCod: '181', falta: 4, lanc: '2026-12-01T10:05' });
    expect(d.cmpFaltasBase[1]).toMatchObject({ sec: 'ACABAMENTO', un: 'cones', falta: 2.5, faltaG: 125 });
    expect(d.cmpCaixasBase).toEqual({ '0123|COSTURA': { saiuEm: '2026-12-02T14:00' } });
    let r = chamar(g, 'sync.aplicar', { tela: 'cpf', msg: 'Pedido', mud: { CmpPedidos: { up: [{ id: 'PED-0001', etapa: 'aprovacao', solA: 'FORNECEDOR', verup: '0987', itens: [{ fid: 'a|1', qtd: 4 }], log: [] }] }, Config: { cmpCfg: { resps: ['Fa'] } } } }, tok.Fa);
    expect(r.ok).toBe(true);
    const d2 = chamar(g, 'dados.carregar', {}, tok.Fa).dados;
    expect(d2.cmpPed[0]).toMatchObject({ id: 'PED-0001', etapa: 'aprovacao', verup: '0987', itens: [{ fid: 'a|1', qtd: 4 }] });
    expect(d2.cmpPed[0].gravadoEm).toBeUndefined();
    expect(d2.config.cmpCfg).toEqual({ resps: ['Fa'] });
    const v = chamar(g, 'dados.carregar', {}, tok.Viviane).dados;
    expect(v.cmp).toBe(false);
    expect(v.cmpPed).toBeUndefined();
    expect(v.cmpFaltasBase).toBeUndefined();
    expect(v.config.cmpCfg).toBeUndefined();
    r = chamar(g, 'sync.aplicar', { tela: 'cpf', msg: 'x', mud: { CmpPedidos: { del: ['PED-0001'] } } }, tok.Fa);
    expect(r.ok).toBe(false);
    expect(chamar(g, 'sync.aplicar', { tela: 'cpf', msg: 'x', mud: { CmpPedidos: { del: ['PED-0001'] } } }, tok.Lucca).ok).toBe(true);
    r = chamar(g, 'sync.aplicar', { tela: 'cpf', msg: 'x', mud: { CmpPedidos: { up: [{ id: 'PED-0002', etapa: 'aprovacao' }] } } }, tok.Viviane);
    expect(r.ok).toBe(false);
    expect(r.codigo).toBe('sem_permissao');
  });

  it('sem acesso à planilha do almoxarifado, Compras abre vazio e avisa', () => {
    const { g, tok } = logado();
    g.props.set('CMP_ORIGEM_ID', 'nao-existe');
    const d = chamar(g, 'dados.carregar', {}, tok.Fa).dados;
    expect(d.cmpFaltasBase).toEqual([]);
    expect(d.cmpOrigemErro).toMatch(/planilha do almoxarifado/);
  });

  it('migra os pedidos do software antigo uma vez só, e só o administrador', () => {
    const { g, tok } = logado();
    origem(g);
    expect(chamar(g, 'cmp.migrarHistorico', {}, tok.Fa).ok).toBe(false);
    let r = chamar(g, 'cmp.migrarHistorico', {}, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(r.dados.n).toBe(1);
    const d = chamar(g, 'dados.carregar', {}, tok.Lucca).dados;
    expect(d.cmpPed[0]).toMatchObject({ id: 'PED-0003', etapa: 'aguardando', local: 'Bragança', prev: '2026-12-20', fornecedor: 'FORNECEDOR TESTE', migrado: 1 });
    expect(d.cmpPed[0].itens[0]).toMatchObject({ fid: 'a|1', os: '0123', item: 'ZIPER TESTE', qtd: 4, sec: 'COSTURA' });
    r = chamar(g, 'cmp.migrarHistorico', {}, tok.Lucca);
    expect(r.dados.n).toBe(0);
  });

  it('lê a planilha de respostas do formulário de suprimentos pelo título das perguntas', () => {
    const { g, tok } = logado();
    origem(g);
    expect(chamar(g, 'dados.carregar', {}, tok.Fa).dados.cmpForm).toBe(null);
    const f = g.SpreadsheetApp.create('Respostas teste'); f.id = 'Form1234567890abcdefghijXYZ';
    const sh = f.insertSheet('Respostas ao formulário 1');
    sh.rows = [['Carimbo de data/hora', 'Qual seu nome?', 'O que deseja solicitar?', 'Caso seja relacionado a uma OS, qual o número??', 'Para qual data você precisa da entrega do item?', 'Setor', 'Quantidade', 'Unidade'],
      ['2026-12-14 10:00:00', 'Pessoa Teste', 'Fita crepe 48mm', '', '2026-12-20', 'Costura', '12', 'UN'],
      ['', '', '', '', '', '', '', ''],
      ['2026-12-14 11:30:00', 'Outra Pessoa', 'Agulha 90', '0123', '', 'Acabamento', '2,5', 'CX']];
    g.Db.inserir('Config', { chave: 'cmpCfg', valor: JSON.stringify({ form: { plan: 'https://docs.google.com/spreadsheets/d/' + f.id + '/edit', desde: '2026-12-14' } }) });
    const d = chamar(g, 'dados.carregar', {}, tok.Fa).dados;
    expect(d.cmpFormErro).toBeFalsy();
    expect(d.cmpForm).toEqual([
      { lin: 2, ts: '2026-12-14 10:00:00', nome: 'Pessoa Teste', desc: 'Fita crepe 48mm', os: '', nec: '2026-12-20', setor: 'Costura', qtd: 12, un: 'UN' },
      { lin: 4, ts: '2026-12-14 11:30:00', nome: 'Outra Pessoa', desc: 'Agulha 90', os: '0123', nec: '', setor: 'Acabamento', qtd: 2.5, un: 'CX' }]);
  });
});

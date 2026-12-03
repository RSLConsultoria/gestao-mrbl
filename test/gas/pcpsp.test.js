import { describe, it, expect } from 'vitest';
import { carregarServidor, chamar } from './carregar.js';

// Dados fictícios (repositório público).
function logado() {
  const g = carregarServidor();
  for (const [n, c] of [['Lucca', 'L1'], ['Viviane', 'V1'], ['Bia', 'B1']]) g.Db.inserir('Usuarios', { nome: n, convite: c, ativo: true });
  const tok = {};
  for (const [n, c] of [['Lucca', 'L1'], ['Viviane', 'V1'], ['Bia', 'B1']]) tok[n] = chamar(g, 'auth.criarSenha', { nome: n, convite: c, senha: 'senha123' }).dados.token;
  return { g, tok };
}
const acesso = { perfis: [{ id: 'adm', nome: 'Administrador', mods: ['dir', 'fin', 'pcpsp', 'rh', 'cfg'] }, { id: 'fin', nome: 'Financeiro', mods: ['fin'] }, { id: 'pcpsp', nome: 'PCP SP', mods: ['pcpsp'] }],
  usuarios: { Lucca: { perfil: 'adm', mods: null }, Viviane: { perfil: 'fin', mods: null }, Bia: { perfil: 'pcpsp', mods: null } } };
const pedido = (id, extra) => ({ id, deal: '9001', os: '000123', oficina: 'ASSESSORIA TESTE', cli: 'CLIENTE X', desc: 'VESTIDO TESTE', qtd: 100, acordada: '2026-12-10', log: [{ em: '2026-12-01T10:00', por: 'Teste', txt: 'Alocado' }], ...extra });

// Cards fictícios no formato da API do Ploomes
const C = { oficina: 'deal_89DE05E0-467F-4012-9B82-F1E077F968E4', acordada: 'deal_E53BDEC3-F829-413D-9421-91D5D7411349', os: 'deal_C06992BA-FF1E-47A8-9330-5242026E691E',
  qtd: 'deal_9990FF2B-430A-4A4A-9C82-02E953AE9BAD', desc: 'deal_B53149A5-FDAB-49C4-85E6-46CC6FB3F0B7', valor: 'deal_A974EF64-47C5-4E6A-B7BD-30B7B15A437C' };
const card = (id, etapa, os, oficina, extra) => ({ Id: id, Title: 'OS ' + os, ContactName: 'Cliente Fictício', StageId: 1, StatusId: 1, LastUpdateDate: '2026-12-01T09:00:00-03:00',
  Stage: { Id: 1, Name: etapa }, OtherProperties: [
    { FieldKey: C.os, StringValue: os }, { FieldKey: C.oficina, UserValueName: oficina }, { FieldKey: C.qtd, IntegerValue: 120 },
    { FieldKey: C.desc, StringValue: 'Saia teste' }, { FieldKey: C.acordada, DateTimeValue: '2026-12-15T00:00:00-03:00' }, { FieldKey: C.valor, DecimalValue: 3456.7 }], ...extra });

describe('PCP SP: pedidos das assessorias só para quem tem o módulo', () => {
  it('administrador grava e lê; quem não tem PCP SP não recebe pedidos, follow-ups nem a configuração', () => {
    const { g, tok } = logado();
    let r = chamar(g, 'sync.aplicar', { tela: 'facp', msg: 'Alocado', mud: { PcpPedidos: { up: [pedido('p1')] }, PcpFollowups: { up: [{ id: 'fu1', of: 'ASSESSORIA TESTE', tipo: 'fu', data: '2026-12-01', prox: '2026-12-08', obs: 'ok' }] }, Config: { pcpCap: { 'ASSESSORIA TESTE': { cap: 100 } } } } }, tok.Lucca);
    expect(r.ok).toBe(true);
    const d = chamar(g, 'dados.carregar', {}, tok.Lucca).dados;
    expect(d.pcp).toBe(true);
    expect(d.facp).toHaveLength(1);
    expect(d.facp[0]).toMatchObject({ id: 'p1', os: '000123', oficina: 'ASSESSORIA TESTE', qtd: 100, desc: 'VESTIDO TESTE' });
    expect(d.pcpFU[0]).toMatchObject({ id: 'fu1', of: 'ASSESSORIA TESTE', tipo: 'fu', prox: '2026-12-08' });
    expect(d.config.pcpCap).toEqual({ 'ASSESSORIA TESTE': { cap: 100 } });
    expect(Array.isArray(d.pcpPlo)).toBe(true);
    const v = chamar(g, 'dados.carregar', {}, tok.Viviane).dados;
    expect(v.pcp).toBe(false);
    expect(v.facp).toBeUndefined();
    expect(v.pcpFU).toBeUndefined();
    expect(v.pcpPlo).toBeUndefined();
    expect(v.config.pcpCap).toBeUndefined();
  });
  it('quem não tem PCP SP não grava pedidos nem a capacidade das assessorias', () => {
    const { g, tok } = logado();
    let r = chamar(g, 'sync.aplicar', { mud: { PcpPedidos: { up: [pedido('p1')] } } }, tok.Viviane);
    expect(r.codigo).toBe('sem_permissao');
    r = chamar(g, 'sync.aplicar', { mud: { Config: { pcpAval: { X: { com: 3 } } } } }, tok.Viviane);
    expect(r.codigo).toBe('sem_permissao');
    expect(g.Db.todos('PcpPedidos')).toHaveLength(0);
  });
  it('perfil PCP SP (sem ser administrador) lê e grava depois que os acessos são salvos', () => {
    const { g, tok } = logado();
    chamar(g, 'sync.aplicar', { mud: { Config: { acesso } } }, tok.Lucca);
    const r = chamar(g, 'sync.aplicar', { tela: 'facp', mud: { PcpPedidos: { up: [pedido('p2')] } } }, tok.Bia);
    expect(r.ok).toBe(true);
    expect(chamar(g, 'dados.carregar', {}, tok.Bia).dados.facp).toHaveLength(1);
  });
});

describe('PCP SP: leitura do funil Produção do Ploomes', () => {
  it('sem a chave no servidor, avisa o que fazer', () => {
    const { g, tok } = logado();
    const r = chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    expect(r.ok).toBe(false);
    expect(r.codigo).toBe('ploomes_sem_chave');
  });
  it('lê Corte a Faturados, ignora outras etapas e cards sem OS, e grava a aba PcpPloomes', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    g.fetches.responder = (url, o) => {
      expect(o.headers['User-Key']).toBe('chave-ficticia');
      expect(decodeURIComponent(url)).toContain('PipelineId eq 60015827');
      return { code: 200, body: JSON.stringify({ value: [card(1, '14. Corte', '000111', 'ALOCAR'), card(2, '17. Costura', '000222', 'Assessoria Teste'), card(3, '13. Liberado', '000333', 'ALOCAR'), card(4, '18. Acabamento', '', 'X')] }) };
    };
    const r = chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(r.dados.lida).toBe(true);
    expect(r.dados.plo.map((x) => x.os)).toEqual(['000111', '000222']);
    expect(r.dados.plo[1]).toMatchObject({ deal: '2', cli: 'CLIENTE FICTÍCIO', desc: 'SAIA TESTE', qtd: 120, valor: 3456.7, etapaOrd: 17, oficina: 'ASSESSORIA TESTE', acordada: '2026-12-15' });
    expect(g.Db.todos('PcpPloomes')).toHaveLength(2);
    // logo em seguida não lê de novo (menos de 15 minutos), só devolve o que tem
    const n = g.fetches.feitos.length;
    const r2 = chamar(g, 'pcp.ploomes', {}, tok.Lucca);
    expect(r2.dados.lida).toBe(false);
    expect(r2.dados.plo).toHaveLength(2);
    expect(g.fetches.feitos.length).toBe(n);
  });
  it('quem não tem PCP SP não lê o Ploomes', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    chamar(g, 'sync.aplicar', { mud: { Config: { acesso } } }, tok.Lucca);
    const r = chamar(g, 'pcp.ploomes', { forcar: true }, tok.Viviane);
    expect(r.codigo).toBe('sem_permissao');
  });
});

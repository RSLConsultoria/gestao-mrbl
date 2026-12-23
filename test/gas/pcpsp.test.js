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
    // logo em seguida não lê de novo (menos de 1 hora), só devolve o que tem
    const n = g.fetches.feitos.length;
    const r2 = chamar(g, 'pcp.ploomes', {}, tok.Lucca);
    expect(r2.dados.lida).toBe(false);
    expect(r2.dados.plo).toHaveLength(2);
    expect(g.fetches.feitos.length).toBe(n);
  });
  it('etapas novas (17/12): fim do funil PCP com nome próprio, etapas sem número na posição certa, OS repetida só pela Produção', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const pcp = (id, stageId, nome, os) => Object.assign(card(id, nome, os, 'ALOCAR'), { StageId: stageId, Stage: { Id: stageId, Name: nome } });
    g.fetches.responder = (url) => {
      const u = decodeURIComponent(url);
      expect(u).toContain('StageId eq 60054175');
      return { code: 200, body: JSON.stringify({ value: [
        pcp(1, 60065677, '11. Estratégico 1 - Ordem de Encaixe', '000101'), pcp(2, 60054173, '12. Encaixe', '000102'), pcp(3, 60054175, '13. Estratégico 2 - Ordem de Corte', '000103'),
        pcp(4, 60054175, '13. Estratégico 2 - Ordem de Corte', '000105'), card(5, '14. Corte', '000105', 'ALOCAR'),
        card(6, 'Etiquetagem/Colagem', '000106', 'ALOCAR'), card(7, 'Fila de Preparação', '000107', 'ALOCAR'), card(8, 'Preparação 2', '000108', 'ALOCAR'),
        card(9, '16. Primeira Peça', '000109', 'ALOCAR'), card(10, 'Alocação', '000110', 'ALOCAR'), card(11, 'Fila Acabamento', '000111', 'X'), card(12, 'Outra etapa', '000112', 'X'),
      ] }) };
    };
    const r = chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    const m = Object.fromEntries(r.dados.plo.map((x) => [x.os, [x.etapa, x.etapaOrd]]));
    expect(m).toEqual({ '000101': ['Fila Encaixe', 11], '000102': ['Em Encaixe', 12], '000103': ['Fila de corte', 13], '000105': ['14. Corte', 14],
      '000106': ['Etiquetagem/Colagem', 14.3], '000107': ['Fila de Preparação', 14.6], '000108': ['Preparação 2', 15.5], '000109': ['16. Primeira Peça', 16],
      '000110': ['Alocação', 16.5], '000111': ['Fila Acabamento', 17.5] });
  });
  it('fotos da peça para a alocação: procura no card da OS e depois no card da proposta (17/12)', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const FR = 'deal_1D216763-D28F-4AF0-B53A-0572ED3B7651', CO = 'deal_11634D98-8A42-44A5-BE95-727314BFCE4F', PROP = 'deal_648417CD-C1D0-476A-A142-6CE141F9429F';
    const vistos = [];
    g.fetches.responder = (url) => {
      const u = decodeURIComponent(url), id = (u.match(/Deals\?\$filter=Id eq (\d+)/) || [])[1]; vistos.push(id);
      if (id === '500') return { code: 200, body: JSON.stringify({ value: [{ Id: 500, OriginDealId: null, OtherProperties: [{ FieldKey: CO, StringValue: 'https://storage.exemplo/costas.jpg' }, { FieldKey: PROP, StringValue: '600123' }] }] }) };
      if (id === '600123') return { code: 200, body: JSON.stringify({ value: [{ Id: 600123, OriginDealId: null, OtherProperties: [{ FieldKey: FR, StringValue: 'https://storage.exemplo/frente.jpg' }, { FieldKey: CO, StringValue: 'https://storage.exemplo/outra.jpg' }] }] }) };
      return { code: 200, body: JSON.stringify({ value: [] }) };
    };
    const r = chamar(g, 'pcp.fotos', { deal: '500' }, tok.Lucca);
    expect(r.dados).toEqual({ frente: 'https://storage.exemplo/frente.jpg', costas: 'https://storage.exemplo/costas.jpg' });
    expect(vistos).toEqual(['500', '600123']);
  });
  it('quem não tem PCP SP não lê o Ploomes', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    chamar(g, 'sync.aplicar', { mud: { Config: { acesso } } }, tok.Lucca);
    const r = chamar(g, 'pcp.ploomes', { forcar: true }, tok.Viviane);
    expect(r.codigo).toBe('sem_permissao');
  });
});

describe('PCP SP: alocação grava a assessoria no Ploomes', () => {
  it('acha o usuário do Ploomes pelo nome (sem acento), grava "Será produzido por" e confere lendo de novo', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    let gravado = null;
    g.fetches.responder = (url, o) => {
      const u = decodeURIComponent(url);
      if (u.includes('Users?')) return { code: 200, body: JSON.stringify({ value: [{ Id: 11, Name: 'ALOCAR' }, { Id: 22, Name: 'ASSESSORIA ÁGUA' }] }) };
      if ((o.method || '').toLowerCase() === 'patch') { gravado = { url: u, corpo: JSON.parse(o.payload) }; return { code: 200, body: '{}' }; }
      if (u.includes('Deals?')) return { code: 200, body: JSON.stringify({ value: [{ Id: 9001, OtherProperties: [{ FieldKey: C.oficina, UserValueName: gravado ? 'ASSESSORIA ÁGUA' : 'ALOCAR' }] }] }) };
      return { code: 404, body: '' };
    };
    const r = chamar(g, 'pcp.oficinaPloomes', { itens: [{ deal: '9001', oficina: 'ASSESSORIA AGUA' }, { deal: '9002', oficina: 'NAO EXISTE' }] }, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(gravado.url).toContain('Deals(9001)');
    expect(gravado.corpo).toEqual({ OtherProperties: [{ FieldKey: C.oficina, IntegerValue: 22 }] });
    expect(r.dados.itens[0]).toMatchObject({ deal: '9001', ok: true, oficina: 'ASSESSORIA ÁGUA' });
    expect(r.dados.itens[1]).toMatchObject({ deal: '9002', ok: false });
    expect(r.dados.itens[1].erro).toContain('não existe como usuário');
  });
  it('quem não tem PCP SP não altera o Ploomes nem gera a ficha', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    chamar(g, 'sync.aplicar', { mud: { Config: { acesso } } }, tok.Lucca);
    expect(chamar(g, 'pcp.oficinaPloomes', { itens: [{ deal: '1', oficina: 'X' }] }, tok.Viviane).codigo).toBe('sem_permissao');
    expect(chamar(g, 'pcp.ficha', { deal: '1' }, tok.Viviane).codigo).toBe('sem_permissao');
  });
  it('ficha: sem IdCardProposta avisa; com proposta devolve as três páginas na ordem', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const ID = 'deal_648417CD-C1D0-476A-A142-6CE141F9429F';
    let semCampo = true;
    g.fetches.responder = (url) => {
      const u = decodeURIComponent(url);
      if (u.includes('Deals?$filter=Id eq 5000')) return { code: 200, body: JSON.stringify({ value: [{ Id: 5000, OtherProperties: semCampo ? [] : [{ FieldKey: ID, StringValue: '777777' }] }] }) };
      if (u.includes('Deals?$filter=Id eq 777777')) return { code: 200, body: JSON.stringify({ value: [{ Id: 777777, LastQuoteId: 42 }] }) };
      if (u.includes('Quotes?')) return { code: 200, body: JSON.stringify({ value: [{ Id: 42, QuoteNumber: 9, ReviewNumber: 2, DealId: 777777, OtherProperties: [], Sections: [],
        Pages: [{ Name: 'Ficha de Produção', BodySourceCode: '<p>c</p>' }, { Name: 'Compras', BodySourceCode: 'x' }, { Name: 'Matéria prima', BodySourceCode: '<p>a</p>' }, { Name: 'PROD - CORTE', BodySourceCode: '<p>b</p>' }] }] }) };
      if (u.includes('Deals?$filter=Id eq 777777')) return { code: 200, body: '{"value":[]}' };
      return { code: 200, body: '{"value":[]}' };
    };
    let r = chamar(g, 'pcp.ficha', { deal: '5000' }, tok.Lucca);
    expect(r.codigo).toBe('ficha_sem_proposta');
    semCampo = false;
    r = chamar(g, 'pcp.ficha', { deal: '5000' }, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(r.dados.paginas.map((p) => p.nome)).toEqual(['Matéria prima', 'PROD - CORTE', 'Ficha de Produção']);
    expect(r.dados.proposta).toMatchObject({ id: 42, numero: 9, revisao: 2, card: 777777 });
  });
});

describe('PCP SP: tipo de produto e comentários no Ploomes', () => {
  it('tipo de produto vem do campo "Produto" do card e a lista vem do grupo Modelo Roupas', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const TIPO = 'deal_AE5FF153-734F-4E32-984F-F75F984A8E87';
    g.fetches.responder = (url) => {
      const u = decodeURIComponent(url);
      if (u.includes('Products?')) return { code: 200, body: JSON.stringify({ value: [{ Id: 1, Name: '01 - BLAZER' }, { Id: 2, Name: '02 - CALÇA' }] }) };
      return { code: 200, body: JSON.stringify({ value: /skip=0/.test(u) ? [card(7001, '14. Corte', '000777', 'ALOCAR', { ContactId: 55, OtherProperties: [...card(1, '14. Corte', '000777', 'ALOCAR').OtherProperties, { FieldKey: TIPO, ProductValueName: '02 - CALÇA' }] })] : [] }) };
    };
    const r = chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(r.dados.plo[0]).toMatchObject({ deal: '7001', tipo: '02 - CALÇA', contato: 55 });
    expect(r.dados.tipos).toEqual(['01 - BLAZER', '02 - CALÇA']);
    expect(chamar(g, 'dados.carregar', {}, tok.Lucca).dados.config.pcpTipos).toEqual(['01 - BLAZER', '02 - CALÇA']);
  });
  it('comentário vira registro de interação no card, com o cliente do card e quem escreveu', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    g.Db.substituir('PcpPloomes', [{ deal: '7001', os: '000777', contato: 55 }]);
    const posts = [];
    g.fetches.responder = (url, o) => {
      if ((o.method || '').toLowerCase() === 'post') { posts.push({ url, corpo: JSON.parse(o.payload) }); return { code: 200, body: JSON.stringify({ value: [{ Id: 900 + posts.length }] }) }; }
      if (decodeURIComponent(url).includes('Deals?')) return { code: 200, body: JSON.stringify({ value: [{ Id: 7002, ContactId: 66 }] }) };
      return { code: 404, body: '' };
    };
    const r = chamar(g, 'pcp.interacao', { itens: [{ deal: '7001', texto: 'PCP SP · OS 000777\nObs: costura começa segunda', por: 'Bia' }, { deal: '7002', texto: 'Follow-up ok' }] }, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(posts.map((p) => p.url)).toEqual([expect.stringContaining('InteractionRecords'), expect.stringContaining('InteractionRecords')]);
    expect(posts[0].corpo).toMatchObject({ DealId: 7001, ContactId: 55 });
    expect(posts[0].corpo.Content).toContain('costura começa segunda');
    expect(posts[0].corpo.Content).toContain('Bia, pelo sistema MRBL');
    expect(posts[1].corpo).toMatchObject({ DealId: 7002, ContactId: 66 });
    expect(r.dados.itens.every((x) => x.ok)).toBe(true);
    expect(chamar(g, 'pcp.interacao', { itens: [{ deal: '1', texto: 'x' }] }, tok.Viviane).codigo).toBe('sem_permissao');
  });
});

describe('PCP SP: fotos da peça na ficha', () => {
  it('foto frente/costas vem do campo de imagem; o que falta no card da proposta é buscado no card de origem', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const ID = 'deal_648417CD-C1D0-476A-A142-6CE141F9429F', FR = 'deal_1D216763-D28F-4AF0-B53A-0572ED3B7651', CO = 'deal_11634D98-8A42-44A5-BE95-727314BFCE4F';
    const pag = '<p><img field-key="' + FR + '" src="x"><img field-key="' + CO + '" src="x"></p><span condition-field-key="deal_OUTRO" condition-value="0">a</span>';
    g.fetches.responder = (url) => {
      const u = decodeURIComponent(url);
      if (u.startsWith('https://imagens.ficticias/')) return { code: 200, body: 'IMG:' + u.slice(-6) };
      if (u.includes('Deals?$filter=Id eq 5000') && u.includes(ID)) return { code: 200, body: JSON.stringify({ value: [{ Id: 5000, OtherProperties: [{ FieldKey: ID, StringValue: '777777' }] }] }) };
      if (u.includes('Deals?$filter=Id eq 777777&$select=Id,LastQuoteId')) return { code: 200, body: JSON.stringify({ value: [{ Id: 777777, LastQuoteId: 42 }] }) };
      if (u.includes('Quotes?')) return { code: 200, body: JSON.stringify({ value: [{ Id: 42, DealId: 777777, OtherProperties: [], Sections: [], Pages: [{ Name: 'Matéria prima', BodySourceCode: pag }] }] }) };
      if (u.includes('Deals?$filter=Id eq 777777')) return { code: 200, body: JSON.stringify({ value: [{ Id: 777777, OriginDealId: 888, OtherProperties: [{ FieldKey: FR, StringValue: 'https://imagens.ficticias/frente' }] }] }) };
      if (u.includes('Deals?$filter=Id eq 5000')) return { code: 200, body: JSON.stringify({ value: [{ Id: 5000, OtherProperties: [] }] }) };
      if (u.includes('Deals?$filter=Id eq 888')) { expect(u).not.toContain('deal_OUTRO'); return { code: 200, body: JSON.stringify({ value: [{ Id: 888, OtherProperties: [{ FieldKey: CO, StringValue: 'https://imagens.ficticias/costas' }] }] }) }; }
      return { code: 200, body: '{"value":[]}' };
    };
    const r = chamar(g, 'pcp.ficha', { deal: '5000' }, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(Object.keys(r.dados.imgs).sort()).toEqual([CO, FR].sort());
    expect(Buffer.from(r.dados.imgs[CO].split(',')[1], 'base64').toString()).toBe('IMG:costas');
    expect(r.dados.deal.OtherProperties.map((p) => p.FieldKey)).toContain(CO);
  });
});

describe('PCP SP: data combinada e valor pago por peça voltam para o card', () => {
  it('grava data combinada e R$/peça junto (sem mexer na assessoria) e confere lendo o card', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const AC = 'deal_E53BDEC3-F829-413D-9421-91D5D7411349', MO = 'deal_F44D67AA-0E4F-4DF4-BF29-F253A2679818';
    let corpo = null;
    g.fetches.responder = (url, o) => {
      if ((o.method || '').toLowerCase() === 'patch') { corpo = JSON.parse(o.payload); return { code: 200, body: '{}' }; }
      return { code: 200, body: JSON.stringify({ value: [{ Id: 9001, OtherProperties: corpo ? [{ FieldKey: AC, DateTimeValue: '2026-12-20T00:00:00-03:00' }, { FieldKey: MO, DecimalValue: 12.5 }] : [] }] }) };
    };
    const r = chamar(g, 'pcp.oficinaPloomes', { itens: [{ deal: '9001', acordada: '2026-12-20', mo: 12.5 }] }, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(corpo).toEqual({ OtherProperties: [{ FieldKey: AC, DateTimeValue: '2026-12-20T00:00:00-03:00' }, { FieldKey: MO, DecimalValue: 12.5 }] });
    expect(r.dados.itens[0]).toMatchObject({ deal: '9001', ok: true, acordada: '2026-12-20', mo: 12.5 });
  });
});

describe('PCP SP: grade do corte real vem do card', () => {
  it('lê os campos "Nro Peças ... Corte Real" e guarda só os tamanhos com peça, com o rótulo do tipo de grade', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const G = ['deal_00B5E98B-3107-4C99-9E18-FC790AA7BDA3', 'deal_6426BE38-F637-473D-A8D3-1300BBBB3D95', 'deal_271B884E-8F37-4B75-8155-4DE0B5F1BAFD', 'deal_2D33816C-0AEB-4E61-A927-DED967E7AE92'];
    const base = card(1, '14. Corte', '000777', 'ALOCAR').OtherProperties;
    const cards = [
      card(7001, '14. Corte', '000777', 'ALOCAR', { OtherProperties: [...base, { FieldKey: G[0], IntegerValue: 0 }, { FieldKey: G[1], IntegerValue: 32 }, { FieldKey: G[2], IntegerValue: 30 }, { FieldKey: G[3], IntegerValue: 20 }] }),
      card(7002, '14. Corte', '000778', 'ALOCAR', { OtherProperties: [...base, { FieldKey: 'deal_9BC5A42B-449E-4D79-ADA8-FA4FA3412CE8', ObjectValueName: 'Alfa (PP a XG)' }, { FieldKey: G[1], IntegerValue: 5 }, { FieldKey: G[3], IntegerValue: 7 }] })
    ];
    const urls = [];
    g.fetches.responder = (u) => { if (/skip=0/.test(u)) urls.push(u); return { code: 200, body: JSON.stringify({ value: /skip=0/.test(u) && u.includes('Deals') ? cards : [] }) }; };
    const r = chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    expect(urls.some((u) => decodeURIComponent(u).includes(G[0]))).toBe(true);
    // endereço longo demais o Ploomes responde 404 (aconteceu com os 30 campos numa consulta só)
    expect(Math.max(...urls.filter((u) => u.includes('Deals')).map((u) => u.length))).toBeLessThan(2000);
    const by = Object.fromEntries(r.dados.plo.map((x) => [x.deal, x.grade]));
    expect(by['7001']).toBe('34=32;36=30;38=20');
    expect(by['7002']).toBe('PP=5;M=7');
  });
});

describe('PCP › Faturamento (Semanal e Off acabamento)', () => {
  const sem = { id: 'w2026-12-14', ini: '2026-12-14', fim: '2026-12-18', mes: '2026-12', label: '14 a 18/12' };
  const off = { id: 'oi1', sem: 'w2026-12-14', grupo: 'EXT', os: '000123', desc: 'SAIA TESTE', corte: 120, vUnit: 30, prev: '2026-12-16', oficina: 'ASSESSORIA TESTE', vOf: 5, enviado: false, ploId: '9001', log: [{ em: '2026-12-09T10:00', por: 'Teste', txt: 'Programada' }] };
  const fat = { id: 'fi1', sem: 'w2026-12-14', grupo: 'EXT', os: '000123', desc: 'SAIA TESTE', corte: 120, vUnit: 30, qtdFat: 119, valorFat: 3570, dataFat: '2026-12-17', nf: '000045', log: [] };
  it('quem tem PCP grava e lê semanas, itens, a lista do Ploomes e a previsão do mês', () => {
    const { g, tok } = logado();
    const r = chamar(g, 'sync.aplicar', { tela: 'off', msg: 'Programado', mud: { PcpSemanas: { up: [sem] }, PcpOffItens: { up: [off] }, PcpFatItens: { up: [fat] }, PcpOffPlo: { up: [{ id: '9001', vUnit: 31, grupo: 'EXT' }] }, Config: { pcpFatMetas: { '2026-12': { valor: 1800000, pecas: 9000 } } } } }, tok.Lucca);
    expect(r.ok).toBe(true);
    const d = chamar(g, 'dados.carregar', {}, tok.Lucca).dados;
    expect(d.fatSem[0]).toMatchObject(sem);
    expect(d.offItens[0]).toMatchObject({ id: 'oi1', sem: 'w2026-12-14', corte: 120, vUnit: 30, oficina: 'ASSESSORIA TESTE', enviado: false });
    expect(d.fatItens[0]).toMatchObject({ id: 'fi1', qtdFat: 119, valorFat: 3570, nf: '000045', dataFat: '2026-12-17' });
    expect(d.ploOff[0]).toMatchObject({ id: '9001', vUnit: 31 });
    expect(d.config.pcpFatMetas).toEqual({ '2026-12': { valor: 1800000, pecas: 9000 } });
    const v = chamar(g, 'dados.carregar', {}, tok.Viviane).dados;
    expect(v.fatSem).toBeUndefined();
    expect(v.fatItens).toBeUndefined();
    expect(v.offItens).toBeUndefined();
    expect(v.config.pcpFatMetas).toBeUndefined();
  });
  it('quem não tem PCP não grava no Semanal, no Off acabamento nem a previsão do mês', () => {
    const { g, tok } = logado();
    chamar(g, 'sync.aplicar', { mud: { Config: { acesso } } }, tok.Lucca);
    expect(chamar(g, 'sync.aplicar', { mud: { PcpFatItens: { up: [fat] } } }, tok.Viviane).codigo).toBe('sem_permissao');
    expect(chamar(g, 'sync.aplicar', { mud: { PcpOffItens: { up: [off] } } }, tok.Viviane).codigo).toBe('sem_permissao');
    expect(chamar(g, 'sync.aplicar', { mud: { Config: { pcpFatMetas: { '2026-12': { valor: 1 } } } } }, tok.Viviane).codigo).toBe('sem_permissao');
    expect(chamar(g, 'sync.aplicar', { tela: 'fat', mud: { PcpFatItens: { up: [fat] } } }, tok.Bia).ok).toBe(true);
  });
});

describe('PCP › Produção: datas das etapas do card', () => {
  it('lê data do corte, início e conclusão de preparação, 1ª peça, costura, acabamento e a previsão de faturamento', () => {
    const g = carregarServidor();
    const d = card(77, '18. Acabamento', '000777', 'ASSESSORIA TESTE');
    const add = (k, v) => d.OtherProperties.push({ FieldKey: k, DateTimeValue: v + 'T00:00:00-03:00' });
    add('deal_7B24A588-6DCD-459A-9A34-1EB4942489E0', '2026-11-02');
    add('deal_EB30D399-E64C-42A0-8161-AEB9DA9DDAE1', '2026-11-03'); add('deal_F09C90F1-F7D6-4DDD-8B11-2BAC6C852088', '2026-11-05');
    add('deal_181CB9F8-4B3D-43BE-BD25-174D52A5A7BF', '2026-11-06'); add('deal_BA20A9BF-01BA-4684-A3C5-95F6E3858D5B', '2026-11-07');
    add('deal_92FBE0E7-E136-41BF-AE47-1E427B178727', '2026-11-08'); add('deal_AB04E39F-D056-417B-9318-81225FBF04DC', '2026-11-28');
    add('deal_8D1C715A-1549-4C57-89F4-5DFDF1B746CD', '2026-12-01'); add('deal_9AFB3264-06FB-4B77-80E2-F02B5A40F3FB', '2026-12-12');
    const l = g.Ploomes.linha(d);
    expect(l).toMatchObject({ etapaOrd: 18, oficina: 'ASSESSORIA TESTE', corte: '2026-11-02', prepIni: '2026-11-03', prepFim: '2026-11-05', ppIni: '2026-11-06', ppFim: '2026-11-07',
      inicio: '2026-11-08', costFim: '2026-11-28', acabIni: '2026-12-01', acabFim: '', prevFat: '2026-12-12' });
    expect(g.SCHEMA.PcpPloomes).toEqual(expect.arrayContaining(['corte', 'prepIni', 'prepFim', 'ppIni', 'ppFim', 'costFim', 'acabIni', 'acabFim', 'prevFat']));
  });
});

describe('PCP: leitura do Ploomes acerta a etapa pelas datas do card (16/12)', () => {
  it('card em 17. Costura com Início do acabamento preenchido vai para 18. Acabamento', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const STG = [{ Id: 1, Name: '14. Corte' }, { Id: 2, Name: '15. Preparação 1' }, { Id: 3, Name: '16. Primeira Peça' }, { Id: 4, Name: '17. Costura' }, { Id: 5, Name: '18. Acabamento' }, { Id: 6, Name: '19. Faturados' }];
    const ACAB = 'deal_8D1C715A-1549-4C57-89F4-5DFDF1B746CD';
    let etapa = '17. Costura'; const patches = [];
    g.fetches.responder = (url, o) => {
      const u = decodeURIComponent(url), m = (o.method || '').toLowerCase();
      if (u.includes('DealsStages?')) return { code: 200, body: JSON.stringify({ value: STG }) };
      if (m === 'patch') { const c = JSON.parse(o.payload); patches.push(c); if (c.StageId) etapa = STG.find((s) => s.Id === c.StageId).Name; return { code: 200, body: '{}' }; }
      if (u.includes('Deals?$filter=Id eq 7')) return { code: 200, body: JSON.stringify({ value: [{ Id: 7, StatusId: 1, Stage: { Name: etapa }, OtherProperties: [{ FieldKey: ACAB, DateTimeValue: '2026-12-16T00:00:00-03:00' }] }] }) };
      if (u.includes('Deals?')) return { code: 200, body: JSON.stringify({ value: [card(7, etapa, '000777', 'Assessoria Teste', { OtherProperties: card(7, etapa, '000777', 'Assessoria Teste').OtherProperties.concat([{ FieldKey: ACAB, DateTimeValue: '2026-12-16T00:00:00-03:00' }]) }), card(8, '15. Preparação 1', '000888', 'ALOCAR')] }) };
      return { code: 200, body: JSON.stringify({ value: [] }) };
    };
    const r = chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(patches.filter((c) => c.StageId)).toEqual([{ StageId: 5 }]);
    expect(r.dados.plo.find((x) => x.os === '000777')).toMatchObject({ etapa: '18. Acabamento', etapaOrd: 18 });
    expect(r.dados.plo.find((x) => x.os === '000888')).toMatchObject({ etapaOrd: 15 });
  });
  function cenario(g, etapa, campo){
    const STG = [{ Id: 1, Name: '14. Corte' }, { Id: 2, Name: '15. Preparação 1' }, { Id: 3, Name: '16. Primeira Peça' }];
    const st = { tentativas: 0, perguntas: 0 };
    g.fetches.responder = (url, o) => {
      const u = decodeURIComponent(url), m = (o.method || '').toLowerCase();
      if (u.includes('DealsStages?')) return { code: 200, body: JSON.stringify({ value: STG }) };
      if (u.includes('ValidateChecklist')) { st.perguntas++; return { code: 200, body: JSON.stringify({ value: [{ Name: 'Data do corte' }] }) }; }
      if (m === 'patch') { const c = JSON.parse(o.payload); if (c.StageId) { st.tentativas++; return { code: 401, body: '{"value":"There is a pending checklist to be completed"}' }; } return { code: 200, body: '{}' }; }
      if (u.includes('Deals?$filter=Id eq 7')) return { code: 200, body: JSON.stringify({ value: [{ Id: 7, StatusId: 1, Stage: { Name: etapa }, OtherProperties: [{ FieldKey: campo, DateTimeValue: '2026-12-03T00:00:00-03:00' }] }] }) };
      if (u.includes('Deals?')) return { code: 200, body: JSON.stringify({ value: [card(7, etapa, '000777', 'Assessoria Teste', { OtherProperties: card(7, etapa, '000777', 'Assessoria Teste').OtherProperties.concat([{ FieldKey: campo, DateTimeValue: '2026-12-03T00:00:00-03:00' }]) })] }) };
      return { code: 200, body: JSON.stringify({ value: [] }) };
    };
    return st;
  }
  it('card em 14. Corte nunca muda de etapa sozinho: só fica sinalizado, com o que falta no checklist', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const st = cenario(g, '14. Corte', 'deal_EB30D399-E64C-42A0-8161-AEB9DA9DDAE1');
    const r = chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    expect(st.tentativas).toBe(0);
    expect(r.dados.falta['7'].falta).toEqual(['Data do corte']);
    expect(g.Db.todos('Logs').some((l) => /acertar a etapa|etapa acertada/.test(l.txt))).toBe(false);
    chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    expect(st.perguntas).toBe(1); // a pergunta ao Ploomes se repete só depois de 6 h
  });
  it('card que o Ploomes recusa por checklist não entra como acertado, diz o que falta e espera antes de tentar de novo', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const st = cenario(g, '15. Preparação 1', 'deal_181CB9F8-4B3D-43BE-BD25-174D52A5A7BF');
    const r = chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    expect(r.dados.sync.acertos).toBe(0);
    const L = g.Db.todos('Logs').map((l) => l.txt);
    expect(L.some((t) => /etapa acertada/.test(t))).toBe(false);
    expect(L.some((t) => /não deu para acertar a etapa.*OS 000777.*falta preencher no card do Ploomes: Data do corte/.test(t))).toBe(true);
    expect(r.dados.falta['7'].falta).toEqual(['Data do corte']);
    const n1 = st.tentativas; expect(n1).toBeGreaterThan(0);
    chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    expect(st.tentativas).toBe(n1);
  });
});

describe('PCP: card do funil PCP não guarda datas de produção (23/12)', () => {
  it('a leitura do Ploomes apaga as datas de produção de card aberto do funil PCP e registra no log', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const CORTE = 'deal_7B24A588-6DCD-459A-9A34-1EB4942489E0', ACAB = 'deal_44666895-7582-46D4-BD83-97E2D08DE5F1', ENC = 'deal_399B29F0-8A52-4EA2-B4FD-B8F41F3332E6';
    const patches = [];
    g.fetches.responder = (url, o) => {
      const u = decodeURIComponent(url), m = (o.method || '').toLowerCase();
      if (m === 'patch') { patches.push({ u, c: JSON.parse(o.payload) }); return { code: 200, body: '{}' }; }
      if (u.includes('DealsStages?')) return { code: 200, body: JSON.stringify({ value: [{ Id: 1, Name: '14. Corte' }] }) };
      if (u.includes('Deals?') && u.includes('DateTimeValue ne null')) return { code: 200, body: JSON.stringify({ value: [
        { Id: 50, Title: 'OS: 1988816 | Ref: x', StageId: 60065677, StatusId: 1, OtherProperties: [{ FieldKey: CORTE }, { FieldKey: ACAB }, { FieldKey: ENC }] },
        { Id: 51, Title: 'OS: 1 | card de produção', StageId: 1, StatusId: 1, OtherProperties: [{ FieldKey: CORTE }] },
      ] }) };
      return { code: 200, body: JSON.stringify({ value: [] }) };
    };
    chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    expect(patches.length).toBe(1);
    expect(patches[0].u).toContain('Deals(50)?webhooks=false');
    expect(patches[0].c.OtherProperties).toEqual([{ FieldKey: CORTE, DateTimeValue: null }, { FieldKey: ACAB, DateTimeValue: null }]);
    expect(g.Db.todos('Logs').some((l) => /datas de produção apagadas de card do PCP.*OS 1988816 \(Data do corte, Conclusão acabamento\)/.test(l.txt))).toBe(true);
  });
});

describe('PCP: datas das etapas registradas no card da OS vão para o Ploomes (11/12)', () => {
  const PREP = 'deal_EB30D399-E64C-42A0-8161-AEB9DA9DDAE1', INI = 'deal_92FBE0E7-E136-41BF-AE47-1E427B178727', FAT = 'deal_9AFB3264-06FB-4B77-80E2-F02B5A40F3FB';
  const STG = [{ Id: 1, Name: '14. Corte' }, { Id: 2, Name: '15. Preparação 1' }, { Id: 3, Name: '16. Primeira Peça' }, { Id: 4, Name: '17. Costura' }, { Id: 5, Name: '18. Acabamento' }];
  function servidor(g, opts = {}) {
    const st = { etapa: opts.etapa || '15. Preparação 1', props: [], patches: [] };
    g.fetches.responder = (url, o) => {
      const u = decodeURIComponent(url), m = (o.method || '').toLowerCase();
      if (u.includes('DealsStages?')) return { code: 200, body: JSON.stringify({ value: STG }) };
      if (m === 'patch') { const c = JSON.parse(o.payload); st.patches.push(c);
        if (c.StageId) { if (opts.recusaPulo && c.StageId === 4 && st.etapa !== '16. Primeira Peça') return { code: 400, body: 'precisa passar por todas' }; st.etapa = STG.find((s) => s.Id === c.StageId).Name; }
        else c.OtherProperties.forEach((x) => { st.props = st.props.filter((y) => y.FieldKey !== x.FieldKey); if (x.DateTimeValue) st.props.push(x); });
        return { code: 200, body: '{}' }; }
      if (u.includes('Deals?')) return { code: 200, body: JSON.stringify({ value: [{ Id: 9001, Stage: { Name: st.etapa }, OtherProperties: st.props }] }) };
      return { code: 404, body: '' };
    };
    return st;
  }
  it('muda a etapa para frente antes de gravar as datas e confere lendo o card', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const st = servidor(g);
    const r = chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '9001', datas: { inicio: '2026-12-10', prevFat: '2026-12-30', prepIni: '' } }] }, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(st.patches[0]).toEqual({ StageId: 4 });
    expect(st.patches[1].OtherProperties).toEqual([{ FieldKey: PREP, DateTimeValue: null }, { FieldKey: INI, DateTimeValue: '2026-12-10T00:00:00-03:00' }, { FieldKey: FAT, DateTimeValue: '2026-12-30T00:00:00-03:00' }]);
    expect(r.dados.itens[0]).toMatchObject({ deal: '9001', ok: true, etapa: '17. Costura', etapaOrd: 17, etapaPedida: '17. Costura' });
  });
  it('o que a tela grava sozinha no Ploomes entra no log como "Ploomes", não como quem estava com a tela aberta (17/12)', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    servidor(g);
    chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '9001', datas: { inicio: '2026-12-10' } }], automatico: 1 }, tok.Lucca);
    chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '9001', datas: { prevFat: '2026-12-30' } }] }, tok.Lucca);
    const L = g.Db.todos('Logs').filter((x) => /datas das etapas/.test(x.txt));
    expect(L.map((x) => [x.por, /automaticamente/.test(x.txt)])).toEqual(expect.arrayContaining([['Ploomes', true], ['Lucca', false]]));
  });
  it('card em 14. Corte não sai da etapa: grava as datas e avisa que ficou em Corte (16/12)', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const st = servidor(g, { etapa: '14. Corte' });
    const r = chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '9001', datas: { inicio: '2026-12-10' } }] }, tok.Lucca);
    expect(st.patches.filter((c) => c.StageId)).toEqual([]);
    expect(st.props.map((x) => x.FieldKey)).toEqual([INI]);
    expect(r.dados.itens[0]).toMatchObject({ ok: true, ficaCorte: true, etapa: '14. Corte' });
  });
  it('não volta etapa e, se o funil exigir, passa etapa por etapa', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    let st = servidor(g, { etapa: '18. Acabamento' });
    chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '9001', datas: { prepIni: '2026-12-03' } }] }, tok.Lucca);
    expect(st.patches.filter((c) => c.StageId)).toEqual([]);
    st = servidor(g, { recusaPulo: true });
    const r = chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '9001', datas: { inicio: '2026-12-10' } }] }, tok.Lucca);
    expect(st.patches.filter((c) => c.StageId).map((c) => c.StageId)).toEqual([4, 3, 4]);
    expect(r.dados.itens[0]).toMatchObject({ ok: true, etapa: '17. Costura' });
  });
  it('quem não tem PCP não grava', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    chamar(g, 'sync.aplicar', { mud: { Config: { acesso } } }, tok.Lucca);
    expect(chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '1', datas: { corte: '2026-12-01' } }] }, tok.Viviane).codigo).toBe('sem_permissao');
  });
  it('data do faturamento até hoje leva para 19. Faturados e ganha; fim do acabamento só leva para Faturados (16/12 e 18/12)', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const stg = STG.concat([{ Id: 6, Name: '19. Faturados' }]);
    const mk = (etapa) => { const st = { etapa, status: 1, props: [], patches: [], wins: 0 };
      g.fetches.responder = (url, o) => {
        const u = decodeURIComponent(url), m = (o.method || '').toLowerCase();
        if (u.includes('DealsStages?')) return { code: 200, body: JSON.stringify({ value: stg }) };
        if (u.includes('Fields?')) return { code: 200, body: JSON.stringify({ value: [{ Key: 'deal_FATDATA', Name: 'Data do Faturamento' }, { Key: 'deal_ENTCLI', Name: 'Data de entrega no cliente' }, { Key: 'x', Name: 'Outro' }] }) };
        if (m === 'post' && /Deals\(9001\)\/Win/.test(u)) { st.wins++; st.status = 2; return { code: 200, body: '{}' }; }
        if (m === 'patch') { const c = JSON.parse(o.payload); st.patches.push(c); if (c.StageId) st.etapa = stg.find((s) => s.Id === c.StageId).Name; else c.OtherProperties.forEach((x) => { st.props = st.props.filter((y) => y.FieldKey !== x.FieldKey); if (x.DateTimeValue) st.props.push(x); }); return { code: 200, body: '{}' }; }
        if (u.includes('Deals?')) return { code: 200, body: JSON.stringify({ value: [{ Id: 9001, StatusId: st.status, Stage: { Name: st.etapa }, OtherProperties: st.props }] }) };
        return { code: 404, body: '' };
      };
      return st; };
    let st = mk('18. Acabamento');
    // 18/12 13h36 (Lucca): fim do acabamento leva para Faturados, mas só ganha com a Data do Faturamento
    let r = chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '9001', datas: { acabFim: '2026-11-24' } }] }, tok.Lucca);
    expect(st.patches[0]).toEqual({ StageId: 6 });
    expect(st.wins).toBe(0);
    expect(r.dados.itens[0]).toMatchObject({ etapa: '19. Faturados', ganho: false });
    st = mk('18. Acabamento');
    r = chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '9001', datas: { fatData: '2026-11-24' } }] }, tok.Lucca);
    expect(st.patches[0]).toEqual({ StageId: 6 });
    expect(st.wins).toBe(1);
    expect(r.dados.itens[0]).toMatchObject({ ok: true, etapa: '19. Faturados', etapaOrd: 19, ganho: true, status: 2 });
    // já em Faturados e aberto: só ganha
    st = mk('19. Faturados');
    r = chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '9001', datas: { fatData: '2026-01-02' } }] }, tok.Lucca);
    expect(st.patches.filter((c) => c.StageId)).toEqual([]);
    expect(st.wins).toBe(1);
    expect(st.props).toEqual([{ FieldKey: 'deal_FATDATA', DateTimeValue: '2026-01-02T00:00:00-03:00' }]);
    // 18/12: a Previsão de faturamento no passado não leva para Faturados (só a Data do Faturamento)
    st = mk('18. Acabamento');
    r = chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '9001', datas: { prevFat: '2026-01-02', entCli: '2026-01-03' } }] }, tok.Lucca);
    expect(st.patches.filter((c) => c.StageId)).toEqual([]);
    expect(st.wins).toBe(0);
    expect(st.props.map((x) => x.FieldKey)).toEqual(['deal_9AFB3264-06FB-4B77-80E2-F02B5A40F3FB', 'deal_ENTCLI']);
    // data de faturamento no futuro: só grava a data
    st = mk('18. Acabamento');
    r = chamar(g, 'pcp.etapasPloomes', { itens: [{ deal: '9001', datas: { fatData: '2099-01-01' } }] }, tok.Lucca);
    expect(st.patches.filter((c) => c.StageId)).toEqual([]);
    expect(st.wins).toBe(0);
    expect(r.dados.itens[0]).toMatchObject({ ok: true, etapa: '18. Acabamento', ganho: false });
  });
});

describe('PCP: canal da OS e dias na etapa vêm do Ploomes (14/12)', () => {
  it('lê "Canais OS Principal" sem o ponto final e calcula desde quando o card está na etapa', () => {
    const { g } = logado();
    const l = g.Ploomes.linha({ Id: 1, Stage: { Name: '15. Preparação 1' }, DaysInStage: 4, OtherProperties: [{ FieldKey: 'deal_61C23BF2-F4AD-47C0-B7B1-1521BE64E2DE', ObjectValueName: 'Atacado .' }] });
    expect(l.canal).toBe('Atacado');
    const dias = Math.round((Date.now() - Date.parse(l.etapaDesde + 'T12:00:00-03:00')) / 864e5);
    expect(dias).toBeGreaterThanOrEqual(3); expect(dias).toBeLessThanOrEqual(5);
    expect(g.Ploomes.linha({ Id: 2, Stage: { Name: '14. Corte' } }).etapaDesde).toBe('');
  });
});

describe('PCP SP: gravação com cópia antiga do pedido não apaga o histórico', () => {
  it('aviso fixo da OS: cópia antiga não apaga; quem tira de propósito tira (17/12)', () => {
    const { g, tok } = logado();
    chamar(g, 'sync.aplicar', { tela: 'cfg', msg: 'acesso', mud: { Config: { acesso } } }, tok.Lucca);
    const base = pedido('pa');
    chamar(g, 'sync.aplicar', { tela: 'facp', mud: { PcpPedidos: { up: [base] } } }, tok.Lucca);
    const comAviso = Object.assign(JSON.parse(JSON.stringify(base)), { aviso: 'OS tem 254 pç; foram 250 para a oficina.', avisoPor: 'Lucca', avisoEm: '2026-12-17T09:00' });
    chamar(g, 'sync.aplicar', { tela: 'facp', mud: { PcpPedidos: { up: [comAviso] } } }, tok.Lucca);
    const velha = Object.assign(JSON.parse(JSON.stringify(base)), { saida: '2026-12-17' });
    chamar(g, 'sync.aplicar', { tela: 'facp', mud: { PcpPedidos: { up: [velha] } } }, tok.Bia);
    let p = chamar(g, 'dados.carregar', {}, tok.Lucca).dados.facp.find((x) => x.id === 'pa');
    expect(p).toMatchObject({ saida: '2026-12-17', aviso: 'OS tem 254 pç; foram 250 para a oficina.', avisoPor: 'Lucca' });
    const tira = Object.assign(JSON.parse(JSON.stringify(p)), { aviso: '', avisoPor: 'Bia', avisoEm: '2026-12-17T10:00' });
    chamar(g, 'sync.aplicar', { tela: 'facp', mud: { PcpPedidos: { up: [tira] } } }, tok.Bia);
    p = chamar(g, 'dados.carregar', {}, tok.Lucca).dados.facp.find((x) => x.id === 'pa');
    expect(p.aviso).toBe('');
  });
  it('linha do tempo e fichas de costura de outra pessoa ficam; _semJuntar apaga de propósito', () => {
    const { g, tok } = logado();
    chamar(g, 'sync.aplicar', { tela: 'cfg', msg: 'acesso', mud: { Config: { acesso } } }, tok.Lucca);
    const base = pedido('pj');
    expect(chamar(g, 'sync.aplicar', { tela: 'facp', mud: { PcpPedidos: { up: [base] } } }, tok.Lucca).ok).toBe(true);
    // Bia gera a ficha de costura
    const daBia = JSON.parse(JSON.stringify(base));
    daBia.log.push({ em: '2026-12-15T13:32', por: 'Bia', txt: 'Ficha de costura gerada · ASSESSORIA TESTE · 100 pç' });
    daBia.fcost = [{ em: '2026-12-15T13:32', quem: 'Bia', of: 'ASSESSORIA TESTE', qtd: 100 }];
    expect(chamar(g, 'sync.aplicar', { tela: 'facp', mud: { PcpPedidos: { up: [daBia] } } }, tok.Bia).ok).toBe(true);
    // Lucca, com a cópia de antes, registra a chegada
    const doLucca = JSON.parse(JSON.stringify(base));
    doLucca.saida = '2026-12-15'; doLucca.log.push({ em: '2026-12-15T13:44', por: 'Lucca', txt: 'Chegou na assessoria: — → 15/12/2026' });
    expect(chamar(g, 'sync.aplicar', { tela: 'facp', mud: { PcpPedidos: { up: [doLucca] } } }, tok.Lucca).ok).toBe(true);
    let p = chamar(g, 'dados.carregar', {}, tok.Lucca).dados.facp.find((x) => x.id === 'pj');
    expect(p.saida).toBe('2026-12-15');
    expect(p.fcost).toHaveLength(1);
    expect(p.log.map((l) => l.em)).toEqual(['2026-12-01T10:00', '2026-12-15T13:32', '2026-12-15T13:44'].filter((e) => p.log.some((l) => l.em === e)));
    expect(p.log.some((l) => /Ficha de costura gerada/.test(l.txt))).toBe(true);
    expect(p.log.some((l) => /Chegou na assessoria/.test(l.txt))).toBe(true);
    // limpeza autorizada: apaga mesmo
    const limpo = JSON.parse(JSON.stringify(p)); limpo.log = limpo.log.filter((l) => !/Chegou/.test(l.txt)); limpo._semJuntar = 1;
    expect(chamar(g, 'sync.aplicar', { tela: 'facp', mud: { PcpPedidos: { up: [limpo] } } }, tok.Lucca).ok).toBe(true);
    p = chamar(g, 'dados.carregar', {}, tok.Lucca).dados.facp.find((x) => x.id === 'pj');
    expect(p.log.some((l) => /Chegou/.test(l.txt))).toBe(false);
    expect(p._semJuntar).toBeUndefined();
  });
});

describe('PCP: Data do Faturamento e Entrega no cliente achadas pelo nome no Ploomes (18/12)', () => {
  it('lê as duas datas na leitura do funil e o endereço continua abaixo do limite', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const FAT = 'deal_11111111-2222-3333-4444-555555555555', ENT = 'deal_66666666-7777-8888-9999-000000000000';
    const urls = [];
    g.fetches.responder = (u) => {
      const d = decodeURIComponent(u); urls.push(u);
      if (d.includes('Fields?')) return { code: 200, body: JSON.stringify({ value: [{ Key: FAT, Name: 'Data do Faturamento' }, { Key: ENT, Name: 'Data de entrega no cliente ' }] }) };
      if (d.includes('Deals?') && /skip=0/.test(d)) return { code: 200, body: JSON.stringify({ value: [{ Id: 7001, Title: 'OS 777', StatusId: 1, Stage: { Name: '18. Acabamento' }, OtherProperties: [{ FieldKey: FAT, DateTimeValue: '2099-01-05T00:00:00-03:00' }, { FieldKey: ENT, DateTimeValue: '2026-12-18T00:00:00-03:00' }] }] }) };
      return { code: 200, body: JSON.stringify({ value: [] }) };
    };
    const r = chamar(g, 'pcp.ploomes', { forcar: true }, tok.Lucca);
    const x = r.dados.plo.find((y) => y.deal === '7001');
    expect(x.fatData).toBe('2099-01-05');
    expect(x.entCli).toBe('2026-12-18');
    expect(Math.max(...urls.filter((u) => u.includes('Deals')).map((u) => u.length))).toBeLessThan(2000);
    expect(JSON.parse(g.props.get('PLOOMES_CAMPOS_NOME'))).toMatchObject({ fatData: FAT, entCli: ENT });
  });
});

describe('PCP: tentativa automática no Ploomes não se repete (18/12)', () => {
  it('a mesma tentativa automática para o mesmo card só volta depois de 6 h, e não entra de novo no log', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    let patches = 0;
    g.fetches.responder = (url, o) => { const u = decodeURIComponent(url);
      if ((o.method || '').toLowerCase() === 'patch') { patches++; return { code: 200, body: '{}' }; }
      if (u.includes('DealsStages?')) return { code: 200, body: JSON.stringify({ value: [{ Id: 5, Name: '18. Acabamento' }] }) };
      if (u.includes('Deals?')) return { code: 200, body: JSON.stringify({ value: [{ Id: 9001, StatusId: 1, Stage: { Name: '18. Acabamento' }, OtherProperties: [] }] }) };
      return { code: 404, body: '' }; };
    const it1 = { itens: [{ deal: '9001', datas: { acabIni: '2026-12-10' } }], automatico: 1 };
    chamar(g, 'pcp.etapasPloomes', it1, tok.Lucca);
    const p1 = patches;
    const r2 = chamar(g, 'pcp.etapasPloomes', it1, tok.Lucca);
    expect(patches).toBe(p1);
    expect(r2.dados.itens[0]).toMatchObject({ pulado: true });
    // à mão (sem automatico) sempre vai
    chamar(g, 'pcp.etapasPloomes', { itens: it1.itens }, tok.Lucca);
    expect(patches).toBeGreaterThan(p1);
  });
});

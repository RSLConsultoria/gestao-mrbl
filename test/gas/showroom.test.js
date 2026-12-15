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

describe('Showroom: fotos anexadas aos cards no Ploomes', () => {
  it('lê os anexos dos cards da peça, fica só com imagens, tira repetidas e guarda 10 minutos', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    let vezes = 0;
    g.fetches.responder = (url, o) => {
      vezes++;
      expect(o.headers['User-Key']).toBe('chave-ficticia');
      const u = decodeURIComponent(url);
      expect(u).toContain('Attachments?$filter=DealId eq 11 or DealId eq 22');
      return { code: 200, body: JSON.stringify({ value: [
        { Id: 5, DealId: 11, FileName: 'frente.jpeg', ContentType: 'image/jpeg', ContentLength: 100, Url: 'https://exemplo.test/a5' },
        { Id: 4, DealId: 22, FileName: 'frente.jpeg', ContentType: 'image/jpeg', ContentLength: 100, Url: 'https://exemplo.test/a4' },
        { Id: 3, DealId: 11, FileName: 'ficha.pdf', ContentType: 'application/pdf', ContentLength: 50, Url: 'https://exemplo.test/a3' },
        { Id: 2, DealId: 22, FileName: 'costas.PNG', ContentType: null, ContentLength: 70, Url: 'https://exemplo.test/a2' },
        { Id: 1, DealId: 22, FileName: 'sem-link.jpg', ContentType: 'image/jpeg', ContentLength: 9, Url: null },
      ] }) };
    };
    const r = chamar(g, 'showroom.anexos', { cards: [11, '22', 11, 'x'] }, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(r.dados.fotos).toEqual([
      { id: 5, card: 11, nome: 'frente.jpeg', url: 'https://exemplo.test/a5' },
      { id: 2, card: 22, nome: 'costas.PNG', url: 'https://exemplo.test/a2' },
    ]);
    chamar(g, 'showroom.anexos', { cards: [22, 11] }, tok.Lucca);
    expect(vezes).toBe(1);
  });

  it('sem cards não chama o Ploomes; sem Diretoria, não recebe', () => {
    const { g, tok } = logado();
    g.Db.inserir('Config', { chave: 'acesso', valor: JSON.stringify(acesso) });
    g.fetches.responder = () => { throw new Error('não devia chamar'); };
    expect(chamar(g, 'showroom.anexos', { cards: [] }, tok.Cris).dados).toEqual({ fotos: [] });
    expect(chamar(g, 'showroom.anexos', { cards: [1] }, tok.Viviane).codigo).toBe('sem_permissao');
  });
});

describe('Showroom: referência que mudou no Ploomes não duplica a peça', () => {
  it('cada card fica com a peça atualizada por último; a linha antiga sem card sai', () => {
    const { g, tok } = logado();
    const sh = g.SpreadsheetApp.getActive().insertSheet('Showroom');
    sh.appendRow(['ref_mrbl', 'descricao', 'cards_json', 'atualizado_em']);
    const card = (id) => JSON.stringify(id.map((i) => ({ id: i, link: 'https://app10.ploomes.com/deal/' + i })));
    sh.appendRow(['226.01.00009X', 'CALÇA VELHA', card([7]), '2026-10-16T10:00:00.000Z']);          // coleção mudou: virou 127
    sh.appendRow(['127.01.00009X', 'CALÇA NOVA', card([7]), '2026-12-14T12:00:00.000Z']);
    sh.appendRow(['226.01.00010X', 'SAIA', card([8, 9]), '2026-10-01T10:00:00.000Z']);             // só um dos cards mudou
    sh.appendRow(['127.01.00010X', 'SAIA', card([9]), '2026-12-01T10:00:00.000Z']);
    sh.appendRow(['226.01.00011X', 'MESMA RODADA A', card([5]), '2026-12-01T10:00:00.000Z']);      // empate: fica tudo
    sh.appendRow(['226.01.00012X', 'MESMA RODADA B', card([5]), '2026-12-01T10:00:00.000Z']);
    sh.appendRow(['226.01.00013X', 'SEM CARD', '', '2026-01-01T10:00:00.000Z']);
    const c = chamar(g, 'showroom.carregar', {}, tok.Lucca).dados;
    expect(c.pecas.map((p) => p.ref_mrbl).sort()).toEqual(['127.01.00009X', '127.01.00010X', '226.01.00010X', '226.01.00011X', '226.01.00012X', '226.01.00013X']);
    expect(c.total).toBe(6);
    expect(c.pecas.find((p) => p.ref_mrbl === '226.01.00010X').cards.map((x) => x.id)).toEqual([8]);
    expect(c.pecas.some((p) => '_linha' in p)).toBe(false);
    // a linha antiga é apagada na aba (só o conteúdo, sem deslocar as outras) e fica no log
    expect(sh.rows.map((r) => r[0])).toEqual(['ref_mrbl', '', '127.01.00009X', '226.01.00010X', '127.01.00010X', '226.01.00011X', '226.01.00012X', '226.01.00013X']);
    const log = g.Db.todos('Logs').pop();
    expect(log).toMatchObject({ por: 'sistema', tela: 'showroom' });
    expect(log.txt).toContain('1 linha antiga apagada');
    expect(log.txt).toContain('226.01.00009X');
    // na próxima leitura não há mais nada a apagar
    const n = g.Db.todos('Logs').length;
    expect(chamar(g, 'showroom.carregar', {}, tok.Lucca).dados.total).toBe(6);
    expect(g.Db.todos('Logs').length).toBe(n);
  });
});

describe('Showroom: confere no Ploomes se os cards ainda existem', () => {
  function aba(g, linhas) {
    const sh = g.SpreadsheetApp.getActive().insertSheet('Showroom');
    sh.appendRow(['ref_mrbl', 'descricao', 'cards_json', 'atualizado_em']);
    linhas.forEach((l) => sh.appendRow(l));
    return sh;
  }
  const card = (ids) => JSON.stringify(ids.map((i) => ({ id: i, link: 'https://app10.ploomes.com/deal/' + i })));
  it('apaga a peça cujo card não existe mais (ou foi perdido) e guarda os vivos no cache', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const linhas = [['900.66.00001X', 'CALÇA TESTE', card([99]), '2026-12-01T10:00:00.000Z'], ['900.01.00002X', 'SAIA', card([5, 98]), '2026-12-01T10:00:00.000Z']];
    for (let i = 10; i < 20; i++) linhas.push(['900.02.000' + i + 'X', 'PEÇA ' + i, card([i]), '2026-12-01T10:00:00.000Z']);
    const sh = aba(g, linhas);
    let vezes = 0;
    g.fetches.responder = (url) => {
      vezes++;
      const u = decodeURIComponent(url);
      expect(u).toContain('StatusId ne 3');
      const vivos = [...u.matchAll(/Id eq (\d+)/g)].map((m) => +m[1]).filter((x) => x !== 99 && x !== 98);
      return { code: 200, body: JSON.stringify({ value: vivos.map((Id) => ({ Id })) }) };
    };
    const r = chamar(g, 'showroom.conferir', {}, tok.Lucca);
    expect(r.ok).toBe(true);
    expect(r.dados.removidas).toEqual(['900.66.00001X']);           // a saia tem outro card vivo: fica
    expect(sh.rows.find((x) => x[1] === 'CALÇA TESTE')).toBeUndefined();
    expect(sh.rows.some((x) => x[0] === '900.01.00002X')).toBe(true);
    expect(g.Db.todos('Logs').pop().txt).toContain('900.66.00001X');
    chamar(g, 'showroom.conferir', {}, tok.Lucca);                    // os vivos vêm do cache: só pergunta pelos mortos
    expect(vezes).toBe(2);
  });
  it('se o Ploomes não acha cards demais, não apaga nada', () => {
    const { g, tok } = logado();
    g.props.set('PLOOMES_USER_KEY', 'chave-ficticia');
    const sh = aba(g, [['900.01.00001X', 'A', card([1]), '2026-12-01T10:00:00.000Z'], ['900.01.00002X', 'B', card([2]), '2026-12-01T10:00:00.000Z']]);
    g.fetches.responder = () => ({ code: 200, body: JSON.stringify({ value: [] }) });
    const r = chamar(g, 'showroom.conferir', {}, tok.Lucca);
    expect(r.dados).toEqual({ removidas: [], aviso: 'muitos' });
    expect(sh.rows.filter((x) => x[0]).length).toBe(3);
  });
});

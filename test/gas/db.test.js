import { describe, it, expect } from 'vitest';
import { carregarServidor } from './carregar.js';

describe('Db', () => {
  it('insere, lê, atualiza e remove pela chave', () => {
    const { Db } = carregarServidor();
    Db.inserir('Fornecedores', { id: 'f1', nome: 'ENERGISA', cat: 'UTILIDADES', sub: '' });
    expect(Db.pegar('Fornecedores', 'f1')).toEqual({ id: 'f1', nome: 'ENERGISA', cat: 'UTILIDADES', sub: null });
    Db.atualizar('Fornecedores', 'f1', { sub: 'ENERGIA ELETRICA' });
    expect(Db.todos('Fornecedores')[0].sub).toBe('ENERGIA ELETRICA');
    Db.remover('Fornecedores', 'f1');
    expect(Db.todos('Fornecedores')).toEqual([]);
  });
  it('reverte o diário na ordem inversa', () => {
    const { Db } = carregarServidor();
    Db.inserir('Fornecedores', { id: 'f1', nome: 'A', cat: 'X', sub: '' });
    Db.iniciarDiario();
    Db.atualizar('Fornecedores', 'f1', { nome: 'B' });
    Db.inserir('Fornecedores', { id: 'f2', nome: 'C', cat: 'X', sub: '' });
    Db.remover('Fornecedores', 'f1');
    Db.reverter(Db.fecharDiario());
    expect(Db.todos('Fornecedores').map((f) => f.id + f.nome)).toEqual(['f1A']);
  });
  it('erro claro quando o registro não existe', () => {
    const { Db } = carregarServidor();
    expect(() => Db.atualizar('Contas', 'nao-existe', {})).toThrow('Registro não encontrado: Contas nao-existe');
  });
});

// 15/12/2026: datas viram texto sem Utilities.formatDate (Brasília UTC-3 fixo desde 2019) e Logs lê só o fim da aba
describe('Db · leitura rápida', () => {
  it('célula com data vira aaaa-mm-dd no horário de Brasília', () => {
    const g = carregarServidor();
    g.Db.inserir('Fornecedores', { id: 'f1', nome: 'X', cat: 'C', sub: '' });
    const sh = g.SpreadsheetApp.getActive().getSheetByName('Fornecedores');
    sh.rows[1][2] = new Date(Date.UTC(2026, 11, 15, 3, 0));   // 15/12 00:00 em Brasília
    expect(g.Db.todos('Fornecedores')[0].cat).toBe('2026-12-15');
    sh.rows[1][2] = new Date(Date.UTC(2026, 11, 15, 2, 59));  // 14/12 23:59 em Brasília
    expect(g.Db.todos('Fornecedores')[0].cat).toBe('2026-12-14');
    sh.rows[1][2] = new Date(Date.UTC(2018, 11, 1, 2, 0));    // horário de verão (antes de 2019): usa o formatDate
    expect(g.Db.todos('Fornecedores')[0].cat).toBe('2018-12-01');
  });
  it('carimbo de hora (Logs.em) que a planilha virou data volta com a hora (18/12)', () => {
    const g = carregarServidor();
    g.Logs.registrar('Lucca', 'pagar', 'teste');
    const sh = g.SpreadsheetApp.getActive().getSheetByName('Logs');
    sh.rows[sh.rows.length - 1][0] = new Date(Date.UTC(2026, 11, 18, 14, 31)); // 18/12 11:31 em Brasília
    expect(g.Db.ultimos('Logs', 1)[0].em).toBe('2026-12-18 11:31');
    // coluna de data comum continua só com o dia
    g.Db.inserir('Fornecedores', { id: 'f1', nome: 'X', cat: 'C', sub: '' });
    g.SpreadsheetApp.getActive().getSheetByName('Fornecedores').rows[1][2] = new Date(Date.UTC(2026, 11, 18, 14, 31));
    expect(g.Db.todos('Fornecedores')[0].cat).toBe('2026-12-18');
  });
  it('ultimos lê só as linhas do fim', () => {
    const g = carregarServidor();
    for (let i = 1; i <= 5; i++) g.Db.inserir('Fornecedores', { id: 'f' + i, nome: 'N' + i, cat: 'C', sub: '' });
    expect(g.Db.ultimos('Fornecedores', 2).map((x) => x.id)).toEqual(['f4', 'f5']);
    expect(g.Db.ultimos('Fornecedores', 50).length).toBe(5);
  });
});
describe('dataBr_', () => {
  it('com hora, no horário de Brasília', () => {
    const g = carregarServidor();
    expect(g.dataBr_(new Date(Date.UTC(2026, 11, 15, 16, 7)), true)).toBe('2026-12-15 13:07');
    expect(g.dataBr_(new Date(Date.UTC(2026, 0, 1, 2, 30)), true)).toBe('2025-12-31 23:30');
    expect(g.dataBr_(new Date(Date.UTC(2026, 0, 1, 2, 30)))).toBe('2025-12-31');
  });
});

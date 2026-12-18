import { describe, it, expect } from 'vitest';
import { carregarServidor } from './carregar.js';

// Fichas de acabamento (porta do n8n "Fichas de Acabamento - Semanal"). Dados fictícios (repositório público).
const OS_K = 'deal_C06992BA-FF1E-47A8-9330-5242026E691E';
const REF_K = 'deal_BDA9B977-176D-48FD-9F4D-6E8869D8286D';
const IDP_K = 'deal_648417CD-C1D0-476A-A142-6CE141F9429F';
const sem = { titulo: '21 a 23/12', itens: [
  { os: '900001', tipo: 'VAREJO', desc: 'PEÇA A', corte: 10, vUnit: 5, pedido: 50 },
  { os: '900002', tipo: 'PRÉ PRODUÇÃO', desc: 'PEÇA A', corte: 2, gap: 0 },
  { os: '', desc: 'linha sem OS' },
  { os: '900003', tipo: 'ATACADO', desc: 'PEÇA B', corte: 7, gap: 1 },
  { os: '900004', tipo: 'PRÉ-PRODUÇÃO', desc: 'PEÇA C', corte: 1 }
] };

describe('Fichas de acabamento', () => {
  it('pega só as linhas com OS e mantém o espaçamento da planilha', () => {
    const g = carregarServidor();
    const L = g.FichasAcab.linhasSemana_(sem);
    expect(L.map((l) => [l.os, l.gap, l.pre])).toEqual([['900001', 0, false], ['900002', 0, true], ['900003', 2, false], ['900004', 0, true]]);
    expect(L[0]).toMatchObject({ valor: 5, fat: 50, corte: 10 });
  });
  it('agrupa por referência MRBL: pré-produção só entra sozinha', () => {
    const g = carregarServidor();
    const L = g.FichasAcab.linhasSemana_(sem);
    const deal = (id, ref, idp, st) => ({ Id: id, StatusId: st || 1, OtherProperties: [{ FieldKey: REF_K, StringValue: ref }, { FieldKey: IDP_K, StringValue: idp }] });
    const r = g.FichasAcab.agrupar_(L, [
      { value: [deal(1, 'R1', 'card 123456')] }, { value: [deal(2, 'r1', '')] }, { value: [] }, { value: [deal(4, 'R2', 'x'), deal(9, 'R2', 'x', 2)] }
    ]);
    expect(r.grupos.map((x) => [x.ref, x.linhas.map((l) => l.os), x.puladasPre, x.cardId])).toEqual([['R1', ['900001'], ['900002'], 123456], ['R2', ['900004'], [], 0]]);
    expect(r.problemas.naoAchadas).toEqual(['OS 900003 · PEÇA B']);
    expect(r.problemas.variosCards[0]).toContain('usei o 4');
  });
  it('previsão de entrega: a tabela da aba OFF com mais OS em comum', () => {
    const g = carregarServidor();
    const L = [{ os: '900001' }, { os: '900003' }];
    const off = [['PREVISÃO 21 a 23/12'], ['OS', 'PREVISÃO ENTREGA'], ['111', '20/12'],
      ['PREVISÃO 14 a 18/12'], ['OS', 'PREVISÃO ENTREGA'], ['0900001', 46378], ['C900003', ' 22/12 ']];
    expect(g.FichasAcab.previsao_(off, 'PREVISÃO 21 a 23/12', L)).toEqual({ 900001: '22/12', 900003: '22/12' });
    expect(() => g.FichasAcab.previsao_([['PREVISÃO 1 a 2/1']], 'x', L)).toThrow();
  });
  it('confere se a semana é a atual ou a seguinte', () => {
    const g = carregarServidor();
    expect(g.FichasAcab.conferirSemana_('PREVISÃO 21 a 23/12', '2026-12-18').semanaOk).toBe(true);
    expect(g.FichasAcab.conferirSemana_('PREVISÃO 14 a 18/12', '2026-12-18').semanaOk).toBe(true);
    const r = g.FichasAcab.conferirSemana_('PREVISÃO 07 a 11/12', '2026-12-18');
    expect(r.semanaOk).toBe(false);
    expect(r.avisoSemana).toContain('14/12');
    expect(g.FichasAcab.conferirSemana_('PREVISÃO 29/12 a 02/01', '2026-12-28').semanaOk).toBe(true);
  });
  it('gera: busca a OS com as variantes, o card e a proposta, e grava no log', () => {
    const g = carregarServidor();
    g.Sync.podePcp = () => true;
    g.props.set('PLOOMES_USER_KEY', 'k');
    g.PlanilhaFat.arquivos_ = () => ({});
    g.PlanilhaFat.lerXlsx_ = () => ({ 'SEMANAL 2026': [] });
    g.PlanilhaFat.semanalDe_ = () => [{ semanas: [sem] }];
    g.fetches.responder = (url) => {
      const u = decodeURIComponent(url);
      if (/Deals\?\$filter=PipelineId/.test(u)) return { code: 200, body: JSON.stringify({ value: /'900001'/.test(u) ? [{ Id: 1, StatusId: 1, OtherProperties: [{ FieldKey: REF_K, StringValue: 'R1' }, { FieldKey: IDP_K, StringValue: '123456' }] }] : [] }) };
      if (/Deals\?\$filter=Id eq 123456/.test(u)) return { code: 200, body: JSON.stringify({ value: [{ Id: 123456, LastQuoteId: 77 }] }) };
      if (/Quotes\?\$filter=Id eq 77/.test(u)) return { code: 200, body: JSON.stringify({ value: [{ Id: 77, QuoteNumber: 5, Sections: [{ Code: 8, Products: [] }, { Code: 2, Products: [] }] }] }) };
      return { code: 404, body: '' };
    };
    const r = g.FichasAcab.gerar({ ano: 2026, semana: '21 a 23/12' }, { usuario: 'Lucca' });
    expect(r.grupos.length).toBe(1);
    expect(r.grupos[0].quote.Sections.map((s) => s.Code)).toEqual([8]);
    expect(r.avisoOff).toContain('OFF - EM ACABAMENTO');
    const busca = decodeURIComponent(g.fetches.feitos.find((f) => /900001/.test(decodeURIComponent(f.url))).url);
    expect(busca).toContain("o/StringValue eq '0900001'");
    expect(busca).toContain("o/StringValue eq 'C900001'");
    expect(g.Db.todos('Logs').some((l) => /Fichas de acabamento geradas: semana 21 a 23\/12/.test(l.txt))).toBe(true);
  });
});

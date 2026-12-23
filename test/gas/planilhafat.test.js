import { describe, it, expect } from 'vitest';
import { carregarServidor } from './carregar.js';

// Planilha de faturamento do SharePoint (18/12/2026). Números fictícios (repositório público).
const WB = '<workbook><sheets><sheet name="SEMANAL 2026" sheetId="1" r:id="rId1"/><sheet name="OUTRA" sheetId="2" r:id="rId2"/></sheets></workbook>';
const RELS = '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml" Type="x"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml" Type="x"/></Relationships>';
const SS = '<sst><si><t>OS</t></si><si><t>CLIENTE X</t></si><si><r><t>VESTIDO</t></r><r><t xml:space="preserve"> A&amp;B</t></r></si><si><t>PREVISÃO</t></si><si><t>DEZEMBRO</t></si></sst>';
const c = (ref, v, t) => '<c r="' + ref + '"' + (t ? ' t="' + t + '"' : '') + '><v>' + v + '</v></c>';
const SH = '<worksheet><sheetData>' +
  '<row r="1">' + c('C1', 0, 's') + '</row>' +
  '<row r="2">' + c('C2', 900001) + c('D2', 1, 's') + c('F2', 2, 's') + c('G2', 100) + c('J2', 60) + c('K2', 6000) + c('L2', 46370) + c('M2', 111) + '</row>' +
  '<row r="3">' + c('C3', 900001) + c('D3', 1, 's') + c('F3', 2, 's') + c('G3', 100) + c('J3', 38) + c('K3', 3800) + '<c r="L3" t="inlineStr"><is><t>17/12/2026</t></is></c>' + c('M3', 112) + '</row>' +
  '<row r="4">' + c('C4', 3, 's') + c('D4', 1, 's') + c('F4', 2, 's') + c('J4', 500) + c('K4', 1) + '</row>' +
  '<row r="5">' + c('C5', '900002') + c('D5', 1, 's') + c('F5', 2, 's') + c('J5', 40) + c('K5', 4000) + c('L5', 46371) + c('M5', 113) + '</row>' +
  '<row r="6">' + c('I6', 4, 's') + c('J6', 999) + c('K6', 99999) + '</row>' +
  '</sheetData></worksheet>';

describe('Planilha de faturamento do SharePoint', () => {
  it('lê o .xlsx (texto compartilhado, inline e números) e soma o faturado por OS, sem previsão e totais', () => {
    const g = carregarServidor();
    const abas = g.PlanilhaFat.lerXlsx_({ 'xl/workbook.xml': WB, 'xl/_rels/workbook.xml.rels': RELS, 'xl/sharedStrings.xml': SS, 'xl/worksheets/sheet1.xml': SH, 'xl/worksheets/sheet2.xml': SH }, (n) => /^SEMANAL/.test(n));
    expect(Object.keys(abas)).toEqual(['SEMANAL 2026']);
    expect(abas['SEMANAL 2026'][1][5]).toBe('VESTIDO A&B');
    const m = g.PlanilhaFat.porOs_(abas);
    expect(m['900001']).toMatchObject({ qtd: 98, valor: 9800, data: '2026-12-17' });
    expect(m['900001'].nfs).toEqual(['111', '112']);
    expect(m['900002']).toMatchObject({ qtd: 40, data: '2026-12-15' });
    expect(Object.keys(m).sort()).toEqual(['900001', '900002']);
  });
  it('só fatura card aberto com 95% ou mais do corte real; parcial não mexe', () => {
    const g = carregarServidor();
    const porOs = { 900001: { qtd: 98, valor: 1, data: '2026-12-17', nfs: ['111'] }, 900002: { qtd: 40, valor: 1, data: '2026-12-15', nfs: ['113'] } };
    const linhas = [
      { deal: '1', os: '0900001', status: 1, etapaOrd: 19, qtd: 100 },
      { deal: '2', os: '900002', status: 1, etapaOrd: 18, qtd: 100 },
      { deal: '3', os: '900001', status: 2, etapaOrd: 19, qtd: 100 },
      { deal: '4', os: '900001', status: 1, etapaOrd: 18, qtd: 100, fatData: '2026-12-10' }
    ];
    const r = g.PlanilhaFat.faturados_(linhas, porOs);
    expect(r.itens.map((x) => [x.deal, x.datas.fatData])).toEqual([['1', '2026-12-17']]);
    expect(r.parciais.map((x) => x.deal)).toEqual(['2']);
  });
  it('sem o link nas propriedades do script não faz nada', () => {
    const g = carregarServidor();
    expect(g.PlanilhaFat.conferir_([], { usuario: 'Lucca' }, true)).toMatchObject({ feito: false, motivo: 'sem link' });
  });
});

describe('Espelho do Semanal (18/12)', () => {
  it('monta meses e semanas como na planilha (mais recente primeiro), com facções e totais', () => {
    const g = carregarServidor();
    const L = [
      [],
      [null, null, 'PREVISÃO 16 a 19/11'],
      [null, 'BP', 'OS', 'MARCA', 'TIPO', 'DESCRIÇÃO', 'CORTE REAL', 'Valor', 'Fat. Pedido', 'Qtd', 'Faturado', 'Data Fat.', 'NF'],
      [null, 1818, 900001, 'CLIENTE X', 'PRODUÇÃO', 'CALÇA', 100, 10, 1000, 98, 980, 46344, '111', '21/11 E 23/11'],
      [null, 1823, 900002, 'CLIENTE Y', 'VAREJO', 'BLUSA', 50, 20, 1000, null, 0],
      [null, null, null, null, null, null, 150, null, 2000, 98, 980],
      [null, null, 'PREVISÃO 09 a 13/11'],
      [null, 1, 900003, 'CLIENTE Z', 'ATACADO', 'SAIA', 10, 5, 50, 10, 50, 46337, '110'],
      [null, null, null, null, null, null, null, null, 'NOVEMBRO', 108, 1030, null, 'PREVISÃO', 200, 2000],
      [null, null, null, null, null, null, null, null, 'BRAG. PTA', 10, 50, null, null, 0.05, 0.025],
      [null, null, null, null, null, null, null, null, 'SÃO PAULO', 98, 980],
      [null, null, 'PREVISÃO 26 a 30/10'],
      [null, 1, 900004, 'CLIENTE Z', 'ATACADO', 'TOP', 5, 5, 25, 5, 25, 46325, '100'],
      [null, null, null, null, null, null, null, null, 'OUTUBRO', 5, 25],
    ];
    const M = g.PlanilhaFat.semanalDe_(L, 2026);
    expect(M.map((m) => m.mes)).toEqual(['2026-11', '2026-10']);
    expect(M[0]).toMatchObject({ nome: 'NOVEMBRO', pecas: 108, valor: 1030, metaPecas: 200, metaValor: 2000 });
    expect(M[0].faccoes.map((f) => f.nome)).toEqual(['Bragança', 'São Paulo']);
    expect(M[0].semanas.map((w) => w.titulo)).toEqual(['16 a 19/11', '09 a 13/11']);
    expect(M[0].semanas[0].itens.map((x) => x.os)).toEqual(['900001', '900002']);
    expect(M[0].semanas[0].itens[0]).toMatchObject({ qtd: 98, valor: 980, nf: '111', agend: '21/11 E 23/11' });
    expect(M[0].semanas[0].tot).toEqual({ corte: 150, pedido: 2000, qtd: 98, valor: 980 });
    expect(M[1].semanas[0].itens[0].os).toBe('900004');
  });
  it('link de compartilhamento do SharePoint vira link de download', () => {
    const g = carregarServidor();
    expect(g.PlanilhaFat.linkDownload_('https://x-my.sharepoint.com/:x:/g/personal/a_b_c/AbC-9_x?e=1')).toBe('https://x-my.sharepoint.com/personal/a_b_c/_layouts/15/download.aspx?share=AbC-9_x');
    expect(g.PlanilhaFat.linkDownload_('https://x-my.sharepoint.com/personal/a/_layouts/15/download.aspx?share=AbC')).toBe('https://x-my.sharepoint.com/personal/a/_layouts/15/download.aspx?share=AbC');
  });
  it('conferência automática fica ligada (23/12) e só para quando desligada', () => {
    const g = carregarServidor();
    g.props.set('FATURAMENTO_PLANILHA_URL', 'https://x');
    g.props.set('FATPLAN_ATIVO', '0');
    expect(g.PlanilhaFat.conferir_([], { usuario: 'Lucca' }, true)).toMatchObject({ feito: false, motivo: 'desligado' });
    g.props.delete ? g.props.delete('FATPLAN_ATIVO') : g.props.set('FATPLAN_ATIVO', '');
    let r; try { r = g.PlanilhaFat.conferir_([], { usuario: 'Lucca' }, true); } catch (e) { r = { erro: String(e) }; }
    expect(r.motivo).not.toBe('desligado');
  });
});

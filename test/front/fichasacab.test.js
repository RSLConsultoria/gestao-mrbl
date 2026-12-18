import { describe, it, expect } from 'vitest';
import { htmlFichas, tabelaSecao, rotulosGrade, tabelaMoldes, nomeArquivo } from '../../src/app/fichasacab.js';

const P = (k, v) => ({ FieldKey: 'quote_product_' + k, StringValue: v });
const deal = { Id: 1, ContactName: 'CLIENTE X', OtherProperties: [
  { FieldKey: 'deal_BDA9B977-176D-48FD-9F4D-6E8869D8286D', StringValue: 'R1' },
  { FieldKey: 'deal_9BC5A42B-449E-4D79-ADA8-FA4FA3412CE8', ObjectValueName: 'ALFA' },
  { FieldKey: 'deal_6426BE38-F637-473D-A8D3-1300BBBB3D95', IntegerValue: 4 },
  { FieldKey: 'deal_271B884E-8F37-4B75-8155-4DE0B5F1BAFD', IntegerValue: 6 },
  { FieldKey: 'deal_763F320A-7294-4E4E-A7C8-ABD2A0142A07', ObjectValueName: 'Mostruário' }
] };
const base = () => ({ periodo: 'PREVISÃO 21 a 23/12', semana: '21 a 23/12', semanaOk: true, totalOs: 2, previsao: { 900001: '22/12' },
  linhas: [{ os: '900001', bp: '1', marca: 'M', tipo: 'VAREJO', desc: 'PEÇA', corte: 10, valor: 5, fat: 50, gap: 0 }, { os: '900003', corte: 3, fat: 9, gap: 2 }],
  grupos: [{ ref: 'R1', principalOs: '900001', cardId: 0, campoIdCardProposta: null, puladasPre: ['900002'], linhas: [{ os: '900001', tipo: 'VAREJO', deal }] }],
  problemas: { naoAchadas: ['OS 900003 · X'], variosCards: [], erros: [] } });

describe('Fichas de acabamento (PDF)', () => {
  it('resumo repete as linhas em branco da planilha e soma corte e pedido; a ficha sai com aviso sem proposta', () => {
    const h = htmlFichas(base());
    expect((h.match(/<tr class="sep">/g) || []).length).toBe(4);   // 2 linhas em branco × 2 páginas de resumo
    expect(h).toContain('TOTAL — 2 OS');
    expect(h).toContain('R$ 59,00');
    expect(h).toContain('22/12');
    expect(h).toContain('está vazio — não sei de qual card puxar a proposta');
    expect(h).toContain('MOSTRUÁRIO');
    expect(h).toContain('Não achei no funil Produção: OS 900003 · X');
    expect(h).toContain('Pré-produção sem ficha própria');
    expect(h).toContain('<title>Fichas de Acabamento - 21 a 23-12</title>');
    expect(nomeArquivo(base())).toBe('Fichas de Acabamento - 21 a 23-12');
    expect(h).not.toContain('#0070C0');
  });
  it('grade ALFA sem 7º tamanho; coluna vazia some; botão em RESERVA não mostra caseado', () => {
    expect(rotulosGrade('ALFA (PP a XG)')[6]).toBe(null);
    expect(rotulosGrade('34 a 46')[0]).toBe('34');
    const quote = { Sections: [{ Code: 6, Products: [
      { Id: 2, Ordination: 2, ProductName: 'BOTAO B', OtherProperties: [P('5579FD97-1AEC-42ED-97E5-01E7CA27EA5A', 'ACABAMENTO'), P('2FA318D0-DB6E-466F-B7DA-7C5C72CE5F3F', 'RESERVA'), P('AA8A7940-4BF2-49DB-AD01-1157B61B5AF7', 'SIM')] },
      { Id: 1, Ordination: 1, ProductName: 'BOTAO A', OtherProperties: [P('5579FD97-1AEC-42ED-97E5-01E7CA27EA5A', 'ACAB'), P('2FA318D0-DB6E-466F-B7DA-7C5C72CE5F3F', 'FRENTE'), P('AA8A7940-4BF2-49DB-AD01-1157B61B5AF7', '-')] },
      { Id: 3, ProductName: 'BOTAO COSTURA', OtherProperties: [P('5579FD97-1AEC-42ED-97E5-01E7CA27EA5A', 'COSTURA')] }
    ] }] };
    const MOD = { code: 6, titulo: 'BOTÃO E FIVELA', filtro: (p) => /ACAB/.test(p.OtherProperties.map((x) => x.StringValue).join(' ')), c: [['PRODUTO', (p) => p.ProductName], ['LOCAL', (p) => (p.OtherProperties.find((x) => /2FA318D0/.test(x.FieldKey)) || {}).StringValue || ''], ['COR', () => '']] };
    const t = tabelaSecao(MOD, quote);
    expect(t.indexOf('BOTAO A')).toBeLessThan(t.indexOf('BOTAO B'));
    expect(t).not.toContain('BOTAO COSTURA');
    expect(t).not.toContain('>COR<');
    expect(tabelaSecao(MOD, { Sections: [] })).toBe(null);
  });
  it('quantidade de moldes: tira a linha de título e respeita colspan', () => {
    const t = tabelaMoldes('<table><tr><td colspan="3">QUANTIDADE DE MOLDES</td></tr><tr><th>TECIDO</th><th colspan="2">PEÇAS</th></tr><tr><td>A</td><td>2</td><td>3</td></tr><tr><td></td></tr></table>');
    expect(t).toContain('colspan="3">QUANTIDADE DE MOLDES');
    expect((t.match(/QUANTIDADE DE MOLDES/g) || []).length).toBe(1);
    expect(t).toContain('<th colspan="2">PEÇAS</th>');
  });
});

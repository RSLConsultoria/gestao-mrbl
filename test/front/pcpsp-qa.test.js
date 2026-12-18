import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// QA do PCP (15/12/2026). src/app/pcpsp.js é gerado a partir do protótipo: estes testes barram a publicação
// se a geração trouxer de volta o que o QA tirou.
const src = fs.readFileSync(path.join(process.cwd(), 'src/app/pcpsp.js'), 'utf8');
describe('PCP: correções do QA continuam no arquivo gerado', () => {
  it('"Assessorias perto de desabastecer" não completa com assessorias e datas simuladas', () => {
    expect(src).not.toMatch(/FACP_DSB_SIM/);
    expect(src).not.toMatch(/sim:\s*1\s*\}/);
  });
  it('textos: singular/plural no título e sem o nome antigo "Facções" ao excluir', () => {
    expect(src).not.toMatch(/excluído de Facções/);
    expect(src).toMatch(/atr\.length === 1 \? ' atrasado' : ' atrasados'/);
  });
});

import { criarPcpSp } from '../../src/app/pcpsp.js';
const ctxDe = (S, extra) => new Proxy(Object.assign({ getS: () => S, view: {}, esc: (x) => String(x), dmy: (d) => d.split('-').reverse().join('/'), HOJE: '2026-12-15', act: (m, fn) => fn(), toast: () => {} }, extra || {}),
  { get: (o, k) => (k in o ? o[k] : () => '') });

describe('PCP: decisões do Lucca depois do QA (15/12)', () => {
  it('data acordada no passado ou antes da chegada: aceita, com aviso', () => {
    const P = criarPcpSp(ctxDe({}));
    expect(P.acwTexto('2026-12-01', '')).toMatch(/já passou/);
    expect(P.acwTexto('2026-12-20', '2026-12-22')).toMatch(/antes da chegada na assessoria \(22\/12\/2026\)/);
    expect(P.acwTexto('2026-12-20', '2026-12-10')).toBe('');
    expect(src).not.toMatch(/O início da costura não pode ser depois da data acordada/);
    expect(src).not.toMatch(/A data acordada não pode ser antes da chegada na assessoria/);
  });
  it('status "Aguardando chegada" para pedido alocado que ainda não chegou na assessoria', () => {
    expect(src).toMatch(/return p\.saida \? 'naof' : 'agu'/);
    expect(src).toMatch(/agu: 'Aguardando chegada'/);
  });
  it('Excluir OS só para administrador', () => {
    expect(src).toMatch(/ctx\.admin \? '<button type="button" class="btn del ghost" data-facp="del">/);
    expect(src).toMatch(/\(a === 'del' \|\| a === 'delok'\) && !ctx\.admin\) return/);
  });
  it('chegada no acabamento leva o card para Acabamento no Ploomes (só com todas as partes chegadas)', async () => {
    const chamadas = [];
    const api = { chamar: (acao, d) => { chamadas.push([acao, d]); return Promise.resolve({ itens: [] }); } };
    const S = { pcp: true, facp: [
      { id: 'a', deal: '1', os: '10', oficina: 'ALBARO', qtd: 10, chegadas: [{ data: '2026-12-12', qtd: 4 }], log: [] },
      { id: 'b', deal: '2', os: '20', oficina: 'ALBARO', qtd: 10, log: [] },
      { id: 'c', deal: '3', os: '30', oficina: 'ALBARO', qtd: 5, entrega: '2026-12-14', log: [] }, { id: 'd', deal: '3', os: '30', oficina: 'CELESTINO', qtd: 5, log: [] }],
      pcpPlo: [{ deal: '1', etapaOrd: 17 }, { deal: '2', etapaOrd: 17 }, { deal: '3', etapaOrd: 17 }] };
    const P = criarPcpSp(ctxDe(S, { api }));
    P.antesDeSalvar();
    await new Promise((r) => setTimeout(r, 20));
    const et = chamadas.filter(([a]) => a === 'pcp.etapasPloomes').flatMap(([, d]) => d.itens);
    expect(et).toEqual([{ deal: '1', datas: { acabIni: '2026-12-12' } }]);
  });
});

describe('PCP › Produção: uma rolagem só na tela (17/12)', () => {
  const css = fs.readFileSync(path.join(process.cwd(), 'src/styles/pcpsp.css'), 'utf8');
  it('colunas do funil sem rolagem própria', () => {
    const col = (css.match(/body\.pcpx \.pr-col\{[^}]*\}/) || [''])[0], cards = (css.match(/body\.pcpx \.pr-cards\{[^}]*\}/) || [''])[0];
    expect(col).not.toMatch(/max-height/);
    expect(cards).not.toMatch(/overflow-y/);
  });
});

describe('PCP: gravações automáticas no Ploomes avisam o servidor (17/12)', () => {
  it('costura, acabamento e faturado mandam automatico: 1', () => {
    expect((src.match(/'pcp\.etapasPloomes', \{ itens: itens\.slice\(0, 20\), automatico: 1 \}/g) || []).length).toBe(3);
  });
});

describe('PCP › Gantt mostra a data acordada (18/12)', () => {
  it('faixa do prazo combinado, marca e texto "até dd/mm"', () => {
    expect(src).toMatch(/class="gplan"/);
    expect(src).toMatch(/' · até ' \+ dm\(ac\)/);
    expect(src).toMatch(/class="gacd"/);
  });
});

describe('PCP: Data do faturamento no card da OS vai para o Ploomes (18/12)', () => {
  it('editor das datas tem previsão, data do faturamento e entrega no cliente; Mover para faturamento grava a data do faturamento', () => {
    expect(src).toMatch(/const FPE_DATAS = \[[^\]]*'fatData', 'entCli'\]/);
    expect(src).toMatch(/inp\('fatData', 'Data do faturamento'\)/);
    expect(src).toMatch(/datas: \{ fatData: data \}/);
    expect(src).toMatch(/datas: fim \? \{ acabFim: fim \} : \{ fatData: fat \}/);
    expect(src).not.toMatch(/datas: \{ prevFat: data \}/);
  });
});

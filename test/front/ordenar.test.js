// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { _int } from '../../src/app/ordenar.js';

const tab = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.querySelector('table'); };
const col = (t, i) => [...t.tBodies[0].rows].map((r) => r.cells[i] ? r.cells[i].textContent : '#');

describe('ordenar tabelas pelo título', () => {
  it('reconhece número, dinheiro, peças e datas', () => {
    expect(_int.comoNumero('R$ 1.234,56')).toBe(1234.56);
    expect(_int.comoNumero('-R$ 10,00')).toBe(-10);
    expect(_int.comoNumero('1.359 pç')).toBe(1359);
    expect(_int.comoNumero('12,5%')).toBe(12.5);
    expect(_int.comoNumero('15. Preparação 1')).toBe(null);
    expect(_int.comoData('05/12/2026')).toBeLessThan(_int.comoData('10/12/2026'));
    expect(_int.comoData('31/01/2027')).toBeGreaterThan(_int.comoData('10/12/2026'));
  });
  it('ordena crescente, decrescente e volta ao original; vazio vai para o fim', () => {
    const t = tab('<table><thead><tr><th>OS</th><th>Qtd</th></tr></thead><tbody>' +
      '<tr><td>B</td><td>1.200 pç</td></tr><tr><td>A</td><td>—</td></tr><tr><td>C</td><td>80 pç</td></tr></tbody></table>');
    _int.ordenar(t, 1, 'asc'); expect(col(t, 0)).toEqual(['C', 'B', 'A']);
    _int.ordenar(t, 1, 'desc'); expect(col(t, 0)).toEqual(['B', 'C', 'A']);
    _int.ordenar(t, 1, ''); expect(col(t, 0)).toEqual(['B', 'A', 'C']);
  });
  it('linhas de grupo (colspan) ficam no lugar e cada grupo ordena sozinho', () => {
    const t = tab('<table><thead><tr><th>OS</th><th>Data</th></tr></thead><tbody>' +
      '<tr><td colspan="2">G1</td></tr><tr><td>x</td><td>10/12</td></tr><tr><td>y</td><td>02/12</td></tr>' +
      '<tr><td colspan="2">G2</td></tr><tr><td>z</td><td>20/11</td></tr><tr><td>w</td><td>01/11</td></tr></tbody></table>');
    _int.ordenar(t, 1, 'asc');
    expect(col(t, 0)).toEqual(['G1', 'y', 'x', 'G2', 'w', 'z']);
  });
  it('mapeia colunas com cabeçalho em duas linhas', () => {
    const t = tab('<table><thead><tr><th rowspan="2">OS</th><th colspan="2">Corte</th></tr><tr><th>Início</th><th>Fim</th></tr></thead><tbody></tbody></table>');
    const m = [..._int.mapaCabecalho(t).entries()].map(([th, c]) => th.textContent + c);
    expect(m.sort()).toEqual(['Fim2', 'Início1', 'OS0']);
  });
});

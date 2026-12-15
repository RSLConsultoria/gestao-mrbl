import { describe, it, expect } from 'vitest';
import { criarPcpSp } from '../../src/app/pcpsp.js';

// O Showroom (Diretoria) gera a ficha com o fichaDoc do PCP: se ele sumir do objeto, o "Gerar ficha" quebra.
describe('PCP SP: fichaDoc fica disponível para o Showroom', () => {
  it('o objeto do PCP expõe fichaDoc(D, titulo) e o título vai no PDF', () => {
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const P = criarPcpSp(new Proxy({ getS: () => ({}), view: {}, esc }, { get: (o, k) => (k in o ? o[k] : () => '') }));
    expect(typeof P.fichaDoc).toBe('function');
    const html = P.fichaDoc({ paginas: [{ nome: 'Capa', html: '<p>capa</p>', extra: true }], deal: { OtherProperties: [] }, quote: { OtherProperties: [] }, imgs: {}, proposta: {} }, 'Ficha 900.01.00001X TESTE');
    expect(html).toContain('<title>Ficha 900.01.00001X TESTE</title>');
    expect(html.indexOf('ACABAMENTO')).toBeLessThan(html.indexOf('CAPA'));
  });

  it('página extra: tabelas de moldura saem e as tabelas ficam uma embaixo da outra', () => {
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const P = criarPcpSp(new Proxy({ getS: () => ({}), view: {}, esc }, { get: (o, k) => (k in o ? o[k] : () => '') }));
    const html = '<table><tr><td><table><tr><td>FICHA MESTRE</td><td>REF</td></tr></table><table><tr><td>DESC</td></tr><tr><td>CONSUMO</td></tr></table></td>' +
      '<td><table><tr><th colspan="2">TECIDOS</th></tr><tr><td>A</td><td>B</td></tr></table></td></tr></table><table><tr><td><table><tr><th colspan="2">ZÍPER</th></tr><tr><td>Z</td><td>1</td></tr></table></td></tr></table>';
    const doc = P.fichaDoc({ paginas: [{ nome: 'Consumo', html, extra: true }], deal: { OtherProperties: [] }, quote: { OtherProperties: [] }, imgs: {}, proposta: {} }, 't');
    const d = new DOMParser().parseFromString(doc, 'text/html');
    const pg = [...d.querySelectorAll('.pg.ext')][0];
    expect(pg.querySelector('.band').textContent).toBe('CONSUMO');
    expect(pg.querySelectorAll('table table')).toHaveLength(0);
    expect([...pg.querySelectorAll('.cp > table')].map((t) => t.querySelector('th.lb').textContent)).toEqual(['TECIDOS', 'ZÍPER']);
    expect(pg.querySelector('.topo').textContent).toContain('FICHA MESTRE');
  });
});

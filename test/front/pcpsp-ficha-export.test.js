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
});

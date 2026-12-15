import { describe, it, expect } from 'vitest';
import { criarPcpSp } from '../../src/app/pcpsp.js';

// Links diretos (#/pcp/os/<OS>): o telas.js usa PCP.abrirPedido e PCP.itemAtual.
// src/app/pcpsp.js é gerado pela sessão do PCP: se a geração tirar essas funções, este teste barra a publicação.
describe('PCP: funções usadas pelos links diretos', () => {
  it('abrirPedido abre o card do pedido e itemAtual devolve o pedido aberto', () => {
    const view = {}; let rend = 0;
    const S = { facp: [{ id: 'fp1', os: '501', log: [] }] };
    const P = criarPcpSp(new Proxy({ getS: () => S, view, render: () => { rend++; } }, { get: (o, k) => (k in o ? o[k] : () => '') }));
    expect(typeof P.abrirPedido).toBe('function');
    expect(typeof P.itemAtual).toBe('function');
    expect(P.itemAtual()).toBe(null);
    expect(P.abrirPedido('fp1')).toBe(true);
    expect(view.modal).toBe('facp');
    expect(P.itemAtual()).toBe('fp1');
    expect(rend).toBe(1);
    expect(P.abrirPedido('naoexiste')).toBe(false);
  });
});

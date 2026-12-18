import { describe, it, expect } from 'vitest';
import { AREAS, versaoApp } from '../../src/versao.js';

describe('versão do sistema (18/12)', () => {
  it('número principal = áreas da empresa no sistema; depois do ponto = publicações desde a última área', () => {
    expect(AREAS.map((a) => a.n)).toEqual(AREAS.map((a, i) => i + 1));
    expect(AREAS.map((a) => a.area)).toEqual(['Financeiro', 'Diretoria', 'RH', 'PCP', 'Compras']);
    expect(versaoApp({ publicacoes: 101, commit: 'abc1234', data: '18/12/2026' }).texto).toBe('Versão 5.101');
    expect(versaoApp({}).texto).toBe('Versão 5');
    expect(versaoApp({ publicacoes: 3, commit: 'abc1234' }).detalhe).toMatch(/5 = Compras \(10\/12\/2026\).*publicação abc1234/);
  });
});

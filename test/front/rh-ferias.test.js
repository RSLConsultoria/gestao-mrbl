import { describe, it, expect } from 'vitest';
import { feriasDe, feriasValor, checarGozo, fMeses } from '../../src/app/rh-ferias.js';

// Pessoas fictícias (repositório público).
const comRel = () => ({ adm: '2022-09-19', fer: { base: '2026-10-29', per: [
  { aqI: '2024-09-19', aqF: '2025-09-18', dias: 10, gzF: '2026-09-18', prazo: '2026-09-09' },
  { aqI: '2025-09-19', aqF: '2026-09-18', dias: 30, gzF: '2027-09-18', prazo: '2027-08-20' },
  { aqI: '2026-09-19', aqF: '2027-09-18', dias: 2.5, gzF: '2028-09-18', prazo: '' }] }, gozos: [] });

describe('RH › Férias: períodos e situação', () => {
  it('usa o saldo do relatório nos períodos fechados e acumula o período em formação até hoje', () => {
    const F = feriasDe(comRel(), '2026-12-08');
    expect(F.per.map((x) => [x.aqI, x.disp, x.sit])).toEqual([
      ['2024-09-19', 10, 'dobro'], ['2025-09-19', 30, 'prazo'], ['2026-09-19', 7.5, 'form']]);
    expect(F.per[1].prazo).toBe('2027-08-20');
  });
  it('perto do prazo vira "Prazo perto"; sem relatório os períodos saem da admissão e ficam estimados', () => {
    expect(feriasDe(comRel(), '2027-07-01').per[1].sit).toBe('breve');
    const F = feriasDe({ adm: '2025-03-10', gozos: [] }, '2026-12-08');
    expect(F.semRel).toBe(true);
    expect(F.per.map((x) => [x.aqI, x.aqF, x.disp, x.estimado, x.sit])).toEqual([
      ['2025-03-10', '2026-03-09', 30, true, 'prazo'], ['2026-03-10', '2027-03-09', 22.5, false, 'form']]);
    expect(F.per[0].prazo).toBe('2027-02-08'); // fim do concessivo (09/03/27) − 30 dias + 1
  });
  it('férias lançadas consomem o período mais antigo; futuras ficam como programadas; antes da data base não contam', () => {
    const p = comRel();
    p.gozos = [{ id: 'g0', ini: '2026-10-01', dias: 10 }, { id: 'g1', ini: '2026-11-03', dias: 10 }, { id: 'g2', ini: '2027-01-11', dias: 20, abono: 10 }];
    const F = feriasDe(p, '2026-12-08');
    expect(F.gozos.map((g) => [g.id, g.sit, g.antesDaBase, g.de])).toEqual([
      ['g0', 'gozado', true, []], ['g1', 'gozado', false, ['2024-09-19']], ['g2', 'prog', false, ['2025-09-19']]]);
    expect(F.per[0]).toMatchObject({ usado: 10, saldo: 0, sit: 'gozado' });
    expect(F.per[1]).toMatchObject({ prog: 30, saldo: 30, livre: 0, sit: 'prog' });
    expect(F.gozos[2].fim).toBe('2027-01-30');
  });
  it('valor das férias com 1/3, em dobro depois do prazo', () => {
    expect(feriasValor(30, 3000, false)).toBe(4000);
    expect(feriasValor(10, 3000, true)).toBeCloseTo(2666.67, 2);
    expect(fMeses('2026-09-19', '2026-12-08')).toBe(3); // 20 dias no último mês contam
  });
});

describe('RH › Férias: avisos ao programar', () => {
  it('erros que impedem e avisos da CLT', () => {
    const p = comRel();
    expect(checarGozo(p, { ini: '', dias: 10 }, '2026-12-08').erro).toHaveLength(1);
    expect(checarGozo(p, { ini: '2027-01-11', dias: 20, abono: 12 }, '2026-12-08').erro[0]).toMatch(/no máximo 10/);
    const sexta = checarGozo(p, { ini: '2027-01-08', dias: 4 }, '2026-12-08');
    expect(sexta.erro).toEqual([]);
    expect(sexta.aviso.join(' ')).toMatch(/pelo menos 5 dias/);
    expect(sexta.aviso.join(' ')).toMatch(/sexta ou sábado/);
    const longe = checarGozo(p, { ini: '2027-01-11', dias: 60 }, '2026-12-08');
    expect(longe.aviso.join(' ')).toMatch(/passam do saldo/);
    expect(checarGozo(p, { ini: '2027-01-11', dias: 10 }, '2026-12-08').aviso.join(' ')).toMatch(/dobro/); // período de 2024 já venceu o prazo
  });
});

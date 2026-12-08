// RH › Férias: regras puras (sem tela), testadas em test/front/rh-ferias.test.js.
//
// Base de cada pessoa:
// - p.fer = { base: 'aaaa-mm-dd', per: [{ aqI, aqF, dias, gzF, prazo }] }: saldo de cada período aquisitivo no
//   relatório de férias da contabilidade (dias a gozar na data base; no período em formação, o que já tinha acumulado);
// - sem relatório, os períodos saem da data de admissão (aniversário) e os já fechados contam 30 dias (estimado);
// - p.gozos = [{ id, ini, dias, abono }]: férias lançadas no sistema depois da data base. Consomem os dias do período
//   mais antigo com saldo (dias de gozo + dias vendidos no abono). As de antes da data base já estão no relatório.
// Prazo: o período concessivo termina 12 meses depois do aquisitivo (gzF); para não pagar em dobro, as férias têm que
// começar até o "prazo" (do relatório; sem ele, gzF − dias a tirar + 1).

const pz = (n) => String(n).padStart(2, '0');
export const fIso = (d) => d.getFullYear() + '-' + pz(d.getMonth() + 1) + '-' + pz(d.getDate());
export const fParse = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export const fAdd = (s, n) => { const d = fParse(s); d.setDate(d.getDate() + n); return fIso(d); };
export const fDias = (a, b) => Math.round((fParse(b) - fParse(a)) / 864e5);
// mesmo dia n anos depois (29/02 vira 28/02)
export function fAnos(s, n){ const d = fParse(s), y = new Date(d.getFullYear() + n, d.getMonth(), d.getDate()); if (y.getMonth() !== d.getMonth()) y.setDate(0); return fIso(y); }
// meses completos de a até b, contando o mês com 15 dias ou mais (avos de férias e 13º)
export function fMeses(a, b){
  if (!a || !b || b < a) return 0;
  let n = 0, d = fParse(a); const fim = fParse(b);
  for (;;) { const nx = new Date(d.getFullYear(), d.getMonth() + 1, d.getDate()); if (nx - 864e5 <= fim) { n++; d = nx; } else break; }
  if (fDias(fIso(d), b) + 1 >= 15) n++;
  return n;
}
const acumulado = (aqI, ate) => Math.min(30, fMeses(aqI, ate) * 2.5);

export const F_SIT = {
  form: ['Em formação', ''], gozado: ['Tirado', 'ok'], prog: ['Programada', 'ok'], prazo: ['No prazo', ''], breve: ['Prazo perto', 'warn'], dobro: ['Gera dobro', 'bad']
};

// Períodos e férias lançadas de uma pessoa na data ref.
export function feriasDe(p, ref, opt){
  const aviso = (opt && opt.diasAviso) || 60;
  const base = p.fer && p.fer.base || '', rel = p.fer && Array.isArray(p.fer.per) ? p.fer.per.slice().sort((a, b) => (a.aqI < b.aqI ? -1 : 1)) : [];
  const per = [];
  rel.forEach((r) => {
    const fechadoNaBase = base && r.aqF < base;
    per.push({ aqI: r.aqI, aqF: r.aqF, gzF: r.gzF || fAdd(fAnos(r.aqF, 1), 0), prazoRel: r.prazo || '', fonte: 'rel',
      disp: fechadoNaBase ? +r.dias || 0 : acumulado(r.aqI, ref < r.aqF ? ref : r.aqF) });
  });
  // períodos depois do relatório (ou desde a admissão, sem relatório)
  let ini = rel.length ? fAdd(rel[rel.length - 1].aqF, 1) : p.adm || '';
  const est = !rel.length;
  while (ini && ini <= ref) {
    const aqF = fAdd(fAnos(ini, 1), -1);
    per.push({ aqI: ini, aqF, gzF: fAnos(aqF, 1), prazoRel: '', fonte: est ? 'est' : 'adm', disp: acumulado(ini, ref < aqF ? ref : aqF) });
    ini = fAdd(aqF, 1);
  }
  per.forEach((x) => { x.usado = 0; x.prog = 0; x.gozos = []; x.fechado = x.aqF < ref; });
  // férias lançadas: consomem o período mais antigo com saldo (o em formação também, como antecipação)
  const gozos = (p.gozos || []).slice().sort((a, b) => (a.ini < b.ini ? -1 : 1)).map((g) => {
    const tot = (+g.dias || 0) + (+g.abono || 0), fim = fAdd(g.ini, Math.max(1, +g.dias || 0) - 1);
    const o = Object.assign({}, g, { fim, tot, sit: g.ini > ref ? 'prog' : fim < ref ? 'gozado' : 'agora', antesDaBase: !!(base && g.ini <= base), sem: 0, de: [] });
    if (o.antesDaBase) return o;
    let falta = tot;
    for (const x of per) {
      if (falta <= 0) break;
      const livre = x.disp - x.usado - x.prog; if (livre <= 0) continue;
      const q = Math.min(livre, falta); falta -= q;
      if (o.sit === 'prog') x.prog += q; else x.usado += q;
      x.gozos.push(o.id); o.de.push(x.aqI);
    }
    o.sem = falta; // dias sem saldo (antecipação além do acumulado)
    return o;
  });
  per.forEach((x) => {
    x.saldo = Math.max(0, x.disp - x.usado);           // ainda a tirar (inclui o que já está programado)
    x.livre = Math.max(0, x.disp - x.usado - x.prog);  // a tirar e ainda sem data
    x.prazo = x.prazoRel || (x.fechado ? fAdd(x.gzF, -Math.max(1, x.saldo) + 1) : '');
    x.dp = x.prazo ? fDias(ref, x.prazo) : null;
    x.estimado = x.fonte === 'est' && x.fechado;
    // passou do prazo continua "Gera dobro" mesmo com as férias já programadas
    x.sit = !x.fechado ? 'form' : x.saldo <= 0 ? 'gozado' : x.dp < 0 ? 'dobro' : x.livre <= 0 ? 'prog' : x.dp <= aviso ? 'breve' : 'prazo';
  });
  return { per, gozos, base, semRel: !rel.length };
}

// Valor das férias (+1/3) de um saldo de dias, em dobro quando já passou do prazo.
export const feriasValor = (dias, rem, dobro) => (rem == null ? null : (+dias || 0) * rem / 30 * 4 / 3 * (dobro ? 2 : 1));

// Avisos ao programar (não impedem de salvar, exceto o que está em `erro`).
export function checarGozo(p, g, ref){
  const erro = [], aviso = [];
  const dias = +g.dias || 0, abono = +g.abono || 0;
  if (!g.ini) erro.push('Escolha a data de início.');
  if (!(dias >= 1)) erro.push('Informe os dias de férias.');
  if (abono > 10) erro.push('O abono (dias vendidos) é de no máximo 10 dias.');
  if (erro.length) return { erro, aviso };
  if (dias < 5) aviso.push('Cada parte das férias tem que ter pelo menos 5 dias.');
  const wd = fParse(g.ini).getDay();
  if (wd === 5 || wd === 6 || wd === 0) aviso.push('As férias não podem começar nos 2 dias antes do descanso semanal (sexta ou sábado) nem no domingo.');
  const F = feriasDe(Object.assign({}, p, { gozos: (p.gozos || []).concat([Object.assign({ id: '__novo' }, g)]) }), ref);
  const novo = F.gozos.find((x) => x.id === '__novo');
  if (novo && novo.sem > 0) aviso.push(novo.sem.toLocaleString('pt-BR') + ' dias passam do saldo (antecipação de férias ainda não adquiridas).');
  if (novo && novo.de.length) {
    const x = F.per.find((q) => q.aqI === novo.de[0]);
    if (x && !x.fechado) aviso.push('Período aquisitivo ainda em formação (' + fIso(fParse(x.aqI)).split('-').reverse().join('/') + '): é antecipação.');
    if (x && x.prazo && g.ini > x.prazo) aviso.push('Começa depois do prazo do período: as férias saem em dobro.');
    const doPer = F.gozos.filter((q) => !q.antesDaBase && q.de[0] === novo.de[0]);
    if (doPer.length > 3) aviso.push('As férias de um período só podem ser divididas em até 3 partes.');
    if (doPer.length > 1 && !doPer.some((q) => (+q.dias || 0) >= 14)) aviso.push('Quando dividir as férias, uma das partes tem que ter pelo menos 14 dias.');
  }
  return { erro, aviso };
}

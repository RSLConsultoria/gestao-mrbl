// Versão do sistema (18/12/2026, pedido do Lucca: "Toda área nova da empresa sobe uma versão nova").
//   número principal = quantas áreas da empresa já estão no sistema (lista abaixo, na ordem em que entraram);
//   número depois do ponto = publicações desde a entrada da última área (conta os commits do GitHub).
// Área nova entrando em produção: acrescente uma linha aqui, com o commit que a publicou. O segundo número volta a contar do zero.
export const AREAS = [
  { n: 1, area: 'Financeiro', desde: '2026-11-06', commit: 'ddd8029' },
  { n: 2, area: 'Diretoria', desde: '2026-11-25', commit: '120c52b' },
  { n: 3, area: 'RH', desde: '2026-11-26', commit: 'a009bff' },
  { n: 4, area: 'PCP', desde: '2026-12-03', commit: 'b41ceb3' },
  { n: 5, area: 'Compras', desde: '2026-12-10', commit: '7250968' },
];

// build = { publicacoes, commit, data } (definido no vite.config.js a partir do git); sem git, só o número principal
export function versaoApp(build) {
  const ult = AREAS[AREAS.length - 1], b = build || {};
  const pub = Number.isInteger(b.publicacoes) && b.publicacoes >= 0 ? b.publicacoes : null;
  return {
    numero: ult.n + (pub != null ? '.' + pub : ''),
    area: ult.area,
    commit: b.commit || '',
    data: b.data || '',
    texto: 'Versão ' + ult.n + (pub != null ? '.' + pub : ''),
    detalhe: AREAS.map((a) => a.n + ' = ' + a.area + ' (' + a.desde.split('-').reverse().join('/') + ')').join(' · ') + (b.commit ? ' · publicação ' + b.commit + (b.data ? ' de ' + b.data : '') : ''),
  };
}

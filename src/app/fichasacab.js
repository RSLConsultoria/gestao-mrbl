// Fichas de Acabamento (PDF) — porta dos nodes "Montar Fichas" e "Pagina Resumo" do fluxo do n8n
// "Fichas de Acabamento - Semanal" (pedido do Lucca, 18/12/2026). O servidor (pcp.fichasAcabamento) traz a semana da
// planilha, a previsão de entrega e os cards/propostas do Ploomes; aqui se monta o HTML (2 páginas de resumo + 1 ficha
// por referência MRBL) e o navegador salva em PDF (Imprimir › Salvar como PDF). Preto e cinza: a impressora do
// acabamento imprime em preto; vermelho só para aviso.

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const limpa = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const norm = (s) => limpa(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const fmtNum = (n, casas) => {
  if (n == null || n === '' || isNaN(Number(n))) return n == null ? '' : String(n);
  const c = casas == null ? (Number.isInteger(Number(n)) ? 0 : 2) : casas;
  return Number(n).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
};
export function texto(fv, fmt) {
  if (!fv) return '';
  if (fv.ObjectValueName != null && fv.ObjectValueName !== '') return limpa(fv.ObjectValueName);
  if (fv.StringValue != null && fv.StringValue !== '') {
    const s = limpa(fv.StringValue);
    return (fmt != null && /^-?\d+([.,]\d+)?$/.test(s)) ? fmtNum(Number(s.replace(',', '.')), fmt) : s;
  }
  if (fv.BigStringValue != null && limpa(fv.BigStringValue) !== '') return limpa(String(fv.BigStringValue).replace(/<[^>]+>/g, ' '));
  if (fv.DecimalValue != null) return fmtNum(fv.DecimalValue, fmt);
  if (fv.IntegerValue != null && fv.ObjectValueId == null) return fmtNum(fv.IntegerValue, fmt == null ? 0 : fmt);
  if (fv.BoolValue != null) return fv.BoolValue ? 'SIM' : 'NÃO';
  return '';
}
function campo(props, key, fmt) {
  const k = key.indexOf('_') === -1 ? 'quote_product_' + key : key;
  const vals = (props || []).filter((p) => p.FieldKey === k).map((p) => texto(p, fmt)).filter(Boolean);
  const vistos = new Set();
  return vals.filter((v) => (vistos.has(v) ? false : (vistos.add(v), true))).join(' / ');
}
const prop = (deal, k) => ((deal && deal.OtherProperties) || []).find((p) => p.FieldKey === k) || {};
const numDe = (fv) => {
  if (!fv) return null;
  if (fv.DecimalValue != null) return Number(fv.DecimalValue);
  if (fv.IntegerValue != null) return Number(fv.IntegerValue);
  if (fv.StringValue != null && /^\s*-?\d+([.,]\d+)?\s*$/.test(fv.StringValue)) return Number(String(fv.StringValue).replace(',', '.'));
  return null;
};

const D = {
  ref: 'deal_BDA9B977-176D-48FD-9F4D-6E8869D8286D',
  desc: 'deal_B53149A5-FDAB-49C4-85E6-46CC6FB3F0B7',
  lacre: 'deal_4189FC23-0FDD-4A12-A086-05C5298BEE6A',
  revisao: 'deal_F96D034D-6AB6-4B07-B4B6-C4560BAD5066',
  mostruario: 'deal_763F320A-7294-4E4E-A7C8-ABD2A0142A07',
  frente: 'deal_1D216763-D28F-4AF0-B53A-0572ED3B7651',
  costas: 'deal_11634D98-8A42-44A5-BE95-727314BFCE4F',
  canal: 'deal_61C23BF2-F4AD-47C0-B7B1-1521BE64E2DE',
  tipoGrade: 'deal_9BC5A42B-449E-4D79-ADA8-FA4FA3412CE8',
  total: 'deal_9990FF2B-430A-4A4A-9C82-02E953AE9BAD',
  moldes: 'deal_35D5CCD2-73C2-4FD0-B930-CB8E5BF67EED',
};
const TAM_KEYS = [
  'deal_6426BE38-F637-473D-A8D3-1300BBBB3D95', 'deal_271B884E-8F37-4B75-8155-4DE0B5F1BAFD', 'deal_2D33816C-0AEB-4E61-A927-DED967E7AE92',
  'deal_55252740-3019-48E7-9C9A-1F13D464E176', 'deal_89CD83A9-03BE-44FA-9F44-B61D49B8750A', 'deal_96474CFD-7B1F-4035-9253-70127756DF0A',
  'deal_64A80021-6CEA-47FD-A565-EB664E0F80B8',
];
export function rotulosGrade(tipo) {
  const t = norm(tipo);
  if (/ALFA|PP/.test(t)) return ['PP', 'P', 'M', 'G', 'GG', 'XG', null];
  if (/1 A 7/.test(t)) return ['1', '2', '3', '4', '5', '6', '7'];
  if (/34/.test(t)) return ['34', '36', '38', '40', '42', '44', '46'];
  return ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
}

const NOME = (p) => limpa(p.ProductName);
const F = (key, fmt) => (p) => campo(p.OtherProperties, key, fmt);
const ehAcab = (key) => (p) => /ACAB/.test(norm(F(key)(p)));
const MODELO = [
  { code: 8, titulo: 'AVIAMENTO ACABAMENTO', c: [
    ['PRODUTO', NOME], ['MATERIAL', F('C71FE3D1-6813-4C71-8B3A-D4465C47B677')], ['REFERÊNCIA', F('A7D1266A-4F18-4C0F-B1A7-E65053AC54CF')],
    ['COR', F('E62D151E-560C-484D-84E3-0686108BE467')], ['QTD', F('492EE1DB-5930-4799-9E7F-64A08387E47C', 0)], ['TAM', F('C05D7CBD-9E7B-4E48-864A-DD4E149C95B6')],
    ['GRADUAÇÃO', F('415A0706-B4BA-4E58-9237-1EFD1CD0D4E4')], ['OBS', F('C262F5EE-0B1E-4DF9-B084-E4B09106137B')],
  ] },
  { code: 6, titulo: 'BOTÃO E FIVELA', filtro: ehAcab('5579FD97-1AEC-42ED-97E5-01E7CA27EA5A'), c: [
    ['PRODUTO', NOME], ['REFERÊNCIA', F('5CB51052-D823-440B-AE76-657903B02137')], ['TAMANHO (MM)', F('FD519A51-8BB4-4027-8F6F-6D2C966152FE')],
    ['QTD CONSUMO', F('49C2EF87-1F8F-4EA8-9A0C-61C40B49DD88', 0)], ['LOCAL', F('2FA318D0-DB6E-466F-B7DA-7C5C72CE5F3F')],
    ['CASEADO', (p) => (/RESERVA/.test(norm(F('2FA318D0-DB6E-466F-B7DA-7C5C72CE5F3F')(p))) ? '' : F('AA8A7940-4BF2-49DB-AD01-1157B61B5AF7')(p))],
    ['COENIZADO', F('E9DC9904-93D3-4206-BB7A-05BAAED302C0')],
  ] },
  { code: 7, titulo: 'CASEADO E TRAVETE', filtro: ehAcab('D49DDF89-6499-49BA-A8CE-2C6AD142CDA4'), c: [
    ['PRODUTO', NOME], ['QTD', F('F37EBF59-6B07-4FEB-B2CB-FDD3C9EECFAA', 0)], ['LINHA/FIO', F('AB47A0D8-7F0F-4573-956C-6A5DFD00ECBC')], ['OBS', F('6F02A39B-7A10-4A33-B254-F85F91A9094A')],
  ] },
  { code: 9, titulo: 'EMBALAGEM', c: [
    ['DESC MATERIAL', NOME], ['TAMANHO', F('38571588-D482-4C4D-93F7-D9D521DA9064')], ['COM LOGO?', F('3E242458-009C-407B-8D7A-B0D8D5EA6056')], ['OBS', F('C639B876-7A82-4782-8943-E42AE6E71AB9')],
  ] },
];
const ordemProd = (a, b) => ((a.Ordination == null ? 1e9 : a.Ordination) - (b.Ordination == null ? 1e9 : b.Ordination)) || (a.Id - b.Id);

export function tabelaSecao(m, quote) {
  const prods = ((quote && quote.Sections) || []).filter((s) => +s.Code === m.code)
    .flatMap((s) => (s.Products || []).slice().sort(ordemProd))
    .filter((p) => (m.filtro ? m.filtro(p) : true));
  if (!prods.length) return null;
  let linhas = prods.map((p) => m.c.map((col) => col[1](p)));
  // "." "*" "-" sozinhos são "não se aplica"; coluna sem nenhum valor some (a primeira, o produto, fica sempre)
  linhas = linhas.map((l) => l.map((v, i) => (i > 0 && /^[.*\-–—\s]*$/.test(v) ? '' : v)));
  const manter = m.c.map((c, i) => i === 0 || linhas.some((l) => l[i] !== ''));
  const cols = m.c.filter((c, i) => manter[i]);
  linhas = linhas.map((l) => l.filter((v, i) => manter[i]));
  return '<table class="fx-tb"><tbody>' +
    '<tr class="tt"><th colspan="' + cols.length + '">' + esc(m.titulo) + '</th></tr>' +
    '<tr class="hd">' + cols.map((c) => '<th>' + esc(c[0]) + '</th>').join('') + '</tr>' +
    linhas.map((l) => '<tr>' + l.map((v, i) => '<td' + (i === 0 ? ' class="nm"' : '') + '>' + (v === '' ? '<span class="vz">—</span>' : esc(v)) + '</td>').join('') + '</tr>').join('') +
    '</tbody></table>';
}

export function tabelaGrade(linhas) {
  const tipo = texto(prop(linhas[0].deal, D.tipoGrade));
  const rot = rotulosGrade(tipo);
  const dados = linhas.map((l) => {
    const tam = TAM_KEYS.map((k) => numDe(prop(l.deal, k)));
    const totCampo = numDe(prop(l.deal, D.total));
    const soma = tam.reduce((a, x) => a + (x || 0), 0);
    return { os: l.os, tipo: limpa(l.tipo), canal: campo(l.deal.OtherProperties, D.canal), tam, total: totCampo != null ? totCampo : soma };
  });
  const usar = rot.map((r, i) => r != null && (i < 6 || dados.some((d) => d.tam[i])));
  const varias = dados.length > 1;
  const cab = '<tr class="hd"><th>OS</th><th>TIPO</th><th>CANAL</th>' + rot.map((r, i) => (usar[i] ? '<th class="n">' + esc(r) + '</th>' : '')).join('') + '<th class="n tot">TOTAL</th></tr>';
  const lin = dados.map((d) => '<tr><td class="nm">' + esc(d.os) + '</td><td>' + esc(d.tipo) + '</td><td>' + esc(d.canal || '—') + '</td>' +
    d.tam.map((q, i) => (usar[i] ? '<td class="n">' + (q ? fmtNum(q, 0) : '<span class="vz">0</span>') + '</td>' : '')).join('') +
    '<td class="n tot">' + fmtNum(d.total, 0) + '</td></tr>').join('');
  const totais = varias
    ? '<tr class="sm"><td colspan="3">TOTAL DA REFERÊNCIA</td>' + rot.map((r, i) => (usar[i] ? '<td class="n">' + fmtNum(dados.reduce((a, d) => a + (d.tam[i] || 0), 0), 0) + '</td>' : '')).join('') +
      '<td class="n tot">' + fmtNum(dados.reduce((a, d) => a + (d.total || 0), 0), 0) + '</td></tr>'
    : '';
  return '<table class="fx-tb fx-grade"><tbody><tr class="tt"><th colspan="' + (4 + usar.filter(Boolean).length) +
    '">GRADE — CORTE REAL' + (tipo ? ' <span>(' + esc(tipo) + ')</span>' : '') + '</th></tr>' + cab + lin + totais + '</tbody></table>';
}

export function tabelaMoldes(html) {
  if (!html || !String(html).trim()) return '';
  const cel = (s) => limpa(String(s).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&'));
  const rows = [...String(html).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) =>
    [...m[1].matchAll(/<(t[dh])([^>]*)>([\s\S]*?)<\/\1>/gi)].map((c) => {
      const cs = /colspan\s*=\s*["']?(\d+)/i.exec(c[2] || '');
      return { t: cel(c[3]), cs: cs ? Number(cs[1]) : 1 };
    })).filter((r) => r.length && r.some((c) => c.t !== '') &&
      !(r.filter((c) => c.t !== '').length === 1 && /QUANTIDADE DE MOLDES/i.test(r.map((c) => c.t).join(' '))));
  if (!rows.length) return '';
  const n = Math.max(...rows.map((r) => r.reduce((a, c) => a + c.cs, 0)));
  return '<table class="fx-tb fx-moldes"><tbody><tr class="tt"><th colspan="' + n + '">QUANTIDADE DE MOLDES</th></tr>' +
    rows.map((r, i) => '<tr' + (i === 0 ? ' class="hd"' : '') + '>' + r.map((c) =>
      (i === 0 ? '<th' : '<td class="n"') + (c.cs > 1 ? ' colspan="' + c.cs + '"' : '') + '>' + esc(c.t) + (i === 0 ? '</th>' : '</td>')).join('') + '</tr>').join('') +
    '</tbody></table>';
}

const fmtData = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };

// avisos vermelhos da ficha: ela nunca deixa de sair
export function avisosFicha(g) {
  const av = [];
  if (!g.quote) {
    if (!g.cardId) av.push(g.campoIdCardProposta
      ? 'O campo "IdCardProposta" da OS ' + g.principalOs + ' não tem um Id de card válido (' + g.campoIdCardProposta + ').'
      : 'O campo "IdCardProposta" da OS ' + g.principalOs + ' está vazio — não sei de qual card puxar a proposta.');
    else if (g.cardErro) av.push('Não consegui ler o card da proposta (' + g.cardId + ') no Ploomes.');
    else if (!g.cardExiste) av.push('O card ' + g.cardId + ' (campo "IdCardProposta") não foi encontrado no Ploomes.');
    else av.push('O card ' + g.cardId + ' (campo "IdCardProposta") não tem proposta vinculada.');
  }
  return av;
}

export function paginaFicha(g, semana) {
  const deal = g.linhas[0].deal;
  const dc = (k) => campo(deal.OtherProperties, k);
  const avisos = avisosFicha(g);
  const tabelas = MODELO.map((m) => tabelaSecao(m, g.quote)).filter(Boolean);
  if (g.quote && !tabelas.length) avisos.push('A proposta ' + (g.quote.QuoteNumber || g.quote.Id) + ' não tem nenhum item de acabamento (aviamento, botão, caseado ou embalagem).');
  const refCli = g.quote ? campo(g.quote.OtherProperties, 'quote_9863B089-6187-460A-8B60-288E9A5EBF7A') : '';
  const mostruario = dc(D.mostruario) === 'Mostruário';
  const desc = dc(D.desc) || g.linhas[0].desc;
  const oss = g.linhas.map((l) => l.os).join(' · ');
  const fotos = [['FRENTE', prop(deal, D.frente).StringValue], ['COSTAS', prop(deal, D.costas).StringValue]].filter((f) => f[1] && /^https?:\/\//i.test(String(f[1]).trim()));
  const cab = '<table class="fx-cab"><tr>' +
      '<td class="tit" rowspan="2">FICHA DE<br>ACABAMENTO</td>' +
      '<td><b>REF MRBL:</b> ' + esc(dc(D.ref) || g.ref) + (mostruario ? ' <span class="most">MOSTRUÁRIO</span>' : '') + '</td>' +
      '<td><b>CLIENTE:</b> ' + esc(limpa(deal.ContactName)) + '</td>' +
      '<td class="os"><b>OS:</b> ' + esc(oss) + '</td>' +
      '<td class="sem"><b>SEMANA:</b> ' + esc(semana) + '</td>' +
    '</tr><tr>' +
      '<td><b>DESC:</b> ' + esc(desc) + '</td>' +
      '<td><b>REF CLIENTE:</b> ' + esc(refCli || '—') + '</td>' +
      '<td><b>LACRE:</b> ' + esc(dc(D.lacre) || '—') + '</td>' +
      '<td><b>REVISÃO:</b> ' + esc(fmtData(prop(deal, D.revisao).DateTimeValue) || '—') + '</td>' +
    '</tr></table>';
  const fotosHtml = fotos.length ? '<div class="fx-fotos">' + fotos.map((f) => '<figure><img src="' + esc(String(f[1]).trim()) + '"><figcaption>' + f[0] + '</figcaption></figure>').join('') + '</div>' : '';
  const moldes = prop(deal, D.moldes);
  return '<div class="fx-page" style="--fs:1">' + cab + '<div class="fx-band">ACABAMENTO</div>' +
    (avisos.length ? '<div class="fx-aviso"><b>ATENÇÃO — CONFERIR</b><br>' + avisos.map(esc).join('<br>') + '</div>' : '') +
    '<div class="fx-corpo' + (fotos.length ? '' : ' sem-foto') + '">' + fotosHtml +
      '<div class="fx-dados">' + tabelaGrade(g.linhas) + tabelas.join('') + tabelaMoldes(moldes.BigStringValue || moldes.StringValue) + '</div>' +
    '</div></div>';
}

const chaveOs = (v) => String(v == null ? '' : v).replace(/\.0+$/, '').trim().toUpperCase().replace(/^C(?=\d)/, '').replace(/^0+(?=\d)/, '');
const nOu = (v) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
const int = (v) => (nOu(v) == null ? '' : nOu(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 }));
const brl = (v) => (nOu(v) == null ? '' : 'R$ ' + nOu(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

// páginas de resumo: a mesma ordem e as mesmas linhas em branco da planilha (indicam onde a peça é produzida)
export function paginaResumo(r, comValores) {
  const linhas = r.linhas || [], prev = r.previsao || {};
  const cab = ['BP', 'OS', 'MARCA', 'TIPO', 'DESCRIÇÃO DO PRODUTO', 'CORTE REAL', 'PREVISÃO ENTREGA'].concat(comValores ? ['VALOR UNITÁRIO', 'FAT. PEDIDO'] : []);
  let h = '<thead><tr>' + cab.map((c) => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>';
  linhas.forEach((l, i) => {
    const gap = i === 0 ? 0 : (+l.gap || 0);
    for (let g = 0; g < gap; g++) h += '<tr class="sep"><td colspan="' + cab.length + '"></td></tr>';
    const p = prev[chaveOs(l.os)];
    h += '<tr><td>' + esc(l.bp) + '</td><td class="b">' + esc(l.os) + '</td><td>' + esc(l.marca) + '</td><td>' + esc(l.tipo) + '</td><td class="d">' + esc(l.desc) + '</td>' +
      '<td class="n">' + int(l.corte) + '</td><td class="pe">' + (p ? esc(p) : '<span class="vz">—</span>') + '</td>' +
      (comValores ? '<td class="m">' + brl(l.valor) + '</td><td class="m">' + brl(l.fat) + '</td>' : '') + '</tr>';
  });
  const totCorte = linhas.reduce((a, l) => a + (nOu(l.corte) || 0), 0), totFat = linhas.reduce((a, l) => a + (nOu(l.fat) || 0), 0);
  h += '</tbody><tfoot><tr><td colspan="5" class="tl">TOTAL — ' + linhas.length + ' OS</td><td class="n">' + int(totCorte) + '</td><td></td>' +
    (comValores ? '<td></td><td class="m">' + brl(totFat) + '</td>' : '') + '</tr></tfoot>';
  return '<div class="rs-page"><div class="rs-cab"><div class="rs-tit">' + (comValores ? 'RESUMO DA SEMANA — COM VALORES' : 'RESUMO DA SEMANA') + '</div>' +
    '<div class="rs-per">' + esc(r.periodo || '') + '</div></div><table class="rs-tb">' + h + '</table>' +
    (r.avisoOff ? '<div class="rs-aviso">' + esc(r.avisoOff) + '</div>' : '') + '</div>';
}

export const nomeArquivo = (r) => 'Fichas de Acabamento - ' + String(r.semana || '').replace(/\//g, '-');

// o que conferir antes de imprimir (mesmos textos da legenda do WhatsApp do n8n)
export function conferir(r) {
  const pr = r.problemas || {}, av = [];
  if (!r.semanaOk && r.avisoSemana) av.push(r.avisoSemana);
  (pr.naoAchadas || []).forEach((x) => av.push('Não achei no funil Produção: ' + x));
  (pr.variosCards || []).forEach((x) => av.push(x));
  (pr.erros || []).forEach((x) => av.push('Erro ao buscar ' + x));
  const pre = (r.grupos || []).flatMap((g) => (g.puladasPre || []).map((os) => os + ' (' + (g.ref || g.principalOs) + ')'));
  return { avisos: av, pre };
}

const CSS = `
  @page { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Arial Narrow', Arial, sans-serif; color: #000; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .fx-page { --fs: 1; width: 297mm; padding: 4mm; break-after: page; page-break-after: always; overflow: hidden; }
  .fx-page:last-child { break-after: auto; page-break-after: auto; }
  .fx-cab { width: 100%; border-collapse: collapse; table-layout: fixed; border: 1.4px solid #000; }
  .fx-cab td { border: 1px solid #000; padding: calc(.9mm * var(--fs)) 2mm; font-size: calc(11pt * clamp(.8, var(--fs), 1.1)); overflow-wrap: break-word; vertical-align: middle; }
  .fx-cab td.tit { width: 40mm; font-size: calc(12.5pt * clamp(.8, var(--fs), 1)); font-weight: 800; line-height: 1.05; text-align: center; overflow-wrap: normal; }
  .fx-cab td.os { width: 62mm; }
  .fx-cab td.sem { width: 52mm; }
  .fx-cab .most { font-weight: 800; text-decoration: underline; }
  .fx-band { background: #000; color: #fff; text-align: center; font-size: calc(13pt * max(var(--fs), .75)); font-weight: 800; letter-spacing: .08em; padding: calc(.8mm * var(--fs)) 0; margin: 1.2mm 0 1.6mm; }
  .fx-aviso { border: 1.4px solid #b02a2a; background: #fdf2f2; color: #8a1c1c; font-size: 10pt; font-weight: 700; padding: 2mm; margin-bottom: 2mm; }
  .fx-aviso b { color: #b02a2a; letter-spacing: .1em; }
  .fx-corpo { display: flex; gap: 3mm; align-items: flex-start; }
  .fx-fotos { width: calc(70mm * var(--fs)); min-width: 42mm; display: flex; flex-direction: column; gap: 2mm; flex-shrink: 0; }
  .fx-fotos figure { border: .8px solid #555; padding: 1mm; text-align: center; }
  .fx-fotos img { max-width: 100%; max-height: calc(86mm * var(--fs)); object-fit: contain; display: block; margin: 0 auto; }
  .fx-fotos figcaption { font-size: calc(8pt * max(var(--fs), .8)); font-weight: 800; letter-spacing: .1em; margin-top: .6mm; }
  .fx-dados { flex: 1; min-width: 0; }
  .fx-tb { width: 100%; border-collapse: collapse; table-layout: auto; margin-bottom: calc(1.6mm * var(--fs)); break-inside: avoid; page-break-inside: avoid; }
  .fx-tb th, .fx-tb td { border: .8px solid #555; padding: calc(.45mm * var(--fs)) .9mm; text-align: center; vertical-align: middle; overflow-wrap: normal; word-break: normal; hyphens: none; }
  .fx-tb tr.tt th { background: #dcdcdc; font-size: calc(9.5pt * var(--fs)); font-weight: 800; letter-spacing: .05em; }
  .fx-tb tr.tt th span { font-weight: 600; letter-spacing: 0; }
  .fx-tb tr.hd th { background: #efefef; font-size: calc(7.8pt * var(--fs)); font-weight: 800; }
  .fx-tb td { font-size: calc(9.5pt * var(--fs)); line-height: 1.18; }
  .fx-tb td.nm { font-weight: 700; }
  .fx-tb td.n, .fx-tb th.n { white-space: nowrap; }
  .fx-tb .tot { font-weight: 800; background: #f4f4f4; }
  .fx-tb tr.sm td { font-weight: 800; background: #efefef; }
  .fx-tb .vz { color: #999; }
  .rs-page { --rs: 1; width: 297mm; padding: 6mm 8mm; break-after: page; page-break-after: always; color: #000; font-family: Arial, sans-serif; }
  .rs-cab { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #000; padding-bottom: 1.5mm; margin-bottom: 3mm; }
  .rs-tit { font-size: 15pt; font-weight: 800; letter-spacing: .04em; }
  .rs-per { font-size: 13pt; font-weight: 800; }
  .rs-tb { width: 100%; max-width: 100%; border-collapse: collapse; font-size: calc(10.5pt * var(--rs)); }
  .rs-tb th { background: #dcdcdc; border: 1px solid #000; padding: calc(1.2mm * var(--rs)) calc(1.5mm * var(--rs)); font-weight: 800; white-space: nowrap; }
  .rs-tb td { border: 1px solid #777; padding: calc(.9mm * var(--rs)) calc(1.5mm * var(--rs)); text-align: center; white-space: nowrap; }
  .rs-tb td.d { white-space: normal; font-weight: 700; }
  .rs-tb td.b { font-weight: 700; }
  .rs-tb td.n, .rs-tb td.m { text-align: right; white-space: nowrap; }
  .rs-tb tr.sep td { border-left: none; border-right: none; height: calc(4.6mm * var(--rs)); padding: 0; }
  .rs-tb tfoot td { font-weight: 800; border-top: 2px solid #000; background: #efefef; }
  .rs-tb tfoot td.tl { text-align: right; }
  .rs-tb thead { display: table-header-group; }
  .rs-tb tr { break-inside: avoid; page-break-inside: avoid; }
  .rs-tb td.pe { font-weight: 700; text-align: left; }
  .rs-tb .vz { color: #999; }
  .rs-aviso { margin-top: 2mm; font-size: 9pt; font-weight: 700; color: #b02a2a; }
  .barra { position: sticky; top: 0; z-index: 9; background: #102574; color: #fff; font: 14px/1.4 Arial, sans-serif; padding: 10px 16px; display: flex; gap: 14px; align-items: flex-start; }
  .barra .txt { flex: 1; }
  .barra b { font-size: 15px; }
  .barra ul { margin: 6px 0 0 18px; }
  .barra .al { background: #fff3cd; color: #5c3b00; border-radius: 4px; padding: 6px 10px; margin-top: 6px; }
  .barra button { font: 700 14px Arial, sans-serif; background: #D3A512; color: #102574; border: 0; border-radius: 6px; padding: 10px 16px; cursor: pointer; white-space: nowrap; }
  @media screen { body { background: #e9ebf0; } .fx-page, .rs-page { background: #fff; margin: 10px auto; box-shadow: 0 1px 4px rgba(0,0,0,.2); } }
  @media print { .barra { display: none; } }
`;

// Ajuste no navegador: cada ficha cabe em 1 folha (roda depois de as fotos carregarem — elas mudam a altura).
const AJUSTE = `<script>function fxAjuste(){try{
  var MM=96/25.4, ALVO=201*MM;
  document.querySelectorAll('.fx-page').forEach(function(p){
    function cabe(v){p.style.setProperty('--fs',v);
      if(p.scrollHeight>ALVO||p.scrollWidth>p.clientWidth+1)return false;
      var els=p.querySelectorAll('.fx-dados,.fx-cab td');
      for(var k=0;k<els.length;k++){if(els[k].scrollWidth>els[k].clientWidth+1)return false;}
      return true;}
    var lo=0.4, hi=1.25, ok=null;
    if(cabe(hi)){ok=hi;} else { for(var i=0;i<10;i++){var m=(lo+hi)/2; if(cabe(m)){ok=m;lo=m;}else{hi=m;}} }
    if(ok===null){cabe(0.4);p.style.zoom=Math.max(0.3,Math.min(ALVO/p.scrollHeight,p.clientWidth/p.scrollWidth));} else {cabe(ok);}
    p.setAttribute('data-fs', ok===null?'0.4+zoom':ok.toFixed(3));
  });
  document.querySelectorAll('.rs-page').forEach(function(p){
    // cabe na folha: altura de 1 folha E a tabela dentro da largura (no Windows o Arial é mais largo e a tabela vazava)
    var t=p.querySelector('.rs-tb'), LARG=p.clientWidth-16*MM;
    function cabe(){return p.scrollHeight<=ALVO && (!t || t.offsetWidth<=LARG+1);}
    var v=1; p.style.setProperty('--rs',v);
    while(!cabe() && v>0.5){v-=0.02; p.style.setProperty('--rs',v.toFixed(2));}
  });
}catch(e){} window.__fxPronto=true; var b=document.getElementById('salvar'); if(b){b.disabled=false;b.textContent='Salvar PDF';}}
if(document.readyState==='complete'){fxAjuste();}else{window.addEventListener('load',fxAjuste);}</script>`;

// documento completo: barra de conferência (não sai na impressão) + 2 resumos + fichas
export function htmlFichas(r) {
  const paginas = [];
  (r.grupos || []).forEach((g) => {
    try { paginas.push(paginaFicha(g, r.semana)); }
    catch (e) {
      paginas.push('<div class="fx-page"><div class="fx-aviso"><b>ATENÇÃO — CONFERIR</b><br>Não consegui montar a ficha da referência ' +
        esc(g.ref) + ' (OS ' + esc(g.principalOs) + '): ' + esc((e && e.message) || e) + '</div></div>');
    }
  });
  const c = conferir(r), n = (r.grupos || []).length;
  const barra = '<div class="barra"><div class="txt"><b>Fichas de acabamento — ' + esc(r.periodo) + '</b><br>' +
    n + (n === 1 ? ' ficha' : ' fichas') + ' (' + (r.totalOs || 0) + ' OS na planilha, uma ficha por referência) + 2 páginas de resumo. ' +
    'Em "Destino", escolha <b>Salvar como PDF</b>.' +
    (c.pre.length ? '<br><i>Pré-produção sem ficha própria (mesma referência de outra OS): ' + esc(c.pre.join(', ')) + '</i>' : '') +
    (c.avisos.length ? '<div class="al"><b>⚠️ Conferir</b><ul>' + c.avisos.map((a) => '<li>' + esc(a) + '</li>').join('') + '</ul></div>' : '') +
    '</div><button type="button" id="salvar" disabled onclick="window.print()">Preparando…</button></div>';
  return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(nomeArquivo(r)) + '</title><style>' + CSS + '</style></head><body>' +
    barra + paginaResumo(r, true) + paginaResumo(r, false) + paginas.join('\n') + AJUSTE + '</body></html>';
}

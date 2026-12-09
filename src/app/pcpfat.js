// PCP › Faturamento (Semanal e Off acabamento), portado do protótipo aprovado (09/12/2026).
// Gerado a partir das telas Faturamento e Off acabamento do protótipo; o que mudou em relação a ele:
//  - sem dados de exemplo nem a planilha embutida: começa vazio, a partir da semana atual;
//  - a lista de OS para programar vem dos cards do funil Produção do Ploomes (14. Corte a 18. Acabamento), lidos de hora em hora (S.pcpPlo);
//    o que o PCP muda nessa lista fica na aba PcpOffPlo; semanas, itens do Semanal e do Off nas abas PcpSemanas, PcpFatItens e PcpOffItens;
//    previsão do mês na Config pcpFatMetas;
//  - não cria nem mexe em contas de Financeiro › Oficinas e não sugere lançamentos no Fluxo de Caixa;
//  - "Faturamento" do protótipo se chama Semanal.
/* eslint-disable */
export const FAT_TELAS = ['fat', 'off'];
export const FAT_TITULO = { fat: 'Semanal', off: 'Off acabamento' };

export function criarPcpFat(ctx){
  const { view, render, act, toast, save, esc, money, num, dm, dmy, iso, parse, addDays, agora, quando, HOJE, TODAY, pad, parseVal, mesNome, CUR, AC, OFSUBS } = ctx;
  // semanas do faturamento são de segunda a sexta (as do financeiro começam no sábado)
  const monday = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addDays(x, -((x.getDay() + 6) % 7)); };
  const S = new Proxy({}, { get: (_, k) => ctx.getS()[k], set: (_, k, v) => { ctx.getS()[k] = v; return true; }, has: (_, k) => k in ctx.getS(), deleteProperty: (_, k) => { delete ctx.getS()[k]; return true; } });
  const novoIdP = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const cpNorm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const ehModal = (m) => /^(fat|off)(new|edit)$|^fmeta$/.test(m || '');

  const FACS = [['BP', 'Bragança Paulista'], ['SP', 'São Paulo'], ['EXT', 'Externo (assessorias)'], ['SEDA', 'Seda']];
  const FAC_COR = { BP: '#2a78d6', SP: '#eb6834', EXT: '#1baf7a', SEDA: '#eda100' };
  const facNome = (k) => (FACS.find((f) => f[0] === k) || [k, k])[1];
  const fatPed = (x) => (x.fp != null ? x.fp : Math.round((x.corte || 0) * (x.vUnit || 0) * 100) / 100);
  const faturou = (x) => (x.qtdFat || 0) > 0 || (x.valorFat || 0) > 0;
  const semById = (id) => (S.fatSem || []).find((w) => w.id === id);
  const semsOrd = () => (S.fatSem || []).slice().sort((a, b) => a.ini.localeCompare(b.ini) || a.mes.localeCompare(b.mes));
  const semLabel = (w) => w ? w.label : '—';
  const mil1 = (v) => (v / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const int = (v) => Math.round(v || 0).toLocaleString('pt-BR');
  function semDe(d){ return semsOrd().find((w) => w.ini <= d && d <= w.fim) || null; }
  // Semana de segunda a sexta que começa em seg; cria se ainda não existir.
  function garantirSemana(seg){
    const fim = iso(addDays(parse(seg), 4));
    let w = (S.fatSem || []).find((x) => x.ini <= fim && x.fim >= seg);
    if (w) return w;
    w = { id: 'w' + seg, ini: seg, fim, mes: fim.slice(0, 7), label: pad(parse(seg).getDate()) + ' a ' + pad(parse(fim).getDate()) + '/' + pad(parse(fim).getMonth() + 1) };
    (S.fatSem = S.fatSem || []).push(w);
    return w;
  }
  // sem dados de exemplo: tudo começa vazio; a semana atual e as 4 seguintes sempre existem
  function ensureFat(){
    ['fatSem', 'fatItens', 'offItens', 'ploOff'].forEach((k) => { if (!Array.isArray(S[k])) S[k] = []; });
    if (!S.fatMetas || typeof S.fatMetas !== 'object') S.fatMetas = {};
    proxSegs(5).forEach((sg) => garantirSemana(sg));
  }
  function logF(x, txt){ (x.log = x.log || []).push({ txt, em: agora(), por: S.user }); }
  // Totais do mês por facção (o que a planilha monta à mão no fim de cada mês).
  function resumoMes(mes){
    const sems = new Set((S.fatSem || []).filter((w) => w.mes === mes).map((w) => w.id));
    const L = (S.fatItens || []).filter((x) => sems.has(x.sem));
    const por = {}; FACS.forEach(([k]) => { por[k] = { pecas: 0, valor: 0 }; });
    L.forEach((x) => { const g = por[x.grupo] || (por[x.grupo] = { pecas: 0, valor: 0 }); g.pecas += x.qtdFat || 0; g.valor += x.valorFat || 0; });
    const pecas = Object.values(por).reduce((a, g) => a + g.pecas, 0), valor = Object.values(por).reduce((a, g) => a + g.valor, 0);
    return { por, pecas, valor, meta: (S.fatMetas || {})[mes] || { valor: 0, pecas: 0 } };
  }
  const semVis = (tela) => { const k = tela === 'off' ? 'offSem' : 'fatSemSel'; if (!view[k] || !semById(view[k])) { const hoje = semDe(HOJE); if (tela === 'off') { const seg = iso(addDays(monday(TODAY), 7)); view[k] = garantirSemana(seg).id; } else view[k] = (hoje || semsOrd().filter((w) => w.ini <= HOJE).pop() || semsOrd()[0]).id; } return semById(view[k]); };
  function navSemHTML(tela, w){
    const L = semsOrd(), i = L.findIndex((x) => x.id === w.id);
    return '<div class="mnav"><button type="button" class="nav" data-fsem="' + tela + ':-1" aria-label="Semana anterior"' + (i <= 0 ? ' disabled' : '') + '>‹</button><h2 style="min-width:210px;text-align:center">Semana ' + esc(w.label) + '</h2><button type="button" class="nav" data-fsem="' + tela + ':1" aria-label="Próxima semana">›</button>' +
      (semDe(HOJE) && semDe(HOJE).id !== w.id && tela === 'fat' ? '<button type="button" class="btn sm" data-fsem="' + tela + ':0">Semana atual</button>' : '') + '</div>';
  }

  // ---------- tela Faturamento ----------
  function renderFat(){
    const app = document.getElementById('app'), w = semVis('fat');
    const R = resumoMes(w.mes), meta = R.meta;
    const itens = (S.fatItens || []).filter((x) => x.sem === w.id);
    const semPrev = itens.reduce((a, x) => a + fatPed(x), 0), semFat = itens.reduce((a, x) => a + (x.valorFat || 0), 0);
    const pct = (a, b) => (b ? Math.round(a / b * 1000) / 10 : 0).toLocaleString('pt-BR') + '%';
    let h = '<div class="today"><h1>Semanal</h1><span class="sub">O que vai faturar na semana: o PCP leva a previsão do Off acabamento e registra cada item faturado com quantidade, valor, data e nota.</span></div>';
    h += '<div class="kpis">' +
      '<div class="kpi"><span>Faturado em ' + mesNome(w.mes) + '</span><b class="num">' + money(R.valor) + '</b><small>' + int(R.pecas) + ' peças</small></div>' +
      '<div class="kpi g"><span>Previsão de ' + mesNome(w.mes) + '</span><b class="num">' + money(meta.valor || 0) + '</b><small>' + int(meta.pecas) + ' peças · <button type="button" class="lnk" data-fmeta="' + w.mes + '">Alterar</button></small></div>' +
      '<div class="kpi"><span>Atingido no mês</span><b class="num">' + pct(R.valor, meta.valor) + '</b><small>' + pct(R.pecas, meta.pecas) + ' das peças</small></div>' +
      '<div class="kpi"><span>Semana ' + esc(w.label) + '</span><b class="num">' + money(semFat) + '</b><small>de ' + money(semPrev) + ' previsto · ' + itens.filter(faturou).length + ' de ' + itens.length + ' itens</small></div></div>';
    h += '<section class="panel"><div class="ph">' + navSemHTML('fat', w) + '<span class="fleg"><i class="fl-ok"></i>faturado</span></div>';
    h += fatTabelaHTML(itens);
    h += '</section>';
    // fechamento do mês, como o bloco do fim do mês na planilha
    h += '<section class="panel"><div class="ph"><h2>Fechamento de ' + mesNome(w.mes) + '</h2><span style="color:var(--muted);font-size:14px">Soma de todas as semanas de ' + mesNome(w.mes) + '.</span></div><div class="pscroll"><table class="ptab ffech"><thead><tr><th>Facção</th><th class="r">Peças</th><th class="r">Valor</th><th class="r">% do mês</th></tr></thead><tbody>' +
      FACS.map(([k, n]) => '<tr><td><i class="fdot" style="background:' + FAC_COR[k] + '"></i>' + n + '</td><td class="r num">' + int(R.por[k].pecas) + '</td><td class="r num">' + money(R.por[k].valor) + '</td><td class="r num">' + pct(R.por[k].valor, R.valor) + '</td></tr>').join('') +
      '<tr class="pst"><td>Realizado</td><td class="r num">' + int(R.pecas) + '</td><td class="r num">' + money(R.valor) + '</td><td></td></tr>' +
      '<tr><td>Previsão</td><td class="r num">' + int(meta.pecas) + '</td><td class="r num">' + money(meta.valor || 0) + '</td><td class="r num">' + pct(R.valor, meta.valor) + ' atingido</td></tr>' +
      (w.mes >= CUR ? '<tr class="pst ptotg"><td>Falta para a previsão</td><td class="r num">' + int(Math.max(0, (meta.pecas || 0) - R.pecas)) + '</td><td class="r num">' + money(Math.max(0, (meta.valor || 0) - R.valor)) + '</td><td class="r"><small>mês em andamento</small></td></tr>'
        : '<tr class="pst ptotg"><td>Resultado</td><td class="r num">' + int(R.pecas - (meta.pecas || 0)) + '</td><td class="r num ' + (R.valor - (meta.valor || 0) < 0 ? 'neg' : '') + '">' + money(R.valor - (meta.valor || 0)) + '</td><td></td></tr>') + '</tbody></table></div></section>';
    app.innerHTML = h;
  }
  function fatTabelaHTML(itens){
    if (!itens.length) return '<p class="pempty">Nenhum item nesta semana. Leve a previsão da semana em Off acabamento ou use + Novo item.</p>';
    let h = '<div class="pscroll"><table class="ptab ftab fattab"><colgroup><col style="width:88px"><col><col style="width:60px"><col style="width:78px"><col style="width:100px"><col style="width:70px"><col style="width:108px"><col style="width:134px"><col style="width:90px"><col style="width:112px"><col style="width:104px"><col style="width:164px"></colgroup><thead><tr><th>OS</th><th>Produto</th><th class="r">Corte</th><th class="r">V. unit.</th><th class="r">Fat. pedido</th><th class="r">Qtd fat.</th><th class="r">Faturado</th><th>Data fat.</th><th>NF</th><th>Agend. · Emb.</th><th>Assessoria</th><th>Situação</th></tr></thead><tbody>';
    const tot = { corte: 0, fp: 0, q: 0, v: 0 };
    const C = 12;
    FACS.forEach(([k, n]) => {
      const g = itens.filter((x) => x.grupo === k);
      if (!g.length) return;
      h += '<tr class="pgh"><td colspan="' + C + '"><i class="fdot" style="background:' + FAC_COR[k] + '"></i>' + n + '</td></tr>';
      const st = { corte: 0, fp: 0, q: 0, v: 0 };
      g.forEach((x) => {
        st.corte += x.corte || 0; st.fp += fatPed(x); st.q += x.qtdFat || 0; st.v += x.valorFat || 0;
        const ok = faturou(x), w = semById(x.sem);
        const trava = !!x.dreEntId;
        const inp = (fld, val, cls, type) => '<input class="cin' + (cls ? ' ' + cls : '') + '"' + (type ? ' type="' + type + '"' : '') + ' data-fe="' + x.id + ':' + fld + '" value="' + esc(val) + '" aria-label="' + (ROT[fld] || fld) + '"' + (trava ? ' disabled title="Já lançado no Fluxo de Caixa. Para mudar, remova o lançamento em Lançamentos de Caixa."' : '') + '>';
        const df = x.dataFat && /^\d{4}-\d{2}-\d{2}$/.test(x.dataFat) ? x.dataFat : '';
        h += '<tr data-fid="' + x.id + '" class="' + (ok ? 'fatok' : x.passouPara ? 'fatpass' : '') + '"><td class="num">' + esc(x.os || '—') + (x.bp ? '<small>BP ' + esc(x.bp) + '</small>' : '') + '</td>' +
          '<td><b>' + esc(x.desc) + '</b><small>' + esc(x.marca) + (x.tipo ? ' · ' + esc(x.tipo) : '') + (x.veioDe ? ' · veio de ' + esc(x.veioDe) : '') + '</small></td>' +
          '<td class="r num">' + int(x.corte) + '</td><td class="r num">' + num(x.vUnit || 0) + '</td><td class="r num">' + num(fatPed(x)) + '</td>' +
          '<td class="r">' + inp('qtdFat', x.qtdFat ? int(x.qtdFat) : '', 'r') + '</td><td class="r">' + inp('valorFat', x.valorFat ? num(x.valorFat) : '', 'r') + '</td>' +
          '<td>' + (df || !x.dataFat ? inp('dataFat', df, '', 'date') : '<span class="num">' + esc(x.dataFat) + '</span>') + '</td><td>' + inp('nf', x.nf || '') + '</td>' +
          '<td class="agd">' + inp('dataAgend', x.dataAgend || '') + (x.dataEmb ? '<small>emb. ' + esc(x.dataEmb) + '</small>' : '') + '</td>' +
          '<td>' + esc(x.oficina || '') + '</td>' +
          '<td class="r">' + (ok ? (parcialFat(x) ? '<span class="chip c-parc" title="' + (x.ploId ? 'O que faltou voltou para a lista do Ploomes no Off acabamento' : '') + '">Parcial · faltam ' + int((x.corte || 0) - (x.qtdFat || 0)) + '</span> ' : '') + (x.dreEntId ? '<span class="chip c-sent" title="Usado para lançar uma entrada no Fluxo de Caixa. Travado para edição.">🔒 No Fluxo de Caixa</span>' : '') : x.passouPara ? '<span class="chip">Passou p/ ' + esc(x.passouPara) + '</span>' : (w && HOJE >= w.fim ? (view.fpOpen === x.id ? fpCelula(x) : '<button type="button" class="btn sm" data-fpopen="' + x.id + '" title="Escolha para qual semana vai. Se ninguém escolher, quando a semana virar ele volta para o Off acabamento.">Não faturou</button>') : w && w.ini <= HOJE ? '<button type="button" class="btn sm" disabled title="Libera em ' + dm(w.fim) + ', último dia da semana">Não faturou</button>' : '')) + '</td></tr>';
      });
      h += '<tr class="pst"><td colspan="2">Total ' + n + '</td><td class="r num">' + int(st.corte) + '</td><td></td><td class="r num">' + num(st.fp) + '</td><td class="r num">' + int(st.q) + '</td><td class="r num">' + num(st.v) + '</td><td colspan="5"></td></tr>';
      Object.keys(tot).forEach((kk) => { tot[kk] += st[kk]; });
    });
    return h + '<tr class="pst ptotg"><td colspan="2">Total da semana</td><td class="r num">' + int(tot.corte) + '</td><td></td><td class="r num">' + num(tot.fp) + '</td><td class="r num">' + int(tot.q) + '</td><td class="r num">' + num(tot.v) + '</td><td colspan="5"></td></tr></tbody></table></div><div class="hint"><span>Escreva direto na tabela: quantidade, valor, data e NF. Ao pôr a quantidade, o valor é calculado pelo valor unitário (dá para corrigir). O que não faturar fica nesta semana sem faturamento e passa igual para a semana seguinte.</span></div>';
  }

  // ---------- tela Off acabamento ----------
  // OS que vêm do Ploomes (funil Produção, com corte real preenchido). No protótipo é uma lista de exemplo.
  // OS do funil Produção do Ploomes (14. Corte a 18. Acabamento) com corte real, da leitura de hora em hora (S.pcpPlo).
  // O que o PCP muda na lista (valor unitário, facção, assessoria, previsão, semana) fica em S.ploOff (aba PcpOffPlo).
  const ploOv = (id, criar) => { let o = (S.ploOff || []).find((x) => x.id === id); if (!o && criar) { o = { id }; (S.ploOff = S.ploOff || []).push(o); } return o; };
  function ploGrupo(of){ const n = cpNorm(of); return /BRAGANCA/.test(n) ? 'BP' : /SEDA/.test(n) ? 'SEDA' : 'EXT'; }
  function ploAssessoria(x){ const ps = (S.facp || []).filter((p) => String(p.deal) === String(x.deal) && !/^(ALOCAR|NONE|)$/i.test(String(p.oficina || '').trim()) && !p.bg);
    const pr = ps.sort((a, b) => (b.qtd || 0) - (a.qtd || 0))[0]; if (pr) return { of: String(pr.oficina).trim().toUpperCase(), mo: +pr.mo || 0 };
    const of = String(x.oficina || '').trim().toUpperCase(); return { of: /^(ALOCAR|NONE|BRAGAN[CÇ]A|)$/.test(of) ? '' : of, mo: 0 }; }
  function ensurePlo(){
    S.plo = (S.pcpPlo || []).filter((x) => x.deal && +x.qtd > 0 && +x.etapaOrd >= 14 && +x.etapaOrd <= 18 && +x.status !== 3).map((x) => {
      const id = String(x.deal), o = ploOv(id) || {}, a = ploAssessoria(x), of0 = String(x.oficina || '').trim();
      const g0 = /^BRAGAN/i.test(cpNorm(of0)) ? 'BP' : a.of ? ploGrupo(a.of) : 'EXT';
      const has = (k) => Object.prototype.hasOwnProperty.call(o, k);
      return { id, deal: x.deal, os: String(x.os || ''), ref: String(x.ref || ''), desc: String(x.desc || ''), marca: String(x.cli || ''), canal: String(x.tipo || '').replace(/^\d+\s*-\s*/, ''), corte: +x.qtd || 0,
        estagio: String(x.etapa || '').replace(/^\d+\.\s*/, ''), vUnit: has('vUnit') ? o.vUnit : (+x.vpeca || 0), grupo: has('grupo') ? o.grupo : g0,
        oficina: has('oficina') ? o.oficina : a.of, vOf: has('vOf') ? o.vOf : a.mo, prev: o.prev || '', semPlan: o.semPlan || '', qtdPlan: o.qtdPlan || '' };
    });
  }
  const ploQuando = () => { const u = S.pcpPloSync; return u && u.em ? quando(u.em) : 'ainda não lido'; };
  const segAtual = () => iso(monday(TODAY));
  const proxSegs = (n) => Array.from({ length: n }, (_, k) => iso(addDays(monday(TODAY), 7 * k)));
  const labSeg = (seg) => { const w = (S.fatSem || []).find((x) => x.ini === seg); if (w) return w.label; const f = addDays(parse(seg), 4); return pad(parse(seg).getDate()) + ' a ' + pad(f.getDate()) + '/' + pad(f.getMonth() + 1); };
  const tolFat = (corte) => Math.max(1, Math.floor((corte || 0) * 0.05));   // cortou 70, faturou 69: completo
  const parcialFat = (x) => faturou(x) && (x.corte || 0) - (x.qtdFat || 0) > tolFat(x.corte);
  function ploUso(p){
    let prog = 0, fat = 0;
    (S.offItens || []).forEach((o) => { if (o.ploId === p.id && !o.enviado) prog += o.corte || 0; });
    (S.fatItens || []).forEach((x) => { if (x.ploId !== p.id) return; if (faturou(x)) fat += parcialFat(x) ? (x.qtdFat || 0) : (x.corte || 0); else if (!x.passouPara) prog += x.corte || 0; });
    return { prog, fat, saldo: Math.max(0, (p.corte || 0) - prog - fat) };
  }
  const filaPlo = () => (S.plo || []).filter((p) => ploUso(p).saldo > 0);
  const nomesOficinas = () => [...new Set((S.fornecedores || []).filter((f) => f.cat === AC && (!f.sub || OFSUBS.includes(f.sub))).map((f) => String(f.nome || '').trim().toUpperCase())
    .concat((S.facp || []).map((p) => String(p.oficina || '').trim().toUpperCase())).filter((n) => n && !n.startsWith('ACESSORIAS') && !/^(ALOCAR|NONE|BRAGAN[CÇ]A)$/.test(n)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const optOf = (sel) => { const L = nomesOficinas(), v = (sel || '').toUpperCase(); return '<option value="">—</option>' + (v && !L.includes(v) ? '<option selected>' + esc(sel) + '</option>' : '') + L.map((n) => '<option' + (n === v ? ' selected' : '') + '>' + esc(n) + '</option>').join(''); };
  const temOf = (o) => o.grupo === 'EXT' || o.grupo === 'SEDA' || !!o.oficina;
  // o Off acabamento não mexe no Financeiro (o financeiro continua lançando as oficinas)
  function syncOfConta(){}
  const parcialTxt = (p) => { const u = ploUso(p); return u.fat > 0 ? 'Parcial: faturado ' + int(u.fat) + ' de ' + int(p.corte) : u.prog > 0 ? int(u.prog) + ' de ' + int(p.corte) + ' já programadas' : ''; };
  const FAC_CURTO = { BP: 'BP', SP: 'SP', EXT: 'Ext.', SEDA: 'Seda' };
  const optFac = (sel) => FACS.map(([k, n]) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + ' title="' + n + '">' + (FAC_CURTO[k] || n) + '</option>').join('');
  const optSem = (sel, vazio) => (vazio ? '<option value="">' + vazio + '</option>' : '') + proxSegs(6).map((sg, k) => '<option value="' + sg + '"' + (sg === sel ? ' selected' : '') + '>' + (k === 0 ? 'Esta semana · ' : k === 1 ? 'Próxima · ' : '') + labSeg(sg) + '</option>').join('');
  function renderOff(){
    ensurePlo();
    const app = document.getElementById('app');
    // a semana atual e a próxima sempre aparecem, mesmo vazias
    proxSegs(5).forEach((sg) => garantirSemana(sg));
    const w = semVis('off');
    const itens = (S.offItens || []).filter((x) => x.sem === w.id);
    const pend = itens.filter((x) => !x.enviado);
    const atual = semDe(HOJE);
    const prox = semsOrd().filter((x) => x.fim >= (atual ? atual.ini : HOJE) && (x.ini <= proxSegs(5)[4] || (S.offItens || []).some((o) => o.sem === x.id)));
    let h = '<div class="today"><h1>Off acabamento</h1><span class="sub">O que se espera faturar em cada semana. Puxe as OS do Ploomes na lista de baixo (arrastando para uma semana ou escolhendo a semana) e escreva direto na tabela. Na quinta, leve a previsão da semana seguinte para o Semanal.</span></div>';
    h += '<div class="wchips">' + prox.map((x) => { const L = (S.offItens || []).filter((o) => o.sem === x.id); return '<button type="button" class="wchip" data-fsemid="off:' + x.id + '" data-dropsem="' + x.id + '" aria-pressed="' + (x.id === w.id) + '"><b>' + (atual && x.id === atual.id ? 'Esta semana · ' : '') + esc(x.label) + '</b><span>' + L.length + ' itens · R$ ' + mil1(L.reduce((a, o) => a + fatPed(o), 0)) + ' mil</span></button>'; }).join('') + '</div>';
    h += '<section class="panel" id="offPanel" data-dropsem="' + w.id + '"><div class="ph">' + navSemHTML('off', w) +
      (itens.length ? (pend.length ? (view.offConf === w.id ? '<div class="offconf" role="alertdialog" aria-label="Confirmar envio"><span>Levar <b>' + pend.length + ' ' + (pend.length === 1 ? 'item' : 'itens') + '</b> (' + int(pend.reduce((a, o) => a + (o.corte || 0), 0)) + ' peças · ' + money(pend.reduce((a, o) => a + fatPed(o), 0)) + ') da semana <b>' + esc(w.label) + '</b> para o Semanal?</span><button type="button" class="btn" id="offConfNao">Não</button><button type="button" class="btn y" id="offConfSim">Sim, levar</button></div>' : '<button type="button" class="btn y" id="offEnviar">Levar ' + pend.length + ' ' + (pend.length === 1 ? 'item' : 'itens') + ' para o Semanal</button>') : '<span class="chip c-sent">Semana já está no Semanal</span>') : '') + '</div>';
    if (!itens.length) h += '<p class="pempty">Nenhuma previsão para esta semana. Arraste uma OS da lista de baixo para cá, ou use + Novo item.</p>';
    else {
      h += '<div class="pscroll"><table class="ptab ftab otab"><colgroup><col style="width:78px"><col><col style="width:86px"><col style="width:66px"><col style="width:146px"><col style="width:88px"><col style="width:104px"><col style="width:156px"><col style="width:80px"><col style="width:148px"></colgroup><thead><tr><th>OS</th><th>Produto</th><th>Facção</th><th class="r">Corte</th><th title="Previsão de entrega">Previsão</th><th class="r">V. unit.</th><th class="r">Fat. pedido</th><th>Assessoria</th><th class="r" title="Valor pago à assessoria por peça">R$/pç</th><th>Situação</th></tr></thead><tbody>';
      const tot = { corte: 0, fp: 0 };
      FACS.forEach(([k, n]) => {
        const g = itens.filter((x) => x.grupo === k); if (!g.length) return;
        h += '<tr class="pgh"><td colspan="10"><i class="fdot" style="background:' + FAC_COR[k] + '"></i>' + n + '</td></tr>';
        let c = 0, f = 0;
        g.forEach((x) => { c += x.corte || 0; f += fatPed(x);
          const inp = (fld, val, cls) => '<input class="cin' + (cls ? ' ' + cls : '') + '" data-oe="' + x.id + ':' + fld + '" value="' + esc(val) + '" aria-label="' + fld + '">';
          const pp = x.ploId ? (S.plo || []).find((p) => p.id === x.ploId) : null, pt = pp ? parcialTxt(pp) : '';
          h += '<tr data-oid="' + x.id + '"' + (x.enviado ? '' : ' draggable="true" data-offdrag="' + x.id + '"') + '><td class="num">' + esc(x.os || '—') + (x.ref ? '<small>ref ' + esc(x.ref) + '</small>' : '') + '</td><td><b>' + esc(x.desc) + '</b>' + (x.obsPcp ? ' <span class="obsdot" title="' + esc((x.log || []).filter((l) => /^Obs: /.test(l.txt)).map((l) => quando(l.em) + ' ' + (l.por || '') + ': ' + l.txt.slice(5)).join('\n')) + '">💬' + ((x.log || []).filter((l) => /^Obs: /.test(l.txt)).length > 1 ? '<sup>' + (x.log || []).filter((l) => /^Obs: /.test(l.txt)).length + '</sup>' : '') + '</span>' : '') + '<small>' + esc(x.marca) + (x.tipo ? ' · ' + esc(x.tipo) : '') + '</small>' + (pp && ploUso(pp).fat > 0 ? '<span class="tparc">' + esc(pt) + '</span>' : '') + '</td>' +
            '<td><select class="cin" data-oe="' + x.id + ':grupo" aria-label="Facção">' + optFac(x.grupo) + '</select></td>' +
            '<td class="r">' + inp('corte', int(x.corte), 'r') + '</td><td>' + (!x.prev || /^\d{4}-\d{2}-\d{2}$/.test(x.prev) ? '<input type="date" class="cin" data-oe="' + x.id + ':prev" value="' + esc(x.prev || '') + '" aria-label="Previsão de entrega">' + (x.prevTxt ? '<small class="prevtxt" title="Texto original da planilha">planilha: ' + esc(x.prevTxt) + '</small>' : '') : inp('prev', x.prev)) + '</td><td class="r">' + inp('vUnit', num(x.vUnit || 0), 'r') + '</td><td class="r num">' + num(fatPed(x)) + '</td>' +
            (temOf(x) ? '<td><select class="cin" data-oe="' + x.id + ':oficina" aria-label="Assessoria">' + optOf(x.oficina) + '</select></td><td class="r">' + inp('vOf', x.vOf ? num(x.vOf) : '', 'r') + '</td>' : '<td colspan="2" class="propria">produção própria</td>') +
            '<td>' + (x.enviado ? '<span class="chip c-sent">No Semanal</span>' : '<div class="oact"><select class="cin" data-omove="' + x.id + '" aria-label="Mover para outra semana"><option value="">Mover para…</option>' + proxSegs(6).filter((sg) => sg !== w.ini).map((sg) => '<option value="' + sg + '">' + labSeg(sg) + '</option>').join('') + '</select><button type="button" class="btn sm" data-ofila="' + x.id + '" title="Tirar da semana e devolver para a lista do Ploomes" aria-label="Devolver para a lista">↩</button></div>') + '</td></tr>'; });
        h += '<tr class="pst"><td colspan="3">Total ' + n + '</td><td class="r num">' + int(c) + '</td><td colspan="2"></td><td class="r num">' + num(f) + '</td><td colspan="3"></td></tr>';
        tot.corte += c; tot.fp += f;
      });
      h += '<tr class="pst ptotg"><td colspan="3">Total da semana</td><td class="r num">' + int(tot.corte) + '</td><td colspan="2"></td><td class="r num">' + num(tot.fp) + '</td><td colspan="3"></td></tr></tbody></table></div>';
    }
    h += '</section>';
    // lista das OS do Ploomes com saldo para programar
    const q = (view.ploQ || '').trim().toUpperCase(), fe = view.ploEst || '';
    const fila = filaPlo().filter((p) => (!q || (p.os + ' ' + p.ref + ' ' + p.desc + ' ' + p.marca + ' ' + p.canal).toUpperCase().includes(q)) && (!fe || p.estagio === fe));
    const ests = [...new Set((S.plo || []).map((p) => p.estagio))];
    h += offVoltaHTML();
    h += '<section class="panel" id="ploPanel" data-dropfila="1"><div class="ph" style="flex-wrap:wrap;gap:10px"><div><h2>OS do Ploomes para programar · ' + filaPlo().length + '</h2><small style="color:var(--muted);display:block">Funil Produção (Corte a Acabamento), com corte real; o valor unitário vem do campo Valor por peça do card. Arraste a linha para uma semana, ou escolha a semana e clique em Programar. Para tirar um item de uma semana, arraste ele de volta para cá. Ploomes lido ' + ploQuando() + ' (atualiza sozinho de hora em hora).</small></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input type="search" id="ploQ" class="cin bx" placeholder="OS, ref., peça, cliente" value="' + esc(view.ploQ || '') + '" style="min-width:200px"><select id="ploEst" class="cin bx"><option value="">Todas as etapas</option>' + ests.map((k) => '<option' + (k === fe ? ' selected' : '') + '>' + esc(k) + '</option>').join('') + '</select></div></div>';
    if (!fila.length) h += '<p class="pempty">' + (filaPlo().length ? 'Nenhuma OS com esse filtro.' : 'Todas as OS do Ploomes já estão programadas.') + '</p>';
    else {
      h += '<div class="pscroll"><table class="ptab ftab plotab"><colgroup><col style="width:1.5%"><col style="width:6.5%"><col style="width:22%"><col style="width:5%"><col style="width:7%"><col style="width:7%"><col style="width:11%"><col style="width:6.5%"><col style="width:9.5%"><col style="width:5.5%"><col style="width:18.5%"></colgroup>' +
        '<thead><tr><th></th><th>OS</th><th>Peça · cliente · etapa</th><th class="r">Corte</th><th class="r">V. unit.</th><th>Facção</th><th>Assessoria</th><th class="r" title="Valor pago à assessoria por peça">R$/pç</th><th title="Previsão de entrega">Previsão</th><th class="r">Qtd</th><th>Semana</th></tr></thead><tbody>';
      fila.forEach((p) => {
        const u = ploUso(p), qtd = p.qtdPlan ? Math.min(+p.qtdPlan || 0, u.saldo) || u.saldo : u.saldo, pt = parcialTxt(p);
        const ip = (fld, val, cls) => '<input class="cin' + (cls ? ' ' + cls : '') + '" data-pe="' + p.id + ':' + fld + '" value="' + esc(val) + '" aria-label="' + fld + '">';
        h += '<tr draggable="true" data-plo="' + p.id + '"' + (pt ? ' class="parc"' : '') + '><td class="grip" aria-hidden="true">⋮⋮</td><td class="num">' + esc(p.os) + '<small>' + esc(p.ref) + '</small></td><td><b class="pdesc">' + esc(p.desc) + '</b><small>' + esc(p.marca) + ' · ' + esc(p.canal) + ' · <span class="etp">' + esc(p.estagio) + '</span></small>' + (pt ? '<span class="tparc">' + esc(pt) + ' · faltam ' + int(u.saldo) + '</span>' : '') + '</td>' +
          '<td class="r num">' + int(p.corte) + '</td><td class="r">' + ip('vUnit', p.vUnit ? num(p.vUnit) : '', 'r') + '</td>' +
          '<td><select class="cin" data-pe="' + p.id + ':grupo" aria-label="Facção">' + optFac(p.grupo) + '</select></td>' + (temOf(p) ? '<td><select class="cin" data-pe="' + p.id + ':oficina" aria-label="Assessoria">' + optOf(p.oficina) + '</select></td><td class="r">' + ip('vOf', p.vOf ? num(p.vOf) : '', 'r') + '</td>' : '<td colspan="2" class="propria">produção própria</td>') + '<td><input type="date" class="cin" data-pe="' + p.id + ':prev" value="' + esc(/^\d{4}-/.test(p.prev || '') ? p.prev : '') + '" aria-label="Previsão de entrega"></td><td class="r">' + ip('qtdPlan', int(qtd), 'r') + '</td>' +
          '<td><div class="oact"><select class="cin" data-pe="' + p.id + ':semPlan" aria-label="Semana">' + optSem(p.semPlan || '', 'Escolha…') + '</select><button type="button" class="btn sm pri" data-prog="' + p.id + '"' + (p.semPlan && p.vUnit ? '' : ' disabled title="' + (p.vUnit ? 'Escolha a semana' : 'Preencha o valor unitário') + '"') + '>Programar</button></div></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    app.innerHTML = h + '</section>';
  }
  function programarOS(p, semId){
    const w = semById(semId); if (!w) return;
    if (!(p.vUnit > 0)) { toast('Preencha o valor unitário da OS ' + p.os + ' antes de programar.', false); const el = document.querySelector('[data-pe="' + p.id + ':vUnit"]'); if (el) el.focus(); return; }
    const u = ploUso(p); if (!(u.saldo > 0)) return;
    const qtd = Math.min(parseInt(String(p.qtdPlan || '').replace(/\D/g, ''), 10) || u.saldo, u.saldo);
    act('OS ' + p.os + ' (' + p.desc + ') programada na semana ' + w.label + ': ' + int(qtd) + ' peças' + (qtd < u.saldo ? ', faltam ' + int(u.saldo - qtd) + ' na lista.' : '.'), () => {
      const o = { id: novoIdP('oi'), sem: w.id, grupo: p.grupo || 'EXT', os: p.os, ref: p.ref, marca: p.marca, tipo: p.canal, desc: p.desc, corte: qtd, prev: p.prev || '', vUnit: p.vUnit || 0, oficina: temOf(p) ? (p.oficina || '') : '', vOf: temOf(p) ? (p.vOf || 0) : 0, mo: 0, fp: null, enviado: false, ploId: p.id, log: [] };
      logF(o, 'Programada a partir do Ploomes (OS ' + p.os + ', ' + int(qtd) + ' de ' + int(p.corte) + ' do corte real)');
      S.offItens.push(o); p.semPlan = ''; p.qtdPlan = ''; const ov = ploOv(p.id); if (ov) { ov.semPlan = ''; ov.qtdPlan = ''; } syncOfConta(o);
    });
  }
  // grava uma edição feita direto na tabela, sem modal, e devolve o foco para o próximo campo
  function editarInline(x, campo, bruto, rotulo){
    let v = bruto;
    if (campo === 'corte' || campo === 'qtdFat') v = parseInt(String(bruto).replace(/\D/g, ''), 10) || 0;
    else if (campo === 'vUnit' || campo === 'valorFat' || campo === 'vOf') { v = parseVal(bruto); if (isNaN(v)) v = 0; }
    else v = String(bruto).trim();
    if (String(v) === String(x[campo] == null ? '' : x[campo])) return false;
    const antes = x[campo];
    x[campo] = v;
    if (campo === 'corte' || campo === 'vUnit') x.fp = null;
    logF(x, (rotulo || campo) + ': ' + (antes == null || antes === '' ? '—' : antes) + ' → ' + (v === '' ? '—' : v));
    return true;
  }
  function reRenderFoco(){
    setTimeout(() => {
      const a = document.activeElement, k = a && a.dataset ? (a.dataset.oe ? '[data-oe="' + a.dataset.oe + '"]' : a.dataset.fe ? '[data-fe="' + a.dataset.fe + '"]' : a.dataset.pe ? '[data-pe="' + a.dataset.pe + '"]' : null) : null;
      render();
      if (k) { const el = document.querySelector(k); if (el) { el.focus(); if (el.select && el.tagName === 'INPUT') el.select(); } }
    }, 0);
  }
  const ROT = { vOf: 'Assessoria R$/peça', corte: 'Corte', prev: 'Previsão entrega', vUnit: 'V. unit.', oficina: 'Assessoria', grupo: 'Facção', qtdFat: 'Qtd faturada', valorFat: 'Valor faturado', dataFat: 'Data fat.', nf: 'NF', dataAgend: 'Data agend.' };
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!FAT_TELAS.includes(view.tela)) return;
    if (t.dataset.oe) { const [id, campo] = t.dataset.oe.split(':'); const x = (S.offItens || []).find((i) => i.id === id); if (x && editarInline(x, campo, t.value, ROT[campo])) { if (campo === 'grupo' && !(x.grupo === 'EXT' || x.grupo === 'SEDA') && x.oficina) { logF(x, 'Produção própria: assessoria ' + x.oficina + ' retirada'); x.oficina = ''; x.vOf = 0; }
        if (campo === 'oficina' || campo === 'prev' || campo === 'corte' || campo === 'vOf' || campo === 'grupo') syncOfConta(x); save(); reRenderFoco(); } return; }
    if (t.dataset.fe) { const [id, campo] = t.dataset.fe.split(':'); const x = (S.fatItens || []).find((i) => i.id === id); if (!x || x.dreEntId) return;
      const mud = editarInline(x, campo, t.value, ROT[campo]);
      if (campo === 'qtdFat' && mud && !(x.valorFat > 0) && x.qtdFat > 0) { x.valorFat = Math.round(x.qtdFat * (x.vUnit || 0) * 100) / 100; if (!x.dataFat) x.dataFat = HOJE; logF(x, 'Valor faturado calculado: ' + num(x.valorFat)); }
      if (mud) { save(); reRenderFoco(); } return; }
    if (t.dataset.pe) { const [id, campo] = t.dataset.pe.split(':'); const p = (S.plo || []).find((i) => i.id === id); if (!p) return; const ov = ploOv(id, true); if (campo === 'vUnit' || campo === 'vOf') { const v = parseVal(t.value); p[campo] = ov[campo] = isNaN(v) ? 0 : v; } else p[campo] = ov[campo] = campo === 'semPlan' || campo === 'grupo' || campo === 'oficina' ? t.value : t.value.trim(); save(); if (campo === 'semPlan' || campo === 'vUnit' || campo === 'qtdPlan' || campo === 'grupo' || campo === 'vOf') reRenderFoco(); return; }
    if (t.dataset.omove) { const x = (S.offItens || []).find((i) => i.id === t.dataset.omove); if (!x || !t.value) return; const de = semLabel(semById(x.sem)), w = garantirSemana(t.value);
      act(x.desc + ' passou da semana ' + de + ' para ' + w.label + '.', () => { x.sem = w.id; logF(x, 'Mudou de semana: ' + de + ' → ' + w.label); }); return; }
    if (t.id === 'ploEst') { view.ploEst = t.value; render(); return; }
  });
  document.addEventListener('input', (e) => { if (FAT_TELAS.includes(view.tela) && e.target.id === 'ploQ') { view.ploQ = e.target.value; render(); const el = document.getElementById('ploQ'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } } });
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!FAT_TELAS.includes(view.tela)) return;
    const pg = t.closest('[data-prog]'); if (pg) { const p = (S.plo || []).find((i) => i.id === pg.dataset.prog); if (p && p.semPlan) { const w = garantirSemana(p.semPlan); programarOS(p, w.id); } return; }
    const of = t.closest('[data-ofila]'); if (of) { const x = (S.offItens || []).find((i) => i.id === of.dataset.ofila); if (x) act(x.desc + ' saiu da semana ' + semLabel(semById(x.sem)) + (x.ploId ? ' e voltou para a lista do Ploomes.' : '.'), () => { S.offItens = S.offItens.filter((i) => i.id !== x.id); syncOfConta(x); }); return; }
    const fp = t.closest('[data-fpass]'); if (fp) { const x = (S.fatItens || []).find((i) => i.id === fp.dataset.fpass), w = x && semById(x.sem); if (x && w && HOJE >= w.fim) passarSemana(x); return; }
  });
  // arrastar: OS do Ploomes ou item de uma semana para outra semana (chip ou tabela da semana aberta)
  let arrasto = null;
  document.addEventListener('dragstart', (e) => {
    const r = e.target.closest && e.target.closest('[data-plo],[data-offdrag]'); if (!r) return;
    arrasto = r.dataset.plo ? { tipo: 'plo', id: r.dataset.plo } : { tipo: 'off', id: r.dataset.offdrag };
    try { e.dataTransfer.setData('text/plain', arrasto.id); e.dataTransfer.effectAllowed = 'move'; } catch (err) {}
    r.classList.add('dragging');
  });
  document.addEventListener('dragend', () => { arrasto = null; document.querySelectorAll('.dragging,.dropon').forEach((el) => el.classList.remove('dragging', 'dropon')); });
  document.addEventListener('dragover', (e) => { if (!arrasto) return; const d = e.target.closest && e.target.closest(arrasto.tipo === 'off' ? '[data-dropsem],[data-dropfila]' : '[data-dropsem]'); if (!d) return; e.preventDefault(); document.querySelectorAll('.dropon').forEach((el) => { if (el !== d) el.classList.remove('dropon'); }); d.classList.add('dropon'); });
  document.addEventListener('dragleave', (e) => { const d = e.target.closest && e.target.closest('[data-dropsem],[data-dropfila]'); if (d && !d.contains(e.relatedTarget)) d.classList.remove('dropon'); });
  document.addEventListener('drop', (e) => {
    if (!arrasto) return; const d = e.target.closest && e.target.closest(arrasto.tipo === 'off' ? '[data-dropsem],[data-dropfila]' : '[data-dropsem]'); if (!d) return; e.preventDefault();
    const semId = d.dataset.dropsem, a = arrasto; arrasto = null;
    if (d.dataset.dropfila) { if (a.tipo === 'off') { const x = (S.offItens || []).find((i) => i.id === a.id); if (x && !x.enviado) act(x.desc + ' saiu da semana ' + semLabel(semById(x.sem)) + (x.ploId ? ' e voltou para a lista do Ploomes.' : '.'), () => { S.offItens = S.offItens.filter((i) => i.id !== x.id); syncOfConta(x); }); } return; }
    if (a.tipo === 'plo') { const p = (S.plo || []).find((i) => i.id === a.id); if (p) programarOS(p, semId); }
    else { const x = (S.offItens || []).find((i) => i.id === a.id), w = semById(semId); if (x && w && x.sem !== w.id) { const de = semLabel(semById(x.sem)); act(x.desc + ' passou da semana ' + de + ' para ' + w.label + '.', () => { x.sem = w.id; logF(x, 'Mudou de semana: ' + de + ' → ' + w.label); }); } }
  });
  // Faturamento: o que não faturou continua na semana (sem faturamento) e aparece igual na semana seguinte
  function passarSemana(x){
    const w = semById(x.sem); if (!w) return;
    const nw = garantirSemana(iso(addDays(monday(parse(w.ini)), 7)));
    act(x.desc + ' não faturou em ' + w.label + ' e passou para a semana ' + nw.label + '.', () => {
      const c = Object.assign({}, x, { id: novoIdP('fi'), sem: nw.id, qtdFat: 0, valorFat: 0, dataFat: '', nf: '', offId: null, veioDe: w.label, passouPara: '', dreEntId: null, dreSkip: false, log: [] });
      logF(c, 'Veio da semana ' + w.label + ' (não faturou lá)');
      x.passouPara = nw.label; logF(x, 'Não faturou; passou para a semana ' + nw.label);
      S.fatItens.push(c);
    });
  }
  function levarParaFaturamento(w){
    const pend = (S.offItens || []).filter((x) => x.sem === w.id && !x.enviado);
    if (!pend.length) return;
    act(pend.length + ' itens da semana ' + w.label + ' levados para o Semanal.', () => {
      pend.forEach((o) => {
        const f = { id: novoIdP('fi'), sem: w.id, grupo: o.grupo, bp: '', ploId: o.ploId || null, ref: o.ref || '', os: o.os, marca: o.marca, tipo: o.tipo, desc: o.desc, corte: o.corte, vUnit: o.vUnit, qtdFat: 0, valorFat: 0, dataFat: '', nf: '', dataAgend: '', dataEmb: '', oficina: o.oficina, mo: o.mo, fp: o.fp, offId: o.id, log: [] };
        logF(f, 'Veio do Off acabamento (previsão de entrega: ' + (o.prev || '—') + ')');
        S.fatItens.push(f); o.enviado = true; logF(o, 'Levado para o Semanal');
      });
    });
    view.tela = 'fat'; view.fatSemSel = w.id; render();
  }


  const NF_DESDE = '2026-11-16';   // antes disso a planilha já tratava os não faturados
  const nfPendente = (x) => { const w = semById(x.sem); return w && w.fim >= NF_DESDE && HOJE > w.fim && !faturou(x) && !x.passouPara; };
  function passarPara(x, seg){
    const w = semById(x.sem); if (!w || !seg) return;
    const nw = garantirSemana(seg);
    act(x.desc + ' não faturou em ' + w.label + ' e foi para a semana ' + nw.label + '.', () => {
      const c = Object.assign({}, x, { id: novoIdP('fi'), sem: nw.id, qtdFat: 0, valorFat: 0, dataFat: '', nf: '', dataAgend: '', offId: null, veioDe: w.label, passouPara: '', dreEntId: null, dreSkip: false, log: [] });
      logF(c, 'Veio da semana ' + w.label + ' (não faturou lá)');
      x.passouPara = nw.label; logF(x, 'Não faturou; foi para a semana ' + nw.label);
      S.fatItens.push(c); view.fpOpen = null;
    });
  }
  function fpCelula(x){
    const w = semById(x.sem); if (!w) return '';
    const segs = Array.from({ length: 5 }, (_, k) => iso(addDays(monday(parse(w.ini)), 7 * (k + 1))));
    return '<div class="fpass"><select class="cin" id="fpSel-' + x.id + '" aria-label="Semana para onde vai">' + segs.map((sg, k) => '<option value="' + sg + '">' + (k === 0 ? 'Próxima · ' : '') + esc(labSeg(sg)) + '</option>').join('') + '</select>' +
      '<div class="fpb"><button type="button" class="btn sm y" data-fpgo="' + x.id + '">Mover</button><button type="button" class="btn sm" data-fpx="1">Cancelar</button></div></div>';
  }
  // Off acabamento: o que não faturou e ninguém mandou para outra semana
  function offVoltaHTML(){
    const L = (S.fatItens || []).filter(nfPendente);
    if (!L.length) return '';
    let h = '<section class="panel nfvolta"><div class="ph"><div><h2>Não faturou e voltou para o acabamento · ' + L.length + '</h2><small style="color:var(--muted);display:block">A semana virou sem faturar e ninguém escolheu outra semana no Semanal. Programe de novo aqui.</small></div></div>' +
      '<div class="pscroll"><table class="ptab ftab"><thead><tr><th>OS</th><th>Produto</th><th>Facção</th><th class="r">Corte</th><th class="r">Fat. pedido</th><th>Era da semana</th><th style="width:300px">Programar para</th></tr></thead><tbody>';
    L.forEach((x) => { const w = semById(x.sem);
      h += '<tr><td class="num">' + esc(x.os || '—') + '</td><td><b>' + esc(x.desc) + '</b><small>' + esc(x.marca) + (x.tipo ? ' · ' + esc(x.tipo) : '') + '</small></td><td>' + esc(facNome(x.grupo)) + '</td><td class="r num">' + int(x.corte) + '</td><td class="r num">' + num(fatPed(x)) + '</td><td>' + esc(w ? w.label : '—') + '</td>' +
        '<td><div class="oact"><select class="cin" id="nvSel-' + x.id + '" aria-label="Semana">' + optSem('', 'Escolha…') + '</select><button type="button" class="btn sm pri" data-nvprog="' + x.id + '">Programar</button></div></td></tr>'; });
    return h + '</tbody></table></div></section>';
  }
  function nfReprogramar(x, seg){
    const w0 = semById(x.sem), nw = garantirSemana(seg);
    act(x.desc + ' voltou para o Off acabamento na semana ' + nw.label + '.', () => {
      const o = { id: novoIdP('oi'), sem: nw.id, grupo: x.grupo, os: x.os, marca: x.marca, tipo: x.tipo, desc: x.desc, corte: x.corte, prev: '', vUnit: x.vUnit, oficina: x.oficina || '', mo: x.mo || 0, fp: x.fp, ploId: x.ploId || null, ref: x.ref || '', enviado: false, log: [] };
      logF(o, 'Voltou do Semanal: não faturou na semana ' + (w0 ? w0.label : '—'));
      (S.offItens = S.offItens || []).push(o);
      x.passouPara = 'Off ' + nw.label; logF(x, 'Não faturou; voltou para o Off acabamento na semana ' + nw.label);
    });
  }
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!FAT_TELAS.includes(view.tela)) return;
    const op = t.closest('[data-fpopen]'); if (op) { e.stopPropagation(); view.fpOpen = op.dataset.fpopen; render(); const s = document.getElementById('fpSel-' + view.fpOpen); if (s) s.focus(); return; }
    if (t.closest('[data-fpx]')) { e.stopPropagation(); view.fpOpen = null; render(); return; }
    const go = t.closest('[data-fpgo]'); if (go) { e.stopPropagation(); const x = (S.fatItens || []).find((i) => i.id === go.dataset.fpgo), s = document.getElementById('fpSel-' + go.dataset.fpgo); if (x && s) passarPara(x, s.value); return; }
    const nv = t.closest('[data-nvprog]'); if (nv) { e.stopPropagation(); const x = (S.fatItens || []).find((i) => i.id === nv.dataset.nvprog), s = document.getElementById('nvSel-' + nv.dataset.nvprog);
      if (!s || !s.value) { toast('Escolha a semana antes de programar.', false); return; } if (x) nfReprogramar(x, s.value); return; }
  }, true);


  function fatModal(){
    const fld = (lab, ctl) => '<label class="ff"><span>' + lab + '</span>' + ctl + '</label>';
    const xBtn = '<button type="button" class="mx" data-modal-close aria-label="Fechar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
    const f = view.ff || {}, m = view.modal;
    if (m === 'fmeta') {
      return '<div class="modal-bg" data-modal-bg><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt"><div class="mh"><h2 id="mt">Previsão de ' + mesNome(f.mes) + '</h2>' + xBtn + '</div><div class="ebody"><div class="fbody">' +
        fld('Valor previsto', '<input id="fmVal" class="val" value="' + esc(f.valor) + '" inputmode="decimal">') + fld('Peças previstas', '<input id="fmPec" class="val" value="' + esc(f.pecas) + '" inputmode="numeric">') +
        '</div></div><div class="efoot"><span id="modalErr" class="err" role="alert"></span><div class="fact"><span class="grow"></span><button type="button" class="btn y" id="fmSave">Salvar</button></div></div></div></div>';
    }
    const ehFat = m === 'fatnew' || m === 'fatedit', novo = m === 'fatnew' || m === 'offnew';
    const x = novo ? null : ehFat ? (S.fatItens || []).find((i) => i.id === view.fid) : (S.offItens || []).find((i) => i.id === view.fid);
    if (!novo && !x) { view.modal = null; return ''; }
    const sems = semsOrd().filter((w) => w.fim >= iso(addDays(TODAY, -70)) || w.id === f.sem);
    const marcas = [...new Set((S.fatItens || []).concat(S.offItens || []).map((i) => (i.marca || '').trim()).filter(Boolean))].sort();
    const pcp = fld('Semana', '<select id="fxSem">' + sems.map((w) => '<option value="' + w.id + '"' + (w.id === f.sem ? ' selected' : '') + '>' + esc(w.label) + ' (' + mesNome(w.mes) + ')</option>').join('') + '</select>') +
      fld('Facção', '<select id="fxGrp">' + FACS.map(([k, n]) => '<option value="' + k + '"' + (k === f.grupo ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>') +
      (ehFat ? fld('BP', '<input id="fxBp" value="' + esc(f.bp) + '" autocomplete="off">') : '') +
      fld('OS', '<input id="fxOs" value="' + esc(f.os) + '" autocomplete="off">') +
      fld('Marca', '<input id="fxMarca" data-cbx="fxMarcaList" data-novo="1" value="' + esc(f.marca) + '" autocomplete="off"><datalist id="fxMarcaList">' + marcas.map((k) => '<option value="' + esc(k) + '">').join('') + '</datalist>') +
      fld('Tipo', '<input id="fxTipo" value="' + esc(f.tipo) + '" placeholder="Ex.: ATACADO, VAREJO, PRODUÇÃO" autocomplete="off">') +
      fld('Descrição do produto', '<input id="fxDesc" value="' + esc(f.desc) + '" autocomplete="off">') +
      fld('Corte real', '<input id="fxCorte" class="val" value="' + esc(f.corte) + '" inputmode="numeric">') +
      (ehFat ? '' : fld('Previsão de entrega', !f.prev || /^\d{4}-\d{2}-\d{2}$/.test(f.prev) ? '<input type="date" id="fxPrev" value="' + esc(f.prev || '') + '">' : '<input id="fxPrev" value="' + esc(f.prev) + '" autocomplete="off">')) +
      fld('Valor unitário', '<input id="fxVu" class="val" value="' + esc(f.vUnit) + '" inputmode="decimal">') +
      (ehFat ? fld('Assessoria', '<input id="fxOfi" value="' + esc(f.oficina) + '" autocomplete="off">') : fld('Assessoria', '<select id="fxOfi">' + optOf(f.oficina) + '</select>')) +
      '<p class="enote" id="fxFp">Fat. pedido: ' + money(Math.round((parseVal(f.corte) || 0) * (parseVal(f.vUnit) || 0) * 100) / 100) + '</p>';
    const fin = ehFat ? '<h3 class="fxh">Faturamento</h3>' +
      fld('Quantidade faturada', '<input id="fxQf" class="val" value="' + esc(f.qtdFat) + '" inputmode="numeric">') +
      fld('Valor faturado', '<input id="fxVf" class="val" value="' + esc(f.valorFat) + '" inputmode="decimal" placeholder="quantidade × valor unitário">') +
      fld('Data do faturamento', '<input type="date" id="fxDf" value="' + esc(/^\d{4}-/.test(f.dataFat || '') ? f.dataFat : '') + '">') +
      fld('Nota fiscal', '<input id="fxNf" value="' + esc(f.nf) + '" autocomplete="off">') +
      fld('Agendamento', '<input id="fxAg" value="' + esc(f.dataAgend) + '" placeholder="Ex.: 06/11/26" autocomplete="off">') +
      fld('Embarque', '<input id="fxEm" value="' + esc(f.dataEmb) + '" autocomplete="off">') : '';
    const obs = fld('Observação', '<textarea id="fxObs" rows="3" placeholder="Escreva uma observação. Ao salvar, ela entra na linha do tempo com seu nome.">' + esc(f.obs || '') + '</textarea>');
    const tl = x ? '<ol class="tl">' + ((x.log || []).slice().reverse().map((l, k, arr) => '<li class="' + (/^Obs: /.test(l.txt) ? 'n' : /Faturad/.test(l.txt) ? 'g' : 'e') + (k === arr.length - 1 ? ' last' : '') + '">' + (/^Obs: /.test(l.txt) ? '<span class="tln">' + esc(l.txt.slice(5)) + '</span>' : ((i) => i < 0 ? '<b>' + esc(l.txt) + '</b>' : '<b>' + esc(l.txt.slice(0, i)) + '</b><span class="tln tlnj">' + esc(l.txt.slice(i + 6)) + '</span>')(l.txt.indexOf('\nObs: '))) + '<small>' + quando(l.em) + (l.por ? ' por <span class="who">' + esc(l.por) + '</span>' : '') + '</small></li>').join('') || '<li class="e last"><b>Sem eventos ainda</b></li>') + '</ol>' : '';
    const tit = novo ? (ehFat ? 'Novo item do Semanal' : 'Nova previsão (Off acabamento)') : esc(x.desc) + (x.os ? ' · OS ' + esc(x.os) : '');
    const corpo = ehFat ? '<div class="egrid fx2"><div class="fbody"><h3 class="fxh">Pedido (PCP)</h3>' + pcp + '</div><div class="fbody">' + fin + obs + (x ? '<div class="tlbox"><h3>Linha do tempo</h3><div class="tlscroll">' + tl + '</div></div>' : '') + '</div></div>'
      : x ? '<div class="egrid fx2"><div class="fbody">' + pcp + '</div><div class="fbody">' + obs + (x.enviado ? '<p class="enote">Este item já foi levado para o Semanal. Mudanças aqui não alteram o que está lá.</p>' : '') + '<div class="tlbox"><h3>Linha do tempo</h3><div class="tlscroll">' + tl + '</div></div></div></div>'
      : '<div class="fbody">' + pcp + obs + '</div>';
    return '<div class="modal-bg" data-modal-bg><div class="modal ' + (ehFat || x ? 'wide xwide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="mt"' + (ehFat || x ? '' : ' style="width:min(640px,100%)"') + '><div class="mh"><h2 id="mt">' + tit + '</h2>' + (x && ehFat && faturou(x) ? '<span class="chip c-sent">Faturado</span>' : '') + xBtn + '</div><div class="ebody">' + corpo + '</div>' +
      '<div class="efoot"><span id="modalErr" class="err" role="alert"></span><div class="fact">' +
      (novo ? '' : view.fxDel ? '<span style="font-size:13px;color:var(--danger-ink)">Excluir de vez?</span><button type="button" class="btn del" id="fxDelOk">Sim, excluir</button><button type="button" class="btn" id="fxDelNo">Não</button>' : '<button type="button" class="btn del ghost" id="fxDel"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>Excluir</button>') +
      '<span class="grow"></span><button type="button" class="btn y" id="fxSave">' + (novo ? 'Adicionar' : 'Salvar') + '</button></div></div></div></div>';
  }
  function abrirItem(tipo, x, focoFat){
    view.modal = tipo + 'edit'; view.fid = x.id; view.fxDel = false;
    view.ff = { sem: x.sem, grupo: x.grupo, bp: x.bp || '', os: x.os || '', marca: x.marca || '', tipo: x.tipo || '', desc: x.desc || '', corte: String(x.corte || 0), prev: x.prev || '', vUnit: num(x.vUnit || 0), oficina: x.oficina || '',
      qtdFat: x.qtdFat ? String(x.qtdFat) : '', valorFat: x.valorFat ? num(x.valorFat) : '', dataFat: x.dataFat || '', nf: x.nf || '', dataAgend: x.dataAgend || '', dataEmb: x.dataEmb || '', obs: '' };
    render();
    if (focoFat) { const q = document.getElementById('fxQf'); if (q) { if (!q.value) q.value = String(x.corte || ''); q.focus(); q.select(); syncVf(); } }
  }
  function syncVf(){ const q = document.getElementById('fxQf'), v = document.getElementById('fxVf'), u = document.getElementById('fxVu'); if (q && v && u && !v.dataset.mexido) { const t = (parseVal(q.value) || 0) * (parseVal(u.value) || 0); v.value = t ? num(Math.round(t * 100) / 100) : ''; } }
  function salvarItem(){
    const g = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; }, err = document.getElementById('modalErr');
    const m = view.modal, ehFat = m === 'fatnew' || m === 'fatedit', novo = /new$/.test(m);
    const d = { sem: g('fxSem'), grupo: g('fxGrp'), os: g('fxOs'), marca: g('fxMarca'), tipo: g('fxTipo'), desc: g('fxDesc'), corte: parseVal(g('fxCorte') || '0'), vUnit: parseVal(g('fxVu') || '0'), oficina: g('fxOfi') };
    if (!d.desc) { err.textContent = 'Escreva a descrição do produto.'; return; }
    if (isNaN(d.corte) || isNaN(d.vUnit)) { err.textContent = 'Corte e valor unitário precisam ser números.'; return; }
    if (ehFat) Object.assign(d, { bp: g('fxBp'), qtdFat: parseVal(g('fxQf') || '0') || 0, valorFat: parseVal(g('fxVf') || '0') || 0, dataFat: g('fxDf'), nf: g('fxNf'), dataAgend: g('fxAg'), dataEmb: g('fxEm') });
    else d.prev = g('fxPrev');
    if (ehFat && d.qtdFat > 0 && !d.dataFat) { err.textContent = 'Informe a data do faturamento.'; return; }
    const obs = g('fxObs'), lista = ehFat ? 'fatItens' : 'offItens';
    if (novo) {
      act((ehFat ? 'Item ' : 'Previsão ') + d.desc + ' adicionado à semana ' + semLabel(semById(d.sem)) + '.', () => { const x = Object.assign({ id: novoIdP(ehFat ? 'fi' : 'oi'), fp: null, log: [] }, d); logF(x, 'Criado'); if (obs) logF(x, 'Obs: ' + obs); S[lista].push(x); });
    } else {
      const x = S[lista].find((i) => i.id === view.fid); if (!x) return;
      const antesFat = faturou(x);
      const mud = Object.keys(d).filter((k) => String(d[k] == null ? '' : d[k]) !== String(x[k] == null ? '' : x[k]));
      if (!mud.length && !obs) { view.modal = null; render(); return; }
      const nomes = { sem: 'semana', grupo: 'facção', bp: 'BP', os: 'OS', marca: 'marca', tipo: 'tipo', desc: 'descrição', corte: 'corte', vUnit: 'valor unitário', oficina: 'assessoria', prev: 'previsão de entrega', qtdFat: 'quantidade faturada', valorFat: 'valor faturado', dataFat: 'data do faturamento', nf: 'NF', dataAgend: 'agendamento', dataEmb: 'embarque' };
      const fatAgora = ehFat && !antesFat && d.qtdFat > 0;
      act(fatAgora ? d.desc + ' faturado: ' + int(d.qtdFat) + ' peças, ' + money(d.valorFat) + (d.nf ? ', NF ' + d.nf : '') + '.' : d.desc + ' atualizado.', () => {
        if (mud.includes('corte') || mud.includes('vUnit')) x.fp = null;
        Object.assign(x, d);
        if (fatAgora) logF(x, 'Faturado em ' + dmy(d.dataFat) + ': ' + int(d.qtdFat) + ' peças, ' + money(d.valorFat) + (d.nf ? ' · NF ' + d.nf : ''));
        else if (mud.length) logF(x, 'Alterado: ' + mud.map((k) => nomes[k] || k).join(', '));
        if (obs) logF(x, 'Obs: ' + obs);
        if (!ehFat) syncOfConta(x);
        if (obs && !ehFat) x.obsPcp = obs;
      });
    }
    view.modal = null; render();
  }
  document.addEventListener('input', (e) => {
    if (!/^(fat|off)(new|edit)$/.test(view.modal || '')) return;
    if (e.target.id === 'fxVf') e.target.dataset.mexido = '1';
    if (e.target.id === 'fxQf' || e.target.id === 'fxVu') syncVf();
    if (e.target.id === 'fxCorte' || e.target.id === 'fxVu') { const p = document.getElementById('fxFp'); if (p) p.textContent = 'Fat. pedido: ' + money(Math.round((parseVal(document.getElementById('fxCorte').value) || 0) * (parseVal(document.getElementById('fxVu').value) || 0) * 100) / 100); }
  });
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!FAT_TELAS.includes(view.tela) && !ehModal(view.modal)) return;
    const fs = t.closest('[data-fsem]'); if (fs) { const [tela, dir] = fs.dataset.fsem.split(':'), k = tela === 'off' ? 'offSem' : 'fatSemSel', L = semsOrd(), w = semById(view[k]);
      if (dir === '0') view[k] = semDe(HOJE).id;
      else { const i = L.findIndex((x) => x.id === w.id) + +dir; if (L[i]) view[k] = L[i].id; else if (+dir > 0) { const nw = garantirSemana(iso(addDays(monday(parse(w.ini)), 7))); save(); view[k] = nw.id; } }
      render(); return; }
    const fsi = t.closest('[data-fsemid]'); if (fsi) { const [tela, id] = fsi.dataset.fsemid.split(':'); view[tela === 'off' ? 'offSem' : 'fatSemSel'] = id; render(); return; }
    const fm = t.closest('[data-fmeta]'); if (fm) { const mes = fm.dataset.fmeta, mt = (S.fatMetas || {})[mes] || {}; view.modal = 'fmeta'; view.ff = { mes, valor: num(mt.valor || 0), pecas: String(mt.pecas || 0) }; render(); return; }
    if (t.id === 'fmSave') { const v = parseVal(document.getElementById('fmVal').value), p = parseInt(String(document.getElementById('fmPec').value).replace(/\D/g, ''), 10) || 0, mes = view.ff.mes;
      if (isNaN(v)) { document.getElementById('modalErr').textContent = 'Valor previsto inválido.'; return; }
      act('Previsão de ' + mesNome(mes) + ': ' + money(v) + ' e ' + int(p) + ' peças.', () => { (S.fatMetas = S.fatMetas || {})[mes] = { valor: v, pecas: p }; }); view.modal = null; render(); return; }
    const ff = t.closest('[data-ffat]'); if (ff) { const x = S.fatItens.find((i) => i.id === ff.dataset.ffat); if (x) abrirItem('fat', x, true); return; }
    if (t.id === 'offEnviar') { view.offConf = view.offSem; render(); const b = document.getElementById('offConfSim'); if (b) b.focus(); return; }
    if (t.id === 'offConfNao') { view.offConf = null; render(); return; }
    if (t.id === 'offConfSim') { const w = semById(view.offSem); view.offConf = null; if (w) levarParaFaturamento(w); return; }
    if (t.id === 'fxSave') { salvarItem(); return; }
    if (t.id === 'fxDel') { view.fxDel = true; render(); return; }
    if (t.id === 'fxDelNo') { view.fxDel = false; render(); return; }
    if (t.id === 'fxDelOk') { const lista = /^fat/.test(view.modal) ? 'fatItens' : 'offItens', x = S[lista].find((i) => i.id === view.fid); if (x) { act(x.desc + ' excluído da semana ' + semLabel(semById(x.sem)) + '.', () => { S[lista] = S[lista].filter((i) => i.id !== x.id); if (lista === 'fatItens' && x.offId) { const o = S.offItens.find((i) => i.id === x.offId); if (o) o.enviado = false; } }); view.modal = null; render(); } return; }
    if (t.closest('button, a, input, select, textarea, label')) return;
    if (!FAT_TELAS.includes(view.tela)) return;
    const rf = t.closest('#app tr[data-fid]'); if (rf) { const x = S.fatItens.find((i) => i.id === rf.dataset.fid); if (x && x.dreEntId) { toast(x.desc + ' já foi usado para lançar no Fluxo de Caixa e está travado. Para mudar, remova o lançamento em Lançamentos de Caixa.', false); return; } if (x) abrirItem('fat', x); return; }
    const ro = t.closest('#app tr[data-oid]'); if (ro) { const x = S.offItens.find((i) => i.id === ro.dataset.oid); if (x) abrirItem('off', x); }
  });
  function novoItemFat(tela){
    const w = semVis(tela);
    view.modal = tela === 'off' ? 'offnew' : 'fatnew'; view.fid = null; view.fxDel = false;
    view.ff = { sem: w.id, grupo: 'BP', bp: '', os: '', marca: '', tipo: '', desc: '', corte: '', prev: '', vUnit: '', oficina: '', qtdFat: '', valorFat: '', dataFat: '', nf: '', dataAgend: '', dataEmb: '', obs: '' };
    render(); const o = document.getElementById('fxOs'); if (o) o.focus();
  }


  return {
    ehModal,
    modal: () => fatModal(),
    render(){ ensureFat(); if (view.tela === 'off') renderOff(); else renderFat(); },
    novo(tela){ ensureFat(); novoItemFat(tela); },
  };
}

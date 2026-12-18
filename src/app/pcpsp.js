// PCP › Assessorias (Alocação, Acompanhamento dos alocados e Desempenho), portado do protótipo aprovado (03/12/2026).
// Gerado a partir do bloco "PCP › PEDIDOS · FACÇÕES" do protótipo; o que mudou em relação a ele:
//  - os pedidos vêm da aba PcpPedidos e são criados/atualizados a partir dos cards do funil Produção do Ploomes
//    (Corte a Faturados), lidos pelo servidor (Ploomes.js) e entregues em S.pcpPlo;
//  - follow-ups e observações das assessorias ficam na aba PcpFollowups; capacidade e notas nas Configs pcpCap e pcpAval;
//  - sem dados de teste, sem faltas de aviamentos / Cobrar Compras (Almoxarifado e Compras não estão em produção),
//    sem Off acabamento e sem o "Acompanhamento dos alocados BG".
/* eslint-disable */
export const PCPSP_TELAS = ['facp'];

export function criarPcpSp(ctx){
  const { view, render, act, toast, esc, money, num, dm, dmy, iso, parse, addDays, agora, quando, HOJE, TODAY, pad, monday, parseVal, payFrom, AC, OFSUBS } = ctx;
  // S do app (o Desfazer troca o objeto inteiro, então sempre lê o atual)
  const S = new Proxy({}, { get: (_, k) => ctx.getS()[k], set: (_, k, v) => { ctx.getS()[k] = v; return true; }, has: (_, k) => k in ctx.getS(), deleteProperty: (_, k) => { delete ctx.getS()[k]; return true; } });
  const nomesOficinas = () => [...new Set((S.fornecedores || []).filter((f) => f.cat === AC && (!f.sub || OFSUBS.includes(f.sub))).map((f) => String(f.nome || '').trim().toUpperCase()).filter((n) => n && !n.startsWith('ACESSORIAS')))].sort();

  // ---------- utilitários do protótipo ----------
  const r2 = (v) => Math.round(v * 100) / 100;
  const int = (v) => Math.round(v || 0).toLocaleString('pt-BR');
  const LIXO = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>';
  const cpNorm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const cpParseQ = (s) => { const t = String(s == null ? '' : s).trim(); if (!t) return NaN; const v = parseFloat(t.replace(/\./g, '').replace(',', '.')); return isNaN(v) ? NaN : r2(v); };
  const cpLog = (o, txt) => { (o.log = o.log || []).push({ em: agora(), por: S.user, txt }); };
  const selF = (id, lab, opts, val) => '<label class="cpsel"><span>' + lab + '</span><select id="' + id + '">' + opts.map(([v, t]) => '<option value="' + esc(v) + '"' + (v === val ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>';
  const XSVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function cpObsEsq(h){ const A = '<div class="egrid cpg2"><div>', D = '</div><div class="cpdir">', i = h.indexOf(A), j = h.indexOf(D); if (i < 0 || j < i) return h;
    const k = j + D.length, m = h.slice(k).match(/^(<label class="ff cpobs">[\s\S]*?<\/label>)/); if (!m) return h;
    return h.slice(0, j) + m[1].replace('class="ff cpobs"', 'class="ff cpobs cpobsl"') + D + h.slice(k + m[0].length); }
  function cpShell(sobre, tit, corpo, foot, cls, sub){
    corpo = cpObsEsq(corpo);
    return '<div class="modal-bg cpbg' + (sub ? ' sub' : '') + '" ' + (sub ? 'data-cpsub-bg' : 'data-modal-bg') + '><div class="modal cpm ' + (cls || '') + '" role="dialog" aria-modal="true" aria-labelledby="cpmt' + (sub ? '2' : '') + '"><div class="mh">' + (sobre ? '<small class="cpsobre">' + esc(sobre) + '</small>' : '') + '<h2 id="cpmt' + (sub ? '2' : '') + '">' + tit + '</h2><button type="button" class="mx" ' + (sub ? 'data-cp="subx"' : 'data-modal-close') + ' aria-label="Fechar">' + XSVG + '</button></div>' +
      '<div class="ebody">' + corpo + '</div>' + (foot ? '<div class="efoot"><span id="cpErr' + (sub ? '2' : '') + '" class="err" role="alert"></span><div class="fact">' + foot + '</div></div>' : '') + '</div></div>';
  }
  const cpTl = (log, vazio) => '<div class="tlbox"><h3>Linha do tempo</h3><div class="tlscroll"><ol class="tl">' + ((log || []).slice().reverse().map((l, k, a) => '<li class="' + (/^Obs: /.test(l.txt) ? 'n' : /Gerência|Financeiro acionado|e-mail/i.test(l.txt) ? 'p' : /Recebid|Concluíd|Aprovad|Devolvid|NF /.test(l.txt) ? 'g' : /Reprovad|Cancelad/.test(l.txt) ? 'x' : /Gerência|Financeiro|e-mail/i.test(l.txt) ? 'p' : 'e') + (k === a.length - 1 ? ' last' : '') + '">' + (/^Obs: /.test(l.txt) ? '<span class="tln">' + esc(l.txt.slice(5)) + '</span>' : ((i) => i < 0 ? '<b>' + esc(l.txt) + '</b>' : '<b>' + esc(l.txt.slice(0, i)) + '</b><span class="tln tlnj">' + esc(l.txt.slice(i + 6)) + '</span>')(l.txt.indexOf('\nObs: '))) + '<small>' + quando(l.em) + (l.por ? ' por <span class="who">' + esc(l.por) + '</span>' : '') + '</small></li>').join('') || '<li class="e last"><b>' + esc(vazio || 'Sem eventos ainda') + '</b></li>') + '</ol></div></div>';
  const cpObs = (id) => '<label class="ff cpobs"><span>Observação</span><textarea id="' + id + '" rows="3" placeholder="Escreva uma observação. Ao salvar, ela entra na linha do tempo com seu nome."></textarea></label>';
  function cpAviso(msg){ cpAvisoFecha(); const d = document.createElement('div'); d.id = 'cpAviso'; d.className = 'cpav-bg';
    d.innerHTML = '<div class="cpav" role="alertdialog" aria-modal="true" aria-labelledby="cpAvT" aria-describedby="cpAvM"><div class="cpav-h"><span class="cpav-ic" aria-hidden="true">!</span><b id="cpAvT">Atenção</b></div><p id="cpAvM"></p><div class="cpav-f"><button type="button" class="btn y" data-cpav="ok">Entendi</button></div></div>';
    d.querySelector('#cpAvM').textContent = msg; document.body.appendChild(d); cpAviso.volta = document.activeElement; setTimeout(() => { const b = d.querySelector('[data-cpav]'); if (b) b.focus(); }, 0); }
  function cpAvisoFecha(){ const d = document.getElementById('cpAviso'); if (!d) return false; d.remove(); const v = cpAviso.volta; cpAviso.volta = null; if (v && v.focus && document.contains(v)) v.focus(); return true; }
  function cpConfirma(tit, msg, okTxt, cb, okCls, noTxt, ic){ cpAviso(msg); const d = document.getElementById('cpAviso'); d.querySelector('#cpAvT').textContent = tit; d.querySelector('.cpav-ic').textContent = ic || '?';
  d.querySelector('.cpav-f').innerHTML = '<button type="button" class="btn" data-cpav="no">' + esc(noTxt || 'Voltar') + '</button><button type="button" class="btn ' + (okCls || 'y') + '" data-cpav="sim">' + esc(okTxt || 'Sim, registrar') + '</button>'; cpAviso.cb = cb; setTimeout(() => { const b = d.querySelector('[data-cpav="sim"]'); if (b) b.focus(); }, 0); }
function cpAvisoFecha(){ const d = document.getElementById('cpAviso'); if (!d) return false; d.remove(); const v = cpAviso.volta; cpAviso.volta = null; if (v && v.focus && document.contains(v)) v.focus(); return true; }
document.addEventListener('click', (e) => { if (!document.getElementById('cpAviso')) return; const bt = e.target.closest('[data-cpav]'); if (bt || e.target.id === 'cpAviso') { e.stopPropagation(); e.preventDefault(); const cb = bt && bt.dataset.cpav === 'sim' ? cpAviso.cb : null; cpAviso.cb = null; cpAvisoFecha(); if (cb) cb(); } else if (e.target.closest('#cpAviso')) e.stopPropagation(); }, true);
document.addEventListener('keydown', (e) => { if (!document.getElementById('cpAviso')) return; if (e.key === 'Escape' || e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); const cb = e.key === 'Enter' && document.activeElement && document.activeElement.dataset.cpav === 'sim' ? cpAviso.cb : null; cpAviso.cb = null; cpAvisoFecha(); if (cb) cb(); }
  else if (e.key === 'Tab') { e.preventDefault(); const bs = [...document.querySelectorAll('#cpAviso [data-cpav]')]; const i = bs.indexOf(document.activeElement); if (bs.length) bs[(i + 1) % bs.length].focus(); } }, true);
  const cpErr = (msg, sub) => { const e = document.getElementById('cpErr' + (sub ? '2' : '')); if (e) e.textContent = ''; cpAviso(msg); };
  const pxDias = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const pxSeg = (k, v, ops) => '<div class="seg sm" role="tablist">' + ops.map(([id, nm]) => '<button type="button" role="tab" data-px="' + k + ':' + id + '" aria-selected="' + (v === id) + '">' + nm + '</button>').join('') + '</div>';
  const pxInfo = (L) => '<div class="cpinfo">' + L.map(([k, v]) => '<div><span>' + k + '</span><b>' + (v == null || v === '' ? '—' : v) + '</b></div>').join('') + '</div>';
  const cpRerender = (id) => { const el = document.getElementById(id), pos = el ? el.selectionStart : null; render(); const n = document.getElementById(id); if (n) { n.focus(); if (pos != null) try { n.setSelectionRange(pos, pos); } catch (e) {} } };
  const msfTxt = (sel, opts, vazio) => { if (!sel.length) return vazio; if (sel.length === 1) { const o = opts.find((x) => x[0] === sel[0]); return o ? o[1] : sel[0]; } return sel.length + ' selecionados'; };
  const cpSec = (s) => s === 'ACABAMENTO' ? 'Acabamento' : 'Costura';
  const OPV_RUIDO = new Set(['ACAB', 'ACABA', 'ACABAM', 'ACABAMENTO', 'BP', 'SP', 'BRAGANCA', 'SAO', 'PAULO', 'SEGUNDA', 'TERCA', 'QUARTA', 'QUINTA', 'SEXTA', 'PRONTA', 'PRONTO', 'TENTAR', 'E', 'DE', 'DA', 'DO']);
  const opvNorm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  function opvOficina(txt){
    const palavras = opvNorm(String(txt || '').replace(/\d{1,2}\s*\/\s*\d{1,2}(\s*\/\s*\d{2,4})?/g, ' ')).split(' ').filter((w) => w.length >= 3 && !OPV_RUIDO.has(w) && !/^\d+$/.test(w));
    if (!palavras.length) return { nome: '', resto: '' };
    const L = nomesOficinas().map((n) => ({ n, t: opvNorm(n).split(' ') }));
    const cands = L.filter((o) => palavras.every((w) => o.t.includes(w)));
    if (!cands.length) return { nome: '', resto: palavras.join(' ') };
    const min = Math.min(...cands.map((o) => o.t.length)), melhores = cands.filter((o) => o.t.length === min);
    return melhores.length === 1 ? { nome: melhores[0].n, resto: '' } : { nome: '', resto: palavras.join(' '), duvida: melhores.map((o) => o.n) };
  }
  function facpPvRows(){ const gs = [...document.querySelectorAll('#modalHost .fa-pview .cpinfo')]; if (gs.length < 2) return;
    gs.forEach((g) => { g.style.gridAutoRows = ''; }); const h = Math.max(...gs.map((g) => Math.max(...[...g.children].map((c) => c.getBoundingClientRect().height))));
    if (h > 0) gs.forEach((g) => { g.style.gridAutoRows = Math.ceil(h) + 'px'; }); }
  // Almoxarifado/Compras e Off acabamento ainda não estão em produção: o que depende deles fica vazio.
  const cpPedMap = () => ({}), cpCaixas = () => [], cpPrio = () => ({}), cpCob = () => null, cpTipo = () => '', cpTipoNome = () => '', cpCorTd = () => '', cpQH = () => '', cpQtd = () => '', cpAPedir = () => 0;
  const CP_PRION = {}, CP_ETQ = {};
  const semById = () => null, labSeg = (s) => s, ensureCp = () => {}, ensurePx = () => {};

  // =====================================================================
  // PCP › PEDIDOS · FACÇÕES (aba FACÇÃO da planilha PEDIDOS 2026)
  // =====================================================================
  const FACP_ALOCAR = /^(ALOCAR|NONE|)$/;
  function ensureFacp(){ if (!Array.isArray(S.facp)) S.facp = []; S.facp.forEach(facpMarca); }
  // "*" na entrega da planilha = já entregue, sem a data anotada
  function facpMarca(p){ if (p.entregaX === undefined) p.entregaX = !p.entrega && /entrega: \*/.test(p.obsPlan || '');
    // Na planilha, "SEDA" veio na coluna de cliente, mas é tipo de demanda da ANIMALE (SEDA - PROG OFF PREMIUM, SEDA - VAREJO...)
    if (p.cli === 'SEDA') { p.cli = 'ANIMALE'; p.canal = 'SEDA - ' + (p.canal || '').trim(); } }
  const facpVP = (p) => p.vPedido != null ? p.vPedido : r2((p.qtd || 0) * (p.vPeca || 0));
  const facpMO = (p) => r2((p.qtd || 0) * (p.mo || 0));
  const facpPag = (p) => p.pagoEm ? { d: p.pagoEm, t: 'pago' } : p.entregaX ? { d: '', t: '' } : p.entrega ? { d: payFrom(p.entrega), t: 'prev' } : p.acordada ? { d: payFrom(p.acordada), t: 'est' } : { d: '', t: '' };
  function facpSit(p){
    if (FACP_ALOCAR.test(p.oficina || '')) return ['alocar', 'A alocar'];
    if (p.pagoEm) return ['pago', 'Paga'];
    if (p.entrega || p.entregaX) return ['entregue', 'Entregue'];
    if (p.acordada && p.acordada < HOJE) return ['atrasada', 'Atrasada'];
    return ['oficina', 'Na assessoria'];
  }
  const FACP_SITC = { alocar: 'c-open', oficina: 'c-sent', atrasada: 'c-late', entregue: 'c-ok', pago: 'c-ok' };
  const facpCad = (ap) => { if (!ap || FACP_ALOCAR.test(ap)) return ''; const r = opvOficina(ap); return r.nome || ''; };
  const facpOff = () => [];
  function facpF(){ return view.facpF || (view.facpF = { q: '', sit: 'aberto', of: '', cli: '', vis: 'aloc' }); }
  function facpLista(){
    const F = facpF(), q = cpNorm(F.q).trim();
    return S.facp.filter((p) => { const s = facpSit(p)[0];
      if (F.sit === 'aberto' && !['alocar', 'oficina', 'atrasada'].includes(s)) return false;
      if (F.sit && F.sit !== 'aberto' && F.sit !== s) return false;
      if (F.of && (p.oficina || '') !== F.of) return false;
      if (F.cli && p.cli !== F.cli) return false;
      return !q || cpNorm([p.os, p.cli, p.canal, p.refStoffa, p.refCli, p.desc, p.oficina, p.nf].join(' ')).includes(q); });
  }
  function renderFacp(){ const F0 = facpF(), all = S.facp; S.facp = all.filter((p) => !p.fora && (F0.vis === 'acomp' ? true : F0.vis === 'acompbg' ? p.bg || FACP_ALOCAR.test(p.oficina || '') : !p.bg)); try { renderFacp0(); } finally { S.facp = all; } }
  function renderFacp0(){
    ensureFacp(); if (/^(carga|lista|oficina)$/.test(facpF().vis)) facpF().vis = 'aloc'; if (facpF().vis === 'gantt') { facpF().vis = 'acomp'; facpF().acv = 'gantt'; }
    const app = document.getElementById('app'), F = facpF();
    const b = document.getElementById('btnNew'); b.hidden = true;
    const ab = S.facp.filter((p) => ['oficina', 'atrasada'].includes(facpSit(p)[0])), atr = ab.filter((p) => facpSit(p)[0] === 'atrasada'), aloc = S.facp.filter(facpAAlocar);
        let h = '<div class="today"><h1>' + ({ aloc: 'Alocação', acomp: 'Acompanhamento dos alocados', acompbg: 'Acompanhamento dos alocados BG', hist: 'Desempenho das assessorias' }[F.vis] || 'PCP') + '</h1><span class="sub"><b>' + ab.length + '</b> ' + (ab.length === 1 ? 'pedido' : 'pedidos') + ' nas assessorias (<b>' + int(ab.reduce((a, p) => a + p.qtd, 0)) + '</b> peças)' + (atr.length ? ' · <b style="color:var(--danger-ink)">' + atr.length + (atr.length === 1 ? ' atrasado' : ' atrasados') + '</b>' : '') + ' · <b>' + aloc.length + '</b> a alocar</span></div>';
    const ofs = [...new Set(S.facp.map((p) => p.oficina).filter(Boolean))].sort(), clis = [...new Set(S.facp.map((p) => p.cli).filter(Boolean))].sort();
    h += '<div class="cptool cptop fa-top"><span class="grow"></span><div class="gsearch" style="max-width:280px;flex:1"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" id="facpQ" value="' + esc(F.q) + '" placeholder="Buscar" autocomplete="off"></div>' +
      (/^(aloc|acomp|acompbg|hist)$/.test(F.vis) ? '' : selF('facpSit', 'Situação', [['aberto', 'Em aberto'], ['alocar', 'A alocar'], ['oficina', 'Na assessoria'], ['atrasada', 'Atrasada'], ['entregue', 'Entregue'], ['pago', 'Paga'], ['', 'Todos']], F.sit)) +
      selF('facpOf', 'Assessoria', [['', 'Todas']].concat(ofs.map((o) => [o, o])), F.of) + selF('facpCli', 'Cliente', [['', 'Todos']].concat(clis.map((c) => [c, c])), F.cli) +
      ((F.q || F.of || F.cli || F.sit !== 'aberto') ? '<button type="button" class="lnk" data-facp="limpar">Limpar filtros</button>' : '') +
      (F.vis === 'hist' ? '<button type="button" class="btn y fa-novaof" data-facp="ofnova">+ Nova assessoria</button>' : '') + facpPloBtn() +
      '</div></div>';
    // Desempenho das assessorias: uma aba só; a capacidade produtiva é um bloco dentro dela
    if (F.vis === 'acomp') h += facpKpi(); // o quadro de indicadores só aparece no Acompanhamento
    h += F.vis === 'aloc' ? facpAloc() + facpDesabBloco() : F.vis === 'acomp' || F.vis === 'acompbg' ? facpAloc('acomp') : F.vis === 'hist' ? facpHist() + facpCapView(F, cpNorm(F.q).trim()) : F.vis === 'oficina' ? facpPorOficina() : F.vis === 'gantt' ? facpGantt(facpLista()) : F.vis === 'carga' ? facpCarga(facpLista()) : facpTabela(facpLista());
    app.innerHTML = h;
  }
  // assessorias que acabam a produção alocada em até 7 dias: aviso na Alocação para mandar mais trabalho
  function facpDesabBloco(){ facpCapSeed(); const lim = fuAdd(HOJE, 7);
    const todos = facpOfs().map((of) => Object.assign({ of }, facpCapInfo(of)));
    let L = todos.filter((x) => x.ab.length && x.desab && x.desab >= HOJE && x.desab <= lim);
    // (QA 15/12/2026) a simulação do protótipo, que completava o bloco com datas inventadas, saiu: só aparecem assessorias reais
    L = L.sort((a, b) => a.desab.localeCompare(b.desab) || a.of.localeCompare(b.of, 'pt-BR'));
    const quando = (d) => { const n = pxDias(HOJE, d); return n > 1 ? 'em ' + n + ' dias' : n === 1 ? 'amanhã' : n === 0 ? 'hoje' : 'data já passou (' + -n + (n === -1 ? ' dia' : ' dias') + ')'; };
    return '<section class="panel fa-dsb"><div class="fa-dsbh"><h3>Assessorias perto de desabastecer <small>a produção alocada acaba em até 7 dias</small></h3><b class="num">' + L.length + '</b></div>' +
      (L.length ? '<div class="fa-dsbl">' + L.map((x) => { const n = pxDias(HOJE, x.desab);
        return '<button type="button" class="fa-dsbc' + (n <= 2 ? ' r' : '') + '" data-facpcapv="' + esc(x.of) + '"' + (x.sim ? ' data-facpdsb="' + x.desab + '"' : '') + ' title="Ver a capacidade da assessoria"><b>' + esc(x.of) + (x.sim ? ' <em class="fa-dsbsim">simulação</em>' : '') + '</b><span>Desabastece em <b class="num">' + dm(x.desab) + '</b> · ' + quando(x.desab) + '</span>' +
          '<small>' + int(x.pcs) + ' pç em ' + x.ab.length + (x.ab.length === 1 ? ' pedido' : ' pedidos') + (x.cap ? ' · capacidade ' + int(x.cap) + ' pç/dia' : '') + (x.pct != null ? ' · ocupação ' + x.pct + '%' : '') + '</small></button>'; }).join('') + '</div>'
        : '<p class="cpempty">Nenhuma assessoria desabastece nos próximos 7 dias.</p>') + '</section>'; }
  function facpTabela(L){
    const tot = L.reduce((a, p) => ({ q: a.q + (p.qtd || 0), v: a.v + (facpVP(p) || 0), m: a.m + facpMO(p) }), { q: 0, v: 0, m: 0 });
    let h = '<section class="panel"><div class="pscroll"><table class="ptab ftab facptab"><colgroup><col style="width:24%"><col style="width:6%"><col style="width:9%"><col style="width:12%"><col style="width:16%"><col style="width:12%"><col style="width:11%"><col style="width:10%"></colgroup><thead><tr><th>Pedido</th><th class="r">Qtd</th><th class="r">Valor pedido</th><th>Assessoria</th><th>Saída · acordada · entrega</th><th class="r">Mão de obra</th><th>Pagamento</th><th>Situação</th></tr></thead><tbody>';
    if (!L.length) h += '<tr><td colspan="8" class="cpempty">Nenhum pedido com esses filtros.</td></tr>';
    L.slice().sort((a, b) => { const o = { atrasada: 0, oficina: 1, alocar: 2, entregue: 3, pago: 4 }; return o[facpSit(a)[0]] - o[facpSit(b)[0]] || (a.acordada || '9').localeCompare(b.acordada || '9'); }).slice(0, 500).forEach((p) => {
      const [sk, sn] = facpSit(p), pg = facpPag(p), cad = facpCad(p.oficina), off = facpOff(p.os);
      h += '<tr class="clk' + (sk === 'atrasada' ? ' late' : '') + '" data-facpid="' + p.id + '"><td><b>' + esc(p.desc) + '</b><small><span class="num">OS ' + esc(p.os) + '</span>' + facpAvisoIco(p) + ' · ' + esc(p.cli) + (p.canal ? ' · ' + esc(p.canal) : '') + '</small><small class="num">' + esc(p.refStoffa || '—') + ' · ' + esc(p.refCli || '—') + '</small>' + (off.length ? '<small class="facoff">No Off acabamento: ' + esc(off.map((w) => w.label).join(', ')) + '</small>' : '') + '</td>' +
        '<td class="r num">' + int(p.qtd) + '</td><td class="r num">' + (facpVP(p) != null ? num(facpVP(p)) : '—') + '<small>' + (p.vPeca ? num(p.vPeca) + '/pç' : '') + '</small></td>' +
        '<td>' + (FACP_ALOCAR.test(p.oficina || '') ? '<span class="chip c-open">a alocar</span>' : '<b>' + esc(p.oficina) + '</b>' + (cad && cpNorm(cad) !== cpNorm(p.oficina) ? '<small>' + esc(cad) + '</small>' : '')) + '</td>' +
        '<td class="num facdt"><span title="Saída para a assessoria">' + (p.saida ? dm(p.saida) : '—') + '</span> · <span title="Data acordada">' + (p.acordada ? dm(p.acordada) : '—') + '</span> · <b title="Data de entrega">' + (p.entrega ? dm(p.entrega) : '—') + '</b>' + (p.obsPlan ? '<small>' + esc(p.obsPlan) + '</small>' : '') + '</td>' +
        '<td class="r num">' + (p.mo ? num(facpMO(p)) + '<small>' + num(p.mo) + '/pç</small>' : '—') + '</td>' +
        '<td class="num">' + (pg.d ? dm(pg.d) + '<small>' + (pg.t === 'pago' ? 'pago' : pg.t === 'prev' ? 'previsto (entrega + ' + S.prazoOf + 'd)' : 'estimado pela acordada') + '</small>' : '—') + '</td>' +
        '<td><span class="chip ' + FACP_SITC[sk] + '">' + sn + '</span><small>' + (p.vp ? 'VP ✓' : 'VP —') + ' · ' + (p.ficha ? 'Ficha ✓' : 'Ficha —') + (p.nf ? ' · NF ' + esc(p.nf) : '') + '</small></td></tr>';
    });
    h += '</tbody><tfoot><tr><td><b>Total · ' + L.length + ' pedidos</b></td><td class="r num"><b>' + int(tot.q) + '</b></td><td class="r num"><b>' + num(tot.v) + '</b></td><td></td><td></td><td class="r num"><b>' + num(tot.m) + '</b></td><td colspan="2"></td></tr></tfoot></table></div>' + (L.length > 500 ? '<div class="cpfoot">Mostrando os 500 primeiros. Use os filtros para achar o resto.</div>' : '') + '</section>';
    return h;
  }

  // ---------- Pedidos · Facções: visão Gantt e Carga (antigo Controle de produção, agora com valor) ----------
  const facpPrazo = (p) => p.acordada || '';
  // A alocar só da Fila de Preparação até a Costura no Ploomes (pedido do Lucca, 17/12): Corte e Etiquetagem/Colagem (e o
  // fim do funil PCP) ainda não aparecem; Fila Acabamento, Acabamento e Faturados já passaram da costura e também não.
  // OS sem card no Ploomes continua aparecendo.
  const FACP_ALOCA_DESDE = 14.6, FACP_ALOCA_ATE = 17;
  function facpAlocavel(p){ const x = facpPlo(p.os); return !x || !x.ord || (x.ord >= FACP_ALOCA_DESDE && x.ord <= FACP_ALOCA_ATE); }
  const facpAAlocar = (p) => facpSit(p)[0] === 'alocar' && facpAlocavel(p);
  // fotos da peça (frente e costas) na alocação (pedido do Lucca, 17/12): pcp.fotos, uma vez por card; quando chegam,
  // entram só no quadro das fotos (sem redesenhar o modal, para não atrapalhar quem está digitando)
  const fotoCache = {};
  function facpFotosIn(k){ const x = fotoCache[k] || {};
    if (x.erro) return '<p class="cphint">Não deu para buscar as fotos: ' + esc(x.erro) + '</p>';
    const cel = (lab, u) => '<figure class="fa-foto">' + (u ? (/^https:/i.test(u) ? '<a href="' + esc(u) + '" target="_blank" rel="noopener" title="Abrir a foto em tamanho real">' : '') + '<img src="' + esc(u) + '" alt="Foto da peça: ' + lab.toLowerCase() + '">' + (/^https:/i.test(u) ? '</a>' : '') : '<div class="fa-foto0">' + (x.lendo ? 'Buscando no Ploomes…' : 'Sem foto no Ploomes') + '</div>') + '<figcaption>' + lab + '</figcaption></figure>';
    return '<div class="fa-fotos">' + cel('Frente', x.r && x.r.frente) + cel('Costas', x.r && x.r.costas) + '</div>'; }
  function facpFotosBox(p){ const k = String(p.deal || ''); if (!k) return '';
    if (!fotoCache[k]) { fotoCache[k] = { lendo: true };
      const poe = () => { const el = document.getElementById('faFotos-' + k); if (el) el.innerHTML = facpFotosIn(k); };
      ctx.api.chamar('pcp.fotos', { deal: k }).then((r) => { fotoCache[k] = { r: r || {} }; poe(); })
        .catch((err) => { fotoCache[k] = { erro: (err && err.message) || String(err) }; poe(); setTimeout(() => { if (fotoCache[k] && fotoCache[k].erro) delete fotoCache[k]; }, 60000); }); }
    return '<section class="cpbox"><h3 class="cph3">Fotos da peça</h3><div id="faFotos-' + esc(k) + '">' + facpFotosIn(k) + '</div></section>'; }
  function facpGSit(p){ const s = facpSit(p)[0]; if (s === 'entregue' || s === 'pago') return 'ok'; if (s === 'alocar') return 'sem'; if (!p.acordada) return 'sem'; const d = pxDias(HOJE, p.acordada); return d < 0 ? 'atrasada' : d <= 3 ? 'breve' : 'prazo'; }
  // Produção no Ploomes (etapa, início da costura, lead time) pela OS, quando existir.
  const facpPlo = (os) => { const k = String(os || '').replace(/^0+/, ''); const x = (S.pcpPlo || []).find((y) => String(y.os).replace(/^0+/, '') === k); if (!x) return null;
    return { et: x.etapa, of: x.oficina, ini: x.inicio, comb: x.acordada, lead: /^\d{4}-\d\d-\d\d/.test(String(x.lead || '')) ? String(x.lead).slice(0, 10) : '', emCost: x.etapaOrd === 17 ? 'SIM' : '', ord: +x.etapaOrd || 0, canal: x.canal || '', desde: x.etapaDesde || '', grade: facpGradePlo(x).map((g) => g[0]), gradeQ: facpGradePlo(x) }; };
  function facpFaltas(){ return []; }
  // aviso fixo da OS (pedido do Lucca, 17/12): texto que aparece em destaque toda vez que a OS é aberta (card, alocação,
  // ficha de costura) e com ⚠ nas listas. Ex.: OS com 254 peças da qual foram separadas 250 para a oficina.
  const facpAvisoIco = (p) => p && String(p.aviso || '').trim() ? ' <span class="fa-avi" title="' + esc('Aviso da OS: ' + p.aviso) + '" aria-label="Esta OS tem aviso">⚠</span>' : '';
  function facpAvisoLe(r){ const tx = String((r && r.aviso) || '').trim(); if (!tx) return '';
    return '<section class="fa-aviso" role="note"><div class="fa-avh"><b>⚠ Atenção nesta OS</b></div><p>' + esc(tx) + '</p>' + (r.avisoPor ? '<small>' + esc(r.avisoPor) + (r.avisoEm ? ' · ' + dmy(String(r.avisoEm).slice(0, 10)) : '') + '</small>' : '') + '</section>'; }
  function facpAvisoBox(r){
    const tx = String(r.aviso || '').trim();
    if (view.facpAvEd === r.id) return '<section class="fa-aviso ed"><label class="ffv"><span>Aviso fixo da OS (aparece sempre que alguém abrir a OS)</span><textarea id="fpeAviso" rows="3" placeholder="Ex.: a OS tem 254 peças, mas foram separadas 250 para a oficina.">' + esc(tx) + '</textarea></label><div class="fa-avb"><button type="button" class="btn" data-facp="avcanc">Cancelar</button>' + (tx ? '<button type="button" class="btn" data-facp="avtira">Tirar aviso</button>' : '') + '<span class="grow"></span><button type="button" class="btn y" data-facp="avok">Salvar aviso</button></div></section>';
    return tx ? facpAvisoLe(r).replace('<b>⚠ Atenção nesta OS</b></div>', '<b>⚠ Atenção nesta OS</b><button type="button" class="lnk" data-facp="aved">Editar</button></div>') : '';
  }
  // etapa do Ploomes atrás das datas do card (pedido do Lucca, 16/12): card em Corte nunca avança sozinho e o que o Ploomes
  // recusou (checklist pendente) fica aqui; o alerta aparece em A alocar e no Acompanhamento para cobrar quem tem de mover
  const PLO_DATA_ET = { corte: [14, 'Data do corte'], prepIni: [15, 'Início Prep 1'], prepFim: [15, 'Conclusão Prep 1'], ppIni: [16, 'Início 1ª peça'], ppFim: [16, 'Conclusão 1ª peça'], inicio: [17, 'Início costura'], costFim: [17.5, 'Conclusão costura'], acabIni: [18, 'Início acabamento'], acabFim: [19, 'Fim do acabamento'], fatData: [19, 'Data do faturamento'] };   // 18/12: previsão não muda etapa
  const PLO_ET_NOME = { 14: '14. Corte', 14.3: 'Etiquetagem/Colagem', 14.6: 'Fila de Preparação', 15: '15. Preparação 1', 15.5: 'Preparação 2', 16: '16. Primeira Peça', 16.5: 'Alocação', 17: '17. Costura', 17.5: 'Fila Acabamento', 18: '18. Acabamento', 19: '19. Faturados' };
  function facpEtAtr(os){
    const k = String(os || '').replace(/^0+/, ''), x = k && (S.pcpPlo || []).find((y) => String(y.os).replace(/^0+/, '') === k);
    if (!x || +x.status !== 1 || +x.etapaOrd < 14) return null;
    let alvo = 0, kk = null; Object.keys(PLO_DATA_ET).forEach((c) => { const v = String(x[c] || '').slice(0, 10); if (!/^\d{4}-\d\d-\d\d$/.test(v) || (c === 'fatData' && v > HOJE)) return; if (PLO_DATA_ET[c][0] > alvo) { alvo = PLO_DATA_ET[c][0]; kk = c; } });
    const ord = +x.etapaOrd || 0; if (!alvo || alvo < ord || (alvo === ord && alvo !== 19)) return null;
    const F = (S.pcpEtFalta || {})[String(x.deal)];
    return { alvo, nome: alvo === ord ? '19. Faturados (ganho)' : PLO_ET_NOME[alvo], campo: PLO_DATA_ET[kk][1], data: String(x[kk]).slice(0, 10), corte: ord <= 14, falta: (F && Array.isArray(F.falta) && F.falta) || [], deal: String(x.deal) };
  }
  function facpEtAtrTag(p){ const a = facpEtAtr(p.os); if (!a) return '';
    const tit = 'Já tem ' + a.campo + ' (' + dmy(a.data) + '), então devia estar em ' + a.nome + '. ' + (a.corte ? 'Card em Corte não muda de etapa sozinho: alguém precisa mover no Ploomes.' : 'O Ploomes não deixou o sistema mover.') + (a.falta.length ? ' Falta preencher no card: ' + a.falta.join(', ') + '.' : '');
    return '<span class="fa-etatr" title="' + esc(tit) + '"><b>⚠ Devia estar em ' + esc(a.nome) + '</b><small>' + (a.falta.length ? 'Falta: ' + esc(a.falta.join(', ')) : esc(a.campo) + ' ' + dm(a.data)) + '</small></span>'; }
  function facpEtAtrBtn(L, sec){ const n = L.filter((p) => facpEtAtr(p.os)).length, on = !!(view.facpEtAtrF || {})[sec]; if (!n && !on) return '';
    return '<button type="button" class="fa-etatrb' + (on ? ' on' : '') + '" data-facp="etatr:' + sec + '" aria-pressed="' + on + '" title="' + (on ? 'Mostrar todas' : 'Mostrar só as OS com etapa atrasada no Ploomes') + '">⚠ <b class="num">' + n + '</b> com etapa atrasada no Ploomes' + (on ? ' · ver todas' : '') + '</button>'; }

  // na Alocação (pedido ainda sem assessoria) só importam as faltas da caixa de costura; depois de alocado, costura e acabamento
  const facpFaltasP = (p) => facpFaltas(p.os, FACP_ALOCAR.test((p && p.oficina) || ''));
  const facpFxN = (p) => facpFaltasP(p).reduce((a, c) => a + c.abertos.length, 0);
  const facpFxTd = (p) => { const n = facpFxN(p); return n ? '<button type="button" class="lnk fa-late fa-fxb" data-facpfx="' + esc(p.os) + '">' + n + ' aviam. ›</button>' : '<span class="fa-okd">Sem falta</span>'; };
  function facpKpi(){
    ensureCp();
    const ab = S.facp.filter((p) => ['oficina', 'atrasada', 'alocar'].includes(facpSit(p)[0])), naOf = ab.filter((p) => facpSit(p)[0] !== 'alocar');
    const atr = naOf.filter((p) => facpSit(p)[0] === 'atrasada'), aloc = ab.filter(facpAAlocar);
    const mo = naOf.reduce((a, p) => a + facpMO(p), 0), vp = naOf.reduce((a, p) => a + (facpVP(p) || 0), 0);
    const fxN = (L) => L.filter((p) => facpFxN(p) > 0).length, fO = fxN(naOf), fA = fxN(aloc);
    const fxS = () => '';
    return '<div class="pxkpi fa-kpi fa-kpi3"><div data-facp="kpi:aloc" role="button" tabindex="0" title="Ver as OS"><span>A alocar</span><b class="num">' + aloc.length + '</b><small>' + int(aloc.reduce((a, p) => a + p.qtd, 0)) + ' pç</small></div>' +
      '<div data-facp="kpi:of" role="button" tabindex="0" title="Ver as OS e quais têm falta"><span>Nas assessorias</span><b class="num">' + naOf.length + '</b><small>' + int(naOf.reduce((a, p) => a + p.qtd, 0)) + ' pç · ' + new Set(naOf.map((p) => p.oficina)).size + ' assessorias</small></div>' +
      '<div class="' + (atr.length ? 'bad' : '') + '" data-facp="kpi:atr" role="button" tabindex="0" title="Ver as OS"><span>Prazos atrasados nas assessorias</span><b class="num">' + atr.length + '</b><small>' + int(atr.reduce((a, p) => a + p.qtd, 0)) + ' pç</small></div></div>';
  }
  function facpGantt(L, mini){
    const F = facpF();
    L = L.filter((p) => p.saida); // a linha começa quando a produção chega na assessoria
    if (!L.length) return '<section class="panel"><p class="cpvazio" style="margin:14px">Nenhuma produção com chegada na assessoria registrada nesse filtro.</p></section>';
    const ds = L.flatMap((p) => [p.saida, p.acordada, p.entrega]).filter(Boolean).sort();
    const a = iso(addDays(monday(TODAY), -28));
    let b = ds[ds.length - 1] > iso(addDays(TODAY, 56)) ? iso(addDays(TODAY, 56)) : ds[ds.length - 1]; b = iso(addDays(parse(b), 7)); if (b < iso(addDays(TODAY, 21))) b = iso(addDays(TODAY, 21));
    const n = pxDias(a, b) + 1, W = 26, x = (d) => Math.max(0, Math.min(n, pxDias(a, d))) * W;
    const dias = Array.from({ length: n }, (_, i) => addDays(parse(a), i));
    const head = '<div class="gnt-h">' + dias.map((d) => '<span class="' + (iso(d) === HOJE ? 'hj' : d.getDay() === 0 || d.getDay() === 6 ? 'fds' : '') + (d.getDate() === 1 ? ' m1' : '') + '">' + pad(d.getDate()) + '</span>').join('') + '</div>';
    const grupos = new Map(), ofOf = (p) => FACP_ALOCAR.test(p.oficina || '') ? 'A ALOCAR' : p.oficina;
    // padrão: tudo ordenado pelo prazo (data acordada), sem agrupar; dá para agrupar por assessoria, cliente ou coleção
    const grp = !mini && ['prazo', 'oficina', 'cliente'].includes(F.grp) ? F.grp : 'prazo';
    const kOf = (p) => grp === 'oficina' ? ofOf(p) : grp === 'cliente' ? (p.cli || 'Sem cliente') : grp === 'colecao' ? facpColecao(p) : '';
    L.slice().sort((p, q) => (facpPrazo(p) || '9').localeCompare(facpPrazo(q) || '9')).forEach((p) => { const k = kOf(p); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(p); });
    const keys = [...grupos.keys()].sort((p, q) => (q === 'A ALOCAR') - (p === 'A ALOCAR') || (grp === 'colecao' ? q.localeCompare(p, 'pt-BR', { numeric: true }) : p.localeCompare(q, 'pt-BR')));
    let rows = '';
    keys.forEach((k) => { const g = grupos.get(k);
      if (grp !== 'prazo') rows += '<div class="gnt-r grp"><div class="gnt-l"><b>' + esc(k) + '</b><small>' + g.length + ' ped. · ' + int(g.reduce((s, p) => s + p.qtd, 0)) + ' pç · ' + money(g.reduce((s, p) => s + facpMO(p), 0)).replace(/,\d\d$/, '') + '</small></div><div class="gnt-c" style="width:' + n * W + 'px"></div></div>';
      g.forEach((p) => { const ent = facpRecebido(p) >= (p.qtd || 0) && facpRecebido(p) > 0 || p.entregaX ? (p.entrega || facpLotes(p).map((l) => l.data).filter(Boolean).sort().pop() || HOJE) : '';
        // azul enquanto está no prazo; passou da data acordada: vermelha com a bolinha de atenção na data acordada; entregue: verde e termina na entrega
        const st = ent ? 'ok' : p.acordada && HOJE > p.acordada ? 'atrasada' : 'prazo', fim = ent || HOJE, fx = facpFaltas(p.os), fC = fx.filter((c) => c.sec !== 'ACABAMENTO').reduce((s, c) => s + c.abertos.length, 0), fA = fx.filter((c) => c.sec === 'ACABAMENTO').reduce((s, c) => s + c.abertos.length, 0), pl = facpPlo(p.os);
        const tip = esc('Chegada na assessoria ' + (p.saida ? dm(p.saida) : '—') + ' · previsão de entrega ' + (p.acordada ? dm(p.acordada) : '—') + (p.entrega ? ' · entregue ' + dm(p.entrega) : '') + ' · ' + int(p.qtd) + ' pç · pedido ' + money(facpVP(p) || 0) + ' · mão de obra ' + money(facpMO(p)) + (pl ? ' · Ploomes: ' + pl.et : ''));
        // 18/12/2026 (pedido do Lucca): o Gantt mostra o prazo combinado. Faixa clara = da chegada até a data acordada;
        // faixa cheia = o que já passou (até hoje) ou até a entrega; marca na data acordada com a data escrita.
        let bar = '';
        { const l = x(p.saida), r = x(fim) + W, ac = p.acordada, rAc = ac ? x(ac) + W : 0;
          const plano = ac && st !== 'atrasada' && rAc > l ? '<i class="gplan" style="left:' + l + 'px;width:' + Math.max(W, rAc - l) + 'px" title="' + tip + '"></i>' : '';
          const rot = int(p.qtd) + ' pç' + (ac ? ' · até ' + dm(ac) : '');
          bar = plano + '<i class="gbar s-' + st + '" style="left:' + l + 'px;width:' + Math.max(W, r - l) + 'px" title="' + tip + '">' + (p.saida < a ? '<b class="gcut">‹</b>' : '') + '<span>' + (plano ? '' : rot) + '</span></i>' +
            (plano ? '<span class="gplan-t" style="left:' + (l + 8) + 'px" title="' + tip + '">' + rot + '</span>' : '') +
            (ac ? (st === 'atrasada' ? '<i class="gatn" style="left:' + (x(ac) + W / 2) + 'px" title="Data acordada: ' + dm(ac) + '">!</i>' : '<i class="gacd" style="left:' + (x(ac) + W - 2) + 'px" title="Data acordada: ' + dm(ac) + '"></i>') : ''); }
        rows += '<div class="gnt-r clk" data-facpid="' + p.id + '"><div class="gnt-l"><b class="num">OS ' + esc(p.os) + '</b>' + facpAvisoIco(p) + '<span>' + esc(p.desc) + (grp !== 'oficina' ? ' · <i class="gof">' + esc(ofOf(p)) + '</i>' : '') + '</span></div><div class="gnt-c" style="width:' + n * W + 'px">' + bar + '</div></div>';
      }); });
    return '<div class="pxleg"><span><i class="lg s-plan"></i>Prazo combinado (até a data acordada)</span><span><i class="lg s-prazo"></i>No prazo (até hoje)</span><span><i class="lg s-atrasada"></i>Em atraso</span><span><i class="gatn gatnl">!</i>Data acordada que passou</span><span><i class="lg s-ok"></i>Entregue</span><span class="grow"></span>' + (mini ? '' : '<span class="lbl" style="margin-right:6px">Agrupar</span>' + pxSeg('fgrp', grp, [['prazo', 'Sem agrupar (por prazo)'], ['oficina', 'Assessoria'], ['cliente', 'Cliente']])) + '</div>' +
      '<section class="panel gnt"><div class="gnt-sc"><div class="gnt-r hd"><div class="gnt-l"><b>' + ({ prazo: 'Pedido (por prazo)', oficina: 'Assessoria / pedido', cliente: 'Cliente / pedido', colecao: 'Coleção / pedido' })[grp] + '</b><small>' + dm(a) + ' — ' + dm(b) + '</small></div><div class="gnt-c" style="width:' + n * W + 'px">' + head + '</div></div><div class="gnt-b">' + rows + '<i class="gnt-hoje" style="left:calc(var(--gl) + ' + (x(HOJE) + W / 2) + 'px)"></i></div></div></section>';
  }
  function facpCarga(L, emb){
    ensurePx();
    const segs = Array.from({ length: 8 }, (_, k) => iso(addDays(monday(TODAY), 7 * k))), by = new Map();
    L.filter((p) => ['oficina', 'atrasada'].includes(facpSit(p)[0])).forEach((p) => { if (!by.has(p.oficina)) by.set(p.oficina, { q: segs.map(() => 0), v: segs.map(() => 0) });
      const o = by.get(p.oficina), fim = p.acordada && p.acordada > HOJE ? p.acordada : HOJE, ini = p.saida && p.saida > segs[0] ? p.saida : segs[0];
      const ws = segs.map((s, i) => i).filter((i) => segs[i] <= fim && iso(addDays(parse(segs[i]), 6)) >= ini), ks = ws.length ? ws : [0];
      ks.forEach((i) => { o.q[i] += p.qtd / ks.length; o.v[i] += facpMO(p) / ks.length; }); });
    const ofs = [...by.keys()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const aberto = !emb || facpF().cgOpen !== false, txt = 'Peças dos pedidos em aberto espalhadas pelas semanas entre a saída e a data acordada (atrasados contam nesta semana), com a mão de obra embaixo. Preencha a capacidade por semana para ver quem está acima.';
    let h = emb ? '<section class="panel fa-tb"><div class="fa-tbh"><h2>Carga por assessoria</h2><span>próximas 8 semanas · ' + by.size + ' assessorias</span><button type="button" class="lnk fa-cgt" data-facp="cgtog" aria-expanded="' + aberto + '">' + (aberto ? 'Recolher ▴' : 'Mostrar ▾') + '</button>' + (aberto ? '<small>' + txt + '</small>' : '') + '</div>' + (aberto ? '' : '</section>')
      : '<section class="panel"><div class="ph"><div><h2>Carga por assessoria</h2><small style="color:var(--muted);display:block">' + txt + '</small></div></div>';
    if (!aberto) return h;
    h += '<div class="pscroll"><table class="cpt pxcarga facarga"><colgroup><col style="width:16%"><col style="width:10%">' + segs.map(() => '<col style="width:9.25%">').join('') + '</colgroup><thead><tr><th>Assessoria</th><th class="r">Capacidade por semana</th>' + segs.map((s) => '<th class="r">Semana ' + dm(s) + '</th>').join('') + '</tr></thead><tbody>';
    if (!ofs.length) h += '<tr><td colspan="' + (segs.length + 2) + '" class="cpempty">Nenhuma assessoria com pedido em aberto nesse filtro.</td></tr>';
    ofs.forEach((o) => { const cap = +S.px.cap[o] || 0, r = by.get(o);
      h += '<tr><td><b>' + esc(o) + '</b></td><td class="r"><input class="cin r num" data-pxcap="' + esc(o) + '" value="' + (cap || '') + '" placeholder="—" inputmode="numeric" aria-label="Capacidade por semana de ' + esc(o) + '"></td>' + r.q.map((v, i) => '<td class="r num' + (cap && v > cap ? ' over' : '') + '">' + (v ? int(v) + '<small>' + money(r.v[i]).replace(/,\d\d$/, '') + '</small>' : '—') + '</td>').join('') + '</tr>'; });
    const tq = segs.map((_, i) => ofs.reduce((a, o) => a + by.get(o).q[i], 0)), tv = segs.map((_, i) => ofs.reduce((a, o) => a + by.get(o).v[i], 0));
    return h + '</tbody><tfoot><tr><td><b>Total</b></td><td></td>' + tq.map((v, i) => '<td class="r num"><b>' + int(v) + '</b><small>' + money(tv[i]).replace(/,\d\d$/, '') + '</small></td>').join('') + '</tr></tfoot></table></div></section>';
  }
  // bloco do modal do pedido: produção no Ploomes e faltas da OS
  function facpModalExtra(p, semPlo, semEtapa){
    if (!p.os) return '';
    const pl = facpPlo(p.os), fx = facpFaltasP(p);
    let h = '';
    if (pl && !semPlo) h += '<section class="cpbox"><h3 class="cph3">Card no Ploomes</h3>' + pxInfo((semEtapa ? [] : [['Etapa', esc(pl.et)]]).concat([['Assessoria no Ploomes', esc(pl.of)], ['Início da costura', pl.ini ? dmy(pl.ini) : ''], ['Data combinada', pl.comb ? dmy(pl.comb) : ''], ['Lead time', pl.lead ? dmy(pl.lead) : ''], ['Em costura', pl.emCost === 'SIM' ? 'Sim' : 'Não']])) +
      (pl.of && p.oficina && cpNorm(pl.of) !== cpNorm(p.oficina) && !FACP_ALOCAR.test(p.oficina) ? '<p class="cphint">A assessoria no Ploomes (' + esc(pl.of) + ') é diferente da deste pedido.</p>' : '') + '</section>';
    { const pd = prodDeP(p); if (pd) h += '<section class="cpbox' + (fpeEditando(p) ? ' fpe-box' : '') + '"><h3 class="cph3">Datas das etapas' + (fpeEditando(p) ? ' <small>editando</small>' : fpeBtn(p)) + '</h3>' + (fpeEditando(p) ? fpeDatas(p, fpeRow(p) || {}) + fpeBarra() : prodLinhasDatas(pd)) + '</section>'; }
    if (fx.length) h += '<div class="cpalert red"><b>' + fx.reduce((a, c) => a + c.abertos.length, 0) + ' aviamentos faltando nesta OS</b><span>' + fx.map((c) => cpSec(c.sec) + ': ' + c.abertos.length).join(' · ') + ' · <button type="button" class="lnk" data-px="cx:' + esc(fx[0].key) + '">Abrir caixa ›</button></span></div>';
    return h;
  }
  document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-px^="fgrp:"]'); if (!el) return; e.stopPropagation(); facpF().grp = el.dataset.px.split(':')[1]; render(); }, true);

  function facpPorOficina(){
    const F = facpF(), sit0 = F.sit; F.sit = ''; const L = facpLista().filter((p) => !FACP_ALOCAR.test(p.oficina || '')); F.sit = sit0; const lim = iso(addDays(TODAY, -30));
    const by = new Map(); L.forEach((p) => { const k = p.oficina; if (!by.has(k)) by.set(k, []); by.get(k).push(p); });
    const segs = Array.from({ length: 6 }, (_, k) => iso(addDays(monday(TODAY), 7 * k)));
    const semDe = (d) => { if (!d) return -1; const m = iso(monday(parse(d))); return segs.indexOf(m) >= 0 ? segs.indexOf(m) : d < segs[0] ? -2 : 99; };
    const rows = [...by.entries()].map(([of, ps]) => { const ab = ps.filter((p) => !p.entrega && !p.entregaX && !p.pagoEm), pagar = ps.filter((p) => !p.pagoEm && !p.entregaX && facpPag(p).d >= lim);
      const sem = segs.map((_, i) => pagar.filter((p) => semDe(facpPag(p).d) === i).reduce((a, p) => a + facpMO(p), 0));
      const atras = pagar.filter((p) => semDe(facpPag(p).d) === -2).reduce((a, p) => a + facpMO(p), 0);
      if (!ab.length && !sem.some(Boolean) && !atras) return null;
      return { of, cad: facpCad(of), n: ab.length, pecas: ab.reduce((a, p) => a + p.qtd, 0), atr: ab.filter((p) => facpSit(p)[0] === 'atrasada').length, prox: ab.map((p) => p.acordada).filter(Boolean).sort()[0] || '', sem, atras, moMed: ps.filter((p) => p.mo).length ? ps.reduce((a, p) => a + (p.mo || 0), 0) / ps.filter((p) => p.mo).length : 0 };
    }).filter(Boolean).sort((a, b) => b.n - a.n || a.of.localeCompare(b.of));
    let h = '<section class="panel"><div class="ph"><div><h2>Previsão de pagamento por assessoria</h2><small style="color:var(--muted);display:block">Mão de obra (qtd × R$/peça) pela semana em que o pagamento cai: entrega + ' + S.prazoOf + ' dias; sem entrega, pela data acordada. “Antes” = previsão dos últimos 30 dias que já passou e ainda não consta como paga. Aqui entram todos os pedidos (abertos e entregues), sem o filtro de situação.</small></div></div><div class="pscroll"><table class="ptab ftab facof"><colgroup><col style="width:15%"><col style="width:8%"><col style="width:7%"><col style="width:8%"><col style="width:8%"><col style="width:8%">' + segs.map(() => '<col style="width:7.66%">').join('') + '</colgroup><thead><tr><th>Assessoria</th><th class="r">Em aberto</th><th class="r">Peças</th><th>Próx. acordada</th><th class="r">R$/pç médio</th><th class="r">Antes</th>' + segs.map((s) => '<th class="r">' + esc(labSeg(s)) + '</th>').join('') + '</tr></thead><tbody>';
    rows.forEach((r) => { h += '<tr class="clk" data-facp="pgof:' + esc(r.of) + '" title="Ver pedidos e pagamentos de ' + esc(r.of) + '"><td><b>' + esc(r.of) + '</b>' + (r.cad && cpNorm(r.cad) !== cpNorm(r.of) ? '<small>' + esc(r.cad) + '</small>' : '') + '</td><td class="r num">' + r.n + (r.atr ? ' <span class="chip c-late">' + r.atr + ' atras.</span>' : '') + '</td><td class="r num">' + int(r.pecas) + '</td><td class="num">' + (r.prox ? dm(r.prox) : '—') + '</td><td class="r num">' + (r.moMed ? num(r.moMed) : '—') + '</td><td class="r num">' + (r.atras ? num(r.atras) : '—') + '</td>' + r.sem.map((v) => '<td class="r num">' + (v ? num(v) : '—') + '</td>').join('') + '</tr>'; });
    const tot = segs.map((_, i) => rows.reduce((a, r) => a + r.sem[i], 0));
    h += '</tbody><tfoot><tr><td><b>Total</b></td><td class="r num"><b>' + rows.reduce((a, r) => a + r.n, 0) + '</b></td><td class="r num"><b>' + int(rows.reduce((a, r) => a + r.pecas, 0)) + '</b></td><td></td><td></td><td class="r num"><b>' + num(rows.reduce((a, r) => a + r.atras, 0)) + '</b></td>' + tot.map((v) => '<td class="r num"><b>' + num(v) + '</b></td>').join('') + '</tr></tfoot></table></div><div class="cpfoot">Clique numa assessoria para ver os pedidos e pagamentos dela.</div></section>';
    return h;
  }

  // ---------- Pedidos · Facções: alocação, sugestões e histórico das assessorias ----------
  const FACP_TIPOMAP = { SHORTS: 'SHORT', MACAQUINHO: 'MACACÃO', CASAQUETO: 'CASACO', TRENCH: 'TRENCH COAT', BIKER: 'SHORT' };
  function facpTipo(p){ return facpTipoPlo(p); }
  const facpTipoN = (t) => t.charAt(0) + t.slice(1).toLowerCase();
  const facpAberto = (p) => ['oficina', 'atrasada'].includes(facpSit(p)[0]);
  const facpHash = (x) => { let h = 7; for (const c of String(x)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const facpR1 = (v) => Math.round(v * 10) / 10;
  const facpN1 = (v) => v == null ? '—' : facpR1(v).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const facpPct = (v) => v == null ? '—' : Math.round(v * 100) + '%';
  // [chave, nome, calculada?]
  // avaliação objetiva da assessoria: só dados registrados, sem nota dada por pessoa
  const FACP_AV = [['qual', 'Qualidade', 1], ['prazo', 'Prazo', 1], ['fu', 'Atendimento de follow-up', 1]];
  const FACP_MIN = 3; // mínimo de registros para a assessoria ganhar nota
  const facpFaixa = (v, lim) => { for (let i = 0; i < lim.length; i++) if (lim[i](v)) return 5 - i; return 1; };
  const facpNQual = (pct) => facpFaixa(pct, [(x) => x <= 1, (x) => x <= 2, (x) => x <= 4, (x) => x <= 7]);
  const facpNPct = (r) => facpFaixa(r, [(x) => x >= 0.9, (x) => x >= 0.75, (x) => x >= 0.6, (x) => x >= 0.4]);
  const facpNAtr = (d) => facpFaixa(d, [(x) => x <= 2, (x) => x <= 5, (x) => x <= 10, (x) => x <= 20]);
  // histórico de teste dos follow-ups (para as assessorias já terem taxa de atendimento no protótipo)
  function facpFUSeed(){ if (!S.facFU) S.facFU = {}; }
  // Dados de teste: retrabalho nos pedidos entregues e notas manuais das assessorias (até alguém preencher de verdade).
  function facpSeedTeste(){}
  const facpOfs = () => [...new Set(S.facp.filter((p) => !p.bg).map((p) => p.oficina).concat(Object.keys(S.facCap || {})).filter((o) => o && !FACP_ALOCAR.test(o) && o !== 'BRAGANÇA'))];
  function facpStats(of, set){
    const ps = S.facp.filter((p) => set ? set.has(p.oficina || '') : (p.oficina || '') === of), avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
    const ent = ps.filter((p) => p.entrega && p.acordada).map((p) => Object.assign({ dd: pxDias(p.acordada, p.entrega) }, { p }));
    const late = ent.filter((x) => x.dd > 0), noPrazo = ent.length ? (ent.length - late.length) / ent.length : null;
    const comMO = ps.filter((p) => p.mo > 0 && p.qtd > 0), qMo = comMO.reduce((a, p) => a + p.qtd, 0);
    const entQ = ps.filter((p) => (p.entrega || p.entregaX) && p.retrab != null), pcsEnt = entQ.reduce((a, p) => a + (p.qtd || 0), 0), rt = entQ.reduce((a, p) => a + (+p.retrab || 0), 0);
    const tm = new Map(); ps.forEach((p) => { const t = facpTipo(p), o = tm.get(t) || { t, n: 0, q: 0, moQ: 0, qMo: 0, mos: [], mot: 0 }; o.n++; o.q += p.qtd || 0; if (p.mo > 0 && p.qtd > 0) { o.moQ += p.mo * p.qtd; o.qMo += p.qtd; o.mos.push(p.mo); o.mot += facpMO(p); } tm.set(t, o); });
    const tipos = [...tm.values()].map((o) => Object.assign(o, { mo: o.qMo ? o.moQ / o.qMo : 0, moPed: o.mos.length ? o.mot / o.mos.length : 0 })).sort((a, b) => b.q - a.q || b.n - a.n);
    const ab = ps.filter(facpAberto), av = {};
    facpFUSeed(); const fus = set ? [...set].flatMap((o) => (S.facFU || {})[o] || []) : ((S.facFU || {})[of] || []), fuN = fus.length, fuOk = fus.filter((x) => !x.naoAtendeu).length, fuTaxa = fuN ? fuOk / fuN : null;
    const atrMed0 = late.length ? late.reduce((a, x) => a + x.dd, 0) / late.length : 0;
    av.qual = entQ.length >= FACP_MIN && pcsEnt ? facpNQual(rt / pcsEnt * 100) : null;
    const npz = ps.filter((p) => p.entrega || p.entregaX).map((p) => facpProdNotas(p).prazo).filter((v) => v != null);
    av.prazo = npz.length >= FACP_MIN ? facpR1(npz.reduce((a, b) => a + b, 0) / npz.length) : null;
    av.fu = fuN >= FACP_MIN ? facpNPct(fuTaxa) : null;
    av.n = {}; av.calc = {};
    if (set) FACP_AV.forEach(([k]) => { const vs = [...set].map((o) => facpStats(o).av[k]).filter((v) => v != null); av[k] = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null; });
    else FACP_AV.forEach(([k]) => { const vs = ps.map((p) => p.av && +p.av[k]).filter((v) => v > 0); if (vs.length) { av[k] = vs.reduce((a, b) => a + b, 0) / vs.length; av.n[k] = vs.length; } else if (av[k] != null) av.calc[k] = 1; });
    const notas = FACP_AV.map(([k]) => av[k]).filter((v) => v != null);
    const datas = ps.map((p) => p.saida || p.acordada).filter(Boolean).sort();
    return { of, agg: set ? set.size : 0, cad: set ? '' : facpCad(of), ps, n: ps.length, q: ps.reduce((a, p) => a + (p.qtd || 0), 0), ent, late, noPrazo, atrMed: avg(late.map((x) => x.dd)), atrMax: late.reduce((a, x) => Math.max(a, x.dd), 0),
      ab, abQ: ab.reduce((a, p) => a + (p.qtd || 0), 0), atrAgora: ab.filter((p) => facpSit(p)[0] === 'atrasada').length,
      mo: qMo ? comMO.reduce((a, p) => a + p.mo * p.qtd, 0) / qMo : 0, moMin: comMO.length ? Math.min(...comMO.map((p) => p.mo)) : 0, moMax: comMO.length ? Math.max(...comMO.map((p) => p.mo)) : 0,
      moPed: avg(comMO.map(facpMO)), pago: ps.filter((p) => p.pagoEm).reduce((a, p) => a + facpMO(p), 0), moTot: comMO.reduce((a, p) => a + facpMO(p), 0),
      fuN, fuOk, fuTaxa, pcsEnt, rt, rtPct: pcsEnt ? rt / pcsEnt : null, rtPed: entQ.filter((p) => +p.retrab > 0), nEnt: entQ.length, tipos, av, nota: notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null, desde: datas[0] || '' };
  }
  // notas de referência de um conjunto de assessorias = média das notas de cada uma
  function facpAvalMedia(set){ const r = {}; ['com', 'org', 'acab'].forEach((k) => { const vs = [...set].map((o) => ((S.facAval || {})[o] || {})[k]).filter((v) => v > 0); if (vs.length) r[k] = vs.reduce((a, b) => a + b, 0) / vs.length; }); return r; }
  const facpInsuf = (n, o) => 'histórico insuficiente (' + n + ' ' + o + '; mínimo ' + FACP_MIN + ')';
  function facpPotSub(s, k){ const v = s.av[k];
    return k === 'qual' ? (v != null || s.agg ? (Math.round((s.rtPct || 0) * 1000) / 10).toLocaleString('pt-BR') + '% · ' + int(s.rt) + '/' + int(s.pcsEnt) + ' peças retrabalhadas' : facpInsuf(s.nEnt, s.nEnt === 1 ? 'entrega' : 'entregas'))
      : k === 'prazo' ? (v != null || s.agg ? facpPct(s.noPrazo) + ' das ' + s.ent.length + ' entregas no prazo · atraso médio ' + (s.late.length ? facpN1(s.atrMed) + ' dias' : '0 dia') : facpInsuf(s.ent.length, s.ent.length === 1 ? 'entrega com data' : 'entregas com data'))
      : (v != null || s.agg ? facpPct(s.fuTaxa) + ' atendidos (' + s.fuOk + ' de ' + s.fuN + ' tentativas)' : facpInsuf(s.fuN, s.fuN === 1 ? 'tentativa' : 'tentativas')); }
  const facpPotOri = (s, k) => s.av.n[k] ? 'média de ' + s.av.n[k] + (s.av.n[k] === 1 ? ' produção registrada' : ' produções registradas') + ' · ' : s.av.calc[k] ? 'sem produções registradas ainda, calculada pelo histórico · ' : '';
  // ranking das assessorias num tema (Qualidade, Prazo ou Atendimento)
  function facpRankModal(){ const k = view.facpRankK, n = (FACP_AV.find((x) => x[0] === k) || [])[1] || '';
    const L = facpOfs().map((o) => facpStats(o)).filter((s) => s.n || s.fuN).sort((a, b) => (b.av[k] == null ? -1 : b.av[k]) - (a.av[k] == null ? -1 : a.av[k]) || a.of.localeCompare(b.of, 'pt-BR'));
    let pos = 0;
    const corpo = '<table class="fa-tab fa-rkt"><colgroup><col style="width:54px"><col style="width:200px"><col><col style="width:150px"><col style="width:60px"></colgroup><thead><tr><th class="r">#</th><th>Assessoria</th><th>' + esc(n) + '</th><th>Nota</th><th class="r"></th></tr></thead><tbody>' +
      L.map((s) => { const v = s.av[k]; if (v != null) pos++; return '<tr class="clk" data-facp="hist:' + esc(s.of) + '"><td class="r num">' + (v != null ? pos + 'º' : '—') + '</td><td><b>' + esc(s.of) + '</b></td><td><small>' + facpPotSub(s, k) + (s.av.n[k] ? ' · ' + s.av.n[k] + (s.av.n[k] === 1 ? ' produção registrada' : ' produções registradas') : '') + '</small></td><td>' + facpSq(v, '') + '</td><td class="r num"><b>' + (v == null ? '—' : facpN1(v)) + '</b></td></tr>'; }).join('') + '</tbody></table>';
    return cpShell('Desempenho das assessorias · ranking', esc(n), '<p class="cphint" style="margin:0 0 10px">Da maior para a menor nota. Assessorias com histórico insuficiente ficam no fim. Clique numa assessoria para ver o resumo dela.</p><div class="fa-rkwrap">' + corpo + '</div>', '<span class="grow"></span><button type="button" class="btn" data-modal-close>Fechar</button>', 'wide fa-resm');
  }
  function facpMoSug(of, t){ const s = facpStats(of), tp = s.tipos.find((x) => x.t === t); return facpR1((tp && tp.mo) || s.mo || 0) || 0; }
  const facpSq = (v, k) => '<div class="fa-sq"' + (k ? ' role="group" aria-label="Nota"' : '') + '>' + [1, 2, 3, 4, 5].map((i) => { const c = v == null ? '' : v >= i - 0.25 ? 'on' : v >= i - 0.75 ? 'hf' : '';
    return k ? '<button type="button" class="' + c + '" data-facp="av:' + k + ':' + i + '" aria-label="Nota ' + i + '" title="Dar nota ' + i + '"></button>' : '<i class="' + c + '"></i>'; }).join('') + '</div>';

  // coleção = prefixo da referência Stoffa (ex.: 226.19.04134M → coleção 226)
  const facpColecao = (p) => { const m = String(p.refStoffa || '').match(/^(\d{3})\./); return m ? 'Coleção ' + m[1] : 'Sem coleção'; };
  const facpRefDesc = (p) => (p.refStoffa ? p.refStoffa + ' - ' : '') + (p.desc || '');
  const FACP_ALST = { atrasada: 'Atrasado', breve: 'Vence em até 3 dias', prazo: 'No prazo', sem: 'Sem data acordada' };
  function facpAlF(){ const F = facpF(); let A = F.al; if (!A) A = F.al = {};
    ['st', 'plo', 'of', 'os', 'tipo', 'cli', 'canal', 'desc', 'qtd', 'saida', 'acord'].forEach((k) => { if (!Array.isArray(A[k])) A[k] = A[k] ? [A[k]] : []; }); return A; }
  // ordem dos produtos dentro de cada assessoria: pela coluna escolhida no filtro, senão pela data acordada
  // etapa do acompanhamento: aguardando chegar na assessoria → na assessoria (ou atrasada) → retornou (chegou em SP)
  // dias do card na etapa atual do Ploomes (a leitura guarda desde quando ele está nela)
  const facpDias = (pl) => (pl && pl.desde ? Math.max(0, Math.round((Date.parse(HOJE) - Date.parse(pl.desde)) / 864e5)) : null);
  const facpDiasCel = (pl) => { const d = facpDias(pl); return '<td class="r num' + (d != null && d >= 7 ? ' fa-late' : '') + '" title="Dias no estágio atual do Ploomes">' + (d == null ? '—' : d + (d === 1 ? ' dia' : ' dias')) + '</td>'; };
  function facpEtapa(p){ if (p.entrega || p.entregaX) return 'ret'; if (p.acordada && p.acordada < HOJE) return 'atr'; return p.saida ? 'naof' : 'agu'; } // agu: alocado e ainda não chegou na assessoria (QA 15/12)
  // já está sendo produzido? pela etapa do card no Ploomes: antes da costura = ainda vai produzir; 17. Costura = em produção; 18 em diante = já produzido
  const FACP_PRD = { prod: 'Em produção', vai: 'Ainda vai produzir', feito: 'Já produzido' };
  function facpProd(p){ const x = facpPlo(p.os); if (!x || !x.ord) return ''; return x.ord > 17 ? 'feito' : x.ord === 17 ? 'prod' : 'vai'; }   // Fila Acabamento (17.5): costura já feita
  function facpPloCel(p){ const x = facpPlo(p.os), k = facpProd(p); if (!x || !x.et) return '<span class="fa-mut">—</span>';
    return '<span class="fa-plet">' + esc(x.et) + '</span>' + (k ? '<span class="fa-prd p-' + k + '">' + FACP_PRD[k] + '</span>' : '') + facpEtAtrTag(p); }
  const FACP_ET = { naof: 'Costurando no prazo', agu: 'Aguardando chegada', atr: 'Produção atrasada', ret: 'Entregue para o acabamento' }, FACP_ETC = { atr: 'c-late', naof: 'c-sent', agu: 'c-open', ret: 'c-ok' }, FACP_ETR = { atr: 0, naof: 1, agu: 2, ret: 3 };
  function facpAlCmp(A, val){ const o = A.ord, rk = FACP_ETR;
    if (!o) return (a, b) => rk[facpEtapa(a)] - rk[facpEtapa(b)] || (a.acordada || '9').localeCompare(b.acordada || '9');
    const g = o.k === 'st' ? (p) => rk[facpEtapa(p)] : val[o.k], sg = o.d === 'desc' ? -1 : 1;
    return (a, b) => { const x = g(a), y = g(b); return sg * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR', { numeric: true })) || (a.acordada || '9').localeCompare(b.acordada || '9'); }; }
  // ----- visão Alocação: tabela única — primeiro o que falta alocar, depois cada assessoria com seus produtos -----
  function facpAloc(force){
    const F = facpF(), q = cpNorm(F.q).trim();
    const ok = (p) => (!F.cli || p.cli === F.cli) && (!q || cpNorm([p.os, p.cli, p.canal, p.refStoffa, p.refCli, p.desc, p.oficina].join(' ')).includes(q));
    const aloc0 = S.facp.filter((p) => facpAAlocar(p) && ok(p)).sort((a, b) => String(a.os).localeCompare(String(b.os))), EAF = view.facpEtAtrF || {};
    const aloc = EAF.aloc ? aloc0.filter((p) => facpEtAtr(p.os)) : aloc0;
    const lim30 = iso(addDays(TODAY, -30)), ab0 = S.facp.filter((p) => (facpAberto(p) || (p.entrega && p.entrega >= lim30 && !FACP_ALOCAR.test(p.oficina || ''))) && ok(p) && (!F.of || p.oficina === F.of)), A = facpAlF();
    const facpCheg = (p) => { const ls = facpLotes(p).filter((l) => l.data); return ls.length ? ls[ls.length - 1].data : (p.entrega || ''); };
    const val = { st: (p) => facpEtapa(p), plo: (p) => facpProd(p), of: (p) => p.oficina, os: (p) => String(p.os), tipo: (p) => facpTipo(p), cli: (p) => p.cli, canal: (p) => fcCanal(p), desc: (p) => facpRefDesc(p), qtd: (p) => p.qtd || 0, saida: (p) => p.saida || '', acord: (p) => p.acordada || '' };
    const valLab = (k, v) => k === 'st' ? FACP_ET[v] : k === 'plo' ? FACP_PRD[v] : k === 'tipo' ? facpTipoN(v) : ['saida', 'acord', 'cheg'].includes(k) ? dmy(v) : k === 'qtd' ? int(v) : v;
    const pass = (p, sk) => Object.keys(val).every((k) => k === sk || !A[k].length || A[k].includes(val[k](p)));
    const ab1 = ab0.filter((p) => pass(p)), ab = EAF.acomp ? ab1.filter((p) => facpEtAtr(p.os)) : ab1;
    view.facpAlOpc = {}; Object.keys(val).forEach((k) => { const vs = [...new Set(ab0.filter((p) => pass(p, k)).map(val[k]).filter(Boolean))];
      view.facpAlOpc[k] = (k === 'st' ? ['naof', 'agu', 'atr', 'ret'].filter((x) => vs.includes(x)) : k === 'plo' ? ['prod', 'vai', 'feito'].filter((x) => vs.includes(x)) : vs.sort((a, b) => typeof a === 'number' ? a - b : String(a).localeCompare(String(b), 'pt-BR', { numeric: true }))).map((v) => [v, valLab(k, v)]); });
    // filtro em cada coluna da tabela do acompanhamento
    // filtro de cada coluna: botãozinho à esquerda do nome da coluna
    const FIC = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/></svg>';
    const thF = (k, lab, cls) => { const sel = A[k], ord = A.ord && A.ord.k === k ? A.ord.d : '';
      return '<th' + (cls ? ' class="' + cls + '"' : '') + '><span class="fa-thf"><span>' + esc(lab) + (ord ? ' ' + (ord === 'asc' ? '▲' : '▼') : '') + '</span><button type="button" class="fa-fbt' + (sel.length || ord ? ' on' : '') + '" id="alF-' + k + '" data-msf="fa:' + k + '" aria-haspopup="dialog" aria-expanded="false" aria-label="Filtrar ' + esc(lab) + '" title="' + (sel.length ? 'Filtrado: ' + esc(msfTxt(sel, view.facpAlOpc[k] || [], '')) : 'Filtrar ' + esc(lab)) + '">' + FIC + '</button></span></th>'; };
    const headF = [['os', 'OS'], ['desc', 'Referência - descrição'], ['cli', 'Cliente'], ['canal', 'Canal'], ['of', 'Assessoria'], ['qtd', 'Qtd'], ['saida', 'Chegada na assessoria'], ['acord', 'Data acordada'], ['plo', 'Etapa no Ploomes'], ['st', 'Status']].map(([k, l]) => thF(k, l)).join('');
    const fb = (k, lab, vazio) => { const sel = A[k], o = view.facpAlOpc[k], ord = A.ord && A.ord.k === k ? A.ord.d : '';
      return '<button type="button" class="cpmbtn msfb' + (sel.length ? ' on' : '') + '" id="alF-' + k + '" data-msf="fa:' + k + '" aria-haspopup="dialog" aria-expanded="false"><span>' + lab + '</span><b>' + esc(msfTxt(sel, o, vazio)) + '</b>' + (ord ? '<em class="fa-ordi" title="Ordenado ' + (ord === 'asc' ? 'crescente' : 'decrescente') + '">' + (ord === 'asc' ? '▲' : '▼') + '</em>' : '') + '</button>'; };
    const alF = '<div class="cptool fa-alf2">' + fb('plo', 'Produção', 'Todas') + fb('st', 'Status', 'Todos') + fb('of', 'Assessoria', 'Todas') + fb('os', 'OS', 'Todas') + fb('tipo', 'Tipo de produto', 'Todos') + fb('cli', 'Cliente', 'Todos') +
      (Object.keys(val).some((k) => A[k].length) || A.ord ? '<button type="button" class="lnk" data-facp="allimpar">Limpar filtros</button>' : '') + '</div>';
    ensurePx();
    const cols = '<colgroup><col style="width:34px">' + '<col>'.repeat(7) + '</colgroup>';
    const pc = (v) => int(v) + ' pç';
    // 1) a alocar
    let h = '<section class="panel fa-tb"><div class="fa-tbh"><h2>A alocar</h2><span><b>' + aloc.length + '</b> ' + (aloc.length === 1 ? 'produto' : 'produtos') + ' · ' + pc(aloc.reduce((a, p) => a + (p.qtd || 0), 0)) + '</span>' + facpEtAtrBtn(aloc0, 'aloc') + '</div>' +
      '<table class="fa-tab fa-eq">' + '<colgroup>' + '<col style="width:9%"><col style="width:31%"><col><col style="width:11%"><col style="width:15%"><col style="width:10%"><col style="width:8%">' + '</colgroup><thead><tr><th>OS</th><th>Referência - descrição</th><th>Cliente</th><th>Canal</th><th>Etapa no Ploomes</th><th class="r">Dias na etapa</th><th>Qtd</th></tr></thead><tbody>' +
      (aloc.length ? alOrdena(aloc).map((p, i, LL) => { const fx = facpFxN(p);
        return '<tr class="clk' + alGrupoCls(LL, i) + '" data-facpal="' + p.id + '"><td class="num">' + esc(p.os) + facpAvisoIco(p) + '</td><td><b>' + esc(facpRefDesc(p)) + '</b>' + alJuntoCel(p, LL, i) + '</td><td>' + esc(p.cli) + '</td><td>' + esc((facpPlo(p.os) || {}).canal || p.canal || '—') + '</td><td>' + esc((facpPlo(p.os) || {}).et || '—') + facpEtAtrTag(p) + '</td>' + facpDiasCel(facpPlo(p.os)) + '<td class="r num">' + int(p.qtd) + (p.qtdCort ? '<small>restam de ' + int(p.qtdCort) + '</small>' : '') + '</td></tr>'; }).join('')
        : '<tr><td colspan="7" class="cpempty">Nada para alocar' + (q || F.cli ? ' com esses filtros' : '') + '.</td></tr>') + '</tbody></table></section>';
    const hA = h; h = '';
    // 2) capacidade produtiva (antiga aba Carga): ocupação de cada assessoria por semana
    // capacidade produtiva agora fica em Desempenho das assessorias
    // 3) acompanhamento dos alocados: cada linha tem o botão da próxima etapa
    const by = new Map(); ab.forEach((p) => { if (!by.has(p.oficina)) by.set(p.oficina, []); by.get(p.oficina).push(p); });
    const ofs = [...by.keys()].sort((a, b) => (A.ord && A.ord.k === 'of' && A.ord.d === 'desc' ? -1 : 1) * a.localeCompare(b, 'pt-BR'));
    const nEt = { atr: 0, naof: 0, agu: 0, ret: 0 }; ab0.forEach((p) => nEt[facpEtapa(p)]++);
    const etc = ['naof', 'agu', 'atr', 'ret'].map((k) => '<button type="button" class="fa-etb' + (A.st.length === 1 && A.st[0] === k ? ' on' : '') + ' e-' + k + '" data-facp="alet:' + k + '"><b class="num">' + nEt[k] + '</b>' + FACP_ET[k] + (k === 'ret' ? ' (30 dias)' : '') + '</button>').join('');
    const ret = (p) => { const ls = facpLotes(p); if (!ls.length) return ''; const rec = facpRecebido(p), r = +p.retrab || 0, pend = facpPendConf(p).length;
      return ls.map((l) => (l.data ? dm(l.data) : 'sem data') + (ls.length > 1 || rec < (p.qtd || 0) ? ' · ' + int(l.qtd) + ' pç' : '')).join('<br>') +
        (rec < (p.qtd || 0) ? '<small class="fa-late">parcial: ' + int(rec) + ' de ' + int(p.qtd) + ' pç</small>' : '') +
        (rec < (p.qtd || 0) ? '' : pend ? '<small>aguardando conferência</small>' : '<small' + (r ? ' class="fa-late"' : '') + '>' + (r ? int(r) + ' pç retrab. (' + facpPctTxt(r, p.qtd) + ')' : 'sem retrabalho') + '</small>'); };
    const ofCnt = new Set(ab.map((p) => p.oficina)).size, L0 = ab.slice().sort(facpAlCmp(A, val)),
      fim = (p) => { const rec = facpRecebido(p); return (rec >= (p.qtd || 0) && rec > 0 || p.entregaX) && !facpPendConf(p).length; },
      L = L0.filter((p) => !fim(p)).concat(L0.filter(fim)); // concluídos sempre no fim; conferências pendentes ficam antes deles
    if (F.vis !== 'acompbg') h += facpFUBanner();
    // planilha paginada: 20 linhas por página (volta para a 1ª quando os filtros mudam)
    const AC_PP = 20, acSig = JSON.stringify([A, F.q, F.of, F.cli, L.length]); if (F.acSig !== acSig) { F.acSig = acSig; F.acPg = 1; }
    const acN = Math.max(1, Math.ceil(L.length / AC_PP)), acPg = Math.min(Math.max(1, F.acPg || 1), acN); F.acPg = acPg; const LP = L.slice((acPg - 1) * AC_PP, acPg * AC_PP);
    const acB = (n, lab, dis, cur) => '<button type="button" class="cppg-b' + (cur ? ' on' : '') + '" data-facp="acpg:' + n + '"' + (dis ? ' disabled' : '') + (cur ? ' aria-current="page"' : '') + ' aria-label="' + (typeof lab === 'number' ? 'Página ' + lab : lab === '‹' ? 'Página anterior' : 'Próxima página') + '">' + lab + '</button>';
    const acNums = []; for (let i = 1; i <= acN; i++) if (i === 1 || i === acN || Math.abs(i - acPg) <= 1) acNums.push(i); else if (acNums[acNums.length - 1] !== '…') acNums.push('…');
    const acPager = '<div class="cpfoot"><span>' + (L.length ? ((acPg - 1) * AC_PP + 1) + '–' + Math.min(acPg * AC_PP, L.length) + ' de ' + L.length + ' linhas' : '0 linhas') + '</span>' + (acN > 1 ? '<nav class="cppg" aria-label="Páginas">' + acB(acPg - 1, '‹', acPg === 1) + acNums.map((i) => i === '…' ? '<span class="cppg-e">…</span>' : acB(i, i, false, i === acPg)).join('') + acB(acPg + 1, '›', acPg === acN) + '</nav>' : '') + '</div>';
    const acv = F.acv === 'gantt' ? 'gantt' : 'tab', acvSeg = '<div class="fa-subt fa-acv" role="tablist" aria-label="Visualização">' + [['tab', 'Tabela'], ['gantt', 'Gantt']].map(([k, n]) => '<button type="button" role="tab" data-facp="acv:' + k + '" aria-selected="' + (acv === k) + '">' + n + '</button>').join('') + '</div>';
    const hHead = '<section class="panel fa-tb"><div class="fa-tbh"><h2>Acompanhamento dos alocados</h2><span><b>' + ab.length + '</b> produtos em <b>' + ofCnt + '</b> assessorias · ' + pc(ab.reduce((a, p) => a + (p.qtd || 0), 0)) + (Object.keys(val).some((k) => A[k].length) ? ' · <button type="button" class="lnk" data-facp="allimpar">Limpar filtros</button>' : '') + '</span>' + facpEtAtrBtn(ab1, 'acomp') + acvSeg + '</div>';
    if (acv === 'gantt') h += hHead + '<div class="fa-acvg">' + facpGantt(ab) + '</div></section>';
    else h += hHead +
      '<table class="fa-tab fa-eq fa-acg"><colgroup><col style="width:6%"><col style="width:18%"><col style="width:8%"><col style="width:8%"><col style="width:11%"><col style="width:5%"><col style="width:9%"><col style="width:9%"><col style="width:13%"><col style="width:13%"></colgroup><thead><tr>' + headF + '</tr></thead><tbody>' +
      (L.length ? LP.map((p) => { const et = facpEtapa(p); return '<tr class="clk" data-facpid="' + p.id + '"><td class="num">' + esc(p.os) + facpAvisoIco(p) + '</td><td><b>' + esc(facpRefDesc(p)) + '</b>' + fcBtn(p) + '</td><td>' + esc(p.cli) + '</td><td>' + esc(fcCanal(p) || '—') + '</td><td><button type="button" class="lnk fa-ofl" data-facp="hist:' + esc(p.oficina) + '" title="Ver o desempenho da assessoria">' + esc(p.oficina) + '</button>' + (p.bg ? '' : facpCheiaIco(p.oficina) + facpFUTag(p.oficina)) + '</td><td class="num">' + (+p.qtd > 0 ? int(p.qtd) : '<span class="fa-flag" title="Quantidade zerada: conferir a alocação">0 ⚠</span>') + '</td><td class="num">' + (p.saida ? dm(p.saida) : et === 'atr' ? '<span class="fa-flag" title="Data acordada passou e a chegada na assessoria não foi registrada">não registrada ⚠</span>' : '') + '</td><td class="num' + (et === 'atr' ? ' fa-late' : '') + '">' + (p.acordada ? dm(p.acordada) : p.bg ? '—' : '<span class="fa-flag" title="Sem data acordada: não aparece como atrasado">sem data ⚠</span>') + '</td><td class="fa-plc">' + facpPloCel(p) + '</td><td><span class="chip ' + FACP_ETC[et] + '">' + FACP_ET[et] + '</span></td></tr>'; }).join('')
        : '<tr><td colspan="10" class="cpempty">Nenhum produto com esses filtros.</td></tr>') + '</tbody></table>' + acPager + '</section>';
    const sub = force || 'aloc'; return sub === 'acomp' ? h : hA;
  }

  // ----- resumo em modal (estudo, pedidos e Gantt da assessoria) com opção de ir para a página -----
  function facpResModal(){
    const R = view.facpRes || {}, of = R.of, L = S.facp.filter((p) => p.oficina === of && facpAberto(p)).sort((a, b) => (a.acordada || '9').localeCompare(b.acordada || '9'));
    const tabs = [['ped', 'Pedidos'], ['gantt', 'Gantt']].map(([k, n]) => '<button type="button" role="tab" aria-selected="' + (R.k === k) + '" data-facp="res:' + k + ':' + esc(of) + '">' + n + '</button>').join('');
    let b = '', go = '';
    if (R.k === 'ped') { go = '<button type="button" class="btn y" data-facp="of:' + esc(of) + '">Ir para Acompanhamento dos alocados</button>';
      b += '<table class="fa-tab"><colgroup><col style="width:96px"><col><col style="width:64px"><col style="width:96px"><col style="width:96px"><col style="width:160px"></colgroup><thead><tr><th>OS</th><th>Referência - descrição</th><th class="r">Qtd</th><th>Chegada na assessoria</th><th>Data acordada</th><th>Etapa</th></tr></thead><tbody>' +
        (L.length ? L.map((p) => { const et = facpEtapa(p); return '<tr class="clk" data-facpid="' + p.id + '"><td class="num">' + esc(p.os) + facpAvisoIco(p) + '</td><td><b>' + esc(facpRefDesc(p)) + '</b><small>' + esc(p.cli || '') + '</small></td><td class="r num">' + int(p.qtd) + '</td><td class="num">' + (p.saida ? dm(p.saida) : '') + '</td><td class="num' + (et === 'atr' ? ' fa-late' : '') + '">' + (p.acordada ? dm(p.acordada) : '—') + '</td><td><span class="chip ' + FACP_ETC[et] + '">' + FACP_ET[et] + '</span></td></tr>'; }).join('')
          : '<tr><td colspan="6" class="cpempty">Nada em produção nesta assessoria agora.</td></tr>') + '</tbody></table>'; }
    else if (R.k === 'gantt') { go = '<button type="button" class="btn y" data-facp="ofg:' + esc(of) + '">Ir para o Gantt</button>'; b += '<div class="fa-resg">' + facpGantt(L, 1) + '</div>'; }
    else { go = '<button type="button" class="btn y" data-facp="histgo:' + esc(of) + '">Ir para o Desempenho das assessorias</button>'; b += '<div class="fa-resh">' + facpHistDet(facpStats(of), 1) + '</div>'; }
    return cpShell('Assessoria · ' + ({ ped: 'pedidos', gantt: 'Gantt' }[R.k] || 'desempenho'), esc(of), b, '<button type="button" class="btn" data-modal-close>Fechar</button><span class="grow"></span>' + go, 'wide fa-resm');
  }
  // ----- follow-up semanal com as assessorias que estão com produção -----
  const facpFUProds = (of) => S.facp.filter((p) => p.oficina === of && !FACP_ALOCAR.test(p.oficina || '') && (facpAberto(p) || (facpRecebido(p) < (p.qtd || 0) && facpRecebido(p) > 0)));
  const fuAdd = (s, n) => iso(addDays(new Date(s + 'T12:00:00'), n));
  // próximo follow-up: o agendado no registro ou, sem agendamento, o mesmo dia da semana seguinte
  function facpFUInfo(of){ const L = ((S.facFU || {})[of] || []).slice().sort((a, b) => (a.data || '').localeCompare(b.data || '')), ult = L[L.length - 1];
    const prox = ult ? (ult.prox || fuAdd(ult.data, 7)) : null;
    return { ult, prox, feito: !!(prox && prox > HOJE), atras: !!(prox && prox < HOJE), hist: L }; }
  const facpFUTag = (of) => { const i = facpFUInfo(of); return facpFUProds(of).length ? (i.feito ? (i.ult && i.ult.naoAtendeu ? '<small class="fa-fu na">não atendeu · tentar ' + dm(i.prox) + '</small>' : '<small class="fa-fu ok">próximo follow-up ' + dm(i.prox) + '</small>') : '<small class="fa-fu">follow-up ' + (i.atras ? 'atrasado (' + dm(i.prox) + ')' : 'hoje') + '</small>') : ''; };
  function facpFUBanner(){
    const ofs = [...new Set(S.facp.filter((p) => !FACP_ALOCAR.test(p.oficina || '')).map((p) => p.oficina))].filter((of) => facpFUProds(of).length).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    if (!ofs.length) return ''; const inf = ofs.map((of) => Object.assign({ of, n: facpFUProds(of).length }, facpFUInfo(of))), pend = inf.filter((x) => !x.feito);
    return '<section class="panel fa-tb fa-fub"><div class="fa-tbh"><h2>Follow-up da semana</h2><span>hoje ' + dm(HOJE) + ' · <b class="' + (pend.length ? 'fa-late' : 'fa-okd') + '">' + pend.length + '</b> de <b>' + inf.length + '</b> assessorias com follow-up para fazer</span></div><div class="fa-fuchips">' +
      inf.sort((a, b) => a.feito - b.feito || (a.prox || '').localeCompare(b.prox || '') || a.of.localeCompare(b.of, 'pt-BR')).map((x) => '<button type="button" class="fa-fuc' + (x.feito ? (x.ult && x.ult.naoAtendeu ? ' na' : ' ok') : '') + '" data-facpfu="' + esc(x.of) + '"><b>' + esc(x.of) + '</b>' + ofTelHtml(x.of, true) + '<span>' + x.n + (x.n === 1 ? ' produção' : ' produções') + ' · ' + (x.feito ? (x.ult && x.ult.naoAtendeu ? 'não atendeu · ' : 'próximo ') + dm(x.prox) : x.atras ? 'era ' + dm(x.prox) : x.ult ? 'é hoje' : 'nenhum ainda') + '</span></button>').join('') + '</div></section>';
  }
  // confirmação de "assessoria não atendeu"
  function facpFUNaModal(){ const of = view.facpFUOf, N = view.facpFUNa; if (!N) { view.modal = 'facpFU'; return facpFUModal(); }
    const b = '<p style="margin:0 0 12px;font-size:15px">Confirma que <b>' + esc(of) + '</b> não atendeu ou não retornou o contato por <b>' + esc(N.canal) + '</b> hoje?</p>' +
      '<div class="cpalert lil"><b>Próximo follow-up: ' + dmy(N.prox) + '</b><span>A tentativa fica registrada na linha do tempo e conta como follow-up não atendido.' + (N.obs ? ' Observação: “' + esc(N.obs) + '”.' : '') + '</span></div>';
    return cpShell('Follow-up semanal', 'Assessoria não atendeu?', b, '<button type="button" class="btn" data-facp="funano">Não, voltar</button><span class="grow"></span><button type="button" class="btn y" data-facp="funaok">Confirmar e salvar</button>', ''); }
  // linha do tempo do card da produção: eventos da produção + follow-ups feitos com a assessoria enquanto a peça estava com ela
  function facpTlCard(p){ const r = S.facp.find((x) => x.id === p.id) || p, base0 = (p.log || []).slice();
    if (!r.oficina || FACP_ALOCAR.test(r.oficina)) return base0;
    const base = base0.filter((l) => !/^Follow-up com a (oficina|assessoria) \(/.test(l.txt || '')); // vêm do histórico de follow-up da assessoria, abaixo
    const ini = r.saida || ((base.find((l) => /aloc/i.test(l.txt || '')) || {}).em || '').slice(0, 10) || '', ls = facpLotes(r).filter((l) => l.data), fim = (facpRecebido(r) >= (r.qtd || 0) && ls.length ? ls[ls.length - 1].data : r.entrega) || '9999-12-31';
    const dentro = (d) => d && (!ini || d >= ini) && d <= fim;
    const fu = ((S.facFU || {})[r.oficina] || []).filter((h) => dentro(h.data)).map((h) => ({ txt: (h.naoAtendeu ? 'Follow-up: assessoria não atendeu' : 'Follow-up') + (h.canal ? ' · ' + h.canal : '') + (h.obs ? ': ' + h.obs : '') + (h.prox ? ' · próximo ' + dm(h.prox) : ''), em: h.em || (h.data + 'T12:00'), por: h.por }));
    const ob = ((S.facFUObs || {})[r.oficina] || []).filter((o) => dentro(String(o.em || '').slice(0, 10))).map((o) => ({ txt: 'Obs: ' + o.txt + ' (follow-up)', em: o.em, por: o.por }));
    return base.concat(fu, ob).sort((a, b) => String(a.em || '').localeCompare(String(b.em || ''))); }
  // o que for digitado no follow-up fica guardado no rascunho, para não se perder se a tela for redesenhada
  document.addEventListener('input', (e) => { const id = e.target && e.target.id; if (view.modal !== 'facpFU' || !/^ffu_(obs|canal|prox|data)$/.test(id || '')) return; (view.facpFUDraft || (view.facpFUDraft = {}))[id.slice(4)] = e.target.value; });
  document.addEventListener('change', (e) => { const id = e.target && e.target.id; if (view.modal !== 'facpFU' || !/^ffu_(canal|prox|data)$/.test(id || '')) return; (view.facpFUDraft || (view.facpFUDraft = {}))[id.slice(4)] = e.target.value; });
  // alteração da data acordada (follow-up): nova data, motivo (Stoffa ou assessoria) e observação obrigatória; conta as alterações
  function facpAcAltModal(){ const p = S.facp.find((x) => x.id === view.facpAcId); if (!p) { view.modal = 'facpFU'; return facpFUModal(); } const D = view.facpAcD || {};
    if (view.facpAcVer) { const L = p.acAlt || [], nS = L.filter((x) => x.por === 'stoffa').length, nO = L.length - nS;
      return cpShell('Data acordada · alterações', 'OS ' + esc(p.os) + ' · ' + esc(p.desc), '<div class="fa-acct"><div><span>Por conta da assessoria</span><b class="num">' + nO + '</b></div><div><span>Por conta da Stoffa</span><b class="num">' + nS + '</b></div><div><span>Total</span><b class="num">' + L.length + '</b></div></div>' +
        (L.length ? '<table class="fa-tab fa-grd fa-acl"><colgroup><col style="width:118px"><col style="width:66px"><col style="width:66px"><col style="width:84px"><col></colgroup><thead><tr><th>Quando</th><th>De</th><th>Para</th><th>Por conta</th><th>Observação</th></tr></thead><tbody>' + L.slice().reverse().map((x) => '<tr><td class="num">' + quando(x.em) + '</td><td class="num">' + (x.de ? dm(x.de) : '—') + '</td><td class="num">' + dm(x.para) + '</td><td>' + (x.por === 'stoffa' ? 'Stoffa' : 'Assessoria') + '</td><td>' + esc(x.obs) + '</td></tr>').join('') + '</tbody></table>' : '<p class="cphint">Nenhuma alteração.</p>'),
        '<button type="button" class="btn" data-facp="acvolta">‹ Voltar ao follow-up</button><span class="grow"></span>', 'wide'); }
    const b = '<div class="fa-mvflds"><label class="fa-mvin y"><span>Data acordada atual</span><input type="date" value="' + esc(p.acordada || '') + '" disabled></label><label class="fa-mvin y"><span>Nova data acordada *</span><input type="date" id="fac_nova" value="' + esc(D.nova || '') + '"></label></div>' +
      '<div class="fa-acpor"><span>Alterado por conta *</span><label><input type="radio" name="fac_por" value="oficina"' + (D.por === 'oficina' ? ' checked' : '') + '> da assessoria</label><label><input type="radio" name="fac_por" value="stoffa"' + (D.por === 'stoffa' ? ' checked' : '') + '> da Stoffa</label></div>' +
      '<label class="ff cpobs"><span>Por que está alterando? *</span><textarea id="fac_obs" rows="3" placeholder="Obrigatório. Entra na linha do tempo da produção.">' + esc(D.obs || '') + '</textarea></label>';
    return cpShell('Alterar data acordada', 'OS ' + esc(p.os) + ' · ' + esc(p.desc), b, '<button type="button" class="btn" data-facp="acvolta">Cancelar</button><span class="grow"></span><button type="button" class="btn y" data-facp="acok">Salvar nova data</button>', 'fa-mvchgm'); }
  // realocar: a produção volta para a Alocação, mantendo a linha do tempo
  function facpRealocModal(){ const p = view.facpEd && S.facp.find((x) => x.id === view.facpEd.id); if (!p) { view.modal = null; return ''; }
    const R = view.facpRl = view.facpRl || { tot: false, qt: '', grade: {}, obs: '' }, tot = +p.qtd || 0, rec = facpRecebido(p), rest = Math.max(0, tot - rec);
    let b = '<div class="cpalert lil"><b>' + esc(p.oficina) + ' · ' + int(tot) + ' peças' + (rec ? ' · já chegaram ' + int(rec) + ' no acabamento' : '') + '</b><span>O que for realocado volta para a Alocação para escolher a assessoria de novo. A linha do tempo vai junto.</span></div>' +
      '<label class="fa-albg"><input type="checkbox" id="frl_tot"' + (R.tot ? ' checked' : '') + (rec ? ' disabled' : '') + '> Realocar a produção toda (' + int(tot) + ' peças)</label>';
    if (rec) b += '<p class="cphint">Como já chegaram peças no acabamento, só dá para realocar o que falta (até ' + int(rest) + ' peças).</p>';
    if (!R.tot) { const q = cpParseQ(R.qt), fica = isNaN(q) ? null : tot - q, sm = facpGrade(p).reduce((a, t) => a + (cpParseQ((R.grade || {})[t] || '') || 0), 0);
      b += '<div class="fa-rlq"><label class="ffv"><span>Peças a realocar *</span><input id="frl_qt" inputmode="numeric" class="r num" placeholder="0" value="' + esc(R.qt) + '"><small class="fa-moint">De 1 a ' + int(Math.min(rest, tot - 1)) + ' peças</small></label></div>' +
        '<div class="fa-algr" id="frlGrade"><span>Grade que continua com ' + esc(p.oficina) + ' *</span><div>' + facpGrade(p).map((t) => '<label><i>' + t + '</i><input data-frlg="' + t + '" inputmode="numeric" class="r num" placeholder="0" value="' + esc((R.grade || {})[t] || '') + '"></label>').join('') + '</div>' +
        '<small class="fa-moint" id="frlGradeSum">Somando <b class="num">' + int(sm) + '</b> de ' + (fica == null ? '—' : int(fica)) + ' peças que ficam na assessoria' + (fica != null && sm === fica ? ' ✓' : '') + '</small></div>'; }
    b += '<label class="ff cpobs"><span>Por que precisa realocar? *</span><textarea id="frl_obs" rows="3" placeholder="Obrigatório. Entra na linha do tempo da produção.">' + esc(R.obs || '') + '</textarea></label>';
    return cpShell('Realocar produção', 'OS ' + esc(p.os) + ' · ' + esc(p.desc), b, '<button type="button" class="btn" data-facp="realocno">Cancelar</button><span class="grow"></span><button type="button" class="btn y" data-facp="realocok">Salvar realocação</button>', 'fa-mvchgm fa-rlm'); }
  function facpRlLer(){ const R = view.facpRl, g = (i) => document.getElementById(i); if (!R) return; if (g('frl_tot')) R.tot = g('frl_tot').checked; if (g('frl_qt')) R.qt = g('frl_qt').value.trim(); if (g('frl_obs')) R.obs = g('frl_obs').value;
    R.grade = R.grade || {}; document.querySelectorAll('[data-frlg]').forEach((x) => { R.grade[x.dataset.frlg] = x.value.trim(); }); }
  document.addEventListener('change', (e) => { if (view.modal === 'facpRealoc' && e.target && e.target.id === 'frl_tot') { facpRlLer(); render(); } });
  document.addEventListener('input', (e) => { if (view.modal !== 'facpRealoc' || !e.target || !(e.target.id === 'frl_qt' || e.target.dataset.frlg != null)) return; const p = view.facpEd && S.facp.find((x) => x.id === view.facpEd.id); if (!p) return;
    const q = cpParseQ(document.getElementById('frl_qt').value), fica = isNaN(q) ? null : (+p.qtd || 0) - q, sm = [...document.querySelectorAll('[data-frlg]')].reduce((a, i) => a + (cpParseQ(i.value) || 0), 0), o = document.getElementById('frlGradeSum');
    if (o) o.innerHTML = 'Somando <b class="num">' + int(sm) + '</b> de ' + (fica == null ? '—' : int(fica)) + ' peças que ficam na assessoria' + (fica != null && sm === fica ? ' ✓' : ''); });
  function facpFUModal(){
    const of = view.facpFUOf, L = facpFUProds(of), i = facpFUInfo(of);
    let b = ofTelHtml(of) + '<table class="fa-tab fa-grd fa-fut"><colgroup><col style="width:90px"><col><col style="width:70px"><col style="width:110px"><col style="width:150px"><col style="width:170px"></colgroup><thead><tr><th>OS</th><th>Referência - descrição</th><th class="r">Qtd</th><th>Chegada na assessoria' + (L.some((x) => !x.saida) ? ' <span class="fa-semch" title="Tem produção sem data de chegada na assessoria" aria-label="Tem produção sem data de chegada na assessoria">🔴</span>' : '') + '</th><th>Etapa no Ploomes</th><th>Data acordada</th></tr></thead><tbody>' +
      L.map((p) => { const et = facpEtapa(p), n = (p.acAlt || []).length; return '<tr class="clk" data-facpid="' + p.id + '" title="Abrir a produção"><td class="num">' + esc(p.os) + facpAvisoIco(p) + '</td><td><b>' + esc(facpRefDesc(p)) + '</b></td><td class="r num">' + int(p.qtd) + '</td><td class="num">' + (p.saida ? dm(p.saida) : '—') + '</td><td class="fa-plc">' + facpPloCel(p) + '</td><td class="num"><span class="fa-acw"><span class="' + (et === 'atr' ? 'fa-late' : '') + '">' + (p.acordada ? dm(p.acordada) : '—') + '</span>' +
        (n ? '<button type="button" class="fa-acn" data-facp="acn:' + p.id + '" title="Vezes que a data foi alterada">' + n + '×</button>' : '') + '<button type="button" class="fa-ace" data-facp="acalt:' + p.id + '" title="Alterar data acordada" aria-label="Alterar data acordada">✎</button></span></td></tr>'; }).join('') + '</tbody></table>';
    b += '<div class="fa-mvf"><label class="ffv"><span>Data do follow-up *</span><input type="date" id="ffu_data" max="' + HOJE + '" value="' + esc((view.facpFUDraft && view.facpFUDraft.data) || HOJE) + '" onchange="var p=document.getElementById(\'ffu_prox\');if(this.value&&!p.dataset.mexeu){var d=new Date(this.value+\'T12:00:00\');d.setDate(d.getDate()+7);p.value=d.getFullYear()+\'-\'+String(d.getMonth()+1).padStart(2,\'0\')+\'-\'+String(d.getDate()).padStart(2,\'0\');}"></label><label class="ffv"><span>Contato por</span><select id="ffu_canal">' + ['WhatsApp', 'Telefone', 'Visita', 'E-mail'].map((c) => '<option' + (view.facpFUDraft && view.facpFUDraft.canal === c ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></label><label class="ffv"><span>Próximo follow-up</span><input type="date" id="ffu_prox" value="' + esc((view.facpFUDraft && view.facpFUDraft.prox) || fuAdd(HOJE, 7)) + '" oninput="this.dataset.mexeu=1"><small class="ffhint">Já vem uma semana depois. Mude se combinou outro dia com a assessoria.</small></label></div>' +
      '<label class="ff cpobs"><span class="fa-fuobsh">O que a assessoria respondeu *' + (L.length ? '<button type="button" class="lnk fa-fuos" data-facp="fuos" title="Escreve uma linha para cada OS desta assessoria no campo abaixo">+ Preencher por OS</button>' : '') + '</span><textarea id="ffu_obs" rows="3" placeholder="Ex.: costura em andamento, entrega mantida para 10/12; falta linha 120 na OS 123456.">' + esc((view.facpFUDraft && view.facpFUDraft.obs) || '') + '</textarea></label>';
    // follow-ups anteriores na linha do tempo, à direita (mesmo padrão dos outros modais)
    // Comentários (c: o que foi escrito: follow-ups e observações) e Logs (eventos do sistema e do Ploomes), igual ao card da OS (pedido do Lucca, 16/12)
    const log = i.hist.map((h) => ({ c: 1, txt: (h.naoAtendeu ? 'Assessoria não atendeu' : 'Follow-up') + (h.canal ? ' · ' + h.canal : '') + (h.prox ? ' · próximo ' + dm(h.prox) : '') + (h.obs ? '\nObs: ' + h.obs : ''), em: h.em || (h.data + 'T12:00'), por: h.por }))
      .concat(((S.facFUObs || {})[of] || []).map((o) => ({ c: 1, txt: 'Obs: ' + o.txt, em: o.em, por: o.por })))
      // eventos e observações das produções da assessoria (o follow-up já vem acima, sem repetir)
      .concat(L.flatMap((p) => (p.log || []).filter((l) => !/^Follow-up com a (oficina|assessoria) \(/.test(l.txt || '')).map((l) => /^Obs: /.test(l.txt || '') ? { c: 1, txt: 'Obs: OS ' + p.os + ' · ' + l.txt.slice(5), em: l.em, por: l.por } : { txt: 'OS ' + p.os + ' · ' + l.txt, em: l.em, por: l.por })))
      .sort((a, b) => String(a.em || '').localeCompare(String(b.em || '')));
    b = '<div class="egrid cpg2 fa-fug fa-tlfit"><div class="fa-ful">' + b + '</div><div class="cpdir">' + tlAbas(log.filter((l) => l.c), log.filter((l) => !l.c), 'Nenhum follow-up registrado ainda') + '</div></div>';
    return cpShell('Follow-up semanal', esc(of) + (i.feito ? ' · próximo em ' + dm(i.prox) : i.atras ? ' · atrasado desde ' + dm(i.prox) : ' · para fazer hoje'), b, '<button type="button" class="btn" data-modal-close>Cancelar</button><span class="grow"></span><button type="button" class="btn" data-facp="funa" title="Registra a tentativa e agenda o próximo follow-up para o dia útil seguinte">Assessoria não atendeu</button><button type="button" class="btn y" data-facp="fuok">Registrar follow-up</button>', 'xwide fa-fum');
  }
  // ----- capacidade produtiva: cadastro por assessoria, ocupação e quando desabastece -----
  const FACP_MAQL = ['Reta', 'Overloque', 'Galoneira', 'Interloque', 'Travete', 'Caseadeira', 'Botoneira', 'Pespontadeira', 'Fechadeira', 'Elastiqueira'];
  const facpMaqTxt = (c) => Object.keys(c.maqQ || {}).filter((k) => c.maqQ[k] > 0).map((k) => k + ' ' + c.maqQ[k]).join(' · ');
  // dias úteis (seg a sex) de hoje até a data, contando os dois dias; mínimo 1
  function facpDiasUteis(ate){ if (!ate || ate < HOJE) return 1; let n = 0, d = parse(HOJE); const fim = parse(ate); while (d <= fim) { const w = d.getDay(); if (w && w < 6) n++; d = addDays(d, 1); } return Math.max(1, n); }
  function facpCapSeed(){ facpCapSeed0(); facpCapV2(); }
  // versão 2: máquinas por tipo com quantidade e capacidade em peças por dia
  function facpCapV2(){}
  function facpCapSeed0(){ if (!S.facCap) S.facCap = {}; }
  function facpCapInfo(of){ facpCapSeed(); const c = (S.facCap || {})[of] || {}, ab = S.facp.filter((p) => facpAberto(p) && p.oficina === of).sort((a, b) => (a.acordada || '9').localeCompare(b.acordada || '9'));
    const pcs = ab.reduce((a, p) => a + (p.qtd || 0), 0), datas = ab.map((p) => p.acordada).filter(Boolean).sort(), dias = facpDiasUteis(datas[datas.length - 1]), pct = c.cap ? Math.round(pcs / (c.cap * dias) * 100) : null;
    const prox = ab.find((p) => p.acordada && p.acordada >= HOJE);
    return { c, ab, pcs, pct, dias, diasCarga: c.cap ? Math.ceil(pcs / c.cap) : null, cap: c.cap || 0, cheia: pct != null && pct >= 100, desab: datas.length ? datas[datas.length - 1] : '', prox, atr: ab.filter((p) => p.acordada && p.acordada < HOJE) }; }
  const facpCheiaIco = (of) => facpCapInfo(of).cheia ? ' <span class="fa-cheia" title="Carga cheia (' + facpCapInfo(of).pct + '%). Cuidado ao alocar.">⚠️</span>' : '';
  function facpCapView(F, q){
    facpCapSeed();
    const ofs = facpOfs().filter((of) => (!F.of || of === F.of) && (!q || cpNorm(of).includes(q))).map((of) => Object.assign({ of }, facpCapInfo(of)))
      .filter((x) => x.ab.length || x.cap || x.c.novo).sort((a, b) => (b.pct == null ? -1 : b.pct) - (a.pct == null ? -1 : a.pct) || a.of.localeCompare(b.of, 'pt-BR'));
    const cheias = ofs.filter((x) => x.cheia).length, livres = ofs.filter((x) => x.cap && !x.ab.length).length, teste = ofs.some((x) => x.c.teste);
    const bar = (x) => x.pct == null ? '<span class="fa-mut">sem capacidade</span>' : '<div class="fa-oc"><i class="' + (x.pct >= 100 ? 'r' : x.pct >= 75 ? 'a' : '') + '" style="width:' + Math.min(100, x.pct) + '%"></i></div><b class="num' + (x.pct >= 100 ? ' fa-late' : '') + '">' + x.pct + '%</b>';
    const desab = (x) => !x.ab.length ? '<span class="fa-okd">Livre agora</span>' : !x.desab ? '<span class="fa-mut">sem data acordada</span>' : x.desab < HOJE ? '<span class="fa-late">' + dm(x.desab) + ' · atrasada</span>' : dm(x.desab) + (x.prox && x.prox.acordada !== x.desab ? '<small>libera ' + int(x.prox.qtd) + ' pç em ' + dm(x.prox.acordada) + '</small>' : '');
    return '<section class="panel fa-tb"><div class="fa-tbh"><h2>Capacidade produtiva das assessorias</h2><span><b>' + ofs.length + '</b> assessorias · <b class="fa-late">' + cheias + '</b> com carga cheia · <b>' + livres + '</b> livres</span></div>' +
      '<table class="fa-tab fa-eq fa-capt"><colgroup><col style="width:15%"><col style="width:17%"><col><col style="width:15%"><col><col style="width:15%"><col><col style="width:90px"></colgroup><thead><tr><th>Assessoria</th><th>Máquinas</th><th>Capacidade</th><th>Preferência de produto</th><th>Em produção</th><th>Ocupação</th><th>Desabastece</th><th></th></tr></thead><tbody>' +
      (ofs.length ? ofs.map((x) => '<tr><td><button type="button" class="lnk fa-ofl" data-facp="hist:' + esc(x.of) + '" title="Ver o desempenho da assessoria">' + esc(x.of) + '</button>' + (x.cheia ? ' <span class="fa-cheia" title="Carga cheia">⚠️</span>' : '') + '</td>' +
        '<td>' + (x.c.maq ? '<b class="num">' + int(x.c.maq) + '</b> máquinas' : '—') + (facpMaqTxt(x.c) ? '<small>' + esc(facpMaqTxt(x.c)) + '</small>' : '') + '</td><td class="num">' + (x.cap ? int(x.cap) + ' pç/dia' : '—') + (x.diasCarga ? '<small>' + x.diasCarga + (x.diasCarga === 1 ? ' dia' : ' dias') + ' de carga</small>' : '') + '</td><td>' + ((x.c.pref || []).length ? x.c.pref.map((t) => esc(facpTipoN(t))).join(', ') : '—') + '</td>' +
        '<td class="num">' + int(x.pcs) + ' pç<small>' + x.ab.length + (x.ab.length === 1 ? ' pedido' : ' pedidos') + (x.atr.length ? ' · <span class="fa-late">' + x.atr.length + ' atras.</span>' : '') + '</small></td><td>' + bar(x) + '</td><td class="num">' + desab(x) + '</td><td><button type="button" class="btn sm" data-facpcap="' + esc(x.of) + '">Editar</button></td></tr>').join('')
        : '<tr><td colspan="8" class="cpempty">Nenhuma assessoria com esses filtros.</td></tr>') + '</tbody></table></section>';
  }
  function facpCapModal(){
    if (view.facpCapVer && !view.facpCapNovo) return facpCapVerModal();
    const novo = !!view.facpCapNovo, of = view.facpCapOf, x = facpCapInfo(of), c = novo ? {} : x.c, tipos = (tiposLista().length ? tiposLista() : [...new Set(S.facp.map(facpTipo))]).slice().sort((a, b) => facpTipoN(a).localeCompare(facpTipoN(b), 'pt-BR'));
    const mq = c.maqQ || {}, maqL = FACP_MAQL.concat(Object.keys(mq).filter((k) => !FACP_MAQL.includes(k)));
    const b = (novo ? '<label class="ff"><span>Nome da assessoria *</span><input id="fcap_nome" autocomplete="off" placeholder="Ex.: JOANA COSTURAS"></label>' : pxInfo([['Em produção agora', int(x.pcs) + ' pç em ' + x.ab.length + ' pedidos'], ['Ocupação', x.pct == null ? '—' : x.pct + '%'], ['Dias de carga', x.diasCarga ? x.diasCarga + (x.diasCarga === 1 ? ' dia' : ' dias') : '—'], ['Desabastece', x.desab ? dmy(x.desab) : x.ab.length ? '—' : 'Livre agora']])) +
      '<div class="fa-capl"><label class="ffv"><span>Capacidade de produção (peças por dia)</span><input id="fcap_cap" inputmode="numeric" class="r num" placeholder="Ex.: 120" value="' + (c.cap != null ? esc(String(c.cap)) : '') + '"></label></div>' +
      '<div class="ffv" style="margin-top:10px"><span>Máquinas <small class="fa-mut">marque as que a assessoria tem e informe a quantidade</small></span><div class="fa-maqs">' +
      maqL.map((m) => { const q = mq[m] > 0 ? mq[m] : ''; return '<label class="fa-maq' + (q ? ' on' : '') + '"><input type="checkbox" data-fcapmaq="' + esc(m) + '"' + (q ? ' checked' : '') + ' onchange="var l=this.closest(\'.fa-maq\'),i=l.querySelector(\'.fa-maqq\');l.classList.toggle(\'on\',this.checked);i.hidden=!this.checked;if(this.checked){i.focus()}else{i.value=\'\'}"><span>' + esc(m) + '</span><input class="fa-maqq r num" data-fcapmaqq="' + esc(m) + '" inputmode="numeric" placeholder="qtd" aria-label="Quantidade de ' + esc(m) + '" value="' + q + '"' + (q ? '' : ' hidden') + '></label>'; }).join('') + '</div></div>' +
      '<div class="ffv" style="margin-top:10px"><span>Preferência de tipo de produto</span><div class="fa-prefs">' + tipos.map((t) => '<label><input type="checkbox" data-fcappref="' + esc(t) + '"' + ((c.pref || []).includes(t) ? ' checked' : '') + '>' + esc(facpTipoN(t)) + '</label>').join('') + '</div></div>';
    return cpShell('Capacidade produtiva', novo ? 'Nova assessoria' : esc(of), b, '<button type="button" class="btn" data-modal-close>Cancelar</button><span class="grow"></span><button type="button" class="btn y" data-facp="capok">' + (novo ? 'Cadastrar assessoria' : 'Salvar') + '</button>', 'wide');
  }
  // capacidade só para consulta (aberta pelos cards de "Assessorias perto de desabastecer")
  function facpCapVerModal(){ const of = view.facpCapOf, x = Object.assign({}, facpCapInfo(of)), c = x.c, mq = c.maqQ || {}; if (view.facpCapDsb) x.desab = view.facpCapDsb;
    const maq = Object.keys(mq).filter((k) => mq[k] > 0).map((k) => mq[k] + ' ' + k).join(' · ') || facpMaqTxt(c) || '—';
    let b = pxInfo([['Em produção agora', int(x.pcs) + ' pç em ' + x.ab.length + (x.ab.length === 1 ? ' pedido' : ' pedidos')], ['Ocupação', x.pct == null ? '—' : x.pct + '%'], ['Dias de carga', x.diasCarga ? x.diasCarga + (x.diasCarga === 1 ? ' dia' : ' dias') : '—'], ['Desabastece', x.desab ? dmy(x.desab) : x.ab.length ? '—' : 'Livre agora'],
      ['Capacidade', x.cap ? int(x.cap) + ' pç/dia' : '—'], ['Máquinas', esc(maq)], ['Preferência de produto', (c.pref || []).length ? esc(c.pref.map((t) => facpTipoN(t)).join(', ')) : '—']]);
    b += '<h3 class="cph3" style="margin:14px 0 6px">Produções em aberto</h3>' + (x.ab.length ? '<table class="fa-tab fa-grd fa-fut"><colgroup><col style="width:90px"><col><col style="width:70px"><col style="width:110px"><col style="width:110px"></colgroup><thead><tr><th>OS</th><th>Referência - descrição</th><th class="r">Qtd</th><th>Chegada na assessoria</th><th>Data acordada</th></tr></thead><tbody>' +
      x.ab.map((p) => '<tr><td class="num">' + esc(p.os) + '</td><td>' + esc(facpRefDesc(p)) + '</td><td class="r num">' + int(p.qtd) + '</td><td class="num">' + (p.saida ? dm(p.saida) : '—') + '</td><td class="num' + (p.acordada && p.acordada < HOJE ? ' fa-late' : '') + '">' + (p.acordada ? dm(p.acordada) : '—') + '</td></tr>').join('') + '</tbody></table>' : '<p class="cpempty">Nenhuma produção em aberto.</p>');
    return cpShell('Capacidade produtiva', esc(of), b, '<span class="grow"></span><button type="button" class="btn" data-modal-close>Fechar</button>', 'wide fa-capver'); }
  // ----- modal: registrar chegada na assessoria / retorno (chegou em SP) com retrabalho e notas -----
  const FACP_NOTAS = () => FACP_AV;
  // ao salvar uma etapa aberta de dentro do card do pedido, volta para o card já atualizado
  function facpMvFim(p){ const v = view.facpMvVolta; view.facpMv = null; view.facpMvVolta = null; if (v && p) { view.facpEd = JSON.parse(JSON.stringify(p)); view.facpDel = false; view.modal = 'facp'; } else view.modal = null; }
  function facpMvAbrir(id, tipo){ const p = S.facp.find((x) => x.id === id); if (!p) return; view.facpMvVolta = view.modal === 'facp'; view.facpMv = { id, tipo, data: HOJE, rt: '', qt: null, av: {}, obs: '' }; view.modal = 'facpMv'; render(); }
  function facpMvLer(){ const M = view.facpMv, g = (i) => document.getElementById(i); if (!M) return; if (g('fmv_data')) M.data = g('fmv_data').value; if (g('fmv_rt')) M.rt = g('fmv_rt').value; if (g('fmv_qt')) M.qt = g('fmv_qt').value; if (g('fmv_obs')) M.obs = g('fmv_obs').value; if (g('fmv_acord')) M.acord = g('fmv_acord').value; }
  // lotes que chegaram no acabamento (a chegada pode ser parcial); pedidos antigos sem lote contam como 1 lote já conferido
  function facpLotes(p){ if (Array.isArray(p.chegadas)) return p.chegadas; if (p.entrega || p.entregaX) return [{ data: p.entrega || '', qtd: p.qtd || 0, conf: { rt: +p.retrab || 0 }, legado: 1 }]; return []; }
  const facpRecebido = (p) => facpLotes(p).reduce((a, l) => a + (+l.qtd || 0), 0);
  const facpPendConf = (p) => facpLotes(p).filter((l) => !l.conf);
  const facpPctTxt = (n, d) => !isNaN(n) && d ? (Math.round(n / d * 1000) / 10).toLocaleString('pt-BR') + '%' : '0%';
  // observação digitada ao registrar uma etapa entra no mesmo evento da linha do tempo (não vira item separado)
  function facpObsJunta(p, obs){ const t = String(obs || '').trim(); if (!t || !Array.isArray(p.log) || !p.log.length) return; const l = p.log[p.log.length - 1]; l.txt = l.txt + '\nObs: ' + t; }
  function facpMvModal(){
    const M = view.facpMv, p = M && S.facp.find((x) => x.id === M.id); if (!p) { view.modal = null; return ''; }
    const pend = facpPendConf(p);
    // só os campos a preencher + observação; o registro vira um único evento na linha do tempo
    const fld = (cor, lab, inp) => '<label class="fa-mvin ' + cor + '"><span>' + lab + '</span>' + inp + '</label>';
    const dt = (lab) => fld(M.tipo === 'chg' ? 'b' : 'y', lab, '<input type="date" id="fmv_data" max="' + HOJE + '" value="' + esc(M.data || '') + '">');
    let tit = 'Registrar data de chegada na assessoria', ok = 'Registrar chegada na assessoria', f = '', cls = 'fa-pnavy';
    if (M.tipo === 'chg') f = dt('Data de chegada na assessoria *') + (p.acordada ? '' : fld('b', 'Data acordada com a assessoria *', '<input type="date" id="fmv_acord" min="' + HOJE + '" value="' + esc(M.acord || '') + '">'));
    else if (M.tipo === 'aca') { const n = facpLotes(p).length, parte = n ? ' (parte ' + (n + 1) + ')' : ''; tit = parte ? 'Registrar complemento da entrega parcial' + parte : 'Registrar data de chegada no acabamento'; ok = parte ? 'Registrar complemento da entrega parcial' : 'Registrar chegada no acabamento'; cls = 'y';
      f = dt('Chegada no acabamento *') + fld('y', 'Peças que chegaram *', '<input id="fmv_qt" inputmode="numeric" class="r num" placeholder="0" value="' + esc(M.qt != null ? M.qt : '') + '">' + (() => { const tot = +p.qtd || 0, rec = facpLotes(p).reduce((a, l) => a + (+l.qtd || 0), 0), fal = Math.max(0, tot - rec);
        return '<small class="fa-mvhint">' + (rec ? 'Faltam <b>' + int(fal) + '</b> de ' + int(tot) + ' · já chegaram ' + int(rec) : 'A entregar: <b>' + int(tot) + '</b> peças') + '</small>'; })()); }
    else { tit = 'Registrar conferência pós revisão do acabamento'; ok = 'Registrar conferência'; cls = 'fa-btnok'; if (!pend.length) { view.modal = null; return ''; }
      const qc = pend.reduce((a, l) => a + (+l.qtd || 0), 0);
      f = fld('g', 'Peças que chegaram', '<input class="r num" value="' + int(qc) + '" disabled>' + (pend.length > 1 ? '<small class="fa-mvhint">' + pend.length + ' entregas a conferir</small>' : '')) + fld('g', 'Peças com retrabalho', '<input id="fmv_rt" inputmode="numeric" class="r num" placeholder="0" value="' + esc(M.rt || '') + '">'); }
    const b = '<div class="fa-mvflds">' + f + '</div><label class="ff cpobs"><span>Observação</span><textarea id="fmv_obs" rows="3" placeholder="Opcional. Entra junto com este registro na linha do tempo.">' + esc(M.obs || '') + '</textarea></label>';
    return cpShell('PCP · ' + tit, 'OS ' + esc(p.os) + ' · ' + esc(p.desc), b, '<button type="button" class="btn" data-modal-close>Cancelar</button><span class="grow"></span><button type="button" class="btn ' + cls + '" data-facp="mvok">' + ok + '</button>', 'fa-mvchgm');
  }
  // notas da assessoria PARA ESTA PRODUÇÃO (calculadas, sem nota manual): retrabalho desta produção, prazo desta entrega e follow-ups feitos durante ela
  // prazo: referência = data acordada original, movida só pelas alterações por conta da MRBL (Stoffa);
  // alterações por conta da assessoria não movem a referência e tiram 0,5 cada
  function facpPrazoRef(p){ const L = p.acAlt || []; let ref = L.length ? (L[0].de || p.acordada || '') : (p.acordada || ''); let nOf = 0;
    L.forEach((x) => { if (x.por === 'stoffa') ref = x.para; else nOf++; }); return { ref, nOf }; }
  function facpNPrazo(atr, qual, nOf){ if (atr == null) return null; const b = atr < 0 ? 5 : atr === 0 ? 4 : atr <= 2 ? 3 : atr <= 5 ? 2 : 1; return Math.max(1, b - 0.5 * (nOf || 0)); }
  function facpPrazoTxt(N){ if (!N.ref) return 'sem data acordada'; if (!N.cheg) return 'sem data de entrega no acabamento';
    const r = 'referência ' + dm(N.ref) + (N.nOf ? ' · ' + N.nOf + (N.nOf === 1 ? ' alteração' : ' alterações') + ' por conta da assessoria (−' + facpN1(0.5 * N.nOf) + ')' : '');
    return 'entregue em ' + dm(N.cheg) + ', ' + (N.atr < 0 ? -N.atr + (N.atr === -1 ? ' dia' : ' dias') + ' antes' : N.atr === 0 ? 'no dia' : N.atr + (N.atr === 1 ? ' dia' : ' dias') + ' de atraso') + ' · ' + r; }
  function facpProdNotas(p, rtNovo){
    const ls = facpLotes(p), qtd = p.qtd || ls.reduce((a, l) => a + (+l.qtd || 0), 0), rtAnt = ls.reduce((a, l) => a + (l.conf ? +l.conf.rt || 0 : 0), 0), rt = rtAnt + (isNaN(rtNovo) ? 0 : rtNovo), pct = qtd ? rt / qtd * 100 : 0;
    const cheg = ls.map((l) => l.data).filter(Boolean).sort().pop() || p.entrega || '', PR = facpPrazoRef(p), ref = PR.ref, nOf = PR.nOf, atr = ref && cheg ? pxDias(ref, cheg) : null;
    const ini = p.saida || (p.acordada ? fuAdd(p.acordada, -30) : fuAdd(HOJE, -30)), fim = cheg || HOJE;
    facpFUSeed(); const fus = ((S.facFU || {})[p.oficina] || []).filter((x) => x.data >= ini && x.data <= fim), fuOk = fus.filter((x) => !x.naoAtendeu).length;
    const semConf = p.retrab == null && isNaN(rtNovo) && ls.every((l) => l.legado), qual = qtd && !semConf ? facpNQual(pct) : null, prazo = facpNPrazo(atr, qual, nOf), fu = fus.length ? facpNPct(fuOk / fus.length) : null;
    const vs = [qual, prazo, fu].filter((v) => v != null);
    return { qual, prazo, fu, geral: vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null, pct, rt, qtd, cheg, atr, ref, nOf, fuN: fus.length, fuOk, ini, fim }; }
  // conferência: aqui a pessoa DÁ as notas desta produção (1 a 5) em cada tema; ao lado, os dados da produção como referência
  function facpConfNotasIn(p, M){ const N = facpProdNotas(p, 0);
    const ref = { qual: 'Referência: % de retrabalho informado acima.',
      prazo: 'Referência: ' + facpPrazoTxt(N) + (N.prazo != null ? ' · nota pela regra: ' + facpN1(N.prazo) : '') + '.',
      fu: 'Referência: ' + (N.fuN ? N.fuOk + ' de ' + N.fuN + ' follow-ups atendidos durante a produção (' + dm(N.ini) + ' a ' + dm(N.fim) + ').' : 'nenhum follow-up registrado durante a produção.') };
    return '<section class="cpbox fa-mvn" id="fmv_notas"><h3 class="cph3">Notas para essa produção <small>de 1 a 5 · obrigatório</small></h3>' + FACP_NOTAS().map(([k, n]) => { const v = M.av[k];
      return '<div class="fa-pot"><span><b>' + n + ' *</b><small>' + esc(ref[k]) + '</small></span><div class="fa-sq" role="group" aria-label="' + n + '">' + [1, 2, 3, 4, 5].map((i) => '<button type="button" class="' + (v >= i ? 'on' : '') + '" data-facpnota="' + k + ':' + i + '" aria-label="' + n + ' nota ' + i + '" title="Nota ' + i + '"></button>').join('') + '</div><b>' + (v || '—') + '</b></div>'; }).join('') +
      '<p class="cphint">Use os dados de referência para dar a nota. Na faixa de cada tema: 5 = ótimo, 3 = regular, 1 = ruim. As notas ficam guardadas nesta produção e a nota da assessoria em Desempenho das assessorias é a média das notas dadas.</p></section>'; }
  function facpConfNotas(p, rtNovo){ const N = facpProdNotas(p, rtNovo);
    const lin = (n, v, sub) => '<div class="fa-pot"><span><b>' + n + '</b><small>' + sub + '</small></span>' + facpSq(v, '') + '<b>' + (v == null ? '—' : facpN1(v)) + '</b></div>';
    return '<section class="cpbox fa-mvn" id="fmv_notas"><h3 class="cph3">Notas desta produção <small>calculadas automaticamente · serão registradas ao salvar · geral <b class="num">' + facpN1(N.geral) + '</b> / 5</small></h3>' +
      lin('Qualidade', N.qual, (Math.round(N.pct * 10) / 10).toLocaleString('pt-BR') + '% de retrabalho · ' + int(N.rt) + ' de ' + int(N.qtd) + ' peças desta produção') +
      lin('Prazo', N.prazo, facpPrazoTxt(N)) +
      lin('Atendimento de follow-up', N.fu, N.fuN ? (N.fuN - N.fuOk) + ' de ' + N.fuN + ' follow-ups não atendidos (' + Math.round(N.fuOk / N.fuN * 100) + '% atendidos, de ' + dm(N.ini) + ' a ' + dm(N.fim) + ')' : 'nenhum follow-up registrado durante esta produção') +
      '</section>'; }
  document.addEventListener('input', (e) => { if (e.target.id !== 'fmv_rt' || !view.facpMv) return; const o = document.getElementById('fmv_pct'); if (o) o.textContent = facpPctTxt(cpParseQ(e.target.value), +o.dataset.base);
    const bx = document.getElementById('fmv_notas'), p = S.facp.find((x) => x.id === view.facpMv.id); if (bx && p) { const t = document.createElement('div'); t.innerHTML = facpConfNotas(p, cpParseQ(e.target.value)); bx.replaceWith(t.firstChild); } });
  // ----- modal de alocação: especificações + escolha da assessoria com sugestões do histórico -----
  function facpAlAbrir(id){ const p = S.facp.find((x) => x.id === id); if (!p) return; ensureFacp();
    view.facpAl = { id, of: FACP_ALOCAR.test(p.oficina || '') ? '' : p.oficina, mo: '', saida: p.saida || '', acordada: p.acordada || '' }; view.modal = 'facpAloc'; render(); }
  // grade de tamanhos para alocação parcial (protótipo: numérica para baixo, letras para o resto)
  // grade vem do Ploomes (campo Grade do card da OS, ex. "34-46", "PP-GG", "P,M,G", "U"); sem ela, da ficha técnica da ref.; sem as duas, estimada pelo tipo
  const FACP_LETRAS = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XXG', 'G1', 'G2', 'G3'];
  function facpGradeParse(g){ if (Array.isArray(g)) return g.map((x) => String(x).trim().toUpperCase()).filter(Boolean); const t = String(g || '').trim().toUpperCase().replace(/\s+/g, ''); if (!t) return [];
    if (/^(U|UN|UNICO|ÚNICO|TU)$/.test(t)) return ['U'];
    if (/[,;\/]/.test(t)) return t.split(/[,;\/]/).filter(Boolean);
    const m = t.match(/^(\w+?)(?:-|ATÉ|ATE|AO|A)(\w+)$/);
    if (m && /^\d+$/.test(m[1]) && /^\d+$/.test(m[2])) { const a = +m[1], b = +m[2], r = []; for (let x = a; x <= b; x += 2) r.push(String(x)); return r; }
    if (m) { const a = FACP_LETRAS.indexOf(m[1]), b = FACP_LETRAS.indexOf(m[2]); if (a >= 0 && b >= a) return FACP_LETRAS.slice(a, b + 1); }
    return [t]; }
  function facpGradeInfo(p){ const pl = facpPlo(p.os) || {}, g1 = facpGradeParse(pl.grade); if (g1.length) return { t: g1, src: 'plo' };
    ensurePx(); const f = (S.px.fichas || []).find((x) => x.ref && x.ref === p.refStoffa), g2 = f && f.grade ? facpGradeParse(f.grade.tamanhos) : []; if (g2.length) return { t: g2, src: 'ficha' };
    return { t: ['CALÇA', 'CALCA', 'SAIA', 'BERMUDA', 'SHORT', 'SHORTS', 'MACAQUINHO'].includes(facpTipo(p)) ? ['34', '36', '38', '40', '42', '44', '46'] : ['PP', 'P', 'M', 'G', 'GG'], src: 'est' }; }
  const facpGrade = (p) => facpGradeInfo(p).t;
  const facpDividida = (p) => !!(p && p.qtdCort && p.qtdCort > (p.qtd || 0));
  document.addEventListener('input', (e) => { if (view.modal !== 'facpAloc' || !e.target) return; const p = view.facpAl && S.facp.find((x) => x.id === view.facpAl.id); if (!p) return;
    if (e.target.id === 'fal_qt' || e.target.dataset.falg != null) { const q = cpParseQ(document.getElementById('fal_qt').value), box = document.getElementById('falGrade'); if (box) box.hidden = !(q > 0 && ((q < (p.qtd || 0) && !(view.facpAl || {}).gi) || facpDividida(p))); const gib = document.getElementById('falGi'); if (gib) gib.hidden = !(q > 0 && q < (p.qtd || 0) && !facpDividida(p));
      const sum = [...document.querySelectorAll('[data-falg]')].reduce((a, i) => a + (cpParseQ(i.value) || 0), 0), o = document.getElementById('falGradeSum'); if (o) o.innerHTML = 'Somando <b class="num">' + int(sum) + '</b> de ' + (isNaN(q) ? 0 : int(q)) + ' peças' + (sum === q ? ' ✓' : ''); } });
  document.addEventListener('change', (e) => { if (view.modal === 'facpAloc' && e.target && e.target.id === 'fal_bg') { facpAlLer(); render(); } });
  function facpAlLer(){ const A = view.facpAl, g = (id) => document.getElementById(id); if (!A) return;
    if (g('fal_qt')) A.qt = g('fal_qt').value.trim(); if (g('fal_bg')) A.bg = g('fal_bg').checked; A.grade = A.grade || {}; document.querySelectorAll('[data-falg]').forEach((i) => { A.grade[i.dataset.falg] = i.value.trim(); });
    if (g('fal_of')) { A.of = g('fal_of').value.trim().toUpperCase(); A.bg = /^BRAGAN/.test(cpNorm(A.of)); } if (g('fal_mo')) A.mo = g('fal_mo').value.trim(); if (g('fal_saida')) A.saida = g('fal_saida').value; if (g('fal_acord')) A.acordada = g('fal_acord').value; }
  // link da ficha técnica: vem do negócio no Ploomes (campo de link da ficha)
  function facpFichaLink(p){ const pl = facpPlo(p.os), u = (pl && (pl.ficha || pl.fichaUrl)) || p.fichaUrl || '';
    return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">Abrir ficha técnica ↗</a>' : 'Sem link no Ploomes'; }
  // ficha técnica: consulta a proposta vinculada ao card da OS no Ploomes e gera um PDF repaginado (no protótipo, monta com os dados que temos)
  function facpFichaModal(){ return fichaModal(); }
  function facpAlModal(){
    const A = view.facpAl, p = A && S.facp.find((x) => x.id === A.id); if (!p) { view.modal = null; return ''; }
    const t = facpTipo(p), tn = facpTipoN(t), ofs = facpOfs();
    let b = '<section class="cpbox fa-espec"><h3 class="cph3">Especificações do produto</h3>' +
      pxInfo([['Tipo de demanda', esc(p.canal)], ['Tipo de produto', esc(tn)], ['Qtd cortada', int(p.qtd) + ' peças'], ['Valor por peça', facpVPeca(p) ? money(facpVPeca(p)) : '—'], ['Etapa do Ploomes', esc((facpPlo(p.os) || {}).et || 'não encontrada')], ['Ficha técnica', '<button type="button" class="lnk" data-facp="ficha:' + p.id + '">Gerar PDF da ficha ›</button>']]) +
      (p.obsPlan ? '<p class="cphint">Na planilha: ' + esc(p.obsPlan) + '</p>' : '') + '</section>' + facpModalExtra(p, false, true) + facpFotosBox(p);
    // farol: nota geral da assessoria + experiência e preferência no tipo − carga atual
    // farol: 1º a preferência de produto cadastrada na assessoria; 2º as notas (qualidade, prazo, atendimento) como desempate
    const sug = ofs.map((o) => { const s = facpStats(o), ci = facpCapInfo(o), prefs = ci.c.pref || [], pref = prefs.includes(t), nt = s.nota == null ? 3 : s.nota;
      return { o, s, ci, prefs, pref, nt, f: pref ? 'g' : nt >= 3 ? 'y' : 'r' }; }).sort((a, b) => (b.pref - a.pref) || (b.nt - a.nt) || a.o.localeCompare(b.o, 'pt-BR'));
    const moS = A.of ? facpMoSug(A.of, t) : 0, moN = parseVal(A.mo || '');
    const qtV = A.qt != null ? A.qt : String(p.qtd || ''), qtN = cpParseQ(qtV), menor = !isNaN(qtN) && qtN > 0 && qtN < (p.qtd || 0) && !facpDividida(p), parcial = !isNaN(qtN) && qtN > 0 && ((qtN < (p.qtd || 0) && !A.gi) || facpDividida(p)), gr = A.grade || (facpDividida(p) && p.grade && qtN === (p.qtd || 0) ? Object.assign({}, p.grade) : {});
    let d = '<section class="cpbox"><h3 class="cph3">Alocar para</h3><div class="fa-alf">' +
      '<label class="ffv"><span>Quantidade a alocar *</span><input id="fal_qt" inputmode="numeric" class="r num" value="' + esc(qtV) + '"><small class="fa-moint">' + (p.qtdCort ? 'Restam <b class="num">' + int(p.qtd) + '</b> de ' + int(p.qtdCort) + ' peças cortadas' : 'Qtd cortada: <b class="num">' + int(p.qtd) + '</b> peças') + '</small></label>' +
      '<div class="fa-algi" id="falGi"' + (menor ? '' : ' hidden') + '><span>Essas peças são</span><div class="seg sm" role="tablist"><button type="button" role="tab" data-facp="algi:1" aria-selected="' + !!A.gi + '">Grade inteira</button><button type="button" role="tab" data-facp="algi:0" aria-selected="' + !A.gi + '">Grade parcial</button></div><small class="fa-moint">' + (A.gi ? 'A OS vai inteira para a assessoria com essa quantidade; nada volta para a Alocação.' : 'Preencha a grade; o que faltar volta para a Alocação.') + '</small></div>' +
      '<div class="fa-algr" id="falGrade"' + (parcial ? '' : ' hidden') + '><span>Grade desta alocação * ' + (() => { const gi = facpGradeInfo(p); return '<em class="fa-grsrc' + (gi.src === 'est' ? ' est' : '') + '">' + ({ plo: 'Grade ' + gi.t[0] + (gi.t.length > 1 ? '–' + gi.t[gi.t.length - 1] : '') + ' do Ploomes', ficha: 'Grade da ficha técnica', est: 'Sem grade no Ploomes · estimada pelo tipo' })[gi.src] + '</em>'; })() + '</span><div>' + facpGrade(p).map((t) => '<label><i>' + t + '</i><input data-falg="' + t + '" inputmode="numeric" class="r num" placeholder="0" value="' + esc(gr[t] || '') + '"></label>').join('') + '</div>' + facpGradeHint(p) + '<small class="fa-moint" id="falGradeSum"></small></div>' +
      
      '<label class="ffv"><span>Assessoria *</span><span class="fa-ofw"><input id="fal_of" data-cbx="falOfL" data-novo="1" value="' + esc(A.of || '') + '" placeholder="Escolha ou escreva" autocomplete="off"><button type="button" class="pfclr" data-facp="ofclr" aria-label="Limpar assessoria" title="Limpar">×</button></span><datalist id="falOfL">' + ['BRAGANÇA'].concat(ofs.filter((o) => !/^BRAGAN/.test(cpNorm(o))).sort()).map((o) => '<option value="' + esc(o) + '">').join('') + '</datalist></label>' +
      '<label class="ffv' + (A.bg ? ' fa-off' : '') + '"><span>Mão de obra (R$/peça)</span><input id="fal_mo" value="' + esc(A.mo || '') + '" inputmode="decimal" class="r num" placeholder="0,00">' + (facpVPeca(p) ? '<small class="fa-moint">Intervalo sugerido (15% a 25% de ' + money(facpVPeca(p)) + '): <b class="num">' + money(r2(facpVPeca(p) * 0.15)) + ' a ' + money(r2(facpVPeca(p) * 0.25)) + '</b> por peça</small>' : '<small class="fa-moint">Sem o valor por peça no card do Ploomes: não dá para sugerir o intervalo.</small>') + '</label>' +
      '<label class="ffv"><span>Data acordada *</span><input type="date" id="fal_acord" value="' + esc(A.acordada || '') + '"></label>' + alIniCampo(A) + '</div>' + alJuntoBox(A) +
      (A.of && facpCapInfo(A.of).cheia ? '<div class="cpalert red"><b>⚠️ ' + esc(A.of) + ' está com a carga cheia (' + facpCapInfo(A.of).pct + '%)</b><span>' + (facpCapInfo(A.of).desab ? 'Desabastece em ' + dmy(facpCapInfo(A.of).desab) + '. ' : '') + 'Cuidado ao alocar mais produção aqui.</span></div>' : '') +
      '</section>';
    const nF = { g: sug.filter((x) => x.f === 'g').length, y: sug.filter((x) => x.f === 'y').length, r: sug.filter((x) => x.f === 'r').length };
    const d2 = '<section class="cpbox fa-sugbox"><h3 class="cph3">Sugestão de assessorias</h3><div class="fa-farleg"><span><i class="fa-far g"></i>Compatível <b class="num">' + nF.g + '</b></span><span><i class="fa-far y"></i>Mediana <b class="num">' + nF.y + '</b></span><span><i class="fa-far r"></i>Não compatível <b class="num">' + nF.r + '</b></span></div><div class="fa-sugs fa-sugscroll">' +
      (sug.length ? sug.map((x) => '<button type="button" class="fa-sug f-' + x.f + (A.of === x.o ? ' on' : '') + '" data-facp="alof:' + esc(x.o) + '" title="' + ({ g: 'Verde: compatível (prefere ' + tn.toLowerCase() + ')', y: 'Amarelo: mediana', r: 'Vermelho: não compatível' })[x.f] + '"><b><i class="fa-far ' + x.f + '"></i>' + esc(x.o) + facpCheiaIco(x.o) + '</b><span>' + (x.pref ? 'Prefere ' + esc(tn.toLowerCase()) : x.prefs.length ? 'Prefere ' + esc(x.prefs.slice(0, 3).map((k) => facpTipoN(k).toLowerCase()).join(', ')) : 'Sem preferência cadastrada') + '</span><span>Qualidade ' + (x.s.av.qual == null ? '—' : facpN1(x.s.av.qual)) + ' · Prazo ' + (x.s.av.prazo == null ? '—' : facpN1(x.s.av.prazo)) + ' · Atend. ' + (x.s.av.fu == null ? '—' : facpN1(x.s.av.fu)) + '</span><em title="Nota geral">' + facpN1(x.s.nota) + '</em></button>').join('') : '<p class="cphint">Nenhuma assessoria cadastrada.</p>') + '</div></section>';
    return cpShell('PCP · Alocação', 'OS ' + esc(p.os) + ' · ' + esc(p.desc) + ' - ' + esc(p.cli), facpAvisoLe(p) + '<div class="fa-alg"><div class="fa-alc1">' + b + '</div><div class="fa-alc2">' + d + '</div><div class="fa-alc3">' + d2 + '</div></div>',
      '<span class="grow"></span><button type="button" class="btn y" data-facp="alsalvar">Alocar</button>', 'xwide fa-alm');
  }

  // Compras dá "ciente" no alerta de urgência do PCP (o card continua vermelho até o pedido sair)
  document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-cpciente]'); if (!el) return; e.stopPropagation();
    const k = el.dataset.cpciente; act('Alerta do PCP marcado como visto. O card segue vermelho até o pedido ser gerado.', () => { if (S.cp.cob[k]) S.cp.cob[k].visto = true; }); }, true);
  // ----- Cobrar Compras: confirmação antes de enviar -----
  function cobAloc(c){ ensureFacp(); const k0 = String(c.os).replace(/^0+/, ''), fp = (S.facp || []).find((x) => String(x.os).replace(/^0+/, '') === k0 && !x.entrega && !x.entregaX && !x.pagoEm);
    return fp ? (FACP_ALOCAR.test(fp.oficina || '') ? 'sendo alocada (ainda sem assessoria)' : 'alocada na assessoria ' + fp.oficina + (fp.acordada ? ', entrega acordada ' + dm(fp.acordada) : '')) : 'em produção'; }
  function cobModal(){
    const m = cpPedMap(), c = cpCaixas(m).find((x) => x.key === view.cobK); if (!c) { view.modal = view.cobVolta || null; return ''; }
    const p = cpPrio(c.os), ja = cpCob(c.key), aloc = cobAloc(c);
    let b = '<div class="cpalert red"><b>✉ Esta cobrança vai para Compras › Faltas do almoxarifado</b><span>Ela aparece como alerta de reposição urgente no topo da aba de Compras, e o card da caixa fica vermelho até o pedido ser gerado.</span></div>' +
      pxInfo([['OS', esc(c.os)], ['Peça', esc(c.peca)], ['Cliente', esc(c.cli)], ['Caixa', cpSec(c.sec)], ['Situação da peça', esc(aloc.replace(/^./, (x) => x.toUpperCase()))], ['Prioridade', (p.niv ? CP_PRION[p.niv] : 'sem previsão') + ' → <b style="color:#B42318">muito alta</b>']]) +
      '<h3 class="cph3">Aviamentos que serão cobrados <b class="num">' + c.abertos.length + '</b></h3><div class="fa-kpim" style="max-height:34vh"><table class="fa-tab"><colgroup><col><col style="width:150px"><col style="width:110px"></colgroup><thead><tr><th>Aviamento</th><th>Cor</th><th class="r">Falta</th></tr></thead><tbody>' +
      c.abertos.map((f) => '<tr><td><b>' + esc(f.item) + '</b><small>' + esc(cpTipoNome(cpTipo(f.item))) + '</small></td><td>' + ((f.cor || f.corCod) ? cpCorTd(f) : '—') + '</td><td class="r num">' + cpQH(cpQtd(f, cpAPedir(f, m))) + '</td></tr>').join('') + '</tbody></table></div>' +
      '<label class="ff cpobs" style="margin-top:10px"><span>Recado para Compras (opcional)</span><textarea id="cobObs" rows="2" placeholder="Ex.: a assessoria começa a costura na segunda."></textarea></label>' +
      (ja ? '<p class="cphint">Compras já foi cobrado ' + quando(ja.em) + ' por ' + esc(ja.por) + '. Enviar de novo renova o alerta.</p>' : '');
    return cpShell('Cobrar Compras', 'OS ' + esc(c.os) + ' · ' + esc(c.peca), b, '<button type="button" class="btn" data-cobok="0">Cancelar</button><span class="grow"></span><button type="button" class="btn y" data-cobok="1">OK, enviar cobrança</button>', 'wide');
  }
  document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-cobok]'); if (!el) return; e.stopPropagation(); e.preventDefault();
    const volta = view.cobVolta, k = view.cobK;
    if (el.dataset.cobok !== '1') { view.modal = volta || null; render(); return; }
    const c = cpCaixas(cpPedMap()).find((x) => x.key === k); if (!c) { view.modal = volta || null; render(); return; }
    const aloc = cobAloc(c), obs = ((document.getElementById('cobObs') || {}).value || '').trim();
    act('Cobrança enviada para Compras: OS ' + c.os + ' · ' + cpSec(c.sec) + '. A reposição passou para prioridade urgente.', () => { const pv = S.cp.prev[c.os] || {};
      S.cp.cob[k] = { em: agora(), por: S.user, obs, pcp: true, aloc, urgAntes: pv.urg || '', visto: false };
      S.cp.prev[c.os] = Object.assign({}, pv, { urg: 'MUITO_ALTA' }); view.modal = volta || null; }); }, true);
  // voltar da caixa de faltas para o modal de onde ela foi aberta (pedido de facção, alocação, etc.)
  document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest('[data-cxvolta]'); if (!el) return; e.stopPropagation(); e.preventDefault();
    const v = view.cxVolta; view.cxVolta = null; view.modal = v || null; render(); }, true);
  // ----- modal: resumo das OS por trás de cada número do topo -----
  function facpKpiModal(){
    ensureCp();
    const k = view.facpKpiK, sit = (p) => facpSit(p)[0], naOf = S.facp.filter((p) => ['oficina', 'atrasada'].includes(sit(p)));
    const mk = (v) => money(v || 0).replace(/,\d\d$/, '');
    const row = (p, cells) => '<tr class="clk" data-facpid="' + p.id + '"><td class="num">' + esc(p.os) + facpAvisoIco(p) + '</td><td><b>' + esc(p.desc) + '</b><small>' + esc(facpTipoN(facpTipo(p))) + ' · ' + esc(p.cli) + '</small></td>' + cells + '</tr>';
    const tab = (cols, head, body, foot) => '<table class="fa-tab"><colgroup><col style="width:96px"><col>' + cols.map((w) => '<col style="width:' + w + '">').join('') + '</colgroup><thead><tr><th>OS</th><th>Produto</th>' + head + '</tr></thead><tbody>' + (body || '<tr><td colspan="' + (cols.length + 2) + '" class="cpempty">Nada aqui agora.</td></tr>') + '</tbody>' + (foot ? '<tfoot><tr>' + foot + '</tr></tfoot>' : '') + '</table>';
    const ordAc = (a, b) => (a.acordada || '9').localeCompare(b.acordada || '9');
    let tit = '', sub = '', corpo = '', kbar = '';
    const GP = [['fx', 'Falta', (p) => facpFxN(p) > 0 ? 'com' : 'sem', (v) => v === 'com' ? 'Com falta' : 'Sem falta'], ['st', 'Situação', facpGSit, (v) => FACP_ALST[v]], ['of', 'Assessoria', (p) => p.oficina], ['os', 'OS', (p) => p.os], ['tipo', 'Tipo de produto', facpTipo, facpTipoN], ['cli', 'Cliente', (p) => p.cli]];
    if (k === 'of' || k === 'atr') {
      const R = facpKf((k === 'atr' ? naOf.filter((p) => sit(p) === 'atrasada') : naOf).slice().sort((a, b) => (a.oficina || '').localeCompare(b.oficina || '', 'pt-BR') || ordAc(a, b)), k === 'atr' ? GP.filter((g) => g[0] !== 'st') : GP), L = R.L; kbar = R.bar;
      tit = k === 'atr' ? 'Prazos atrasados nas assessorias' : 'Nas assessorias'; sub = L.length + ' OS · ' + int(L.reduce((a, p) => a + (p.qtd || 0), 0)) + ' peças · ' + new Set(L.map((p) => p.oficina)).size + ' assessorias';
      corpo = tab(['140px', '64px', '70px', '80px', k === 'atr' ? '70px' : '140px', '100px'], '<th>Assessoria</th><th class="r">Qtd</th><th class="r">Saída</th><th class="r">Acordada</th><th' + (k === 'atr' ? ' class="r">Atraso' : '>Situação') + '</th><th>Falta</th>',
        L.map((p) => { const st = facpGSit(p), d = p.acordada ? pxDias(p.acordada, HOJE) : 0; return row(p, '<td>' + esc(p.oficina) + '</td><td class="r num">' + int(p.qtd) + '</td><td class="r num">' + (p.saida ? dm(p.saida) : '—') + '</td><td class="r num' + (st === 'atrasada' ? ' fa-late' : '') + '">' + (p.acordada ? dm(p.acordada) : '—') + '</td>' +
          (k === 'atr' ? '<td class="r num fa-late">' + d + 'd</td>' : '<td><span class="cpstx ' + ({ atrasada: 'lt', breve: 'ap', prazo: 'ag', sem: '' })[st] + '">' + ({ atrasada: 'Atrasado', breve: 'Vence em até 3 dias', prazo: 'No prazo', sem: 'Sem data acordada' })[st] + '</span></td>') + '<td>' + facpFxTd(p) + '</td>'); }).join(''));
    } else if (k === 'aloc') {
      const R = facpKf(S.facp.filter((p) => sit(p) === 'alocar' && facpAlocavel(p)).sort((a, b) => String(a.os).localeCompare(String(b.os))), GP.filter((g) => ['fx', 'os', 'tipo', 'cli'].includes(g[0]))), L = R.L; kbar = R.bar;
      tit = 'A alocar'; sub = L.length + ' OS · ' + int(L.reduce((a, p) => a + (p.qtd || 0), 0)) + ' peças sem assessoria · ' + mk(L.reduce((a, p) => a + (facpVP(p) || 0), 0));
      corpo = tab(['70px', '100px', '110px', '96px'], '<th class="r">Qtd</th><th class="r">Valor</th><th>Faltas</th><th></th>', L.map((p) => { const fx = facpFxN(p);
        return '<tr class="clk" data-facpal="' + p.id + '"><td class="num">' + esc(p.os) + facpAvisoIco(p) + '</td><td><b>' + esc(p.desc) + '</b><small>' + esc(facpTipoN(facpTipo(p))) + ' · ' + esc(p.cli) + '</small></td><td class="r num">' + int(p.qtd) + '</td><td class="r num">' + mk(facpVP(p)).replace('R$ ', '') + '</td><td>' + facpFxTd(p) + '</td><td class="r"><button type="button" class="btn sm y" data-facpal="' + p.id + '">Alocar</button></td></tr>'; }).join(''));
    } else if (k === 'vp') {
      const R = facpKf(naOf.slice().sort((a, b) => (facpVP(b) || 0) - (facpVP(a) || 0)), GP), L = R.L; kbar = R.bar; const tv = L.reduce((a, p) => a + (facpVP(p) || 0), 0), tm = L.reduce((a, p) => a + facpMO(p), 0);
      tit = 'Valor em produção'; sub = L.length + ' OS nas assessorias · pedido ' + mk(tv) + ' · mão de obra ' + mk(tm);
      corpo = tab(['140px', '64px', '120px', '120px', '100px'], '<th>Assessoria</th><th class="r">Qtd</th><th class="r">Valor pedido</th><th class="r">Mão de obra</th><th>Falta</th>',
        L.map((p) => row(p, '<td>' + esc(p.oficina) + '</td><td class="r num">' + int(p.qtd) + '</td><td class="r num">' + num(facpVP(p) || 0) + '</td><td class="r num">' + (p.mo ? num(facpMO(p)) + '<small>' + num(p.mo) + '/pç</small>' : '—') + '</td><td>' + facpFxTd(p) + '</td>')).join(''),
        '<td></td><td><b>Total</b></td><td></td><td class="r num"><b>' + int(L.reduce((a, p) => a + (p.qtd || 0), 0)) + '</b></td><td class="r num"><b>' + num(tv) + '</b></td><td class="r num"><b>' + num(tm) + '</b></td><td></td>');
    } else {
      const osF = new Set(naOf.map((p) => String(p.os).replace(/^0+/, ''))), byOs = new Map(naOf.map((p) => [String(p.os).replace(/^0+/, ''), p]));
      const R = facpKf(cpCaixas(cpPedMap()).filter((c) => c.abertos.length && osF.has(String(c.os).replace(/^0+/, ''))).sort((a, b) => b.abertos.length - a.abertos.length),
        [['of', 'Assessoria', (c) => (byOs.get(String(c.os).replace(/^0+/, '')) || {}).oficina], ['os', 'OS', (c) => c.os], ['sec', 'Caixa', (c) => c.sec, (v) => cpSec(v)], ['cli', 'Cliente', (c) => c.cli]]), cx = R.L; kbar = R.bar;
      tit = 'Caixas com falta'; sub = cx.length + ' caixas de OS que estão nas assessorias · ' + cx.reduce((a, c) => a + c.abertos.length, 0) + ' itens em aberto';
      corpo = '<table class="fa-tab"><colgroup><col style="width:96px"><col><col style="width:150px"><col style="width:110px"><col style="width:110px"><col style="width:110px"></colgroup><thead><tr><th>OS</th><th>Produto</th><th>Assessoria</th><th>Caixa</th><th class="r">Itens faltando</th><th></th></tr></thead><tbody>' +
        (cx.length ? cx.map((c) => { const p = byOs.get(String(c.os).replace(/^0+/, '')); return '<tr class="clk" data-px="cx:' + esc(c.key) + '"><td class="num">' + esc(c.os) + '</td><td><b>' + esc(c.peca) + '</b><small>' + esc(c.cli) + '</small></td><td>' + esc(p ? p.oficina : '—') + '</td><td>' + cpSec(c.sec) + '</td><td class="r num fa-late">' + c.abertos.length + '</td><td class="r"><span class="lnk">Abrir caixa ›</span></td></tr>'; }).join('') : '<tr><td colspan="6" class="cpempty">Nenhuma caixa com falta.</td></tr>') + '</tbody></table>';
    }
    return cpShell('PCP · resumo', tit, '<p class="cphint" style="margin:0 0 10px">' + sub + '. Clique numa linha para abrir.</p>' + kbar + '<div class="fa-kpim">' + corpo + '</div>', '<span class="grow"></span><button type="button" class="btn" data-modal-close>Fechar</button>', 'xwide');
  }
  // filtros (no modelo das planilhas: busca, selecionar todos, ordenar) para as listas dos modais de resumo
  function facpKf(list, G){
    const A = view.facpKF || (view.facpKF = {}); G.forEach(([k]) => { if (!Array.isArray(A[k])) A[k] = []; });
    const val = (g, x) => { const v = g(x); return v == null ? '' : String(v); };
    const pass = (x, sk) => G.every(([k, , g]) => k === sk || !A[k].length || A[k].includes(val(g, x)));
    let L = list.filter((x) => pass(x));
    view.facpKOpc = {}; G.forEach(([k, , g, lf]) => { const vs = [...new Set(list.filter((x) => pass(x, k)).map((x) => val(g, x)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })); view.facpKOpc[k] = vs.map((v) => [v, lf ? lf(v) : v]); });
    const og = A.ord && G.find(([k]) => k === A.ord.k);
    if (og) { const sg = A.ord.d === 'desc' ? -1 : 1; L = L.slice().sort((a, b) => sg * val(og[2], a).localeCompare(val(og[2], b), 'pt-BR', { numeric: true })); }
    // os que estão com falta vêm sempre antes dos completos (salvo se a pessoa ordenou pela própria coluna Falta)
    const gfx = G.find(([k]) => k === 'fx'); if (gfx && !(og && og[0] === 'fx')) L = L.filter((x) => val(gfx[2], x) === 'com').concat(L.filter((x) => val(gfx[2], x) !== 'com'));
    const bar = '<div class="cptool fa-alf2 fa-kf">' + G.map(([k, lab]) => { const sel = A[k], o = view.facpKOpc[k], od = A.ord && A.ord.k === k ? A.ord.d : '';
      return '<button type="button" class="cpmbtn msfb' + (sel.length ? ' on' : '') + '" id="kF-' + k + '" data-msf="fk:' + k + '" aria-haspopup="dialog" aria-expanded="false"><span>' + lab + '</span><b>' + esc(msfTxt(sel, o, 'Todos')) + '</b>' + (od ? '<em class="fa-ordi">' + (od === 'asc' ? '▲' : '▼') + '</em>' : '') + '</button>'; }).join('') +
      (G.some(([k]) => A[k].length) || A.ord ? '<button type="button" class="lnk" data-facp="kflimpar">Limpar filtros</button>' : '') + '</div>';
    return { L, bar };
  }
  // ----- modal (aba Pagamentos): pedidos e previsão de pagamento de uma assessoria -----
  function facpPgModal(){
    const of = view.facpPgOf, lim = iso(addDays(TODAY, -30)), mk = (v) => money(v || 0);
    const ps = S.facp.filter((p) => (p.oficina || '') === of), ab = ps.filter((p) => !p.entrega && !p.entregaX && !p.pagoEm), pagar = ps.filter((p) => !p.pagoEm && !p.entregaX && facpPag(p).d >= lim);
    const L = [...new Set(ab.concat(pagar))].sort((a, b) => (facpPag(a).d || '9').localeCompare(facpPag(b).d || '9'));
    const tq = L.reduce((a, p) => a + (p.qtd || 0), 0), tm = L.reduce((a, p) => a + facpMO(p), 0), atr = ab.filter((p) => facpSit(p)[0] === 'atrasada').length;
    const corpo = '<div class="cpinfo">' + [['Em aberto', ab.length + (atr ? ' (' + atr + ' atrasados)' : '')], ['Peças em aberto', int(ab.reduce((a, p) => a + (p.qtd || 0), 0))], ['A pagar (lista abaixo)', mk(tm)], ['Pagamento', 'entrega + ' + S.prazoOf + ' dias']].map(([k, v]) => '<div><span>' + k + '</span><b>' + v + '</b></div>').join('') + '</div>' +
      '<div class="fa-kpim" style="margin-top:10px"><table class="fa-tab"><colgroup><col style="width:96px"><col><col style="width:70px"><col style="width:86px"><col style="width:86px"><col style="width:120px"><col style="width:130px"><col style="width:120px"></colgroup><thead><tr><th>OS</th><th>Produto</th><th class="r">Qtd</th><th class="r">Acordada</th><th class="r">Entrega</th><th class="r">Mão de obra</th><th class="r">Pagamento</th><th>Situação</th></tr></thead><tbody>' +
      (L.length ? L.map((p) => { const [sk, sn] = facpSit(p), pg = facpPag(p);
        return '<tr class="clk" data-facpid="' + p.id + '"><td class="num">' + esc(p.os) + facpAvisoIco(p) + '</td><td><b>' + esc(p.desc) + '</b><small>' + esc(facpTipoN(facpTipo(p))) + ' · ' + esc(p.cli) + '</small></td><td class="r num">' + int(p.qtd) + '</td><td class="r num' + (sk === 'atrasada' ? ' fa-late' : '') + '">' + (p.acordada ? dm(p.acordada) : '—') + '</td><td class="r num">' + (p.entrega ? dm(p.entrega) : '—') + '</td><td class="r num">' + (p.mo ? num(facpMO(p)) + '<small>' + num(p.mo) + '/pç</small>' : '—') + '</td><td class="r num">' + (pg.d ? dm(pg.d) + '<small>' + (pg.t === 'prev' ? 'previsto' : 'pela acordada') + '</small>' : '—') + '</td><td><span class="chip ' + FACP_SITC[sk] + '">' + sn + '</span></td></tr>'; }).join('')
        : '<tr><td colspan="8" class="cpempty">Nada em aberto nem a pagar para esta assessoria.</td></tr>') + '</tbody>' +
      (L.length ? '<tfoot><tr><td></td><td><b>Total · ' + L.length + ' pedidos</b></td><td class="r num"><b>' + int(tq) + '</b></td><td></td><td></td><td class="r num"><b>' + num(tm) + '</b></td><td colspan="2"></td></tr></tfoot>' : '') + '</table></div>';
    return cpShell('Pagamentos · previsão por assessoria', esc(of), corpo, '<span class="grow"></span><button type="button" class="btn" data-modal-close>Fechar</button>', 'xwide');
  }
  // ----- modal: aviamentos que faltam numa OS (lista suspensa por caixa) -----
  function facpFxModal(){
    const os = view.facpFxOs, m = cpPedMap(), p = S.facp.find((x) => String(x.os) === String(os)), cx = p ? facpFaltasP(p) : facpFaltas(os);
    const tot = cx.reduce((a, c) => a + c.abertos.length, 0);
    const corpo = '<p class="cphint" style="margin:0 0 10px">' + tot + (tot === 1 ? ' aviamento faltando' : ' aviamentos faltando') + ' em ' + cx.length + (cx.length === 1 ? ' caixa' : ' caixas') + '. Clique numa caixa para abrir ou fechar a lista.</p>' +
      (cx.length ? cx.map((c, k) => '<details class="cpfold fa-fx"' + (k === 0 || cx.length <= 2 ? ' open' : '') + '><summary><b>' + cpSec(c.sec) + '</b><span>' + c.abertos.length + (c.abertos.length === 1 ? ' faltando' : ' faltando') + '</span><small>' + esc(CP_ETQ[c.et] || '') + '</small><span class="grow"></span><button type="button" class="lnk" data-px="cx:' + esc(c.key) + '">Abrir caixa ›</button></summary>' +
        '<table class="fa-tab"><colgroup><col><col style="width:150px"><col style="width:100px"><col style="width:210px"></colgroup><thead><tr><th>Aviamento</th><th>Cor</th><th class="r">Falta</th><th>Status</th></tr></thead><tbody>' +
        c.abertos.map((f) => '<tr><td><b>' + esc(f.item) + '</b><small>' + esc(cpTipoNome(cpTipo(f.item))) + '</small></td><td>' + ((f.cor || f.corCod) ? cpCorTd(f) : '—') + '</td><td class="r num">' + cpQH(cpQtd(f, cpAPedir(f, m))) + '</td><td><span class="cpstx bad">Aguardando Compras pedir</span></td></tr>').join('') + '</tbody></table></details>').join('')
        : '<p class="cphint">Nenhum aviamento faltando nesta OS.</p>');
    return cpShell('Aviamentos que faltam', 'OS ' + esc(os) + (p ? ' · ' + esc(p.desc) : ''), corpo, (view.fxVolta ? '<button type="button" class="btn" data-fxvolta="1">‹ Voltar ao resumo</button>' : '') + '<span class="grow"></span><button type="button" class="btn" data-modal-close>Fechar</button>', 'wide');
  }
  // ----- modal: o que está atrasado agora numa assessoria -----
  function facpAtrModal(){
    const of = view.facpAtrOf, L = S.facp.filter((p) => (of === '*' || (p.oficina || '') === of) && facpSit(p)[0] === 'atrasada').sort((a, b) => (a.acordada || '').localeCompare(b.acordada || ''));
    const pcs = L.reduce((a, p) => a + (p.qtd || 0), 0);
    const corpo = '<p class="cphint" style="margin:0 0 10px">' + L.length + (L.length === 1 ? ' pedido' : ' pedidos') + ' em aberto com a data acordada vencida · ' + int(pcs) + ' peças · mão de obra ' + money(L.reduce((a, p) => a + facpMO(p), 0)) + '. Clique numa linha para abrir o pedido.</p>' +
      '<table class="fa-tab"><colgroup><col style="width:96px"><col><col style="width:18%"><col style="width:70px"><col style="width:76px"><col style="width:86px"><col style="width:90px"></colgroup><thead><tr><th>OS</th><th>Produto</th><th>Cliente</th><th class="r">Qtd</th><th class="r">Saída</th><th class="r">Acordada</th><th class="r">Atraso</th></tr></thead><tbody>' +
      (L.length ? L.map((p) => { const d = pxDias(p.acordada, HOJE); return '<tr class="clk" data-facpid="' + p.id + '"><td class="num">' + esc(p.os) + facpAvisoIco(p) + '</td><td><b>' + esc(p.desc) + '</b><small>' + esc(facpTipoN(facpTipo(p))) + '</small></td><td>' + esc(p.cli) + '<small>' + esc(p.canal || '') + '</small></td><td class="r num">' + int(p.qtd) + '</td><td class="r num">' + (p.saida ? dm(p.saida) : '—') + '</td><td class="r num fa-late">' + dm(p.acordada) + '</td><td class="r num fa-late">' + d + (d === 1 ? ' dia' : ' dias') + '</td></tr>'; }).join('')
        : '<tr><td colspan="7" class="cpempty">Nada atrasado nesta assessoria agora.</td></tr>') + '</tbody></table>';
    return cpShell('Desempenho das assessorias · ' + (of === '*' ? 'todas' : of), 'Atrasados agora', corpo, '<span class="grow"></span><button type="button" class="btn" data-modal-close>Fechar</button>', 'wide');
  }

  // ----- visão Histórico das assessorias -----
  function facpHist(){
    const F = facpF(), q = cpNorm(F.q).trim();
    let ofs = facpOfs().filter((o) => (!q || cpNorm(o + ' ' + facpCad(o)).includes(q)) && (!F.cli || S.facp.some((p) => p.oficina === o && p.cli === F.cli)));
    if (F.of) ofs = ofs.filter((o) => o === F.of);
    if (!ofs.length) return '<section class="panel"><p class="cpvazio" style="margin:14px">Nenhuma assessoria com esses filtros.</p></section>';
    const s = ofs.length === 1 && F.of ? facpStats(ofs[0]) : facpStats(F.cli || q ? 'Assessorias filtradas' : 'Todas as assessorias', new Set(ofs));
    return '<div class="fa-full">' + facpHistDet(s) + '</div>';
  }
  function facpHistDet(s, mini){
    const tile = (lab, v, sub, cls) => '<div' + (cls ? ' class="' + cls + '"' : '') + '><span>' + lab + '</span><b>' + v + '</b><small>' + (sub || '&nbsp;') + '</small></div>';
    const teste = (s.av && s.av.teste) || {};
    let h = '<section class="panel fa-hd"><div><h2>' + esc(s.of) + '</h2><p>' + (s.agg ? s.agg + (s.agg === 1 ? ' assessoria' : ' assessorias') + ' · ' : '') + (s.cad && cpNorm(s.cad) !== cpNorm(s.of) ? esc(s.cad) + ' · ' : '') + s.n + ' pedidos · ' + int(s.q) + ' peças' + (s.desde ? ' desde ' + dmy(s.desde) : '') + ' · ' + s.ab.length + ' em aberto agora (' + int(s.abQ) + ' pç)</p></div>' +
      (mini || s.agg ? '' : '<div class="fa-acts"><button type="button" class="btn sm" data-facp="res:ped:' + esc(s.of) + '">Ver pedidos</button><button type="button" class="btn sm" data-facp="res:gantt:' + esc(s.of) + '">Ver no Gantt</button></div>') +
      '<div class="fa-nota"><span>Nota geral</span><b>' + facpN1(s.nota) + '</b><small> / 5</small></div></section><div class="fa-grid">';
    // potências
    h += '<section class="panel fa-sec"><h3>Potências <small>de 1 a 5 · ' + (s.agg ? 'média das assessorias · clique num tema para ver o ranking' : 'média das notas registradas automaticamente em cada produção') + '</small></h3>' + FACP_AV.map(([k, n]) => { const v = s.av[k], ori = s.agg ? '' : facpPotOri(s, k);
      return '<div class="fa-pot' + (s.agg ? ' clk' : '') + '"' + (s.agg ? ' data-facp="rank:' + k + '" role="button" tabindex="0" title="Ver o ranking das assessorias em ' + n.toLowerCase() + '"' : '') + '><span><b>' + n + (s.agg ? ' <i class="fa-rkic">ranking ›</i>' : '') + '</b><small>' + ori + facpPotSub(s, k) + '</small></span>' + facpSq(v, '') + '<b>' + (v == null ? '—' : facpN1(v)) + '</b></div>'; }).join('') +
      '<div class="fa-faixas"><h4>Como a nota é calculada</h4><table class="fa-t fa-tgrd"><colgroup><col style="width:64px"><col style="width:22%"><col><col style="width:24%"></colgroup><thead><tr><th>Nota</th><th class="r">Qualidade<small>retrabalho</small></th><th class="r">Prazo<small>por produção</small></th><th class="r">Atendimento<small>follow-up atendido</small></th></tr></thead><tbody>' +
      [['5', 'até 1%', '90% ou mais', 'antes da data acordada'], ['4', 'até 2%', '75% a 89%', 'no dia da data acordada'], ['3', 'até 4%', '60% a 74%', 'até 2 dias de atraso'], ['2', 'até 7%', '40% a 59%', '3 a 5 dias de atraso'], ['1', 'acima de 7%', 'abaixo de 40%', 'mais de 5 dias de atraso']].map((r) => '<tr><td><b>' + r[0] + '</b></td><td class="r">' + r[1] + '</td><td class="r">' + r[3] + '</td><td class="r">' + r[2] + '</td></tr>').join('') +
      '</tbody></table><ul class="fa-form">' +
      '<li><b>Qualidade</b><span>= nota da faixa de <i>peças com retrabalho ÷ peças entregues</i></span></li>' +
      '<li><b>Prazo</b><span>= média das notas de prazo de cada produção <i>− 0,5 por alteração da data acordada por conta da assessoria</i></span></li>' +
      '<li><b>Atendimento</b><span>= nota da faixa de <i>follow-ups atendidos ÷ follow-ups feitos</i></span></li>' +
      '<li class="tot"><b>Nota geral</b><span>= (Qualidade + Prazo + Atendimento) ÷ 3</span></li></ul>' +
      '<p class="cphint">Alteração de data por conta da MRBL não tira nota: o prazo passa a contar da nova data. Com menos de ' + FACP_MIN + ' registros o tema fica sem nota.</p></div></section>';
    // tipos
    const mx = Math.max(1, ...s.tipos.map((t) => t.q));
    h += '<section class="panel fa-sec"><h3>O que mais produz <small>por peças, todo o histórico</small></h3><ul class="fa-bars">' + s.tipos.map((t) => '<li><span>' + esc(facpTipoN(t.t)) + '</span><i style="width:' + Math.max(1, Math.round(t.q / mx * 100)) + '%"></i><small>' + t.n + ' ped. · ' + int(t.q) + ' pç · ' + Math.round(t.q / Math.max(1, s.q) * 100) + '%</small></li>').join('') + '</ul>' +
      '</section>';
    // prazos
    const ult = s.ent.slice().sort((a, b) => b.p.entrega.localeCompare(a.p.entrega)).slice(0, 6);
    h += '<section class="panel fa-sec"><h3>Prazo de entrega</h3><div class="fa-tiles">' + tile('No prazo', facpPct(s.noPrazo), s.ent.length + ' entregas com data', s.noPrazo != null && s.noPrazo < 0.7 ? 'bad' : 'ok') +
      tile('Atraso médio', s.late.length ? facpN1(s.atrMed) + 'd' : '—', s.late.length ? 'quando atrasa (' + s.late.length + 'x)' : 'nunca atrasou') + tile('Maior atraso', s.atrMax ? s.atrMax + 'd' : '—', '') + (s.atrAgora ? '<button type="button" class="bad fa-tbtn" data-facp="atrm:' + (s.agg ? '*' : esc(s.of)) + '" title="Ver os pedidos atrasados agora"><span>Atrasados agora</span><b>' + s.atrAgora + '</b><small>ver quais ›</small></button>' : tile('Atrasados agora', 0, 'pedidos em aberto')) + '</div>' +
      (ult.length ? '<table class="fa-t"><thead><tr><th>Últimas entregas</th><th class="r">Acordada</th><th class="r">Entregue</th><th class="r">Dif.</th></tr></thead><tbody>' + ult.map((x) => '<tr class="clk" data-facpid="' + x.p.id + '"><td>' + esc(x.p.desc) + '<small> · OS ' + esc(x.p.os) + '</small></td><td class="r num">' + dm(x.p.acordada) + '</td><td class="r num">' + dm(x.p.entrega) + '</td><td class="r num ' + (x.dd > 0 ? 'fa-late' : 'fa-okd') + '">' + (x.dd > 0 ? '+' + x.dd + 'd' : x.dd < 0 ? x.dd + 'd' : 'no dia') + '</td></tr>').join('') + '</tbody></table>' : '') + '</section>';
    // valores
    h += '<section class="panel fa-sec"><h3>Valores pagos <small>mão de obra</small></h3><div class="fa-tiles">' + tile('Por peça (média)', s.mo ? num(s.mo) : '—', 'ponderada pelas peças') + tile('Faixa por peça', s.moMin ? num(s.moMin) + '–' + num(s.moMax) : '—', '') +
      tile('Por produção', s.moPed ? money(s.moPed).replace(/,\d\d$/, '') : '—', 'média por pedido') + tile('Já pago', money(s.pago).replace(/,\d\d$/, ''), 'de ' + money(s.moTot).replace(/,\d\d$/, '') + ' no histórico') + '</div>' +
      '<table class="fa-t"><thead><tr><th>Tipo</th><th class="r">Pedidos</th><th class="r">R$/pç médio</th><th class="r">Faixa</th><th class="r">Por produção</th></tr></thead><tbody>' + s.tipos.filter((t) => t.mos.length).map((t) => '<tr><td>' + esc(facpTipoN(t.t)) + '</td><td class="r num">' + t.n + '</td><td class="r num"><b>' + num(t.mo) + '</b></td><td class="r num">' + num(Math.min(...t.mos)) + '–' + num(Math.max(...t.mos)) + '</td><td class="r num">' + money(t.moPed).replace(/,\d\d$/, '') + '</td></tr>').join('') + '</tbody></table></section>';
    // retrabalho
    const rts = s.rtPed.slice().sort((a, b) => (b.retrab / b.qtd) - (a.retrab / a.qtd)).slice(0, 5);
    h += '<section class="panel fa-sec"><h3>Retrabalho <small>peças que voltaram ou foram refeitas</small></h3><div class="fa-tiles t3">' + tile('Peças com retrabalho', int(s.rt), 'de ' + int(s.pcsEnt) + ' entregues') + tile('% retrabalho', s.rtPct == null ? '—' : (Math.round(s.rtPct * 1000) / 10).toLocaleString('pt-BR') + '%', '', s.rtPct > 0.04 ? 'bad' : '') + tile('Pedidos com retrabalho', s.rtPed.length, 'de ' + s.nEnt + ' entregues') + '</div>' +
      (rts.length ? '<table class="fa-t"><thead><tr><th>Pedidos com mais retrabalho</th><th class="r">Peças</th><th class="r">%</th></tr></thead><tbody>' + rts.map((p) => '<tr class="clk" data-facpid="' + p.id + '"><td>' + esc(p.desc) + '<small> · OS ' + esc(p.os) + '</small></td><td class="r num">' + int(p.retrab) + ' / ' + int(p.qtd) + '</td><td class="r num">' + Math.round(p.retrab / p.qtd * 100) + '%</td></tr>').join('') + '</tbody></table>' : '') +
      '<p class="cphint">O retrabalho é preenchido no pedido (campo “Peças com retrabalho”).</p></section></div>';
    if (Object.keys(teste).length || S.facTeste) h += '<p class="cphint">Os números de retrabalho já existentes e as notas marcadas como “teste” são dados de exemplo para o protótipo. Ao dar uma nota ou preencher o retrabalho no pedido, vale o que você registrar.</p>';
    return h;
  }
  // ----- modal do pedido -----
  function facpModal(){
    const p = view.facpEd; if (!p) { view.modal = null; return ''; }
    const novo = !p.id, ofs = [...new Set(S.facp.map((x) => x.oficina).filter((x) => x && !FACP_ALOCAR.test(x)).concat(nomesOficinas()))].sort();
    const f = (lab, id, v, extra, cls) => '<label class="ffv' + (cls ? ' ' + cls : '') + '"><span>' + lab + '</span><input id="' + id + '" value="' + esc(v == null ? '' : v) + '"' + (extra || '') + '></label>';
    const dtf = (lab, id, v) => '<label class="ffv"><span>' + lab + '</span><input type="date" id="' + id + '" value="' + esc(v || '') + '"></label>';
    let b;
    if (!novo) { // card da produção: só visualização, compacto
      const r = S.facp.find((x) => x.id === p.id) || p, ls = facpLotes(r), rec = facpRecebido(r), pl = facpPlo(r.os);
      const cheg = ls.length ? ls.map((l) => (l.data ? dm(l.data) : 'sem data') + (ls.length > 1 || rec < (r.qtd || 0) ? ' · ' + int(l.qtd) + ' pç' : '')).join('<br>') + (rec < (r.qtd || 0) ? '<br><small class="fa-late">parcial: ' + int(rec) + ' de ' + int(r.qtd) + ' pç</small>' : '') : '';
      b = facpAvisoBox(r) + '<section class="cpbox fa-pview"><h3 class="cph3">Pedido' + (String(r.aviso || '').trim() || view.facpAvEd === r.id ? '' : '<button type="button" class="lnk fpe-ed" data-facp="aved" title="Aviso que aparece sempre que alguém abrir esta OS">+ Aviso fixo</button>') + '</h3>' + pxInfo([['Canal', esc(fcCanal(r) || '—')], ['Cliente', esc(r.cli)], ['Tipo de demanda', esc(r.canal)], ['Qtd cortada', int(r.qtd) + ' pç'],
          ['Ref. Stoffa', esc(r.refStoffa)], ['Ref. cliente', esc(r.refCli)], ['Etapa no Ploomes', pl ? esc(pl.et) : 'não encontrada'], ['Lead time', pl && pl.lead ? dmy(pl.lead) : '']]) + '</section>' +
        (fpeEditando(r) ? fpeAssessoria(r) + (prodDeP(r) ? '' : fpeBarra()) : '<section class="cpbox fa-pview fa-pv3"><h3 class="cph3">Assessoria' + fpeBtn(r) + '</h3>' + pxInfo([['Assessoria', esc(r.oficina)], ['Valor pago por peça', r.mo != null ? money(r.mo) : ''], ['Status', FACP_ET[facpEtapa(r)]],
          ['Chegou na assessoria', r.saida ? dmy(r.saida) : ''], ['Data acordada', r.acordada ? dmy(r.acordada) : ''], ['Chegada no acabamento', cheg]]) + '</section>');
    } else {
    b = '<section class="cpbox"><h3 class="cph3">Pedido</h3><div class="cpform3">' + f('OS *', 'fpe_os', p.os, ' inputmode="numeric"') + f('Cliente *', 'fpe_cli', p.cli) + f('Tipo de demanda', 'fpe_canal', p.canal) +
      f('Descrição do produto *', 'fpe_desc', p.desc, '', 's2') + f('Qtd cortada *', 'fpe_qtd', p.qtd ? int(p.qtd) : '', ' inputmode="numeric" class="r num"') +
      f('Ref. Stoffa', 'fpe_refStoffa', p.refStoffa) + f('Ref. cliente', 'fpe_refCli', p.refCli) + f('Valor por peça (R$)', 'fpe_vPeca', p.vPeca != null ? num(p.vPeca) : '', ' inputmode="decimal" class="r num"') +
      '</div><p class="cphint">Valor do pedido: <b class="num">' + money(facpVP(p) || 0) + '</b>' + (p.vSemIcm ? ' · sem ICMS: ' + num(p.vSemIcm) + '/pç' : '') + '</p></section>';
    b += '<section class="cpbox"><h3 class="cph3">Assessoria</h3><div class="cpform3">' +
      '<label class="ffv"><span>Assessoria</span><input id="fpe_oficina" data-cbx="fpeOfL" data-novo="1" value="' + esc(p.oficina || '') + '" placeholder="Escolha ou escreva (ALOCAR = ainda sem assessoria)" autocomplete="off"><datalist id="fpeOfL"><option value="ALOCAR">' + ofs.map((o) => '<option value="' + esc(o) + '">').join('') + '</datalist></label>' +
      f('Mão de obra (R$/peça)', 'fpe_mo', p.mo != null ? num(p.mo) : '', ' inputmode="decimal" class="r num"') + '<div class="ffv"><span>Total mão de obra</span><b class="num" style="padding-top:8px">' + money(facpMO(p)) + '</b></div>' +
      dtf('Chegou na assessoria', 'fpe_saida', p.saida) + dtf('Data acordada', 'fpe_acordada', p.acordada) + dtf('Retornou (chegou em SP)', 'fpe_entrega', p.entrega) +
      f('Nota fiscal', 'fpe_nf', p.nf) + f('Peças com retrabalho', 'fpe_retrab', p.retrab ? int(p.retrab) : '', ' inputmode="numeric" class="r num" placeholder="0"') + '<label class="ffv"><span>Conferência</span><span class="facck"><label><input type="checkbox" id="fpe_vp"' + (p.vp ? ' checked' : '') + '> VP</label><label><input type="checkbox" id="fpe_ficha"' + (p.ficha ? ' checked' : '') + '> Ficha</label></span></label>' + dtf('Pago em', 'fpe_pagoEm', p.pagoEm) + '</div>' +
      (p.obsPlan ? '<p class="cphint">Na planilha estava: ' + esc(p.obsPlan) + (p.entregaX ? ' (“*” na entrega = já entregue, sem data anotada)' : '') + '</p>' : '') + '<p class="cphint">Pagamento previsto: ' + (facpPag(p).d ? '<b>' + dmy(facpPag(p).d) + '</b>' : '—') + ' (entrega + ' + S.prazoOf + ' dias; no fim de semana vai para segunda).</p></section>';
    }
    b += facpModalExtra(p, !novo);
    const off = facpOff(p.os);
    if (off.length && novo) b += '<div class="cpalert lil"><b>Esta OS está no Off acabamento</b><span>Semana ' + esc(off.map((w) => w.label).join(', ')) + '.</span></div>';
    const esq = novo ? '' : view.facpDel ? '<span style="font-size:13px;color:var(--danger-ink)">Excluir de vez?</span><button type="button" class="btn del" data-facp="delok">Sim, excluir</button><button type="button" class="btn" data-facp="delno">Não</button>' : (ctx.admin ? '<button type="button" class="btn del ghost" data-facp="del">' + LIXO + 'Excluir</button>' : '') + ((() => { const r = S.facp.find((x) => x.id === p.id); return r && !FACP_ALOCAR.test(r.oficina || '') ? '<button type="button" class="btn" data-facp="realoc">↺ Realocar</button>' : ''; })()) + '<button type="button" class="btn" data-facp="fichaped:' + esc(p.id) + '">Abrir ficha do produto</button>' + (FACP_ALOCAR.test(p.oficina || '') ? '' : '<button type="button" class="btn" data-fcost="' + esc(p.id) + '">Abrir ficha de costura</button>');
    return cpShell('PCP', novo ? 'Novo pedido' : 'OS ' + esc(p.os) + ' · ' + esc(p.desc), '<div class="egrid cpg2' + (novo ? '' : ' fa-tlfit') + '"><div>' + b + '</div><div class="cpdir">' + (novo ? cpObs('fpeObs') : '') + (novo ? '' : (() => { const r = S.facp.find((x) => x.id === p.id); return r && !FACP_ALOCAR.test(r.oficina || '') ? '<div class="fa-pacao"><span>Próxima etapa</span>' + facpAcao(r) + '</div>' : ''; })()) + (novo ? '' : '<div class="fa-obsq"><textarea id="fpeObs" rows="2" placeholder="Nova observação (Enter registra na linha do tempo)"></textarea><button type="button" class="btn y sm" data-facp="obsok">Registrar</button></div>') + (novo ? '' : facpTlDual(p)) + '</div></div>', esq + '<span class="grow"></span>' + (!novo && view.facpCardVolta ? '<button type="button" class="btn" data-facp="cardvolta">‹ Voltar ao follow-up</button>' : '') + '<button type="button" class="btn' + (novo ? ' y' : '') + '" data-facp="salvar">' + (novo ? 'Adicionar' : 'Fechar') + '</button>', 'xwide' + (novo ? '' : ' fa-pmod'));
  }
  // próxima etapa da produção (um botão por vez): chegada na assessoria → chegada no acabamento (partes) → conferência → concluído
  function facpAcao(p){ const pend = facpPendConf(p).length, rec = facpRecebido(p), n = facpLotes(p).length, compl = rec >= (p.qtd || 0) && rec > 0 || p.entregaX;
    if (compl && pend) return '<button type="button" class="btn fa-pbtn fa-btnok" data-facpconf="' + p.id + '">Registrar conferência pós revisão do acabamento</button>';
    // card ainda aberto no Ploomes depois da costura: mover para o faturamento daqui, mesmo sem a data do acabamento (Lucca, 17/12)
    const pl = (ctx.getS().pcpPlo || []).find((y) => p.deal && String(y.deal) === String(p.deal));
    if ((compl || (pl && +pl.etapaOrd > 17)) && pl && +pl.status === 1) return '<button type="button" class="btn fa-pbtn fa-btnok" data-facpfat="' + p.id + '">Mover para faturamento</button>';
    if (compl) return '<span class="fa-okd fa-pok">Produção concluída</span>';
    if (!p.saida && !rec) return '<button type="button" class="btn fa-pbtn fa-pnavy" data-facpchg="' + p.id + '">Registrar data de chegada na assessoria</button>';
    return '<button type="button" class="btn fa-pbtn y" data-facpret="' + p.id + '">' + (n ? 'Registrar complemento da entrega parcial (parte ' + (n + 1) + ')' : 'Registrar data de chegada no acabamento') + '</button>'; }
  // confirmação de exclusão do pedido (modal próprio)
  // mover para o faturamento (17/12): grava a data do faturamento no card; o servidor leva o card para 19. Faturados e ganha
  function facpFatModal(){ const p = view.facpEd; if (!p) { view.modal = null; return ''; }
    const b = '<p style="margin:0 0 12px">A <b>OS ' + esc(p.os) + '</b> vai para <b>19. Faturados</b> no Ploomes e o negócio é ganho. A data do acabamento não é necessária.</p>' +
      '<label class="ffv"><span>Data do faturamento *</span><input type="date" id="ffat_data" max="' + HOJE + '" value="' + esc(view.facpFatData || HOJE) + '"></label>' +
      '<p class="cphint">Não pode ser data futura: o card só vai para Faturados com o faturamento já feito.</p>';
    return cpShell('PCP', 'Mover para faturamento · OS ' + esc(p.os), b, '<button type="button" class="btn" data-facp="fatno">Cancelar</button><span class="grow"></span><button type="button" class="btn y" data-facp="fatok">Mover para faturamento</button>', ''); }
  function facpFatEnvia(){
    const p0 = view.facpEd, p = p0 && S.facp.find((x) => x.id === p0.id); if (!p) return;
    const data = String((document.getElementById('ffat_data') || {}).value || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return cpErr('Informe a data do faturamento.');
    if (data > HOJE) return cpErr('A data do faturamento não pode ser futura.');
    const deal = String(p.deal || ''); if (!deal) return cpErr('Esta OS não tem card no Ploomes.');
    act('OS ' + p.os + ': movida para faturamento.', () => { cpLog(p, 'Movida para faturamento: data do faturamento ' + dmy(data) + ' (card vai para 19. Faturados no Ploomes)'); view.facpEd = JSON.parse(JSON.stringify(p)); view.modal = 'facp'; });
    ploMudLocal[deal] = Date.now();
    toast('Levando o card para 19. Faturados no Ploomes…', true);
    ctx.api.chamar('pcp.etapasPloomes', { itens: [{ deal, datas: { fatData: data } }] }).then((r) => {
      const x = (r.itens || [])[0]; if (!x) return toast('O Ploomes não recebeu a data do faturamento.', false);
      const row = (ctx.getS().pcpPlo || []).find((y) => String(y.deal) === deal);
      if (row) { Object.keys(x.datas || {}).forEach((k) => { row[k] = x.datas[k]; }); if (x.etapa) { row.etapa = x.etapa; row.etapaOrd = x.etapaOrd; } if (x.status) row.status = x.status; }
      ploMudLocal[deal] = Date.now(); if (x.ganho) faturadoTentou[deal] = 1;
      const msgs = [x.ok ? '' : 'data: ' + x.erro, x.erroEtapa ? 'etapa: ' + x.erroEtapa : '', x.erroGanho ? 'ganho: ' + x.erroGanho : ''].filter(Boolean);
      toast(msgs.length ? 'OS ' + p.os + ' no Ploomes: ' + msgs.join(' · ') : 'OS ' + p.os + ': card em ' + (x.etapa || '19. Faturados') + (x.ganho ? ' · negócio ganho' : '') + '.', !msgs.length);
      render();
    }).catch((err) => toast('Não consegui mover o card no Ploomes: ' + ((err && err.message) || err), false));
  }
  function facpDelModal(){ const p = view.facpEd; if (!p) { view.modal = null; return ''; }
    const b = '<p style="margin:0 0 12px;font-size:15px">Excluir de vez o pedido <b>OS ' + esc(p.os) + ' · ' + esc(p.desc) + '</b>' + (p.oficina && !FACP_ALOCAR.test(p.oficina) ? ' da assessoria <b>' + esc(p.oficina) + '</b>' : '') + '?</p>' +
      '<div class="cpalert red"><b>Essa ação não pode ser desfeita</b><span>O pedido sai de Facções junto com as datas, a conferência e a linha do tempo.</span></div>';
    return cpShell('PCP', 'Excluir pedido?', b, '<button type="button" class="btn" data-facp="delno">Não, voltar</button><span class="grow"></span><button type="button" class="btn del" data-facp="delok">Sim, excluir</button>', ''); }
  function facpLer(){
    const p = view.facpEd, v = (id) => { const e = document.getElementById('fpe_' + id); return e ? (e.type === 'checkbox' ? e.checked : e.value.trim()) : undefined; };
    const nv = {};
    ['os', 'cli', 'canal', 'desc', 'refStoffa', 'refCli', 'oficina', 'saida', 'acordada', 'entrega', 'nf', 'pagoEm', 'vp', 'ficha'].forEach((k) => { const x = v(k); if (x !== undefined) nv[k] = x; });
    nv.cli = (nv.cli || '').toUpperCase(); nv.canal = (nv.canal || '').toUpperCase(); nv.desc = (nv.desc || '').toUpperCase(); nv.oficina = (nv.oficina || '').toUpperCase();
    const q = cpParseQ(v('qtd')), vp = parseVal(v('vPeca') || ''), mo = parseVal(v('mo') || '');
    nv.qtd = isNaN(q) ? 0 : q; nv.vPeca = isNaN(vp) ? null : vp; nv.mo = isNaN(mo) ? null : mo;
    const rt = cpParseQ(v('retrab')); nv.retrab = isNaN(rt) ? (p.retrab == null ? null : 0) : rt;
    return nv;
  }
  const FACP_ROT = { os: 'OS', cli: 'cliente', canal: 'tipo de demanda', desc: 'descrição', refStoffa: 'ref. Stoffa', refCli: 'ref. cliente', oficina: 'assessoria', saida: 'chegada na assessoria', acordada: 'data acordada', entrega: 'retorno (chegada em SP)', nf: 'NF', pagoEm: 'pago em', vp: 'VP', ficha: 'ficha', qtd: 'qtd', vPeca: 'valor por peça', mo: 'mão de obra por peça', retrab: 'peças com retrabalho' };
  document.addEventListener('click', (e) => {
    if (view.tela !== 'facp' && !/^facp/.test(view.modal || '')) return;
    const t = e.target;
    const fxb = t.closest('[data-facpfx]'); if (fxb) { e.stopPropagation(); view.fxVolta = view.modal && view.modal !== 'facpFx' ? view.modal : null; view.facpFxOs = fxb.dataset.facpfx; view.modal = 'facpFx'; render(); return; }
    if (t.closest('[data-fxvolta]')) { e.stopPropagation(); view.modal = view.fxVolta || null; view.fxVolta = null; render(); return; }
    const fub = t.closest('[data-facpfu]'); if (fub) { e.stopPropagation(); view.facpFUOf = fub.dataset.facpfu; view.facpFUDraft = null; view.facpFUNa = null; view.facpTlTab = 'obs'; view.modal = 'facpFU'; render(); return; }
    const cpv = t.closest('[data-facpcapv]'); if (cpv) { e.stopPropagation(); view.facpCapOf = cpv.dataset.facpcapv; view.facpCapNovo = false; view.facpCapVer = true; view.facpCapDsb = cpv.dataset.facpdsb || ''; view.modal = 'facpCap'; render(); return; }
    const cpe = t.closest('[data-facpcap]'); if (cpe) { e.stopPropagation(); view.facpCapOf = cpe.dataset.facpcap; view.facpCapNovo = false; view.facpCapVer = false; view.modal = 'facpCap'; render(); return; }
    const chg = t.closest('[data-facpchg]'); if (chg) { e.stopPropagation(); facpMvAbrir(chg.dataset.facpchg, 'chg'); return; }
    const rtb = t.closest('[data-facpret]'); if (rtb) { e.stopPropagation(); facpMvAbrir(rtb.dataset.facpret, 'aca'); return; }
    const ftb = t.closest('[data-facpfat]'); if (ftb) { e.stopPropagation(); const p = S.facp.find((x) => x.id === ftb.dataset.facpfat); if (p) { view.facpEd = JSON.parse(JSON.stringify(p)); view.facpFatData = HOJE; view.modal = 'facpFat'; render(); } return; }
    const cfb = t.closest('[data-facpconf]'); if (cfb) { e.stopPropagation(); facpMvAbrir(cfb.dataset.facpconf, 'conf'); return; }
    const nb = t.closest('[data-facpnota]'); if (nb && view.facpMv) { e.stopPropagation(); facpMvLer(); const [k, v] = nb.dataset.facpnota.split(':'); view.facpMv.av[k] = view.facpMv.av[k] === +v ? undefined : +v; render(); return; }
    const alc = t.closest('[data-facpal]'); if (alc) { e.stopPropagation(); facpAlAbrir(alc.dataset.facpal); return; }
    if (t.id === 'btnNew' && view.tela === 'facp') { e.stopPropagation(); view.facpEd = { id: null, os: '', cli: '', canal: '', desc: '', qtd: 0, oficina: 'ALOCAR', vp: false, ficha: false, log: [] }; view.facpDel = false; view.modal = 'facp'; render(); return; }
    const row = t.closest('[data-facpid]'); if (row && !t.closest('button[data-facp]')) { e.stopPropagation(); const p = S.facp.find((x) => x.id === row.dataset.facpid); view.facpCardVolta = view.modal === 'facpFU' ? 'facpFU' : null; if (p && facpSit(p)[0] === 'alocar' && view.modal !== 'facp') { facpAlAbrir(p.id); return; } view.facpEd = JSON.parse(JSON.stringify(p)); view.facpDel = false; view.modal = 'facp'; render(); return; }
    const el = t.closest('[data-facp]'); if (!el) return;
    e.stopPropagation();
    const [a, ...r] = el.dataset.facp.split(':'), arg = r.join(':'), F = facpF();
    if (a === 'vis') { F.vis = arg; if (arg === 'aloc') F.asub = 'aloc'; render(); return; }
    if (a === 'limpar') { Object.assign(F, { q: '', sit: 'aberto', of: '', cli: '' }); render(); return; }
    if (a === 'acv') { F.acv = arg; render(); return; }
    if (a === 'ofclr') { e.preventDefault(); const i = document.getElementById('fal_of'); if (i) { i.value = ''; i.dispatchEvent(new Event('change', { bubbles: true })); i.focus(); } return; }
    if (a === 'fuos') { e.preventDefault(); const ta = document.getElementById('ffu_obs'); if (!ta) return; const L = facpFUProds(view.facpFUOf), cur = ta.value;
      const tem = (os) => cur.split('\n').some((l) => l.trim().startsWith('OS ' + os + ' ') || l.trim().startsWith('OS ' + os + ':'));
      const novas = L.filter((p) => !tem(p.os)).map((p) => 'OS ' + p.os + ' - ' + String(p.desc || '').trim() + ': ');
      if (novas.length) ta.value = (cur.trim() ? cur.replace(/\s+$/, '') + '\n' : '') + novas.join('\n');
      (view.facpFUDraft || (view.facpFUDraft = {})).obs = ta.value; ta.dispatchEvent(new Event('input', { bubbles: true }));
      const ls = ta.value.split('\n'); let pos = 0; for (const l of ls) { if (/^OS .*:\s*$/.test(l)) { pos += l.length; break; } pos += l.length + 1; } pos = Math.min(pos, ta.value.length);
      ta.focus(); ta.setSelectionRange(pos, pos); return; }
    if (a === 'fichaped') { view.facpFichaVolta = 'facp'; view.facpFichaId = arg; view.modal = 'facpFicha'; fichaCarregar(arg); render(); return; }
    if (a === 'ficha') { facpAlLer(); view.facpFichaVolta = 'facpAloc'; view.facpFichaId = arg; view.modal = 'facpFicha'; fichaCarregar(arg); render(); return; }
    if (a === 'fichavolta') { view.modal = view.facpFichaVolta || 'facpAloc'; render(); return; }
    if (a === 'fichapdf') { fichaImprimir(); return; }
    if (a === 'cardvolta') { view.modal = 'facpFU'; view.facpCardVolta = null; render(); return; }
    if (a === 'acalt' || a === 'acn') { view.facpAcId = arg; view.facpAcD = {}; view.facpAcVer = a === 'acn'; view.modal = 'facpAcAlt'; render(); return; }
    if (a === 'acvolta') { view.modal = 'facpFU'; render(); return; }
    if (a === 'etatr') { view.facpEtAtrF = Object.assign({}, view.facpEtAtrF); view.facpEtAtrF[arg] = !view.facpEtAtrF[arg]; render(); return; }
    if (a === 'acok') { const p = S.facp.find((x) => x.id === view.facpAcId); if (!p) return; const g = (i) => document.getElementById(i), r = document.querySelector('input[name="fac_por"]:checked');
      const D = view.facpAcD = { nova: g('fac_nova').value, por: r ? r.value : '', obs: g('fac_obs').value.trim() };
      if (!D.nova) return cpErr('Informe a nova data acordada.'); if (D.nova === p.acordada) return cpErr('A nova data é igual à atual.'); if (!D.por) return cpErr('Escolha se a alteração foi por conta da assessoria ou da Stoffa.'); if (!D.obs) return cpErr('Escreva por que a data está sendo alterada.');
      cpConfirma('Confirmar registro', 'Posso salvar esta informação? OS ' + p.os + ': data acordada de ' + (p.acordada ? dm(p.acordada) : '—') + ' para ' + dm(D.nova) + ', por conta ' + (D.por === 'stoffa' ? 'da Stoffa' : 'da assessoria') + '.', 'Sim, registrar', () => act('OS ' + p.os + ': data acordada alterada para ' + dm(D.nova) + '.', () => {
        (p.acAlt = p.acAlt || []).push({ de: p.acordada || '', para: D.nova, por: D.por, obs: D.obs, em: agora(), quem: S.user });
        cpLog(p, 'Data acordada alterada de ' + (p.acordada ? dmy(p.acordada) : '—') + ' para ' + dmy(D.nova) + ' · por conta ' + (D.por === 'stoffa' ? 'da Stoffa' : 'da assessoria') + ' (' + p.acAlt.length + 'ª alteração)\nObs: ' + D.obs);
        p.acordada = D.nova; view.facpAcD = null; view.modal = 'facpFU'; }), 'y'); return; }
    if (a === 'realoc') { const p0 = view.facpEd && S.facp.find((x) => x.id === view.facpEd.id); view.facpRl = { tot: false, qt: '', grade: {}, obs: '' }; view.modal = 'facpRealoc'; render(); return; }
    if (a === 'realocno') { view.facpRl = null; view.modal = 'facp'; render(); return; }
    if (a === 'realocok') { const p = view.facpEd && S.facp.find((x) => x.id === view.facpEd.id); if (!p) return; facpRlLer(); const R = view.facpRl, obs = (R.obs || '').trim(), tot = +p.qtd || 0, rec = facpRecebido(p), rest = Math.max(0, tot - rec);
      if (R.tot) { if (!obs) return cpErr('Escreva por que precisa realocar.');
        cpConfirma('Confirmar realocação', 'Posso salvar esta informação? OS ' + p.os + ' sai inteira de ' + p.oficina + ' (' + int(tot) + ' peças) e volta para a Alocação.', 'Sim, realocar', () => act('OS ' + p.os + ' voltou para a Alocação.', () => {
          const de = p.oficina; cpLog(p, 'Realocação: saiu de ' + de + (p.saida ? ' (chegou na assessoria em ' + dmy(p.saida) + ')' : '') + ' e voltou para a Alocação · ' + int(tot) + ' pç\nObs: ' + obs);
          p.oficina = 'ALOCAR'; p.bg = 0; p.saida = ''; p.acordada = ''; p.mo = null; delete p.acAlt; p.realoc = (p.realoc || 0) + 1;
          view.modal = null; view.facpEd = null; view.facpRl = null; }), 'y'); return; }
      const q = cpParseQ(R.qt); if (isNaN(q) || q <= 0) return cpErr('Informe quantas peças vão ser realocadas.');
      if (q > rest) return cpErr('Só dá para realocar até ' + int(rest) + ' peças' + (rec ? ' (já chegaram ' + int(rec) + ' no acabamento)' : '') + '.');
      if (q === tot) return cpErr('Para realocar as ' + int(tot) + ' peças, marque "Realocar a produção toda".');
      const fica = tot - q, gf = {}; let sm = 0; facpGrade(p).forEach((t) => { const v = cpParseQ((R.grade || {})[t] || ''); if (v > 0) { gf[t] = v; sm += v; } });
      if (sm !== fica) return cpErr('A grade que continua com ' + p.oficina + ' precisa somar ' + int(fica) + ' peças (está somando ' + int(sm) + ').');
      if (p.grade && Object.keys(p.grade).length) { const bad = Object.keys(gf).find((t) => gf[t] > (+p.grade[t] || 0)); if (bad) return cpErr('No tamanho ' + bad + ' a assessoria tem só ' + int(+p.grade[bad] || 0) + ' peças.'); }
      if (!obs) return cpErr('Escreva por que precisa realocar.');
      const gTxt = (g) => Object.keys(g).map((t) => t + ': ' + g[t]).join(' · ');
      cpConfirma('Confirmar realocação parcial', 'Posso salvar esta informação? OS ' + p.os + ': ' + int(q) + ' peças voltam para a Alocação e ' + int(fica) + ' continuam com ' + p.oficina + ' (' + gTxt(gf) + ').', 'Sim, realocar', () => act('OS ' + p.os + ': ' + int(q) + ' pç voltaram para a Alocação.', () => {
        const de = p.oficina, nv = JSON.parse(JSON.stringify(p)), gv = {};
        if (p.grade && Object.keys(p.grade).length) Object.keys(p.grade).forEach((t) => { const r = (+p.grade[t] || 0) - (gf[t] || 0); if (r > 0) gv[t] = r; });
        nv.id = 'f' + Date.now() + Math.random().toString(36).slice(2, 6); nv.qtd = q; nv.grade = Object.keys(gv).length ? gv : null; nv.qtdCort = p.qtdCort || tot; nv.oficina = 'ALOCAR'; nv.bg = 0; nv.saida = ''; nv.acordada = ''; nv.mo = null; nv.entrega = ''; nv.entregaX = 0; nv.chegadas = []; nv.retrab = 0; delete nv.acAlt; delete nv.av; nv.realoc = (p.realoc || 0) + 1;
        p.qtdCort = p.qtdCort || tot; p.qtd = fica; p.grade = gf;
        cpLog(p, 'Realocação parcial: ' + int(q) + ' pç voltaram para a Alocação · ficam ' + int(fica) + ' com ' + de + ' (' + gTxt(gf) + ')\nObs: ' + obs);
        cpLog(nv, 'Realocação parcial: ' + int(q) + ' pç saíram de ' + de + ' e voltaram para a Alocação' + (nv.grade ? ' (' + gTxt(nv.grade) + ')' : '') + '\nObs: ' + obs);
        S.facp.push(nv); view.modal = null; view.facpEd = null; view.facpRl = null; }), 'y'); return; }
    if (a === 'rank') { view.facpRankK = arg; view.modal = 'facpRank'; render(); return; }
    if (a === 'res') { const i = arg.indexOf(':'); view.facpRes = { k: arg.slice(0, i), of: arg.slice(i + 1) }; view.modal = 'facpRes'; render(); return; }
    if (a === 'of') { view.modal = null; Object.assign(F, { vis: 'acomp', of: arg, al: null }); render(); window.scrollTo(0, 0); return; }
    if (a === 'pgof') { view.facpPgOf = arg; view.modal = 'facpPg'; render(); return; }
    if (a === 'asub') { F.asub = arg; render(); return; }
    if (a === 'hsub') { F.hsub = arg; render(); return; }
    if (a === 'cgtog') { F.cgOpen = F.cgOpen === false; render(); return; }
    if (a === 'kflimpar') { view.facpKF = {}; render(); return; }
    if (a === 'kpi') { view.facpKF = {}; view.facpKpiK = arg; view.modal = 'facpKpi'; render(); return; }
    if (a === 'fuobs') { const of = view.facpFUOf, el = document.getElementById('ffu_obs'), txt = ((el && el.value) || '').trim(); if (!txt) return cpErr('Escreva a observação antes de salvar.');
      act('Observação registrada para ' + of + '.', () => { S.facFUObs = S.facFUObs || {}; (S.facFUObs[of] = S.facFUObs[of] || []).push({ txt, em: agora(), por: S.user }); }); return; }
    if (a === 'funa') { const g = (i) => document.getElementById(i); let d = addDays(parse(HOJE), 1); while (d.getDay() === 0 || d.getDay() === 6) d = addDays(d, 1);
      view.facpFUNa = { canal: g('ffu_canal').value, obs: (g('ffu_obs').value || '').trim(), prox: iso(d) }; view.modal = 'facpFUNa'; render(); return; }
    if (a === 'funano') { view.facpFUDraft = view.facpFUNa; view.facpFUNa = null; view.modal = 'facpFU'; render(); return; }
    if (a === 'funaok') { const of = view.facpFUOf, N = view.facpFUNa || {}, canal = N.canal || 'WhatsApp', obs = N.obs || '', prox = N.prox; view.facpFUNa = null; view.facpFUDraft = null;
      act(of + ' não atendeu. Próximo follow-up em ' + dm(prox) + '.', () => { S.facFU = S.facFU || {}; (S.facFU[of] = S.facFU[of] || []).push({ data: HOJE, prox, por: S.user, canal, obs, naoAtendeu: 1, em: agora() });
        facpFUProds(of).forEach((p) => cpLog(p, 'Follow-up: assessoria não atendeu (' + canal + ', ' + dmy(HOJE) + ')' + (obs ? '. ' + obs : '') + '. Nova tentativa em ' + dmy(prox) + '.')); view.modal = null; }); return; }
    if (a === 'fuok') { const of = view.facpFUOf, g = (i) => document.getElementById(i), d = g('ffu_data').value, obs = (g('ffu_obs').value || (view.facpFUDraft && view.facpFUDraft.obs) || '').trim(), obsReal = obs.split('\n').map((l) => l.replace(/^\s*OS\s+\S+(\s+-\s+[^:]*)?:\s*/i, '').trim()).join(''), canal = g('ffu_canal').value, prox = g('ffu_prox').value;
      if (!d) return cpErr('Preencha a data do follow-up.'); if (d > HOJE) return cpErr('A data não pode ser no futuro.'); if (!obsReal) return cpErr(obs ? 'Escreva o que a assessoria respondeu em pelo menos uma OS.' : 'Escreva o que a assessoria respondeu.'); if (!prox) return cpErr('Informe a data do próximo follow-up.'); if (prox <= d) return cpErr('O próximo follow-up precisa ser depois da data deste.');
      act('Follow-up com ' + of + ' registrado.', () => { view.facpFUDraft = null; S.facFU = S.facFU || {}; (S.facFU[of] = S.facFU[of] || []).push({ data: d, prox, por: S.user, canal, obs, em: agora() });
        facpFUProds(of).forEach((p) => cpLog(p, 'Follow-up com a assessoria (' + canal + ', ' + dmy(d) + '): ' + obs + ' Próximo: ' + dmy(prox) + '.')); view.modal = null; }); return; }
    if (a === 'ofnova') { view.facpCapOf = ''; view.facpCapNovo = true; view.modal = 'facpCap'; render(); setTimeout(() => { const n = document.getElementById('fcap_nome'); if (n) n.focus(); }, 0); return; }
    if (a === 'capok') { const g = (i) => document.getElementById(i), novo = !!view.facpCapNovo, of = novo ? String(g('fcap_nome').value || '').trim().toUpperCase().replace(/\s+/g, ' ') : view.facpCapOf, maqQ = {};
      if (novo && !of) return cpErr('Informe o nome da assessoria.'); if (novo && facpOfs().some((o) => cpNorm(o) === cpNorm(of))) return cpErr('Já existe uma assessoria com esse nome.');
      for (const el of document.querySelectorAll('[data-fcapmaq]:checked')) { const m = el.dataset.fcapmaq, q = cpParseQ(el.closest('.fa-maq').querySelector('.fa-maqq').value); if (isNaN(q) || q <= 0) return cpErr('Informe a quantidade de ' + m + '.'); maqQ[m] = Math.round(q); }
      const maq = Object.values(maqQ).reduce((a, b) => a + b, 0), cap = cpParseQ(g('fcap_cap').value);
      if (String(g('fcap_cap').value).trim() && (isNaN(cap) || cap <= 0)) return cpErr('Capacidade inválida. Use só números, ex.: 800.');
      const pref = [...document.querySelectorAll('[data-fcappref]:checked')].map((x) => x.dataset.fcappref);
      act(novo ? 'Assessoria ' + of + ' cadastrada.' : 'Capacidade de ' + of + ' salva.', () => { S.facCap = S.facCap || {}; S.facCap[of] = Object.assign({ maq: maq || null, maqQ, maqs: facpMaqTxt({ maqQ }), cap: isNaN(cap) ? null : cap, pref }, novo || (S.facCap[of] || {}).novo ? { novo: 1 } : {}); view.modal = null; view.facpCapNovo = false; }); return; }
    if (a === 'alet') { const A = facpAlF(); A.st = A.st.length === 1 && A.st[0] === arg ? [] : [arg]; render(); return; }
    if (a === 'mvok') { facpMvLer(); const M = view.facpMv, p = S.facp.find((x) => x.id === M.id); if (!p) return;
      const confAct = (msg, fn) => cpConfirma('Confirmar registro', 'Posso salvar esta informação? ' + msg, 'Sim, registrar', () => act(msg, fn), M.tipo === 'chg' ? 'fa-pnavy' : M.tipo === 'aca' ? 'y' : 'fa-btnok');
      if (!M.data) return cpErr('Preencha a data.'); if (M.data > HOJE) return cpErr('A data não pode ser no futuro.');
      if (M.tipo === 'chg' && !p.acordada && !M.acord) return cpErr('Informe a data acordada com a assessoria. Sem ela não dá para registrar a chegada.');
      if (M.tipo === 'chg') { confAct('OS ' + p.os + ': chegou na assessoria ' + p.oficina + ' em ' + dm(M.data) + '.', () => { p.saida = M.data; if (!p.acordada && M.acord) p.acordada = M.acord; cpLog(p, 'Chegou na assessoria ' + p.oficina + ' em ' + dmy(M.data) + (M.acord ? ' · data acordada ' + dmy(p.acordada) : '')); facpObsJunta(p, M.obs); facpMvFim(p); }); return; }
      if (M.tipo === 'aca') { if (p.saida && M.data < p.saida) return cpErr('A chegada no acabamento não pode ser antes da chegada na assessoria (' + dmy(p.saida) + ').');
        const rest = Math.max(0, (p.qtd || 0) - facpRecebido(p)), qt = cpParseQ(M.qt == null ? '' : M.qt);
        if (isNaN(qt) || qt <= 0) return cpErr('Informe quantas peças chegaram.');
        // quantidade diferente do que falta chegar: alerta de entrega parcial (confirma ou corrige)
        const jaCh = facpRecebido(p), base = 'Você informou ' + int(qt) + ' peças, mas a produção é de ' + int(p.qtd) + ' peças' + (jaCh ? ' e já chegaram ' + int(jaCh) : '') + '. ';
        const parcAct = (msg, fn) => cpConfirma('Entrega parcial?', base + 'Então, faltam ' + int(rest - qt) + ' peças para completar a produção. Você quer seguir mesmo assim ou corrigir a quantidade?', 'Seguir mesmo assim', () => act(msg, fn), 'y', 'Corrigir quantidade', '!');
        // chegou mais do que faltava: avisa e deixa seguir mesmo assim ou corrigir
        const maisAct = (msg, fn) => cpConfirma('Quantidade acima da produção', base + 'Então, ' + (qt - rest === 1 ? 'fica 1 peça' : 'ficam ' + int(qt - rest) + ' peças') + ' a mais que a produção. Você quer seguir mesmo assim ou corrigir a quantidade?', 'Seguir mesmo assim', () => act(msg, fn), 'y', 'Corrigir quantidade', '!');
        (qt < rest ? parcAct : qt > rest ? maisAct : confAct)('OS ' + p.os + ': chegaram ' + int(qt) + ' pç no acabamento' + (qt < rest ? ' (parcial)' : '') + '.', () => { if (!Array.isArray(p.chegadas)) p.chegadas = facpLotes(p).map((l) => Object.assign({}, l)); p.chegadas.push({ data: M.data, qtd: qt });
          if (facpRecebido(p) >= (p.qtd || 0)) { p.entrega = M.data; p.entregaX = false; }
          cpLog(p, 'Chegaram no acabamento (SP) ' + int(qt) + ' de ' + int(p.qtd) + ' peças em ' + dmy(M.data) + (facpRecebido(p) < (p.qtd || 0) ? ' · chegada parcial, faltam ' + int((p.qtd || 0) - facpRecebido(p)) : ' · produção completa') + (qt > rest ? ' · ' + int(qt - rest) + ' pç a mais que o esperado' : ''));
          facpObsJunta(p, M.obs); facpMvFim(p); }); return; }
      const pendL = facpPendConf(p); if (!pendL.length) return cpErr('Não há peças para conferir.'); const lote = { qtd: pendL.reduce((a2, l) => a2 + (+l.qtd || 0), 0) };
      const rt = String(M.rt || '').trim() ? cpParseQ(M.rt) : 0; if (isNaN(rt) || rt < 0) return cpErr('Peças com retrabalho inválidas. Use só números.'); if (rt > lote.qtd) return cpErr('As peças com retrabalho não podem passar de ' + int(lote.qtd) + '.');
      const av = {}, NP = facpProdNotas(p, rt); FACP_AV.forEach(([k]) => { if (NP[k] != null) av[k] = NP[k]; });
      confAct('OS ' + p.os + ': conferência registrada' + (rt ? ' · ' + int(rt) + ' pç com retrabalho' : '') + '.', () => { pendL.forEach((l, i) => { l.conf = { data: HOJE, rt: i === pendL.length - 1 ? rt : 0, por: S.user }; });
        p.retrab = facpLotes(p).reduce((a2, l) => a2 + (l.conf ? +l.conf.rt || 0 : 0), 0); if (Object.keys(av).length) p.av = Object.assign({}, p.av, av);

        cpLog(p, 'Conferência pós revisão do acabamento: ' + int(lote.qtd) + ' pç · ' + (rt ? int(rt) + ' com retrabalho (' + facpPctTxt(rt, +lote.qtd) + ')' : 'sem retrabalho') + (Object.keys(av).length ? ' · notas: ' + FACP_NOTAS().filter(([k]) => av[k]).map(([k, n]) => n + ' ' + av[k]).join(', ') : ''));
        facpObsJunta(p, M.obs); facpMvFim(p); }); return; }
    if (a === 'allimpar') { F.al = null; render(); return; }
    if (a === 'acpg') { F.acPg = +arg || 1; render(); return; }
    if (a === 'alclr') { const A = facpAlF(); A[arg] = []; render(); return; }
    if (a === 'ofg') { view.modal = null; Object.assign(F, { of: arg, vis: 'acomp', acv: 'gantt', sit: 'aberto' }); render(); window.scrollTo(0, 0); return; }
    if (a === 'hist') { view.facpRes = { k: 'hist', of: arg }; view.modal = 'facpRes'; render(); return; }
    if (a === 'histgo') { view.modal = null; Object.assign(F, { vis: 'hist', hOf: arg, of: arg }); render(); window.scrollTo(0, 0); return; }
    if (a === 'hof') { F.hOf = arg; render(); return; }
    if (a === 'atrm') { view.facpAtrOf = arg; view.modal = 'facpAtr'; render(); return; }
    if (a === 'hord') { if ((F.hOrd || 'n') === arg) F.hDir = (F.hDir || 'desc') === 'desc' ? 'asc' : 'desc'; else { F.hOrd = arg; F.hDir = arg === 'of' ? 'asc' : 'desc'; } render(); return; }
    if (a === 'av') { const [k, v] = arg.split(':'), of = F.hOf, nm = (FACP_AV.find((x) => x[0] === k) || [])[1];
      act('Nota de ' + (nm || '').toLowerCase() + ' de ' + of + ': ' + v + '.', () => { S.facAval = S.facAval || {}; const o = S.facAval[of] = S.facAval[of] || {}; o[k] = +v; if (o.teste) delete o.teste[k]; }); return; }
    if (a === 'algi') { facpAlLer(); view.facpAl.gi = arg === '1'; render(); return; }
    if (a === 'alof') { facpAlLer(); const A = view.facpAl; A.of = arg; render(); return; }
    if (a === 'aledit') { const p = S.facp.find((x) => x.id === view.facpAl.id); view.facpEd = JSON.parse(JSON.stringify(p)); view.facpDel = false; view.facpAl = null; view.modal = 'facp'; render(); return; }
    if (a === 'alsalvar') { facpAlLer(); const A = view.facpAl, alvo = S.facp.find((x) => x.id === A.id), mo = parseVal(A.mo || ''), bg = !!A.bg, dest = bg ? 'BRAGANÇA' : A.of, tot = alvo.qtd || 0, qt = cpParseQ(A.qt == null ? String(tot) : A.qt);
      if (isNaN(qt) || qt <= 0) return cpErr('Informe a quantidade a alocar.'); if (qt > tot) return cpErr('A quantidade a alocar não pode passar de ' + int(tot) + ' peças.');
      const inteira = qt < tot && !!A.gi && !facpDividida(alvo), parcial = qt < tot && !inteira, gr = {}; if (parcial || facpDividida(alvo)) { let sm = 0; facpGrade(alvo).forEach((t) => { const v = cpParseQ((A.grade || {})[t] || ''); if (v > 0) { gr[t] = v; sm += v; } }); if (!sm) return cpErr('Preencha a grade que vai para a assessoria' + (facpDividida(alvo) && !parcial ? ': parte desta OS já foi alocada para outra assessoria, então a grade é obrigatória.' : '.')); if (sm !== qt) return cpErr('A grade precisa somar ' + int(qt) + ' peças (está somando ' + int(sm) + ').'); }
      if (!bg && (!A.of || FACP_ALOCAR.test(A.of))) return cpErr('Escolha a assessoria (pode clicar numa das sugestões) ou escolha BRAGANÇA na lista.');
      if (!A.acordada) return cpErr('Preencha a data acordada.'); if (alIniErro(A)) return cpErr(alIniErro(A));
      if (!bg && String(A.mo || '').trim() && isNaN(mo)) return cpErr('Mão de obra inválida. Use só números, ex.: 32,50.');
      const gTxt = Object.keys(gr).map((t) => t + ': ' + gr[t]).join(' · ');
      act('OS ' + alvo.os + ((A.junto || []).length ? ' + ' + A.junto.length + (A.junto.length === 1 ? ' OS junto' : ' OS juntas') : '') + ': ' + int(qt) + ' pç alocadas para ' + dest + (parcial ? ' (restam ' + int(tot - qt) + ' para alocar)' : inteira ? ' (grade inteira)' : '') + '.', () => {
        const alvoN = parcial ? JSON.parse(JSON.stringify(alvo)) : alvo;
        if (parcial) { alvoN.id = 'f' + Date.now() + Math.random().toString(36).slice(2, 6); alvoN.qtd = qt; alvoN.grade = gr; alvoN.qtdCort = alvo.qtdCort || tot; alvo.qtdCort = alvo.qtdCort || tot; alvo.qtd = tot - qt; S.facp.push(alvoN);
          cpLog(alvo, 'Alocação parcial: ' + int(qt) + ' pç para ' + dest + ' (' + gTxt + ') · restam ' + int(tot - qt) + ' para alocar'); }
        if (inteira) { cpLog(alvo, 'Grade inteira: ' + int(qt) + ' pç (corte real ' + int(tot) + ')'); alvo.qtd = qt; }
        alvoN.oficina = dest; alvoN.bg = bg ? 1 : 0; if (!bg && !isNaN(mo)) alvoN.mo = mo; alvoN.acordada = A.acordada; alIniAplica(alvoN, A);
        cpLog(alvoN, 'Alocado para ' + dest + (bg ? ' (PCP BG)' : '') + ' · ' + int(qt) + ' pç' + (gTxt ? ' (' + gTxt + ')' : '') + ' · acordada ' + dmy(A.acordada) + (bg || isNaN(mo) ? '' : ' · mão de obra ' + num(mo) + '/pç'));
        alJuntoAplica(A, dest, bg, mo, alvoN);
        view.modal = null; view.facpAl = null; }); return; }
    if (a === 'del') { view.facpDel = false; view.modal = 'facpDel'; render(); return; }
    if (a === 'fatno') { view.modal = 'facp'; render(); return; }
    if (a === 'fatok') { facpFatEnvia(); return; }
    if (a === 'delno') { view.facpDel = false; view.modal = view.facpEd ? 'facp' : null; render(); return; }
    if ((a === 'del' || a === 'delok') && !ctx.admin) return; // excluir OS: só administrador (QA 15/12)
    if (a === 'delok') { const p = view.facpEd; act('Pedido OS ' + p.os + ' (' + p.desc + ') excluído do PCP.', () => { S.facp = S.facp.filter((x) => x.id !== p.id); view.modal = null; }); return; }
    if (a === 'aved' || a === 'avcanc') { view.facpAvEd = a === 'aved' && view.facpEd ? view.facpEd.id : null; render(); if (a === 'aved') setTimeout(() => { const x = document.getElementById('fpeAviso'); if (x) x.focus(); }, 0); return; }
    if (a === 'avok' || a === 'avtira') { const p = view.facpEd, alvo = p && S.facp.find((x) => x.id === p.id); if (!alvo) return;
      const tx = a === 'avtira' ? '' : String((document.getElementById('fpeAviso') || {}).value || '').trim();
      if (a === 'avok' && !tx) return cpErr('Escreva o aviso antes de salvar (ou use Tirar aviso).');
      act(tx ? 'Aviso fixo salvo na OS ' + alvo.os + '.' : 'Aviso fixo retirado da OS ' + alvo.os + '.', () => { alvo.aviso = tx; alvo.avisoPor = S.user; alvo.avisoEm = agora();
        cpLog(alvo, tx ? 'Aviso fixo da OS: ' + tx : 'Aviso fixo retirado'); view.facpAvEd = null; view.facpEd = JSON.parse(JSON.stringify(alvo)); }); return; }
    if (a === 'obsok') { const p = view.facpEd, alvo = p && S.facp.find((x) => x.id === p.id), el = document.getElementById('fpeObs'), obs = ((el && el.value) || '').trim();
      if (!alvo) return; if (!obs) return cpErr('Escreva a observação antes de salvar.');
      act('Observação registrada na OS ' + alvo.os + '.', () => { view.facpTlTab = 'obs'; cpLog(alvo, 'Obs: ' + obs); view.facpEd = JSON.parse(JSON.stringify(alvo)); }); return; }
    if (a === 'salvar') {
      const p = view.facpEd, obs = (document.getElementById('fpeObs').value || '').trim();
      if (p.id) { const alvo = S.facp.find((x) => x.id === p.id); if (!obs) { view.modal = null; render(); return; } act('OS ' + alvo.os + ': observação registrada.', () => { cpLog(alvo, 'Obs: ' + obs); view.modal = null; }); return; }
      const nv = facpLer();
      if (!nv.os || !nv.cli || !nv.desc || !(nv.qtd > 0)) return cpErr('Preencha OS, cliente, descrição e quantidade.');
      if (nv.pagoEm && nv.pagoEm > HOJE) return cpErr('“Pago em” não pode ser no futuro.');
      if (nv.entrega && nv.entrega > HOJE) return cpErr('A data de entrega não pode ser no futuro.');
      if (nv.entrega) nv.entregaX = false;
      if (nv.retrab > nv.qtd) return cpErr('As peças com retrabalho não podem passar da quantidade do pedido.');
      if (!p.id) { act('Pedido OS ' + nv.os + ' adicionado em Facções.', () => { const n = Object.assign({ id: 'fp' + Date.now(), vSemIcm: null, vPedido: null, obsPlan: '', log: [] }, nv); cpLog(n, 'Pedido criado' + (n.oficina && !FACP_ALOCAR.test(n.oficina) ? ' · assessoria ' + n.oficina : '')); if (obs) cpLog(n, 'Obs: ' + obs); S.facp.push(n); view.modal = null; }); return; }
      const alvo = S.facp.find((x) => x.id === p.id), mud = [];
      Object.keys(nv).forEach((k) => { const de = alvo[k] == null ? '' : alvo[k], para = nv[k] == null ? '' : nv[k]; if (String(de) !== String(para)) mud.push([k, de, para]); });
      if (!mud.length && !obs) { view.modal = null; render(); return; }
      act('OS ' + alvo.os + ': ' + (mud.length ? mud.map((m) => FACP_ROT[m[0]]).join(', ') + ' alterado' + (mud.length > 1 ? 's' : '') : 'observação') + '.', () => {
        mud.forEach(([k, de, para]) => { if ((k === 'qtd' || k === 'vPeca') && alvo.vPedido != null) alvo.vPedido = null; alvo[k] = nv[k];
          const fmt = (x) => x === true ? 'sim' : x === false ? 'não' : /^\d{4}-\d{2}-\d{2}$/.test(String(x)) ? dmy(x) : (x === '' ? 'vazio' : String(x));
          cpLog(alvo, FACP_ROT[k].replace(/^./, (c) => c.toUpperCase()) + ': ' + fmt(de) + ' → ' + fmt(para)); });
        if (obs) cpLog(alvo, 'Obs: ' + obs);
        view.modal = null;
      });
    }
  }, true);
  document.addEventListener('input', (e) => { if (e.target.id === 'facpQ') { facpF().q = e.target.value; cpRerender('facpQ'); } });
  document.addEventListener('change', (e) => { const t = e.target, F = view.facpF; if (!F) return;
    const alk = { alSt: 'st', alOf: 'of', alOs: 'os', alTipo: 'tipo', alCli: 'cli' }[t.id]; if (alk) { (F.al = F.al || {})[alk] = t.value; render(); return; }
    if (t.id === 'facpSit') { F.sit = t.value; render(); } else if (t.id === 'facpOf') { F.of = t.value; render(); } else if (t.id === 'facpCli') { F.cli = t.value; render(); } });


  // =====================================================================
  // Produção: dados (abas PcpPedidos e PcpFollowups, Configs pcpCap e pcpAval) e o funil Produção do Ploomes
  // =====================================================================
  // follow-ups e observações: linhas da aba -> S.facFU / S.facFUObs (por assessoria), como o protótipo usa
  function prepara(){
    const s = ctx.getS(); if (!s.pcp) return;
    if (!Array.isArray(s.facp)) s.facp = [];
    s.facFU = {}; s.facFUObs = {};
    (s.pcpFU || []).forEach((r) => { const m = r.tipo === 'obs' ? s.facFUObs : s.facFU; (m[r.of] = m[r.of] || []).push(r); });
    Object.values(s.facFU).forEach((L) => L.sort((a, b) => String(a.data || '').localeCompare(String(b.data || '')) || String(a.em || '').localeCompare(String(b.em || ''))));
    Object.values(s.facFUObs).forEach((L) => L.sort((a, b) => String(a.em || '').localeCompare(String(b.em || ''))));
    if (!s.facCap || typeof s.facCap !== 'object') s.facCap = {};
    if (!s.facAval || typeof s.facAval !== 'object') s.facAval = {};
    domAnt = fDom(); comentFoto();
    // fichas técnicas e capacidade da antiga aba Carga vinham do PCP antigo (não estão em produção)
    if (!s.px) s.px = { cap: {}, fichas: [], prod: [] };
  }
  // antes de gravar: S.facFU / S.facFUObs -> linhas da aba (cada registro ganha id, assessoria e tipo)
  function antesDeSalvar(){
    const s = ctx.getS(); if (!s.pcp) return;
    const rows = [];
    [['fu', s.facFU || {}], ['obs', s.facFUObs || {}]].forEach(([tipo, m]) => Object.keys(m).forEach((of) => (m[of] || []).forEach((x) => {
      if (!x || typeof x !== 'object') return;
      if (!x.id) x.id = tipo + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      x.of = of; x.tipo = tipo; if (!x.data) x.data = String(x.em || '').slice(0, 10) || HOJE;
      rows.push(x);
    })));
    s.pcpFU = rows;
    ofPloomesEnvia();
    chegadaJuntas();
    costuraEnvia();
    acabamentoEnvia();
    comentEnvia();
  }
  // Cards do funil Produção -> pedidos. Card novo vira pedido (a alocar, se no Ploomes está ALOCAR); o que já existe no
  // sistema não muda de assessoria nem de data acordada pelo Ploomes. Card que chegou em Acabamento/Faturados com o
  // pedido ainda aberto vira "voltou da assessoria".
  const PLO_RET = 18;
  function ploSincroniza(){
    const s = ctx.getS(); if (!s.pcp || !Array.isArray(s.pcpPlo)) return 0;
    ensureFacp(); let n = 0;
    s.pcpPlo.forEach((d) => {
      if (!d || !d.deal || !d.os || +d.etapaOrd < 14) return;   // fim do funil PCP (Fila Encaixe…Fila de corte): só aparece em Produção
      const of = String(d.oficina || '').trim().toUpperCase(), alocar = !of || FACP_ALOCAR.test(of), bg = /^BRAGAN/.test(cpNorm(of));
      const its = s.facp.filter((p) => String(p.deal || '') === String(d.deal));
      // card que já passou da costura (Acabamento/Faturados) sem assessoria no Ploomes não tem o que alocar
      if (alocar && +d.etapaOrd >= PLO_RET) {
        // já faturado sem assessoria em lugar nenhum: sai da Alocação (o pedido fica, com o registro) — 10/12
        if (+d.etapaOrd >= 19) its.forEach((p) => { if (FACP_ALOCAR.test(p.oficina || '') && !p.fora) { p.fora = 'faturado'; cpLog(p, 'Ploomes: card em ' + (d.etapa || '19. Faturados') + ' sem assessoria; saiu da Alocação'); n++; } });
        const k = its.findIndex((p) => p.id === 'pl' + d.deal && FACP_ALOCAR.test(p.oficina || '') && (p.log || []).length === 1 && /^Veio do Ploomes/.test(p.log[0].txt || ''));
        if (k >= 0 && its.length === 1) { s.facp.splice(s.facp.indexOf(its[k]), 1); n++; }
        return;
      }
      if (!its.length) {
        const p = { id: 'pl' + d.deal, deal: String(d.deal), os: String(d.os), cli: d.cli || '', canal: '', refStoffa: d.ref || '', refCli: '', desc: d.desc || '', qtd: +d.qtd || 0,
          vPeca: null, vSemIcm: null, vPedido: d.valor == null || d.valor === '' ? null : +d.valor, saida: alocar ? '' : (d.inicio || ''), acordada: alocar ? '' : (d.acordada || ''),
          entrega: '', oficina: alocar ? 'ALOCAR' : bg ? 'BRAGANÇA' : of, bg: bg ? 1 : 0, mo: null, vp: false, ficha: false, nf: '', pagoEm: '', obsPlan: '', log: [] };
        if (!alocar && +d.etapaOrd >= PLO_RET) p.entregaX = true;
        cpLog(p, 'Veio do Ploomes (' + (d.etapa || 'funil Produção') + ')' + (alocar ? ': a alocar' : ': assessoria ' + p.oficina + (p.acordada ? ', acordada ' + dmy(p.acordada) : '')));
        s.facp.push(p); n++; return;
      }
      // OS inteira ainda a alocar no sistema, mas já alocada direto no Ploomes: o sistema segue o Ploomes (pedido do Lucca, 10/12)
      if (!alocar && its.every((p) => FACP_ALOCAR.test(p.oficina || ''))) {
        its.forEach((p) => { p.oficina = bg ? 'BRAGANÇA' : of; p.bg = bg ? 1 : 0; if (p.fora) delete p.fora;
          if (!p.saida) p.saida = d.inicio || ''; if (!p.acordada) p.acordada = d.acordada || ''; if (+d.etapaOrd >= PLO_RET) p.entregaX = true;
          cpLog(p, 'Ploomes: alocado direto no Ploomes para ' + p.oficina + (p.acordada ? ', acordada ' + dmy(p.acordada) : '')); n++; });
        return;
      }
      // o sistema bate com o Ploomes (pedido do Lucca, 10/12): "Será produzido por" e data combinada mudados no Ploomes
      // mudam o pedido aberto. Card que o próprio sistema acabou de mudar e ainda não foi relido fica de fora.
      if (+d.etapaOrd < PLO_RET && !ploSegura(d)) n += ploSegue(d, its, alocar ? '' : (bg ? 'BRAGANÇA' : of), bg);
      // card que já voltou da assessoria (Acabamento/Faturados): o sistema também segue a assessoria do Ploomes
      // (pedido do Lucca, 15/12: OS 6962 e 1961702 corrigidas no Ploomes depois de voltar). Pedido já pago não muda.
      else if (+d.etapaOrd >= PLO_RET && !alocar && !ploSegura(d)) n += ploSegueRet(d, its, bg ? 'BRAGANÇA' : of, bg);
      // pedido inteiro ainda a alocar: acompanha o corte do Ploomes
      if (its.length === 1 && FACP_ALOCAR.test(its[0].oficina || '') && +d.qtd > 0 && +its[0].qtd !== +d.qtd && !its[0].qtdCort) {
        cpLog(its[0], 'Ploomes: corte real ' + int(its[0].qtd) + ' → ' + int(+d.qtd) + ' peças'); its[0].qtd = +d.qtd; n++;
      }
      if (+d.etapaOrd >= PLO_RET) its.forEach((p) => {
        if (FACP_ALOCAR.test(p.oficina || '') || p.entrega || p.entregaX || (Array.isArray(p.chegadas) && p.chegadas.length)) return; // chegada parcial registrada: segue pelo sistema
        p.entregaX = true; cpLog(p, 'Ploomes: card em ' + (d.etapa || 'Acabamento') + ' (voltou da assessoria)'); n++;
      });
    });
    return n;
  }
  // mudanças de alocação feitas aqui e ainda não confirmadas por uma leitura do Ploomes (card -> quando mudou)
  const ploMudLocal = {};
  function ploSegura(d){ const m = ploMudLocal[String(d.deal)]; if (!m) return false;
    const sy = ctx.getS().pcpPloSync, em = sy && sy.em ? new Date(sy.em + ':00-03:00').getTime() : 0;
    if (em && em > m + 60000) { delete ploMudLocal[String(d.deal)]; return false; } return true; }
  function ploSegueRet(d, its, alvo, bg){
    const aloc = its.filter((p) => !p.fora && !FACP_ALOCAR.test(p.oficina || '')); if (!aloc.length || !alvo) return 0;
    const nome = (p) => cpNorm(p.bg ? 'BRAGANÇA' : p.oficina || ''), k = cpNorm(alvo);
    if (aloc.some((p) => nome(p) === k)) return 0;
    const soma = {}; aloc.forEach((p) => { soma[nome(p)] = (soma[nome(p)] || 0) + (+p.qtd || 0); });
    const princ = Object.keys(soma).sort((x, y) => soma[y] - soma[x])[0]; let n = 0;
    aloc.filter((p) => nome(p) === princ && !p.pagoEm).forEach((p) => {
      cpLog(p, 'Ploomes: "Será produzido por" mudou de ' + (p.bg ? 'BRAGANÇA' : p.oficina) + ' para ' + alvo + ' (card em ' + (d.etapa || 'Acabamento/Faturados') + ')'); p.oficina = alvo; p.bg = bg ? 1 : 0; n++; });
    return n;
  }
  function ploSegue(d, its, alvo, bg){
    const abertos = its.filter((p) => !p.entrega && !p.entregaX && !p.fora), aloc = abertos.filter((p) => !FACP_ALOCAR.test(p.oficina || ''));
    if (!aloc.length) return 0; // nada alocado no sistema: o bloco de cima já trata
    const nome = (p) => cpNorm(p.bg ? 'BRAGANÇA' : p.oficina || '');
    // parte principal no sistema = assessoria com mais peças (a mesma que vai para o Ploomes)
    const soma = {}; aloc.forEach((p) => { const k = nome(p); soma[k] = (soma[k] || 0) + (+p.qtd || 0); });
    const princ = Object.keys(soma).sort((x, y) => soma[y] - soma[x])[0];
    let n = 0;
    if (!alvo) { // voltou para ALOCAR no Ploomes: o que estava alocado volta para a Alocação
      aloc.forEach((p) => { cpLog(p, 'Ploomes: "Será produzido por" voltou para ALOCAR (estava ' + (p.bg ? 'BRAGANÇA' : p.oficina) + ')'); p.oficina = 'ALOCAR'; p.bg = 0; n++; });
      return n;
    }
    const k = cpNorm(alvo);
    if (!(k in soma)) aloc.filter((p) => nome(p) === princ).forEach((p) => { // trocou a assessoria no Ploomes
      cpLog(p, 'Ploomes: "Será produzido por" mudou de ' + (p.bg ? 'BRAGANÇA' : p.oficina) + ' para ' + alvo); p.oficina = alvo; p.bg = bg ? 1 : 0; n++; });
    const ac = String(d.acordada || '').slice(0, 10);
    if (ac) aloc.filter((p) => nome(p) === k && p.acordada !== ac).forEach((p) => {
      cpLog(p, 'Ploomes: data combinada ' + (p.acordada ? dmy(p.acordada) : 'sem data') + ' → ' + dmy(ac)); p.acordada = ac; n++; });
    return n;
  }
  let ploLendo = false;
  // primeira leitura do Ploomes depois de abrir: as telas do PCP esperam por ela (pedido do Lucca, 16/12)
  let ploPrimeiraFim = null, ploPronto = null;
  function ploPrimeiraOk(){ if (ploPrimeiraFim) { const f = ploPrimeiraFim; ploPrimeiraFim = null; f(); } }
  function ploAtualizar(forcar, quieto){
    const s = ctx.getS(); if (!s.pcp || ploLendo) return;
    ploLendo = true; if (forcar && !quieto) render();
    ctx.api.chamar('pcp.ploomes', { forcar: !!forcar }).then((r) => {
      const s2 = ctx.getS(); s2.pcpPlo = r.plo || []; s2.pcpPloSync = r.sync || null; if (Array.isArray(r.tipos) && r.tipos.length) s2.pcpTipos = r.tipos; if (r.falta && typeof r.falta === 'object') s2.pcpEtFalta = r.falta; ploLendo = false;
      const n = ploSincroniza();
      if (n) domAnt = fDom(); // o que veio do Ploomes não volta para o card
      if (n) ctx.salvarCom('PCP: ' + n + (n === 1 ? ' pedido atualizado' : ' pedidos atualizados') + ' pelo Ploomes');
      costuraEnvia(); // OS que já chegou na assessoria e o card ainda está antes de Costura
      acabamentoEnvia(); // OS que já chegou no acabamento e o card ainda está antes de Acabamento
      faturadoEnvia(); // fim do acabamento / faturamento marcado e o card ainda aberto
      ploPrimeiraOk();
      if (forcar && !quieto) toast(n ? 'Ploomes lido: ' + n + (n === 1 ? ' pedido novo ou atualizado.' : ' pedidos novos ou atualizados.') : 'Ploomes lido: nada mudou.', false);
      if (view.tela === 'facp') render();
    }).catch((err) => { ploLendo = false; ploPrimeiraOk(); if ((forcar && !quieto) || view.tela === 'facp') toast('Não consegui ler o Ploomes: ' + (err && err.message || err), false); if (forcar && !quieto) render(); });
  }
  // sem botão: o funil Produção é lido sozinho de hora em hora (ao abrir e enquanto o sistema estiver aberto)
  function facpPloBtn(){ return ''; }
  const PLO_HORA = 60 * 60000;
  function ploVelho(){ const u = ctx.getS().pcpPloSync; if (!u || !u.em) return true; const t = new Date(u.em + ':00-03:00').getTime(); return !isFinite(t) || Date.now() - t >= PLO_HORA; }
  setInterval(() => { try { const s = ctx.getS(); if (s && s.pcp && ploVelho()) ploAtualizar(false); } catch (e) {} }, 5 * 60000);
  // leitura nova quando a aba PcpPloomes ainda não tem a grade do corte real (coluna nova de 04/12): uma vez por sessão
  let gradeForcada = false;
  setTimeout(function chk(){ try { const s = ctx.getS(); if (!s || !s.pcp) return setTimeout(chk, 3000); if (!gradeForcada && (s.pcpPlo || []).length && !(s.pcpPlo || []).some((d) => d.grade)) { gradeForcada = true; ploAtualizar(true); } } catch (e) {} }, 4000);
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-facp="plo"]'); if (!b) return; e.stopPropagation(); e.preventDefault(); ploAtualizar(true); }, true);


  // =====================================================================
  // Ficha técnica: páginas Matéria prima, PROD - CORTE e Ficha de Produção da proposta do Ploomes
  // (card do campo IdCardProposta), preenchidas com os produtos da proposta e repaginadas.
  // =====================================================================
  const FOTO_LAB = { 'deal_1D216763-D28F-4AF0-B53A-0572ED3B7651': 'Frente', 'deal_11634D98-8A42-44A5-BE95-727314BFCE4F': 'Costas' };
  const FICHA_TIT = { 'MATERIA PRIMA': 'MATÉRIA PRIMA', 'PROD - CORTE': 'PRODUÇÃO CORTE', 'FICHA DE PRODUCAO': 'PRODUÇÃO', 'ACABAMENTO': 'ACABAMENTO' };
  const fichaCache = {};
  function fichaCarregar(id){
    const p = S.facp.find((x) => x.id === id); if (!p) return;
    const k = String(p.deal || ''); if (!k) { fichaCache[id] = { erro: 'Este pedido não tem card do Ploomes.' }; return; }
    if (fichaCache[k] && !fichaCache[k].erro) return;
    fichaCache[k] = { lendo: true };
    ctx.api.chamar('pcp.ficha', { deal: k }).then((r) => { fichaCache[k] = { dados: r, html: fichaDoc(r, p) }; if (view.modal === 'facpFicha') render(); })
      .catch((err) => { fichaCache[k] = { erro: (err && err.message) || String(err) }; if (view.modal === 'facpFicha') render(); });
  }
  const fSem = (t) => String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  function fNum(n, f){ const c = /^n(\d)$/.test(f || '') ? +f.slice(1) : null; const x = +n; if (!isFinite(x)) return String(n);
    return c == null ? x.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) : x.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }); }
  function fVal(pr, f){
    if (!pr) return '';
    if (pr.ObjectValueName != null && pr.ObjectValueName !== '') return String(pr.ObjectValueName);
    if (pr.UserValueName != null && pr.UserValueName !== '') return String(pr.UserValueName);
    if (pr.StringValue != null && pr.StringValue !== '') { const t = String(pr.StringValue).trim(); return f && /^n\d$/.test(f) && /^-?\d+([.,]\d+)?$/.test(t) ? fNum(t.replace(',', '.'), f) : t; }
    if (pr.BigStringValue != null && String(pr.BigStringValue).trim() !== '') { const d = document.createElement('div'); d.innerHTML = String(pr.BigStringValue).replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n'); return d.textContent.trim(); }
    if (pr.DateTimeValue) { const m = String(pr.DateTimeValue).match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(pr.DateTimeValue); }
    if (pr.DecimalValue != null) return fNum(pr.DecimalValue, f);
    if (pr.IntegerValue != null) return fNum(pr.IntegerValue, f || 'n0');
    if (pr.BoolValue != null) return pr.BoolValue ? 'Sim' : 'Não';
    return '';
  }
  // valores de um campo no contexto (produto da proposta, negócio, proposta); campo múltiplo devolve vários
  function fProps(key, c, D){ return /^quote_product_/.test(key) ? ((c.prod && c.prod.OtherProperties) || []) : /^deal_/.test(key) ? (D.deal.OtherProperties || []) : /^quote_/.test(key) ? (D.quote.OtherProperties || []) : null; }
  function fNativo(key, c, D){
    if (key === 'product_name') return [c.prod ? c.prod.ProductName || '' : ''];
    if (key === 'product_lists') return c.prod && c.prod.Product ? (c.prod.Product.Lists || []).map((l) => (l.List || {}).Name || '').filter(Boolean) : [];
    if (key === 'contact_name') return [D.deal.ContactName || ''];
    if (key === 'deal_stage_name') return [(D.deal.Stage || {}).Name || ''];
    if (key === 'deal_title') return [D.deal.Title || ''];
    if (key === 'quote_review_number') return [D.quote.ReviewNumber == null ? '' : String(D.quote.ReviewNumber)];
    if (key === 'quote_number') return [D.quote.QuoteNumber == null ? '' : String(D.quote.QuoteNumber)];
    if (key === 'quote_date') return [fVal({ DateTimeValue: D.quote.Date })];
    return null;
  }
  function fVals(key, f, c, D){
    if (c.multi && c.multi.key === key) return [c.multi.val];
    const n = fNativo(key, c, D); if (n) return n;
    const props = fProps(key, c, D); if (!props) return [];
    return props.filter((x) => x.FieldKey === key).map((x) => fVal(x, f)).filter((v) => v !== '');
  }
  // valor cru para comparar (número como número, opção pelo nome)
  function fCru(x){
    if (x.ObjectValueName != null && x.ObjectValueName !== '') return String(x.ObjectValueName);
    if (x.UserValueName != null && x.UserValueName !== '') return String(x.UserValueName);
    if (x.StringValue != null && x.StringValue !== '') return String(x.StringValue).trim();
    if (x.BigStringValue != null && x.BigStringValue !== '') return String(x.BigStringValue);
    if (x.DecimalValue != null) return String(x.DecimalValue);
    if (x.IntegerValue != null) return String(x.IntegerValue);
    if (x.BoolValue != null) return x.BoolValue ? 'Sim' : 'Não';
    if (x.DateTimeValue) return String(x.DateTimeValue);
    return '';
  }
  function fCrus(key, c, D){
    if (c.multi && c.multi.key === key) return [c.multi.cru != null ? c.multi.cru : c.multi.val];
    const n = fNativo(key, c, D); if (n) return n.filter((v) => v !== '');
    const props = fProps(key, c, D); if (!props) return [];
    return props.filter((x) => x.FieldKey === key).map(fCru).filter((v) => v !== '');
  }
  const fPlace = (t) => /^\s*\[[^\]]*\]\s*$/.test(t || '');
  const fNumero = (t) => { const s = String(t == null ? '' : t).trim(); return /^-?\d+([.,]\d+)?$/.test(s) ? parseFloat(s.replace(',', '.')) : NaN; };
  // condição do modelo do Ploomes (o Ploomes deixa o elemento escondido e só mostra quando ela é verdadeira)
  function fCond(el, c, D){
    const key = el.getAttribute('condition-field-key'), op = el.getAttribute('condition-operation'), bruto = el.getAttribute('condition-value') || '', alvo = fSem(bruto), na = fNumero(bruto);
    const vs = fCrus(key, c, D), nums = vs.map(fNumero), num = isFinite(na);
    const n0 = nums.length ? nums[0] : 0, vazio = !vs.length;
    if (op === 'eq') return num && (vazio || isFinite(n0)) ? (vazio ? 0 : n0) === na : vs.some((v) => fSem(v) === alvo);
    if (op === 'ne') return num && (vazio || isFinite(n0)) ? (vazio ? 0 : n0) !== na : !vs.some((v) => fSem(v) === alvo);
    if (op === 'gt') return (vazio ? 0 : n0) > na;
    if (op === 'lt') return (vazio ? 0 : n0) < na;
    if (op === 'ge') return (vazio ? 0 : n0) >= na;
    if (op === 'le') return (vazio ? 0 : n0) <= na;
    if (op === 'ct') return vs.some((v) => fSem(v).includes(alvo));
    if (op === 'nc') return !vs.some((v) => fSem(v).includes(alvo));
    return true;
  }
  // "GRADE REAL" da ficha: o PDF do Ploomes não traz, mas o card da OS tem o corte real por tamanho
  // (campos "Nro Peças NN | X | n Corte Real"). Preenche as células vazias da linha, casando pela linha "TAMANHO".
  const GR_CAMPOS = ['deal_00B5E98B-3107-4C99-9E18-FC790AA7BDA3', 'deal_6426BE38-F637-473D-A8D3-1300BBBB3D95', 'deal_271B884E-8F37-4B75-8155-4DE0B5F1BAFD',
    'deal_2D33816C-0AEB-4E61-A927-DED967E7AE92', 'deal_55252740-3019-48E7-9C9A-1F13D464E176', 'deal_89CD83A9-03BE-44FA-9F44-B61D49B8750A',
    'deal_96474CFD-7B1F-4035-9253-70127756DF0A', 'deal_64A80021-6CEA-47FD-A565-EB664E0F80B8'];
  const GR_ROT = [['32'], ['34', 'PP', '1'], ['36', 'P', '2'], ['38', 'M', '3'], ['40', 'G', '4'], ['42', 'GG', '5'], ['44', 'XG', '6'], ['46', '7']];
  function fGradeRealMapa(D){
    const props = (D.os && D.os.OtherProperties) || [], m = {}; let tem = false;
    GR_CAMPOS.forEach((k, i) => { const x = props.find((y) => y.FieldKey === k); if (!x) return;
      const q = x.IntegerValue != null ? +x.IntegerValue : x.DecimalValue != null ? +x.DecimalValue : fNumero(x.StringValue); if (!isFinite(q)) return;
      tem = true; GR_ROT[i].forEach((r) => { m[r] = q; }); });
    return tem ? m : null;
  }
  // grade da tabela: coluna de cada célula, contando colspan e rowspan
  function fGrade(t){ const ocup = [], out = []; [...t.rows].forEach((r, ri) => { let c = 0; ocup[ri] = ocup[ri] || [];
      [...r.cells].forEach((cel) => { while (ocup[ri][c]) c++; const cs = +cel.getAttribute('colspan') || 1, rs = +cel.getAttribute('rowspan') || 1;
        for (let a = 0; a < rs; a++) { ocup[ri + a] = ocup[ri + a] || []; for (let b = 0; b < cs; b++) ocup[ri + a][c + b] = 1; }
        out.push({ cel, r: ri, c, cs }); c += cs; }); }); return out; }
  function fGradeReal(root, D){
    const m = fGradeRealMapa(D); if (!m) return;
    const tx = (x) => fSem(x.textContent).replace(/\s+/g, ' ').trim();
    root.querySelectorAll('table').forEach((t) => {
      const cels = fGrade(t), real = cels.find((x) => tx(x.cel) === 'GRADE REAL'), tam = cels.find((x) => tx(x.cel) === 'TAMANHO');
      if (!real || !tam || real.cel.closest('table') !== t || tam.cel.closest('table') !== t) return;
      cels.filter((x) => x.r === real.r && x.c > real.c).forEach((x) => {
        if (tx(x.cel)) return;
        const rot = cels.find((y) => y.r === tam.r && y.c <= x.c && x.c < y.c + y.cs); if (!rot) return;
        const k = tx(rot.cel); if (k in m) x.cel.textContent = String(m[k]);
      });
    });
  }
  const fOculto = (x) => /display\s*:\s*none/i.test(x.getAttribute('style') || '');
  // roda dentro da ficha (iframe/PDF): página extra que só caberia com letra muito pequena (menos de 80%) continua numa
  // folha nova, com o mesmo cabeçalho e "(continuação)" na faixa; as tabelas não se partem no meio.
  function fichaDividir(){
    var fila = [].slice.call(document.querySelectorAll('.pg.ext'));
    while (fila.length) {
      var pg = fila.shift(), i = pg.querySelector('.in'), cp = pg.querySelector('.cp');
      if (!i || !cp) continue;
      var H = pg.clientHeight - 2 * parseFloat(getComputedStyle(pg).paddingTop) - 2;
      i.style.setProperty('--fs', 0.8);
      if (i.scrollHeight <= H || cp.children.length < 2) continue;
      var nova = pg.cloneNode(true), cp2 = nova.querySelector('.cp'), b = nova.querySelector('.band');
      cp2.innerHTML = '';
      if (b && !/continuação/.test(b.textContent)) b.textContent = b.textContent + ' (continuação)';
      nova.setAttribute('data-cont', '1');
      pg.parentNode.insertBefore(nova, pg.nextSibling);
      while (cp.children.length > 1 && i.scrollHeight > H) cp2.insertBefore(cp.lastElementChild, cp2.firstChild);
      fila.unshift(nova);
    }
  }
  function fDesmoldura(root, doc){
    for (let n = 0; n < 200; n++) {
      const t = [...root.querySelectorAll('table')].find((x) => [...x.querySelectorAll('td,th')].some((c) => c.closest('table') === x && c.querySelector('table')));
      if (!t) return;
      const frag = doc.createDocumentFragment();
      [...t.rows].filter((r) => r.closest('table') === t).forEach((r) => [...r.cells].forEach((c) => {
        if (c.querySelector('table')) { while (c.firstChild) frag.appendChild(c.firstChild); return; }
        const tx = c.textContent.replace(/\u00a0/g, ' ').trim(); if (!tx) return;
        const p = doc.createElement('p'); p.className = 'solto'; p.textContent = tx; frag.appendChild(p);
      }));
      t.replaceWith(frag);
    }
  }
  function fPagina(pg, D){
    const doc = new DOMParser().parseFromString('<div id="r">' + pg.html + '</div>', 'text/html'), root = doc.getElementById('r');
    // o Ploomes já repete as linhas de produto e os campos múltiplos (original-tag="false"); o modelo que sobra sai
    root.querySelectorAll('[multiple-field-key]:not([original-tag="false"])').forEach((x) => x.remove());
    root.querySelectorAll('.ocultar_campos').forEach((x) => x.remove());
    // cada linha de produto -> produto da seção (pela ordem; confere pelo nome quando a linha mostra o nome)
    const prodDe = new Map();
    root.querySelectorAll('table[section-code]').forEach((t) => {
      const code = +t.getAttribute('section-code');
      const prods = (D.quote.Sections || []).filter((s) => +s.Code === code).flatMap((s) => s.Products || []).slice().sort((a, b) => (a.Ordination == null ? 1e9 : a.Ordination) - (b.Ordination == null ? 1e9 : b.Ordination));
      const rows = [...t.querySelectorAll('tr[multiple-field-key="quote_section_products"]')].filter((r) => r.closest('table[section-code]') === t);
      if (!rows.length || !prods.length) { if (!prods.length) t.remove(); return; }
      const livres = prods.slice();
      rows.forEach((r, i) => { const f = r.querySelector('field[key="product_name"]'), nm = f && !fPlace(f.textContent) ? fSem(f.textContent) : '';
        let k = nm ? livres.findIndex((p) => fSem(p.ProductName) === nm) : -1; if (k < 0) k = livres.indexOf(prods[i]) >= 0 ? livres.indexOf(prods[i]) : 0;
        const pr = livres.splice(k, 1)[0] || prods[i]; prodDe.set(r, pr); });
    });
    const ctxDe = (el) => {
      const c = {}; const r = el.closest('tr[multiple-field-key="quote_section_products"]'); if (r && prodDe.has(r)) c.prod = prodDe.get(r);
      const m = el.closest('[multiple-field-key]:not([multiple-field-key="quote_section_products"])');
      if (m) { const k = m.getAttribute('multiple-field-key'), irmaos = [...m.parentNode.children].filter((x) => x.getAttribute('multiple-field-key') === k), i = irmaos.indexOf(m);
        const props = (fProps(k, c, D) || []).filter((x) => x.FieldKey === k), pr = props[i]; c.multi = { key: k, val: pr ? fVal(pr) : '', cru: pr ? fCru(pr) : '' }; }
      return c;
    };
    // condições, de fora para dentro
    [...root.querySelectorAll('[condition-field-key]')].forEach((x) => { if (!x.isConnected) return;
      const ok = fCond(x, ctxDe(x), D); if (!ok) { x.remove(); return; }
      x.removeAttribute('condition-field-key'); x.style.removeProperty('display'); });
    fGradeReal(root, D);
    // campos que o Ploomes deixou sem valor ([Produto da proposta.X]): preenche com o contexto
    root.querySelectorAll('field').forEach((f) => { if (fPlace(f.textContent)) f.textContent = fVals(f.getAttribute('key'), f.getAttribute('format'), ctxDe(f), D).join(' / '); });
    // escondidos pelo Ploomes (condição falsa, campos auxiliares)
    root.querySelectorAll('[style]').forEach((x) => { if (/display\s*:\s*none/i.test(x.getAttribute('style') || '')) x.remove(); });
    // fotos da peça (frente e costas): saem do meio das tabelas e vão para a coluna de fotos da página
    const fotos = [];
    root.querySelectorAll('img').forEach((im) => { const k = im.getAttribute('field-key'), u = k && D.imgs && D.imgs[k];
      if (u && !fotos.some((f) => f.k === k)) fotos.push({ k, src: u, lab: FOTO_LAB[k] || 'Foto' }); im.remove(); });
    root.querySelectorAll('field').forEach((f) => { if (fPlace(f.textContent)) f.textContent = ''; });
    // cores do modelo (amarelo na Matéria prima, rosa na Produção, cinza nos títulos das colunas) ficam; o resto do visual sai
    const cores = {};
    root.querySelectorAll('[style*="background"],[bgcolor]').forEach((x) => { const m = (x.getAttribute('style') || '').match(/background(?:-color)?\s*:\s*(rgb\([^)]*\)|#[0-9a-f]{3,6})/i), c = m ? m[1] : x.getAttribute('bgcolor');
      if (!c) return; const v = c.replace(/\s+/g, '').toLowerCase(); if (/^(#fff(fff)?|rgb\(255,255,255\))$/.test(v)) return; x.setAttribute('data-bg', v);
      if (!/^(rgb\((\d+),\2,\2\)|#ccc(ccc)?)$/.test(v)) cores[v] = (cores[v] || 0) + 1; });
    root.querySelectorAll('*').forEach((x) => { ['style', 'width', 'height', 'border', 'cellpadding', 'cellspacing', 'align', 'bgcolor'].forEach((a) => x.removeAttribute(a)); });
    root.querySelectorAll('table').forEach((t) => {
      const rs = [...t.rows]; if (!rs.length) return;
      const r0 = rs[0], c0 = r0.cells;
      // título da seção (linha com uma célula só) vira a célula lateral, como na ficha do almoxarifado
      if (rs.length > 1 && c0.length === 1 && /^TH$/i.test(c0[0].tagName) && (+c0[0].getAttribute('colspan') || 1) > 1) {
        const th = doc.createElement('th'); th.className = 'lb'; th.textContent = c0[0].textContent.trim(); if (c0[0].getAttribute('data-bg')) th.setAttribute('data-bg', c0[0].getAttribute('data-bg')); th.setAttribute('rowspan', String(rs.length - 1)); r0.remove(); rs[1].insertBefore(th, rs[1].firstChild); t.classList.add('sec');
      }
      [...t.querySelectorAll('td,th')].forEach((c) => { if (!c.textContent.replace(/ /g, ' ').trim() && !c.querySelector('img')) c.classList.add('vz'); });
    });
    root.querySelectorAll('p').forEach((x) => { if (!x.textContent.replace(/ /g, ' ').trim() && !x.querySelector('img')) x.remove(); });
    const vazio = (x) => !x.textContent.replace(/\u00a0/g, ' ').trim() && !x.querySelector('img');
    // páginas extra do Showroom (Consumo, Pilotagem…): o modelo do Ploomes põe as tabelas dentro de tabelas de moldura,
    // lado a lado, e a página estoura. Aqui as molduras saem e as tabelas ficam uma embaixo da outra, na ordem do modelo
    // (cabeçalho, descrição, tecidos, zíper, componentes…); texto solto de uma moldura vira parágrafo.
    if (pg.extra) fDesmoldura(root, doc);
    // a linha com o nome da página dentro do cabeçalho sai: o nome já vai na faixa vermelha
    const so = (t) => fSem(t).replace(/[^A-Z]/g, ''), nomes = [so(pg.nome), so(FICHA_TIT[fSem(pg.nome)] || '')];
    [...root.querySelectorAll('table')].slice(0, 3).forEach((t) => [...t.rows].forEach((r) => { const tx = so(r.textContent); if (tx && nomes.includes(tx)) r.remove(); }));
    // tabelas só de moldura (células que só seguram outras tabelas): sem borda, e as células vazias ao lado saem
    [...root.querySelectorAll('td,th')].forEach((c) => { if (c.querySelector('table')) c.classList.add('wr'); });
    [...root.querySelectorAll('tr')].forEach((r) => { const cs = [...r.cells]; if (cs.some((c) => c.classList.contains('wr'))) cs.forEach((c) => { if (!c.classList.contains('wr') && vazio(c)) c.remove(); }); });
    [...root.querySelectorAll('table')].forEach((t) => { const cs = [...t.querySelectorAll('td,th')].filter((c) => c.closest('table') === t);
      if (cs.length && cs.every((c) => c.classList.contains('wr'))) t.classList.add('wrap');
      if (vazio(t)) t.remove(); });
    root.querySelectorAll('[data-bg]').forEach((x) => { x.style.backgroundColor = x.getAttribute('data-bg'); x.removeAttribute('data-bg'); });
    const cor = Object.entries(cores).sort((a, b) => b[1] - a[1])[0];
    // célula curta não quebra no meio ("LINHA 120", "PRETO - 125")
    root.querySelectorAll('td,th').forEach((c) => { const t = c.textContent.replace(/\u00a0/g, ' ').trim(); if (t && t.length <= 12 && !c.classList.contains('lb') && !c.classList.contains('wr')) c.classList.add('nw'); });
    return { html: root.innerHTML, cor: cor ? cor[0] : '#ffff8f', temCor: !!cor, fotos };
  }
  // =====================================================================
  // Página de Acabamento (cinza): a mesma ficha do fluxo "Fichas de Acabamento - Semanal" do n8n, por OS.
  // Itens de acabamento da proposta (aviamento de acabamento, botão/caseado de ACABAMENTO, embalagem), grade do corte
  // real e moldes do card da OS. Tabela sem produto não aparece e coluna vazia some.
  // =====================================================================
  const ACK = { ref: 'deal_BDA9B977-176D-48FD-9F4D-6E8869D8286D', desc: 'deal_B53149A5-FDAB-49C4-85E6-46CC6FB3F0B7', lacre: 'deal_4189FC23-0FDD-4A12-A086-05C5298BEE6A',
    revisao: 'deal_F96D034D-6AB6-4B07-B4B6-C4560BAD5066', mostruario: 'deal_763F320A-7294-4E4E-A7C8-ABD2A0142A07', canal: 'deal_61C23BF2-F4AD-47C0-B7B1-1521BE64E2DE',
    tipoGrade: 'deal_9BC5A42B-449E-4D79-ADA8-FA4FA3412CE8', total: 'deal_9990FF2B-430A-4A4A-9C82-02E953AE9BAD', moldes: 'deal_35D5CCD2-73C2-4FD0-B930-CB8E5BF67EED',
    os: 'deal_C06992BA-FF1E-47A8-9330-5242026E691E' };
  const AC_TAM = ['deal_6426BE38-F637-473D-A8D3-1300BBBB3D95', 'deal_271B884E-8F37-4B75-8155-4DE0B5F1BAFD', 'deal_2D33816C-0AEB-4E61-A927-DED967E7AE92',
    'deal_55252740-3019-48E7-9C9A-1F13D464E176', 'deal_89CD83A9-03BE-44FA-9F44-B61D49B8750A', 'deal_96474CFD-7B1F-4035-9253-70127756DF0A', 'deal_64A80021-6CEA-47FD-A565-EB664E0F80B8'];
  const acLimpa = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const acNum = (n, c) => { if (n == null || n === '' || isNaN(Number(n))) return n == null ? '' : String(n); const k = c == null ? (Number.isInteger(Number(n)) ? 0 : 2) : c;
    return Number(n).toLocaleString('pt-BR', { minimumFractionDigits: k, maximumFractionDigits: k }); };
  function acTexto(fv, fmt){
    if (!fv) return '';
    if (fv.ObjectValueName != null && fv.ObjectValueName !== '') return acLimpa(fv.ObjectValueName);
    if (fv.StringValue != null && fv.StringValue !== '') { const t = acLimpa(fv.StringValue); return fmt != null && /^-?\d+([.,]\d+)?$/.test(t) ? acNum(Number(t.replace(',', '.')), fmt) : t; }
    if (fv.BigStringValue != null && acLimpa(fv.BigStringValue) !== '') return acLimpa(String(fv.BigStringValue).replace(/<[^>]+>/g, ' '));
    if (fv.DecimalValue != null) return acNum(fv.DecimalValue, fmt);
    if (fv.IntegerValue != null && fv.ObjectValueId == null) return acNum(fv.IntegerValue, fmt == null ? 0 : fmt);
    if (fv.BoolValue != null) return fv.BoolValue ? 'SIM' : 'NÃO';
    return '';
  }
  function acCampo(props, key, fmt){ const k = key.indexOf('_') === -1 ? 'quote_product_' + key : key, vistos = new Set();
    return (props || []).filter((x) => x.FieldKey === k).map((x) => acTexto(x, fmt)).filter((v) => v && !vistos.has(v) && vistos.add(v)).join(' / '); }
  const acProp = (deal, k) => ((deal && deal.OtherProperties) || []).find((x) => x.FieldKey === k) || {};
  const acNumDe = (fv) => { if (!fv) return null; if (fv.DecimalValue != null) return Number(fv.DecimalValue); if (fv.IntegerValue != null) return Number(fv.IntegerValue);
    if (fv.StringValue != null && /^\s*-?\d+([.,]\d+)?\s*$/.test(fv.StringValue)) return Number(String(fv.StringValue).replace(',', '.')); return null; };
  function acRotulos(tipo){ const t = fSem(tipo); if (/ALFA|PP/.test(t)) return ['PP', 'P', 'M', 'G', 'GG', 'XG', null]; if (/1 A 7/.test(t)) return ['1', '2', '3', '4', '5', '6', '7'];
    if (/34/.test(t)) return ['34', '36', '38', '40', '42', '44', '46']; return ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']; }
  const acNome = (x) => acLimpa(x.ProductName), acF = (key, fmt) => (x) => acCampo(x.OtherProperties, key, fmt), acEh = (key) => (x) => /ACAB/.test(fSem(acF(key)(x)));
  const AC_MODELO = [
    { code: 8, titulo: 'AVIAMENTO ACABAMENTO', c: [['PRODUTO', acNome], ['MATERIAL', acF('C71FE3D1-6813-4C71-8B3A-D4465C47B677')], ['REFERÊNCIA', acF('A7D1266A-4F18-4C0F-B1A7-E65053AC54CF')],
      ['COR', acF('E62D151E-560C-484D-84E3-0686108BE467')], ['QTD', acF('492EE1DB-5930-4799-9E7F-64A08387E47C', 0)], ['TAM', acF('C05D7CBD-9E7B-4E48-864A-DD4E149C95B6')],
      ['GRADUAÇÃO', acF('415A0706-B4BA-4E58-9237-1EFD1CD0D4E4')], ['OBS', acF('C262F5EE-0B1E-4DF9-B084-E4B09106137B')]] },
    { code: 6, titulo: 'BOTÃO E FIVELA', filtro: acEh('5579FD97-1AEC-42ED-97E5-01E7CA27EA5A'), c: [['PRODUTO', acNome], ['REFERÊNCIA', acF('5CB51052-D823-440B-AE76-657903B02137')],
      ['TAMANHO (MM)', acF('FD519A51-8BB4-4027-8F6F-6D2C966152FE')], ['QTD CONSUMO', acF('49C2EF87-1F8F-4EA8-9A0C-61C40B49DD88', 0)], ['LOCAL', acF('2FA318D0-DB6E-466F-B7DA-7C5C72CE5F3F')],
      ['CASEADO', (x) => (/RESERVA/.test(fSem(acF('2FA318D0-DB6E-466F-B7DA-7C5C72CE5F3F')(x))) ? '' : acF('AA8A7940-4BF2-49DB-AD01-1157B61B5AF7')(x))], ['COENIZADO', acF('E9DC9904-93D3-4206-BB7A-05BAAED302C0')]] },
    { code: 7, titulo: 'CASEADO E TRAVETE', filtro: acEh('D49DDF89-6499-49BA-A8CE-2C6AD142CDA4'), c: [['PRODUTO', acNome], ['QTD', acF('F37EBF59-6B07-4FEB-B2CB-FDD3C9EECFAA', 0)],
      ['LINHA/FIO', acF('AB47A0D8-7F0F-4573-956C-6A5DFD00ECBC')], ['OBS', acF('6F02A39B-7A10-4A33-B254-F85F91A9094A')]] },
    { code: 9, titulo: 'EMBALAGEM', c: [['DESC MATERIAL', acNome], ['TAMANHO', acF('38571588-D482-4C4D-93F7-D9D521DA9064')], ['COM LOGO?', acF('3E242458-009C-407B-8D7A-B0D8D5EA6056')],
      ['OBS', acF('C639B876-7A82-4782-8943-E42AE6E71AB9')]] }
  ];
  const AC_HD = ' style="background-color:#e9e9e9"';
  const acCel = (v, nm) => '<td class="' + (v === '' ? 'vz' : '') + (nm ? ' nm' : '') + (v && String(v).length <= 12 ? ' nw' : '') + '">' + (v === '' ? '' : esc(v)) + '</td>';
  function acSecao(m, quote){
    const prods = ((quote && quote.Sections) || []).filter((x) => +x.Code === m.code).flatMap((x) => (x.Products || []).slice()
      .sort((a, b) => ((a.Ordination == null ? 1e9 : a.Ordination) - (b.Ordination == null ? 1e9 : b.Ordination)) || (a.Id - b.Id))).filter((x) => (m.filtro ? m.filtro(x) : true));
    if (!prods.length) return '';
    let L = prods.map((x) => m.c.map((c) => c[1](x)));
    L = L.map((l) => l.map((v, i) => (i > 0 && /^[.*\-–—\s]*$/.test(v) ? '' : v)));     // ".", "*", "-" sozinhos = não se aplica
    const manter = m.c.map((c, i) => i === 0 || L.some((l) => l[i] !== '')), cols = m.c.filter((c, i) => manter[i]);
    L = L.map((l) => l.filter((v, i) => manter[i]));
    return '<table class="sec"><tbody><tr><th class="lb" rowspan="' + (L.length + 1) + '">' + esc(m.titulo) + '</th>' + cols.map((c) => '<th' + AC_HD + '>' + esc(c[0]) + '</th>').join('') + '</tr>' +
      L.map((l) => '<tr>' + l.map((v, i) => acCel(v, i === 0)).join('') + '</tr>').join('') + '</tbody></table>';
  }
  function acGrade(deal){
    const tipo = acTexto(acProp(deal, ACK.tipoGrade)), rot = acRotulos(tipo), tam = AC_TAM.map((k) => acNumDe(acProp(deal, k)));
    const tc = acNumDe(acProp(deal, ACK.total)), total = tc != null ? tc : tam.reduce((a, x) => a + (x || 0), 0);
    const usar = rot.map((r, i) => r != null && (i < 6 || tam[i]));
    const canal = acCampo(deal.OtherProperties, ACK.canal);
    return '<table class="sec"><tbody><tr><th class="lb" rowspan="2">GRADE<br><small>CORTE REAL' + (tipo ? ' · ' + esc(tipo) : '') + '</small></th><th' + AC_HD + '>OS</th><th' + AC_HD + '>CANAL</th>' +
      rot.map((r, i) => (usar[i] ? '<th class="nw"' + AC_HD + '>' + esc(r) + '</th>' : '')).join('') + '<th' + AC_HD + '>TOTAL</th></tr>' +
      '<tr><td class="nm nw">' + esc(acTexto(acProp(deal, ACK.os)) || '') + '</td>' + acCel(canal) + tam.map((q, i) => (usar[i] ? '<td class="nw">' + (q ? acNum(q, 0) : '<span class="cz">0</span>') + '</td>' : '')).join('') +
      '<td class="nw"><b>' + acNum(total, 0) + '</b></td></tr></tbody></table>';
  }
  function acMoldes(html){
    if (!html || !String(html).trim()) return '';
    const cel = (x) => acLimpa(String(x).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&'));
    const rows = [...String(html).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => [...m[1].matchAll(/<(t[dh])([^>]*)>([\s\S]*?)<\/\1>/gi)].map((c) => {
      const cs = /colspan\s*=\s*["']?(\d+)/i.exec(c[2] || ''); return { t: cel(c[3]), cs: cs ? +cs[1] : 1 }; }))
      .filter((r) => r.length && r.some((c) => c.t !== '') && !(r.filter((c) => c.t !== '').length === 1 && /QUANTIDADE DE MOLDES/i.test(r.map((c) => c.t).join(' '))));
    if (!rows.length) return '';
    return '<table class="sec"><tbody>' + rows.map((r, i) => '<tr>' + (i === 0 ? '<th class="lb" rowspan="' + rows.length + '">MOLDES</th>' : '') +
      r.map((c) => (i === 0 ? '<th' + AC_HD : '<td class="nw"') + (c.cs > 1 ? ' colspan="' + c.cs + '"' : '') + '>' + esc(c.t) + (i === 0 ? '</th>' : '</td>')).join('') + '</tr>').join('') + '</tbody></table>';
  }
  function fichaAcab(D){
    const deal = D.os || { OtherProperties: [] }, dc = (k) => acCampo(deal.OtherProperties, k);
    const tabelas = AC_MODELO.map((m) => acSecao(m, D.quote)).filter(Boolean);
    const refCli = acCampo((D.quote || {}).OtherProperties, 'quote_9863B089-6187-460A-8B60-288E9A5EBF7A');
    const dt = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
    const most = dc(ACK.mostruario) === 'Mostruário';
    const cab = '<table><tbody><tr><td><strong>FICHA DE ACABAMENTO</strong></td><td><strong>REF MRBL:</strong> ' + esc(dc(ACK.ref)) + (most ? ' <strong>· MOSTRUÁRIO</strong>' : '') + '</td>' +
      '<td><strong>CLIENTE:</strong> ' + esc(acLimpa(deal.ContactName || (D.deal || {}).ContactName)) + '</td><td><strong>OS:</strong> ' + esc(dc(ACK.os)) + '</td></tr></tbody></table>';
    const desc = '<table><tbody><tr><td><strong>DESC:</strong> ' + esc(dc(ACK.desc)) + '</td><td><strong>REF CLIENTE:</strong> ' + esc(refCli || '—') + '</td>' +
      '<td><strong>LACRE:</strong> ' + esc(dc(ACK.lacre) || '—') + '</td><td><strong>REVISÃO:</strong> ' + esc(dt(acProp(deal, ACK.revisao).DateTimeValue) || '—') + '</td></tr></tbody></table>';
    const aviso = !D.os ? '<p class="av">Não consegui ler o card da OS no Ploomes: a grade e os moldes não aparecem.</p>'
      : !tabelas.length ? '<p class="av">A proposta não tem nenhum item de acabamento (aviamento, botão, caseado ou embalagem).</p>' : '';
    const mp = acProp(deal, ACK.moldes);
    return { html: cab + desc + aviso + (D.os ? acGrade(deal) : '') + tabelas.join('') + acMoldes(mp.BigStringValue || mp.StringValue), cor: '#d4d4d4', fotos: [] };   // sem fotos no Acabamento (pedido do Lucca, 03/12)
  }

  function fichaDoc(D, p){
    const nome = (pg) => FICHA_TIT[fSem(pg.nome)] || String(pg.nome || '').toUpperCase();
    // as da ficha do PCP, o Acabamento e, no Showroom, as outras páginas da proposta (extra) depois, na ordem dela
    const pags = D.paginas.filter((pg) => !pg.extra).concat([{ nome: 'Acabamento', acab: true }], D.paginas.filter((pg) => pg.extra)).map((pg) => { let h = '', cor = pg.extra ? '#e3e6ec' : '#ffff8f', fotos = []; try { if (pg.erro) throw new Error(pg.erro); const r = pg.acab ? fichaAcab(D) : fPagina(pg, D); h = r.html; cor = pg.extra && !r.temCor ? '#e3e6ec' : r.cor; fotos = r.fotos || []; } catch (e) { h = '<p class="av">Não consegui montar esta página: ' + esc(e.message) + '</p>'; }
      // cabeçalho, faixa com o nome da página, descrição; depois o corpo (com a coluna das fotos, se houver)
      const box = new DOMParser().parseFromString('<div id="r">' + h + '</div>', 'text/html').getElementById('r');
      const filhos = [...box.children], tabs = filhos.filter((x) => x.tagName === 'TABLE'), cab = tabs[0] || null, desc = tabs[1] || null;
      const resto = filhos.filter((x) => x !== cab && x !== desc).map((x) => x.outerHTML).join('');
      const band = '<div class="band">' + esc(nome(pg)) + '</div>';
      const figs = fotos.map((f) => '<figure><figcaption>' + esc(f.lab) + '</figcaption><img src="' + f.src + '" alt="' + esc('Foto da peça · ' + f.lab) + '"></figure>').join('');
      const corpo = fotos.length ? '<div class="corpo"><div class="mat">' + resto + '</div><aside class="fotos">' + figs + '</aside></div>' : resto;
      // página extra do Showroom: cabeçalho e corpo separados, para a página longa continuar numa segunda folha
      if (pg.extra && !fotos.length) return '<section class="pg ext" style="--cor:' + esc(cor) + '"><div class="in"><div class="topo">' + (cab ? cab.outerHTML : '') + band + (desc ? desc.outerHTML : '') + '</div><div class="cp">' + corpo + '</div></div></section>';
      return '<section class="pg" style="--cor:' + esc(cor) + '"><div class="in">' + (cab ? cab.outerHTML : '') + band + (desc ? desc.outerHTML : '') + corpo + '</div></section>'; }).join('');
    const css = '@page{size:A4 landscape;margin:5mm}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}' +
      'body{font-family:Arial,Helvetica,sans-serif;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '.pg{width:287mm;height:200mm;overflow:hidden;page-break-after:always;break-after:page;margin:0 auto;padding:1.5mm}.pg:last-child{page-break-after:auto;break-after:auto}' +
      '.in{font-size:calc(9.5px * var(--fs,1));transform-origin:top left}' +
      'table{width:100%;border-collapse:collapse;margin:0 0 .55em;table-layout:auto}td,th{border:1px solid #555;padding:.3em .5em;text-align:center;vertical-align:middle;overflow-wrap:break-word;line-height:1.25}' +
      'th{color:#000;font-weight:700;text-transform:uppercase;font-size:.84em;letter-spacing:.02em}th.lb{background:var(--cor);width:9.6em;min-width:9.6em;max-width:9.6em;font-size:.92em;letter-spacing:.03em;overflow-wrap:normal;word-break:normal;hyphens:manual}' +
      '.nw{white-space:nowrap}' +
      // blocos lado a lado (Componentes | Linha e fio | Etiquetas): mesma altura; o que não cabe desce para a linha de baixo
      'table.wrap{display:block;margin:0 0 .55em}table.wrap>tbody{display:flex;flex-direction:column;gap:.55em}table.wrap>tbody>tr{display:flex;flex-wrap:wrap;gap:.55em;align-items:stretch}' +
      'td.wr,th.wr{display:flex;flex:1 1 auto;min-width:0;border:0;padding:0;background:none}td.wr>table{flex:1 1 auto;margin:0}.mat{min-width:0}' +
      '.in>table:first-of-type td,.topo>table:first-of-type td{text-align:left}td.vz:empty::after{content:"—";color:#aaa}strong{font-weight:700}p{margin:0}' +
      '.band{background:var(--cor);color:#000;border:1px solid #555;font-weight:700;text-align:center;letter-spacing:.12em;padding:.3em;margin:0 0 .55em;font-size:1.2em}' +
      '.corpo{display:grid;grid-template-columns:minmax(0,1fr) 24%;gap:.55em;align-items:start}.mat>table:last-child{margin-bottom:0}' +
      '.fotos{display:flex;flex-direction:column;gap:.55em}.fotos figure{margin:0;border:1px solid #555;background:#fff;break-inside:avoid}' +
      '.fotos figcaption{background:var(--cor);border-bottom:1px solid #555;font-weight:700;text-align:center;text-transform:uppercase;font-size:.84em;letter-spacing:.12em;padding:.3em}' +
      '.fotos img{display:block;width:100%;height:68mm;object-fit:contain;padding:2mm}.av{color:#b42318;font-weight:700;border:1px solid #b42318;background:#fdf2f2;padding:.4em .6em;margin:0 0 .55em}td.nm{font-weight:700}.cz{color:#aaa}th.lb small{font-weight:600;font-size:.82em;letter-spacing:0}' +
      '@media screen{body{background:#e9ebf0;padding:10px}.pg{background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.2);margin:0 auto 12px}}';
    // cada página cabe numa folha: reduz a fonte (e, no limite, aplica zoom)
    const ajuste = '<script>(' + fichaDividir.toString() + ')();(function(){document.querySelectorAll(".pg").forEach(function(pg){var i=pg.querySelector(".in"),H=pg.clientHeight-2*parseFloat(getComputedStyle(pg).paddingTop)-2;function h(){return i.scrollHeight;}' +
      'function fs(v){i.style.setProperty("--fs",v);return h();}var lo=.45,hi=1.5,ok=null;if(fs(hi)<=H)ok=hi;else{for(var k=0;k<9;k++){var m=(lo+hi)/2;if(fs(m)<=H){ok=m;lo=m;}else hi=m;}}' +
      'if(ok===null){fs(.45);i.style.transform="scale("+Math.max(.3,H/h())+")";}else fs(ok);});})();' +
      // a continuação fica com a mesma letra da folha anterior (se couber)
      '[].forEach.call(document.querySelectorAll(".pg[data-cont]"),function(pg){var a=pg.previousElementSibling,i=pg.querySelector(".in"),v=a&&parseFloat(a.querySelector(".in").style.getPropertyValue("--fs"));if(v&&v<parseFloat(i.style.getPropertyValue("--fs")))i.style.setProperty("--fs",v);});<\/script>';
    return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(p.titulo || 'Ficha OS ' + p.os) + '</title><style>' + css + '</style></head><body>' + pags + ajuste + '</body></html>';
  }
  function fichaModal(){
    const p = S.facp.find((x) => x.id === view.facpFichaId); if (!p) { view.modal = null; return ''; }
    const st = fichaCache[String(p.deal || '')] || fichaCache[p.id] || { lendo: true };
    const corpo = st.erro ? '<div class="cpalert red"><b>Não consegui montar a ficha</b><span>' + esc(st.erro) + '</span></div>'
      : st.lendo ? '<p class="cphint" style="padding:24px 0;text-align:center">Lendo a proposta no Ploomes…</p>'
      : '<p class="cphint" style="margin:0 0 8px">Proposta ' + esc(st.dados.proposta.numero || st.dados.proposta.id) + (st.dados.proposta.revisao ? ' · revisão ' + esc(st.dados.proposta.revisao) : '') + ' (card ' + esc(st.dados.proposta.card) + ') · páginas: ' + st.dados.paginas.map((x) => esc(FICHA_TIT[fSem(x.nome)] || x.nome)).concat(['ACABAMENTO']).join(', ') + '</p>' +
        '<iframe id="faFichaIf" class="fa-fichaif" title="Ficha técnica" style="width:100%;height:68vh;border:1px solid var(--line);background:#e9ebf0"></iframe>';
    if (st.html) setTimeout(() => { const f = document.getElementById('faFichaIf'); if (f && !f.dataset.ok) { f.dataset.ok = '1'; f.srcdoc = st.html; } }, 0);
    return cpShell('PCP · Ficha técnica', 'OS ' + esc(p.os) + ' · ' + esc(p.desc), corpo, '<button type="button" class="btn" data-facp="fichavolta">' + (view.facpFichaVolta === 'facp' ? '‹ Voltar ao card da OS' : '‹ Voltar à alocação') + '</button><span class="grow"></span>' +
      (st.html ? '<button type="button" class="btn y" data-facp="fichapdf">Baixar PDF</button>' : st.erro ? '<button type="button" class="btn" data-facp="ficha:' + esc(p.id) + '">Tentar de novo</button>' : ''), 'xwide fa-fichm');
  }
  function fichaImprimir(){ const f = document.getElementById('faFichaIf'); if (f && f.contentWindow) { f.contentWindow.focus(); f.contentWindow.print(); } }

  // =====================================================================
  // Alocação no sistema -> "Será produzido por" no card do Ploomes (pedido do Lucca, 03/12)
  // Vai a assessoria com mais peças da OS (Bragança = BRAGANÇA; tudo a alocar = ALOCAR). Só sai o que mudou no
  // sistema: mudança feita direto no Ploomes não é sobrescrita.
  // =====================================================================
  let domAnt = null;
  // por card: assessoria com mais peças e, da parte principal dessa assessoria, a data acordada e o R$/peça
  function fDom(){ const m = {}; (ctx.getS().facp || []).forEach((p) => { if (!p.deal) return; const k = String(p.deal), of = FACP_ALOCAR.test(p.oficina || '') ? '' : (p.bg ? 'BRAGANÇA' : String(p.oficina || '').trim().toUpperCase());
      const o = m[k] || (m[k] = {}); if (!of) return; const e = o[of] || (o[of] = { q: 0, p: null }); e.q += +p.qtd || 0; if (!e.p || (+p.qtd || 0) > (+e.p.qtd || 0)) e.p = p; });
    const out = {}; Object.keys(m).forEach((k) => { const e = Object.entries(m[k]).sort((a, b) => b[1].q - a[1].q)[0];
      out[k] = e ? { of: e[0], acordada: e[1].p.acordada || '', mo: +e[1].p.mo > 0 ? Math.round(+e[1].p.mo * 100) / 100 : null } : { of: 'ALOCAR', acordada: '', mo: null }; }); return out; }
  // o que mudou no sistema vai para o card: "Será produzido por", "Previsão de entrega combinada da costura" e "Valor pago por peça"
  function ofPloomesEnvia(){
    const s = ctx.getS(); if (!s.pcp) return; const atual = fDom();
    if (!domAnt) { domAnt = atual; return; }
    // vale para qualquer etapa do card, inclusive depois que voltou da assessoria (pedido do Lucca, 15/12)
    const itens = [];
    Object.keys(atual).forEach((k) => { const a = atual[k], v = domAnt[k]; if (!v) return; const it = { deal: k };
      if (v.of !== a.of) it.oficina = a.of;
      if (a.acordada && v.acordada !== a.acordada) it.acordada = a.acordada;
      if (a.mo != null && v.mo !== a.mo) it.mo = a.mo;
      if (Object.keys(it).length > 1) itens.push(it); });
    domAnt = atual; if (!itens.length) return;
    itens.forEach((it) => { ploMudLocal[it.deal] = Date.now(); });
    setTimeout(() => ctx.api.chamar('pcp.oficinaPloomes', { itens }).then((r) => {
      const ruins = (r.itens || []).filter((x) => !x.ok);
      (r.itens || []).filter((x) => x.ok).forEach((x) => { const d = (ctx.getS().pcpPlo || []).find((y) => String(y.deal) === x.deal); if (!d) return; if (x.oficina) d.oficina = x.oficina; if (x.acordada) d.acordada = x.acordada; });
      if (ruins.length) toast('Não consegui mudar no Ploomes: ' + ruins.map((x) => { const p = (ctx.getS().facp || []).find((y) => String(y.deal) === x.deal); return 'OS ' + (p ? p.os : x.deal) + ' (' + x.erro + ')'; }).join('; '), false);
    }).catch((err) => toast('Não consegui atualizar o card no Ploomes: ' + ((err && err.message) || err), false)), 0);
  }




  // =====================================================================
  // OS da mesma referência alocadas juntas na mesma assessoria chegam juntas (pedido do Lucca, 15/12): quando uma OS
  // ganha a data de início da costura (chegou na assessoria), as outras do grupo que ainda não têm data recebem a mesma.
  // Só reage à data que acabou de ser preenchida (compara com a foto anterior); OS que já tinham data não mudam.
  // =====================================================================
  let saidaAnt = null;
  function saidaFoto(){ const s = ctx.getS(); saidaAnt = {}; (s.facp || []).forEach((p) => { saidaAnt[p.id] = p.saida || ''; }); }
  function chegadaJuntas(){
    const s = ctx.getS(); if (!s.pcp) return; if (!saidaAnt) { saidaFoto(); return; }
    (s.facp || []).forEach((p) => {
      if (!p.saida || (saidaAnt[p.id] || '') === p.saida || saidaAnt[p.id] === undefined && !p.oficina) return;
      if ((saidaAnt[p.id] || '')) return; // só quando passou de vazia para preenchida
      const ult = (p.log || [])[(p.log || []).length - 1]; if (ult && DO_PLOOMES.test(ult.txt || '')) return; // data que veio do Ploomes não se espalha
      fcGrupo(p).slice(1).filter((x) => !x.saida).forEach((x) => {
        x.saida = p.saida; if (!x.acordada && p.acordada) x.acordada = p.acordada;
        cpLog(x, 'Chegou na assessoria ' + x.oficina + ' em ' + dmy(p.saida) + ' (junto com a OS ' + p.os + ', mesma referência)'); });
    });
    saidaFoto();
  }
  // =====================================================================
  // Chegou na assessoria => card vai para "17. Costura" no Ploomes (pedido do Lucca, 15/12: "se já chegou lá na oficina,
  // ele não pode estar mais no estágio de corte"). Vale para qualquer caminho que registra a chegada (botão da próxima
  // etapa, alocação com data de chegada, edição do card). Só para frente; a data "Início costura" do card é a do Ploomes,
  // se já tiver, senão a chegada registrada no sistema. Se o Ploomes recusar, avisa uma vez e não insiste nesta sessão.
  // =====================================================================
  const PLO_COSTURA = 17, costuraTentou = {};
  function costuraEnvia(){
    const s = ctx.getS(); if (!s.pcp || !(s.pcpPlo || []).length) return;
    const itens = [], quem = {};
    (s.pcpPlo || []).forEach((d) => { const k = String(d.deal || ''), ord = +d.etapaOrd || 0; if (!k || ord < 14 || ord >= PLO_COSTURA || costuraTentou[k]) return;
      const its = (s.facp || []).filter((p) => String(p.deal || '') === k && p.saida && !p.fora && !FACP_ALOCAR.test(p.oficina || ''));
      if (!its.length) return; const ini = d.inicio || its.map((p) => p.saida).sort()[0];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ini) || ini > HOJE) return;
      costuraTentou[k] = 1; quem[k] = its; itens.push({ deal: k, datas: { inicio: ini } }); });
    if (!itens.length) return;
    itens.slice(0, 20).forEach((it) => { ploMudLocal[it.deal] = Date.now(); });
    setTimeout(() => ctx.api.chamar('pcp.etapasPloomes', { itens: itens.slice(0, 20), automatico: 1 }).then((r) => { // automático: no log aparece como Ploomes
      const foram = [], ruins = [];
      (r.itens || []).forEach((x) => { const row = (ctx.getS().pcpPlo || []).find((y) => String(y.deal) === String(x.deal)), its = quem[String(x.deal)] || [];
        if (row) { Object.keys(x.datas || {}).forEach((k) => { row[k] = x.datas[k]; }); if (x.etapa) { row.etapa = x.etapa; row.etapaOrd = x.etapaOrd; } }
        if (x.etapaOrd >= PLO_COSTURA && !x.erroEtapa) foram.push({ x, its }); else if (!x.ficaCorte) ruins.push('OS ' + (its[0] ? its[0].os : x.deal) + ' (' + (x.erroEtapa || x.erro || 'o card continuou em ' + (x.etapa || '?')) + ')'); });
      if (foram.length) act(foram.length === 1 ? 'OS ' + (foram[0].its[0] || {}).os + ': card foi para ' + foram[0].x.etapa + ' no Ploomes (já chegou na assessoria).' : foram.length + ' cards foram para Costura no Ploomes (já chegaram na assessoria).', () => {
        foram.forEach(({ x, its }) => its.forEach((p) => cpLog(p, 'Ploomes: card foi para ' + x.etapa + ' porque a OS já chegou na assessoria (' + dmy(p.saida) + ')'))); });
      if (ruins.length) toast('Não consegui levar para Costura no Ploomes: ' + ruins.join('; '), false);
    }).catch((err) => toast('Não consegui mudar a etapa no Ploomes: ' + ((err && err.message) || err), false)), 0);
  }
  // =====================================================================
  // Chegou no acabamento -> card vai para 18. Acabamento no Ploomes (pedido do Lucca, QA 15/12/2026)
  // Só quando todas as partes da OS (alocadas, nenhuma a alocar) já têm chegada no acabamento; grava o "Início do
  // acabamento" (a primeira chegada) se o card ainda não tiver. Só para frente; não mexe em Faturados.
  // =====================================================================
  const acabTentou = {};
  function acabamentoEnvia(){
    const s = ctx.getS(); if (!s.pcp || !(s.pcpPlo || []).length) return;
    const itens = [], quem = {};
    (s.pcpPlo || []).forEach((d) => { const k = String(d.deal || ''), ord = +d.etapaOrd || 0; if (!k || ord < 14 || ord >= PLO_RET || acabTentou[k] || +d.status === 2) return;
      const todos = (s.facp || []).filter((p) => String(p.deal || '') === k && !p.fora);
      if (!todos.length || todos.some((p) => FACP_ALOCAR.test(p.oficina || ''))) return;
      if (!todos.every((p) => facpLotes(p).some((l) => l.data))) return;
      const ini = d.acabIni || todos.map((p) => facpLotes(p).filter((l) => l.data).map((l) => l.data).sort()[0]).sort()[0];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ini) || ini > HOJE) return;
      acabTentou[k] = 1; quem[k] = { its: todos, ini }; itens.push({ deal: k, datas: { acabIni: ini } }); });
    if (!itens.length) return;
    itens.slice(0, 20).forEach((it) => { ploMudLocal[it.deal] = Date.now(); });
    setTimeout(() => ctx.api.chamar('pcp.etapasPloomes', { itens: itens.slice(0, 20), automatico: 1 }).then((r) => { // automático: no log aparece como Ploomes
      const foram = [], ruins = [];
      (r.itens || []).forEach((x) => { const row = (ctx.getS().pcpPlo || []).find((y) => String(y.deal) === String(x.deal)), q = quem[String(x.deal)] || { its: [] };
        if (row) { Object.keys(x.datas || {}).forEach((k) => { row[k] = x.datas[k]; }); if (x.etapa) { row.etapa = x.etapa; row.etapaOrd = x.etapaOrd; } }
        if (x.etapaOrd >= PLO_RET && !x.erroEtapa) foram.push({ x, q }); else if (!x.ficaCorte) ruins.push('OS ' + (q.its[0] ? q.its[0].os : x.deal) + ' (' + (x.erroEtapa || x.erro || 'o card continuou em ' + (x.etapa || '?')) + ')'); });
      if (foram.length) act(foram.length === 1 ? 'OS ' + (foram[0].q.its[0] || {}).os + ': card foi para ' + foram[0].x.etapa + ' no Ploomes (chegou no acabamento).' : foram.length + ' cards foram para Acabamento no Ploomes (chegaram no acabamento).', () => {
        foram.forEach(({ x, q }) => q.its.forEach((p) => cpLog(p, 'Ploomes: card foi para ' + x.etapa + ' porque a OS chegou no acabamento (' + dmy(q.ini) + ')'))); });
      if (ruins.length) toast('Não consegui levar para Acabamento no Ploomes: ' + ruins.join('; '), false);
    }).catch((err) => toast('Não consegui mudar a etapa no Ploomes: ' + ((err && err.message) || err), false)), 0);
  }
  // =====================================================================
  // Fim do acabamento ou data de faturamento (até hoje) -> card vai para 19. Faturados e o negócio é ganho no Ploomes
  // (pedido do Lucca, 16/12). Vale para data marcada no card da OS (o servidor já faz na hora) e para data que veio do
  // próprio Ploomes com o card ainda aberto. Se o Ploomes recusar, avisa uma vez e não insiste nesta sessão.
  // =====================================================================
  const faturadoTentou = {};
  function faturadoEnvia(){
    const s = ctx.getS(); if (!s.pcp || !(s.pcpPlo || []).length) return;
    const itens = [], quem = {};
    (s.pcpPlo || []).forEach((d) => { const k = String(d.deal || ''); if (!k || +d.status !== 1 || +d.etapaOrd < 14 || faturadoTentou[k]) return;
      // 18/12 (Lucca): fim do acabamento leva para a etapa de faturamento; o negócio só é ganho com a Data do Faturamento
      const fim = /^\d{4}-\d{2}-\d{2}$/.test(d.acabFim || '') && +d.etapaOrd < 19 ? d.acabFim : '', fat = /^\d{4}-\d{2}-\d{2}$/.test(d.fatData || '') && d.fatData <= HOJE ? d.fatData : '';
      if (!fim && !fat) return;
      faturadoTentou[k] = 1; quem[k] = { its: (s.facp || []).filter((p) => String(p.deal || '') === k), por: fat ? 'faturamento ' + dmy(fat) : 'fim do acabamento ' + dmy(fim), os: d.os, fat: !!fat };
      const dt = {}; if (fim) dt.acabFim = fim; if (fat) dt.fatData = fat;
      itens.push({ deal: k, datas: dt }); });
    if (!itens.length) return;
    itens.slice(0, 20).forEach((it) => { ploMudLocal[it.deal] = Date.now(); });
    setTimeout(() => ctx.api.chamar('pcp.etapasPloomes', { itens: itens.slice(0, 20), automatico: 1 }).then((r) => { // automático: no log aparece como Ploomes
      const foram = [], ruins = [];
      (r.itens || []).forEach((x) => { const row = (ctx.getS().pcpPlo || []).find((y) => String(y.deal) === String(x.deal)), q = quem[String(x.deal)] || { its: [] };
        if (row) { Object.keys(x.datas || {}).forEach((k) => { row[k] = x.datas[k]; }); if (x.etapa) { row.etapa = x.etapa; row.etapaOrd = x.etapaOrd; } if (x.status) row.status = x.status; }
        if (x.pulado) return;
        if (!x.erroEtapa && (x.ganho || (!q.fat && +x.etapaOrd >= 19))) foram.push({ x, q }); else if (!x.ficaCorte) ruins.push('OS ' + (q.os || x.deal) + ' (' + (x.erroEtapa || x.erroGanho || x.erro || 'o card continuou em ' + (x.etapa || '?')) + ')'); });
      if (foram.length) act(foram.length === 1 ? 'OS ' + foram[0].q.os + ': card foi para Faturados no Ploomes' + (foram[0].x.ganho ? ' e o negócio foi ganho.' : ' (espera a data do faturamento para ganhar).') : foram.length + ' cards foram para Faturados no Ploomes.', () => {
        foram.forEach(({ x, q }) => q.its.forEach((p) => cpLog(p, 'Ploomes: card foi para ' + x.etapa + (x.ganho ? ' e o negócio foi ganho' : ' (ganha quando tiver a data do faturamento)') + ' (' + q.por + ')'))); });
      if (ruins.length) toast('Não consegui levar para Faturados no Ploomes: ' + ruins.join('; '), false);
      if (view.tela === 'facp') render();
    }).catch((err) => toast('Não consegui mudar a etapa no Ploomes: ' + ((err && err.message) || err), false)), 0);
  }
  // =====================================================================
  // Comentários feitos no sistema -> registro de interação no card do Ploomes (pedido do Lucca, 03/12)
  // Vão os registros da linha do tempo que têm texto escrito por alguém (observação, follow-up, motivo de alteração de
  // data e de realocação) e as observações de follow-up da assessoria (vão para os cards das OS abertas nela).
  // =====================================================================
  let logAnt = null, obsAnt = null;
  // toda alteração feita no sistema vai para o card (pedido do Lucca, 09/12); o que veio do próprio Ploomes não volta para lá
  const DO_PLOOMES = /^(Veio do Ploomes|Ploomes:)/;
  function comentFoto(){ saidaFoto(); const s = ctx.getS(); logAnt = {}; (s.facp || []).forEach((p) => { logAnt[p.id] = (p.log || []).length; });
    obsAnt = {}; Object.keys(s.facFUObs || {}).forEach((of) => { obsAnt[of] = (s.facFUObs[of] || []).length; }); }
  const osN = (v) => String(v == null ? '' : v).replace(/^0+/, '');
  // follow-up com uma linha por OS: cada card recebe só a linha dele (e as linhas gerais)
  function comentTxt(p, txt){
    if (!/^Follow-up/.test(txt)) return txt;
    const m = txt.match(/^(Follow-up[^:]*:\s*)([\s\S]*)$/); if (!m) return txt;
    const linhas = m[2].split('\n').filter((l) => { const o = l.match(/^\s*OS\s+(\S+)/i); return !o || osN(o[1]) === osN(p.os); });
    return m[1] + linhas.join('\n').trim();
  }
  function comentEnvia(){
    const s = ctx.getS(); if (!s.pcp) return; if (!logAnt) { comentFoto(); return; }
    // um registro de interação por card a cada salvamento, com todas as alterações daquele salvamento
    const porCard = new Map();
    const add = (p, txt, por, of) => { if (!p.deal || !String(txt || '').trim()) return; const k = String(p.deal);
      const c = porCard.get(k) || { os: p.os, of: '', linhas: [], por: '' }; if (!porCard.has(k)) porCard.set(k, c);
      if (!c.of && of) c.of = of; if (!c.por && por) c.por = por; if (c.linhas.indexOf(txt) < 0) c.linhas.push(txt); };
    (s.facp || []).forEach((p) => { const L = p.log || [], n0 = logAnt[p.id] == null ? 0 : logAnt[p.id];
      L.slice(n0).forEach((l) => { if (l && l.txt && !DO_PLOOMES.test(l.txt)) add(p, comentTxt(p, l.txt), l.por, p.oficina && !FACP_ALOCAR.test(p.oficina) ? p.oficina : ''); }); });
    Object.keys(s.facFUObs || {}).forEach((of) => { const L = s.facFUObs[of] || [], n0 = obsAnt[of] || 0;
      L.slice(n0).forEach((o) => { if (!o || !String(o.txt || '').trim()) return; facpFUProds(of).forEach((p) => add(p, 'Observação do follow-up da assessoria: ' + o.txt, o.por, of)); }); });
    const itens = [...porCard.entries()].map(([deal, c]) => ({ deal, por: c.por,
      texto: 'PCP · OS ' + c.os + (c.of ? ' · ' + c.of : '') + '\n' + (c.linhas.length === 1 ? c.linhas[0] : c.linhas.map((x) => '• ' + x).join('\n')) }));
    comentFoto();
    if (!itens.length) return;
    const lotes = []; for (let i = 0; i < itens.length; i += 40) lotes.push(itens.slice(i, i + 40));
    setTimeout(() => lotes.reduce((pr, lote) => pr.then(() => ctx.api.chamar('pcp.interacao', { itens: lote }).then((r) => {
      const ruins = (r.itens || []).filter((x) => !x.ok);
      if (ruins.length) toast('Não consegui registrar no Ploomes o comentário de ' + ruins.length + (ruins.length === 1 ? ' card' : ' cards') + ': ' + ruins.map((x) => x.erro).filter(Boolean).slice(0, 2).join('; '), false);
    })), Promise.resolve()).catch((err) => toast('Não consegui registrar o comentário no Ploomes: ' + ((err && err.message) || err), false)), 0);
  }

  // =====================================================================
  // Tipo de produto: campo "Produto" do card do Ploomes (produtos do grupo Modelo Roupas: "02 - CALÇA" -> CALÇA)
  // =====================================================================
  const tipoNome = (v) => String(v == null ? '' : v).replace(/^\s*\d+\s*-\s*/, '').trim().toUpperCase();
  let tipoCache = null, tipoArr = null;
  function tiposLista(){ const L = (ctx.getS().pcpTipos || []).map(tipoNome).filter(Boolean); return [...new Set(L)]; }
  function facpTipoPlo(p){
    const s = ctx.getS();
    if (tipoArr !== s.pcpPlo) { tipoArr = s.pcpPlo; tipoCache = new Map((s.pcpPlo || []).map((d) => [String(d.deal), tipoNome(d.tipo)])); }
    const t = p && p.deal ? tipoCache.get(String(p.deal)) : ''; if (t) return t;
    // sem o campo no card: tenta pela primeira palavra da descrição, só se for um tipo da lista
    const w = String((p && p.desc) || '').trim().toUpperCase().split(/\s+/); let x = w[0] || ''; if (x === 'MINI' && w[1]) x = w[1];
    const sx = fSem(x), L = tiposLista();
    return L.find((k) => { const sk = fSem(k); return sk === sx || sk === sx + 'S' || sk + 'S' === sx; }) || 'OUTROS';
  }

  // valor da peça: campo "Valor por peça" do card do Ploomes (base do intervalo da mão de obra)
  let vpArr = null, vpCache = null;
  function facpVPeca(p){ if (p && +p.vPeca > 0) return +p.vPeca; const s = ctx.getS();
    if (vpArr !== s.pcpPlo) { vpArr = s.pcpPlo; vpCache = new Map((s.pcpPlo || []).map((d) => [String(d.deal), +d.vpeca || 0])); }
    return (p && p.deal && vpCache.get(String(p.deal))) || 0; }

  // grade do corte real que veio do Ploomes ("34=32;36=30;..." -> [['34', 32], ['36', 30]])
  function facpGradePlo(x){ return String((x && x.grade) || '').split(';').map((t) => t.split('=')).filter((t) => t[0] && +t[1] > 0).map((t) => [t[0], +t[1]]); }
  function facpGradeHint(p){ const pl = (ctx.getS().pcpPlo || []).find((y) => String(y.os).replace(/^0+/, '') === String(p.os || '').replace(/^0+/, ''));
    const g = facpGradePlo(pl); return g.length ? '<small class="fa-moint">Corte real no Ploomes: ' + g.map((t) => '<b class="num">' + esc(t[0]) + '</b> ' + t[1]).join(' · ') + '</small>' : ''; }


  // =====================================================================
  // PCP › Produção (09/12): espelho do funil Produção do Ploomes (cards abertos de 14. Corte a 19. Faturados),
  // com as datas de início e conclusão de cada etapa e o "Será produzido por". Alocar daqui usa a mesma alocação
  // das Assessorias (que grava no card); o que muda no Ploomes aparece aqui na leitura seguinte.
  // =====================================================================
  // 16. Primeira Peça fica oculta (pedido do Lucca, 09/12 e 17/12): sai do funil, da tabela e das datas.
  // Etapas novas do Ploomes (17/12) entram com a posição que o servidor dá a elas (Ploomes.etapaNum_).
  const PROD_ET = [[11, 'Fila Encaixe'], [12, 'Em Encaixe'], [13, 'Fila de corte'], [14, 'Corte'], [14.3, 'Etiquetagem/Colagem'], [14.6, 'Fila de Preparação'], [15, 'Preparação 1'], [15.5, 'Preparação 2'], [16.5, 'Alocação'], [17, 'Costura'], [17.5, 'Fila Acabamento'], [18, 'Acabamento'], [19, 'Faturados']];
  const PROD_DATAS = [[14, 'Corte', 'corte', ''], [15, 'Preparação', 'prepIni', 'prepFim'], [17, 'Costura', 'inicio', 'costFim'], [18, 'Acabamento', 'acabIni', 'acabFim'], [19, 'Faturamento', 'fatData', '']];
  const PROD_LIDA = 10 * 60000;
  let prodTent = 0;
  function prodF(){ return view.prodF || (view.prodF = { q: '', vis: 'funil' }); }
  function prodCards(){ return (ctx.getS().pcpPlo || []).filter((d) => +d.status === 1 && PROD_ET.some(([k]) => k === +d.etapaOrd)); }
  const prodK = (os) => String(os || '').replace(/^0+/, '');
  function prodPedidos(d){ return (S.facp || []).filter((p) => (p.deal && String(p.deal) === String(d.deal)) || (!p.deal && prodK(p.os) === prodK(d.os))); }
  const prodD = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? dm(String(v).slice(0, 10)) : '');
  function prodOf(d){
    const of = String(d.oficina || '').trim(), ps = prodPedidos(d), aloc = ps.find(facpAAlocar), sis = ps.filter((p) => !FACP_ALOCAR.test(p.oficina || '')).map((p) => String(p.oficina).trim().toUpperCase());
    const difere = sis.length && of && !FACP_ALOCAR.test(of) && !sis.includes(of.toUpperCase());
    if (+d.etapaOrd < FACP_ALOCA_DESDE) return '<span class="pr-of"><span class="muted">' + (+d.etapaOrd < 14 ? 'ainda no PCP' : 'aloca a partir da Fila de Preparação') + '</span></span>';   // antes do Corte: não aloca daqui
    const nome = !of || FACP_ALOCAR.test(of) ? (+d.etapaOrd > FACP_ALOCA_ATE ? '<span class="muted">sem assessoria</span>' : '<span class="chip c-open">Alocar</span>') : '<b>' + esc(of) + '</b>';
    const extra = difere ? '<small class="pr-dif" title="Alocação registrada no sistema">no sistema: ' + esc([...new Set(sis)].join(', ')) + '</small>' : '';
    if (+d.etapaOrd >= 19 || !ps.length) return '<span class="pr-of">' + nome + extra + '</span>';
    const alvo = aloc ? ' data-facpal="' + esc(aloc.id) + '" title="Alocar (grava também no Ploomes)"' : ' data-facpid="' + esc(ps[0].id) + '" title="Abrir o pedido: chegadas, data acordada, realocar"';
    return '<button type="button" class="pr-of pr-ofb"' + alvo + '>' + nome + extra + '</button>';
  }
  function prodLinhasDatas(d){
    const o = Math.floor(+d.etapaOrd);   // etapa sem número (ex.: Preparação 2 = 15.5) destaca a linha da etapa numerada de antes
    return '<dl class="pr-dt">' + PROD_DATAS.map(([k, n, a, b]) => {
      const ini = prodD(d[a]) || (k === 19 && d.prevFat ? 'prev. ' + prodD(d.prevFat) : ''), fim = b ? prodD(d[b]) : '';
      const v = b ? (ini || '—') + ' → ' + (fim || (k === o ? '…' : '—')) : (ini || '—');
      return '<div' + (k === o ? ' class="on"' : '') + '><dt' + (k === 19 ? ' title="Data do faturamento (ou a previsão, com prev.)' + (d.entCli ? ' · entregue no cliente ' + prodD(d.entCli) : '') + '"' : '') + '>' + n + '</dt><dd class="num">' + v + '</dd></div>' + (k === 17 && d.acordada ? '<div class="pr-sub"><dt>combinada</dt><dd class="num">' + prodD(d.acordada) + '</dd></div>' : '');
    }).join('') + '</dl>';
  }
  // =====================================================================
  // Card da OS: editar datas das etapas, data acordada, valor pago por peça e chegada na assessoria (pedido do Lucca, 11/12).
  // O pedido muda no sistema (com registro na linha do tempo, que vira registro de interação no Ploomes); data acordada e
  // R$/peça vão para o card pelo envio da alocação; chegada na assessoria (= início da costura) e as datas das etapas vão
  // pelo pcp.etapasPloomes, que também leva o card para a etapa que as datas indicam (só para frente).
  // =====================================================================
  const FPE_DATAS = ['corte', 'prepIni', 'prepFim', 'costFim', 'acabIni', 'acabFim', 'prevFat', 'fatData', 'entCli'];
  const fpeEditando = (p) => !!(view.fpeEd && p && view.fpeEd === p.id && view.facpEd && view.facpEd.id === p.id);
  const fpeBtn = (p) => (p && p.id && view.facpEd && view.facpEd.id === p.id && view.modal === 'facp' && !fpeEditando(p) ? '<button type="button" class="lnk fpe-ed" data-fpe="editar">✎ Editar</button>' : '');
  const fpeRow = (p) => { const s = ctx.getS(), k = String(p.os || '').replace(/^0+/, ''); return (s.pcpPlo || []).find((d) => (p.deal && String(d.deal) === String(p.deal))) || (s.pcpPlo || []).find((d) => String(d.os).replace(/^0+/, '') === k && +d.status === 1) || null; };
  function fpeAssessoria(r){
    const d = (l, id, v) => '<label class="ffv"><span>' + l + '</span><input type="date" id="' + id + '" value="' + esc(v || '') + '"></label>';
    return '<section class="cpbox fpe-box"><h3 class="cph3">Assessoria <small>editando</small></h3><div class="cpform3">' +
      '<div class="ffv"><span>Assessoria</span><b style="padding-top:8px">' + esc(r.oficina) + '</b></div>' +
      '<label class="ffv"><span>Valor pago por peça (R$)</span><input id="fpe_mo2" inputmode="decimal" class="r num" value="' + (r.mo != null ? esc(num(r.mo)) : '') + '"></label>' +
      '<div class="ffv"><span>Status</span><b style="padding-top:8px">' + esc(FACP_ET[facpEtapa(r)]) + '</b></div>' +
      d('Chegou na assessoria', 'fpe_saida2', r.saida) + d('Data acordada', 'fpe_acord2', r.acordada) + '<div></div></div>' +
      (r.acordada ? '<div class="fpe-ac"><span>Se mudar a data acordada:</span><label><input type="radio" name="fpe_por" value="assessoria"> por conta da assessoria</label><label><input type="radio" name="fpe_por" value="stoffa"> por conta da Stoffa</label>' +
        '<input id="fpe_acobs" placeholder="Por que a data mudou?" autocomplete="off"></div>' : '') +
      '<p class="cphint">Chegou na assessoria é o início da costura no Ploomes: ao salvar, o card vai para 17. Costura se ainda estiver antes.</p></section>';
  }
  function fpeDatas(p, d){
    const inp = (k, l) => '<label class="ffv"><span>' + l + '</span><input type="date" id="fpeD_' + k + '" value="' + esc((d && d[k]) || '') + '"></label>';
    const col = (n, x) => '<div class="fpe-col"><b>' + n + '</b>' + x + '</div>';
    return '<div class="fpe-dts">' + col('Corte', inp('corte', 'Data do corte')) + col('Preparação', inp('prepIni', 'Início') + inp('prepFim', 'Conclusão')) +
      col('Costura', '<div class="ffv"><span>Início</span><small class="fpe-mut">= chegou na assessoria</small></div>' + inp('costFim', 'Conclusão')) +
      col('Acabamento', inp('acabIni', 'Início') + inp('acabFim', 'Conclusão')) + col('Faturamento', inp('prevFat', 'Previsão') + inp('fatData', 'Data do faturamento') + inp('entCli', 'Entrega no cliente')) + '</div>' +
      '<p class="cphint">Ao salvar, as datas vão para o card do Ploomes e o card anda para a etapa que elas indicam (só para frente): data do corte → Corte; início da preparação → Preparação 1; chegou na assessoria → Costura; conclusão da costura ou início do acabamento → Acabamento; fim do acabamento → 19. Faturados; o negócio só é ganho com a data do faturamento (até hoje). A previsão de faturamento e a entrega no cliente só gravam a data.</p>';
  }
  const fpeBarra = () => '<div class="fpe-bar"><button type="button" class="btn" data-fpe="sair">Descartar</button><button type="button" class="btn y" data-fpe="salvar">Salvar alterações</button></div>';
  function fpeSalvar(){
    const s = ctx.getS(), p = (s.facp || []).find((x) => view.facpEd && x.id === view.facpEd.id); if (!p) return;
    const g = (id) => document.getElementById(id), d = fpeRow(p), deal = String(p.deal || (d && d.deal) || '');
    const moTxt = (g('fpe_mo2') || {}).value || '', mo = moTxt.trim() === '' ? null : +moTxt.replace(/\./g, '').replace(',', '.');
    if (mo != null && !(mo >= 0)) return cpErr('Valor pago por peça inválido.');
    const saida = (g('fpe_saida2') || {}).value || '', acord = (g('fpe_acord2') || {}).value || '';
    const porEl = document.querySelector('input[name="fpe_por"]:checked'), por = porEl ? porEl.value : '', acObs = ((g('fpe_acobs') || {}).value || '').trim();
    const mudaAc = acord !== (p.acordada || '') && !!acord;
    if (mudaAc && p.acordada && !por) return cpErr('Escolha se a mudança da data acordada foi por conta da assessoria ou da Stoffa.');
    if (mudaAc && p.acordada && !acObs) return cpErr('Escreva por que a data acordada mudou.');
    if (!acord && p.acordada) return cpErr('A data acordada não pode ficar vazia.');
    // data digitada pela metade (ex.: 18/12 sem o ano): o navegador devolve vazio, e isso apagava a data no Ploomes (OS 1972922, 18/12)
    const rotulo = (e) => { const l = e && e.closest('label'); const sp = l && l.querySelector('span'); const col = e && e.closest('.fpe-col'); return (col && col.querySelector('b') ? col.querySelector('b').textContent + ' · ' : '') + (sp ? sp.textContent : 'data'); };
    const ruim = ['fpe_saida2', 'fpe_acord2'].concat(FPE_DATAS.map((k) => 'fpeD_' + k)).map(g).find((e) => e && e.validity && e.validity.badInput);
    if (ruim) { ruim.focus(); return cpErr('A data em "' + rotulo(ruim) + '" está incompleta. Complete dia, mês e ano, ou apague o campo inteiro.'); }
    // ano com mais de 4 dígitos ou fora do normal (ex.: 221122): não grava
    const anoRuim = ['fpe_saida2', 'fpe_acord2'].concat(FPE_DATAS.map((k) => 'fpeD_' + k)).map(g).find((e) => e && e.value && !/^20\d\d-\d\d-\d\d$/.test(e.value));
    if (anoRuim) { anoRuim.focus(); return cpErr('O ano em "' + rotulo(anoRuim) + '" está errado. Use 4 dígitos, como ' + HOJE.slice(0, 4) + '.'); }
    const datas = {};
    if (d) FPE_DATAS.forEach((k) => { const e = g('fpeD_' + k); if (!e) return; const v = e.value || ''; if (v !== (d[k] || '')) datas[k] = v; });
    if (saida !== (p.saida || '')) datas.inicio = saida;
    // apagar uma data que já existia só com confirmação: o primeiro Salvar avisa o que vai ser apagado, o segundo confirma
    const nomesAp = { corte: 'data do corte', prepIni: 'início da preparação', prepFim: 'conclusão da preparação', inicio: 'chegada na assessoria', costFim: 'conclusão da costura', acabIni: 'início do acabamento', acabFim: 'conclusão do acabamento', prevFat: 'previsão de faturamento', fatData: 'data do faturamento', entCli: 'entrega no cliente' };
    const apaga = Object.keys(datas).filter((k) => !datas[k] && (k === 'inicio' ? p.saida : d && d[k])).map((k) => nomesAp[k] + ' (' + dmy(k === 'inicio' ? p.saida : d[k]) + ')');
    const sigAp = p.id + '|' + apaga.join('|');
    if (apaga.length && view.fpeApaga !== sigAp) { view.fpeApaga = sigAp; return cpErr('Você está apagando ' + apaga.join(', ') + ', também no Ploomes. Se é isso mesmo, clique em Salvar alterações de novo.'); }
    view.fpeApaga = null;
    const r2m = (v) => (v == null ? null : Math.round(v * 100) / 100), mudaMo = r2m(mo) !== r2m(p.mo == null ? null : +p.mo);
    if (!mudaMo && !mudaAc && !Object.keys(datas).length) { view.fpeEd = null; render(); return; }
    if (Object.keys(datas).length && !deal) return cpErr('Esta OS não tem card no Ploomes; as datas das etapas não têm para onde ir.');
    const nomes = { corte: 'data do corte', prepIni: 'início da preparação', prepFim: 'conclusão da preparação', inicio: 'chegada na assessoria (início da costura)', costFim: 'conclusão da costura', acabIni: 'início do acabamento', acabFim: 'conclusão do acabamento', prevFat: 'previsão de faturamento', fatData: 'data do faturamento', entCli: 'entrega no cliente' };
    act('OS ' + p.os + ': alterações do card salvas.', () => {
      if (mudaMo) { cpLog(p, 'Valor pago por peça: ' + (p.mo != null ? money(+p.mo) : '—') + ' → ' + (mo != null ? money(mo) : '—')); p.mo = mo; }
      if (saida !== (p.saida || '')) { cpLog(p, 'Chegou na assessoria: ' + (p.saida ? dmy(p.saida) : '—') + ' → ' + (saida ? dmy(saida) : '—')); p.saida = saida; }
      if (mudaAc) {
        if (p.acordada) { (p.acAlt = p.acAlt || []).push({ de: p.acordada, para: acord, por, obs: acObs, em: agora(), quem: S.user });
          cpLog(p, 'Data acordada alterada de ' + dmy(p.acordada) + ' para ' + dmy(acord) + ' · por conta ' + (por === 'stoffa' ? 'da Stoffa' : 'da assessoria') + ' (' + p.acAlt.length + 'ª alteração)\nObs: ' + acObs); }
        else cpLog(p, 'Data acordada: ' + dmy(acord));
        p.acordada = acord; }
      Object.keys(datas).filter((k) => k !== 'inicio').forEach((k) => cpLog(p, 'Data das etapas · ' + nomes[k] + ': ' + (d && d[k] ? dmy(d[k]) : '—') + ' → ' + (datas[k] ? dmy(datas[k]) : '—')));
      view.fpeEd = null; view.facpEd = p;
    });
    if (!Object.keys(datas).length) return;
    ploMudLocal[deal] = Date.now();
    toast('Gravando as datas no card do Ploomes…', true);
    ctx.api.chamar('pcp.etapasPloomes', { itens: [{ deal, datas }] }).then((r) => {
      const x = (r.itens || [])[0]; if (!x) return toast('O Ploomes não recebeu as datas.', false);
      const row = (ctx.getS().pcpPlo || []).find((y) => String(y.deal) === deal);
      if (row) { Object.keys(x.datas || {}).forEach((k) => { row[k] = x.datas[k]; }); if (x.etapa) { row.etapa = x.etapa; row.etapaOrd = x.etapaOrd; } if (x.status) row.status = x.status; }
      ploMudLocal[deal] = Date.now();
      const msgs = [];
      if (!x.ok) msgs.push('datas: ' + x.erro);
      if (x.erroEtapa) msgs.push('etapa: ' + x.erroEtapa);
      if (x.erroGanho) msgs.push('ganho: ' + x.erroGanho);
      if (x.ganhoPedido && x.ganho) faturadoTentou[deal] = 1;
      if (msgs.length) toast('OS ' + p.os + ' no Ploomes: ' + msgs.join(' · '), false);
      else toast('OS ' + p.os + ': datas gravadas no Ploomes' + (x.etapaPedida ? ' · card foi para ' + x.etapaPedida : '') + (x.ficaCorte ? ' · o card continua em Corte (o sistema não tira do Corte)' : '') + (x.ganhoPedido && x.ganho ? ' · negócio ganho' : '') + '.', true);
      render();
    }).catch((err) => toast('Não consegui gravar as datas no Ploomes: ' + ((err && err.message) || err), false));
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-fpe]'); if (!b) return; e.stopPropagation(); e.preventDefault();
    const a = b.dataset.fpe;
    if (a === 'editar') { view.fpeEd = view.facpEd && view.facpEd.id; view.fpeApaga = null; render(); return; }
    if (a === 'sair') { view.fpeEd = null; view.fpeApaga = null; render(); return; }
    if (a === 'salvar') fpeSalvar(); }, true);
  // =====================================================================
  // Cadastro de oficinas (pedido do Lucca, 14/12): contato, telefones, e-mail, endereço e observações de cada oficina.
  // Fica junto da capacidade (S.facCap[oficina].cad, Config pcpCap). O telefone aparece no follow-up.
  // =====================================================================
  const OF_CAMPOS = [['contato', 'Contato (responsável)'], ['tel', 'Telefone / WhatsApp'], ['tel2', 'Outro telefone'], ['email', 'E-mail'],
    ['cep', 'CEP'], ['rua', 'Endereço (rua, avenida)'], ['num', 'Número'], ['compl', 'Complemento'], ['bairro', 'Bairro'], ['cidade', 'Cidade'], ['uf', 'UF']];
  const ofCad = (of) => ((S.facCap || {})[of] || {}).cad || {};
  function ofLista(){
    const s = ctx.getS(), set = new Set(facpOfs()); set.add('BRAGANÇA');
    (S.facp || []).forEach((p) => { if (p.oficina && !FACP_ALOCAR.test(p.oficina)) set.add(p.oficina); });
    (s.pcpPlo || []).forEach((d) => { if (+d.status === 1 && d.oficina && !FACP_ALOCAR.test(d.oficina)) set.add(d.oficina); });
    return [...set].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  const ofWa = (t) => { let d = String(t || '').replace(/\D/g, ''); if (d.length < 10) return ''; if (d.length <= 11) d = '55' + d; return 'https://wa.me/' + d; };
  const ofEnd = (c) => [[c.rua, c.num].filter(Boolean).join(', '), c.compl, c.bairro, [c.cidade, c.uf].filter(Boolean).join('/'), c.cep].filter(Boolean).join(' · ');
  // curto: linha no card do follow-up (só texto, o card é um botão); completo: faixa no topo do follow-up da oficina
  function ofTelHtml(of, curto){
    const c = ofCad(of), tel = c.tel || c.tel2;
    if (curto) return tel ? '<small class="ofc-tel num">' + esc(tel) + '</small>' : '';
    if (!tel) return '<div class="ofc-ct ofc-sem">Sem telefone cadastrado para ' + esc(of) + '. <button type="button" class="lnk" data-ofcad="' + esc(of) + '">Cadastrar</button></div>';
    const wa = ofWa(c.tel || c.tel2);
    return '<div class="ofc-ct"><span class="ofc-i">Telefone</span><b class="num">' + esc(c.tel || c.tel2) + '</b>' + (wa ? '<a class="lnk" href="' + wa + '" target="_blank" rel="noopener">Abrir no WhatsApp</a>' : '') +
      (c.tel && c.tel2 ? '<span class="num">' + esc(c.tel2) + '</span>' : '') + (c.contato ? '<span>Falar com <b>' + esc(c.contato) + '</b></span>' : '') +
      '<span class="grow"></span><button type="button" class="lnk" data-ofcad="' + esc(of) + '">Editar cadastro</button></div>';
  }
  // Configurações › Oficinas (pedido do Lucca, 14/12: o cadastro fica em Configurações, não no menu do PCP)
  function cadHtml(){
    const q = cpNorm(view.ofCadQ || '').trim(), todas = ofLista();
    const L = todas.filter((of) => !q || cpNorm([of].concat(Object.values(ofCad(of))).join(' ')).includes(q));
    const comTel = todas.filter((of) => ofCad(of).tel || ofCad(of).tel2).length;
    let h = '<div class="ofc-top"><span class="ofc-sub"><b>' + todas.length + '</b> oficinas · <b>' + comTel + '</b> com telefone · o telefone aparece no follow-up do PCP</span><div class="gsearch" style="max-width:320px;flex:1"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" id="ofcQ" value="' + esc(view.ofCadQ || '') + '" placeholder="Buscar oficina, contato, cidade" autocomplete="off"></div><span class="grow"></span><button type="button" class="btn y" data-ofcnova="1">+ Nova oficina</button></div>';
    h += '<section class="panel fa-tb"><table class="fa-tab ofc-tab"><colgroup><col style="width:17%"><col style="width:14%"><col style="width:15%"><col><col style="width:16%"></colgroup><thead><tr><th>Oficina</th><th>Contato</th><th>Telefone</th><th>Endereço</th><th>Observações</th></tr></thead><tbody>' +
      (L.length ? L.map((of) => { const c = ofCad(of), e = ofEnd(c);
        return '<tr class="clk" data-ofcad="' + esc(of) + '" title="Editar o cadastro"><td><b>' + esc(of) + '</b></td><td>' + (c.contato ? esc(c.contato) : '<span class="fa-mut">—</span>') + '</td><td class="num">' + (c.tel || c.tel2 ? esc(c.tel || c.tel2) + (c.tel && c.tel2 ? '<small>' + esc(c.tel2) + '</small>' : '') : '<span class="fa-mut">—</span>') + '</td><td>' + (e ? esc(e) : '<span class="fa-mut">—</span>') + (c.email ? '<small>' + esc(c.email) + '</small>' : '') + '</td><td>' + (c.obs ? esc(c.obs) : '<span class="fa-mut">—</span>') + '</td></tr>'; }).join('')
        : '<tr><td colspan="5" class="cpempty">Nenhuma oficina' + (q ? ' com essa busca' : '') + '.</td></tr>') + '</tbody></table></section>';
    return h;
  }
  function ofCadModal(){
    const novo = !!view.ofCadNovo, of = view.ofCadOf || '', c = novo ? {} : ofCad(of);
    const f = (k, l) => '<label class="ffv ofc-' + k + '"><span>' + l + '</span><input id="ofc_' + k + '" value="' + esc(c[k] || '') + '" autocomplete="off"' + (k === 'uf' ? ' maxlength="2"' : k === 'tel' || k === 'tel2' || k === 'cep' ? ' inputmode="tel"' : k === 'email' ? ' type="email"' : '') + '></label>';
    const b = (novo ? '<label class="ffv"><span>Nome da oficina</span><input id="ofc_nome" autocomplete="off" placeholder="Como aparece no Ploomes (Será produzido por)"></label>' : '') +
      '<h3 class="cph3">Contato</h3><div class="ofc-g ofc-g4">' + f('contato', 'Contato (responsável)') + f('tel', 'Telefone / WhatsApp') + f('tel2', 'Outro telefone') + f('email', 'E-mail') + '</div>' +
      '<h3 class="cph3">Endereço</h3><div class="ofc-g ofc-gend">' + f('cep', 'CEP') + f('rua', 'Endereço (rua, avenida)') + f('num', 'Número') + f('compl', 'Complemento') + f('bairro', 'Bairro') + f('cidade', 'Cidade') + f('uf', 'UF') + '</div>' +
      '<label class="ffv"><span>Observações</span><textarea id="ofc_obs" rows="3" placeholder="Ex.: melhor horário para ligar, ponto de referência">' + esc(c.obs || '') + '</textarea></label>';
    return cpShell('Cadastro de oficinas', novo ? 'Nova oficina' : esc(of), b, '<span class="grow"></span><button type="button" class="btn y" data-ofcsalvar="1">Salvar cadastro</button>', 'wide');
  }
  function ofCadSalvar(){
    const g = (k) => String((document.getElementById('ofc_' + k) || {}).value || '').trim(), novo = !!view.ofCadNovo;
    const of = novo ? g('nome').toUpperCase().replace(/\s+/g, ' ') : view.ofCadOf;
    if (!of) return cpErr('Informe o nome da oficina.');
    if (novo && ofLista().some((o) => cpNorm(o) === cpNorm(of))) return cpErr('Já existe uma oficina com esse nome.');
    const cad = {}; OF_CAMPOS.forEach(([k]) => { const v = g(k); if (v) cad[k] = k === 'uf' ? v.toUpperCase() : v; }); const obs = g('obs'); if (obs) cad.obs = obs;
    if (cad.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cad.email)) return cpErr('E-mail inválido.');
    act('Cadastro de ' + of + ' salvo.', () => { S.facCap = S.facCap || {}; const e = S.facCap[of] || (S.facCap[of] = novo ? { novo: 1 } : {}); e.cad = cad;
      view.modal = view.ofCadVolta || null; view.ofCadVolta = null; view.ofCadNovo = false; });
  }
  document.addEventListener('click', (e) => {
    const t = e.target; if (!t || !t.closest) return;
    const ed = t.closest('[data-ofcad]'), nv = t.closest('[data-ofcnova]'), sv = t.closest('[data-ofcsalvar]');
    if (!ed && !nv && !sv) return; e.stopPropagation(); e.preventDefault();
    if (sv) { ofCadSalvar(); return; }
    view.ofCadVolta = view.modal === 'facpFU' ? 'facpFU' : null;
    view.ofCadNovo = !!nv; view.ofCadOf = nv ? '' : ed.dataset.ofcad; view.modal = 'facpOfCad'; render();
    setTimeout(() => { const n = document.getElementById(nv ? 'ofc_nome' : 'ofc_contato'); if (n) n.focus(); }, 0);
  }, true);
  document.addEventListener('input', (e) => { if (e.target && e.target.id === 'ofcQ') { view.ofCadQ = e.target.value; const pos = e.target.selectionStart; render(); const n = document.getElementById('ofcQ'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (er) {} } } });
  // card do funil sem datas: clicar abre o card único da OS (alocação se está a alocar, pedido se já está alocada); as datas ficam lá e na Tabela
  function prodAlvo(d){
    const ps = prodPedidos(d), aloc = ps.find(facpAAlocar);
    if (aloc) return ' data-facpal="' + esc(aloc.id) + '" title="Abrir o card da OS (alocação)"';
    if (ps.length) return ' data-facpid="' + esc(ps[0].id) + '" title="Abrir o card da OS"';
    return ' data-prodcard="' + esc(String(d.deal || d.os)) + '" title="Abrir o card da OS"';
  }
  function prodDeP(p){ return prodCards().find((d) => (p.deal && d.deal && String(d.deal) === String(p.deal)) || prodK(d.os) === prodK(p.os)); }
  function prodCard(d){
    return '<article class="pr-card"' + prodAlvo(d) + ' tabindex="0"><header><b class="num">OS ' + esc(d.os) + '</b>' + (d.ref ? '<span class="num">' + esc(d.ref) + '</span>' : '') + '</header>' +
      '<p class="pr-desc">' + esc(d.desc || '') + '</p><small class="pr-cli">' + esc(d.cli || '') + (+d.qtd ? ' · ' + int(+d.qtd) + ' pç' : '') + '</small>' +
      prodOf(d) + '</article>';
  }
  function prodTabela(L){
    const th = '<tr><th rowspan="2">OS</th><th rowspan="2">Referência · descrição</th><th rowspan="2">Etapa</th><th rowspan="2">Será produzido por</th><th rowspan="2" class="r">Peças</th><th>Corte</th><th colspan="2">Preparação</th><th colspan="3">Costura</th><th colspan="2">Acabamento</th><th colspan="2">Faturamento</th></tr>' +
      '<tr><th>data</th><th>início</th><th>conclusão</th><th>início</th><th>combinada</th><th>conclusão</th><th>início</th><th>conclusão</th><th>previsão</th><th>data</th></tr>';
    const c = (v) => '<td class="num pr-c">' + (prodD(v) || '<span class="fa-mut">—</span>') + '</td>';
    return '<section class="panel"><div class="pscroll"><table class="ptab pr-tab"><thead>' + th + '</thead><tbody>' + (L.length ? L.map((d) =>
      '<tr><td class="num">' + esc(d.os) + '</td><td><b>' + esc(d.desc || '') + '</b><small>' + esc(d.ref || '') + (d.cli ? ' · ' + esc(d.cli) : '') + '</small></td><td>' + esc(String(d.etapa || '').replace(/^\d+\.\s*/, '')) + '</td><td>' + prodOf(d) + '</td><td class="r num">' + int(+d.qtd || 0) + '</td>' +
      c(d.corte) + c(d.prepIni) + c(d.prepFim) + c(d.inicio) + c(d.acordada) + c(d.costFim) + c(d.acabIni) + c(d.acabFim) + c(d.prevFat) + c(d.fatData) + '</tr>').join('')
      : '<tr><td colspan="15" class="cpempty">Nenhum card com esse filtro.</td></tr>') + '</tbody></table></div></section>';
  }
  function renderProd(){
    const app = document.getElementById('app'), F = prodF(), s = ctx.getS();
    const bn = document.getElementById('btnNew'); if (bn) bn.hidden = true;
    const u = s.pcpPloSync, t = u && u.em ? new Date(u.em + ':00-03:00').getTime() : 0;
    if (!ploLendo && (!t || Date.now() - t > PROD_LIDA) && Date.now() - prodTent > PROD_LIDA) { prodTent = Date.now(); ploAtualizar(true, true); }
    const q = cpNorm(F.q).trim(), all = prodCards();
    const L = all.filter((d) => !q || cpNorm([d.os, d.ref, d.desc, d.cli, d.oficina, d.etapa].join(' ')).includes(q)).sort((a, b) => String(a.os).localeCompare(String(b.os), 'pt-BR', { numeric: true }));
    let h = '<div class="today"><h1>Produção</h1><span class="sub">Espelho do funil Produção do Ploomes · <b>' + all.length + '</b> cards abertos · ' + (ploLendo ? 'lendo o Ploomes…' : 'Ploomes lido ' + (u && u.em ? quando(u.em) : '—')) + '</span></div>';
    h += '<div class="cptool cptop fa-top"><div class="seg sm" role="tablist">' + [['funil', 'Funil'], ['tab', 'Tabela']].map(([k, n]) => '<button type="button" role="tab" data-prodvis="' + k + '" aria-selected="' + (F.vis === k) + '">' + n + '</button>').join('') + '</div><span class="grow"></span>' +
      '<div class="gsearch" style="max-width:300px;flex:1"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" id="prodQ" value="' + esc(F.q) + '" placeholder="Buscar OS, referência, peça, assessoria" autocomplete="off"></div></div>';
    if (F.vis === 'tab') {
      const ord = (d) => +d.etapaOrd || 0;
      h += prodTabela(L.slice().sort((a, b) => ord(a) - ord(b) || String(a.os).localeCompare(String(b.os), 'pt-BR', { numeric: true })));
    } else {
      h += '<div class="pr-funil">' + PROD_ET.map(([k, n]) => { const C = L.filter((d) => +d.etapaOrd === k), nm = (all.find((d) => +d.etapaOrd === k) || {}).etapa || (Number.isInteger(k) ? k + '. ' + n : n);
        return '<section class="pr-col"><header><h3>' + esc(nm) + '</h3><small>' + C.length + (C.length === 1 ? ' card' : ' cards') + ' · ' + int(C.reduce((a, d) => a + (+d.qtd || 0), 0)) + ' pç</small></header><div class="pr-cards">' +
          (C.length ? C.map(prodCard).join('') : '<p class="cpempty">Nenhum card.</p>') + '</div></section>'; }).join('') + '</div>';
    }
    app.innerHTML = h;
  }
  // PCP › Acabamento (pedido do Lucca, 17/12): os cards abertos em Fila Acabamento e 18. Acabamento, com o canal, quem
  // produziu e as datas de início e fim do acabamento. Clicar na linha abre o card da OS.
  function acabF(){ return view.acabF || (view.acabF = { q: '', et: '' }); }
  function renderAcab(){
    const app = document.getElementById('app'), F = acabF(), s = ctx.getS();
    const bn = document.getElementById('btnNew'); if (bn) bn.hidden = true;
    const u = s.pcpPloSync, t = u && u.em ? new Date(u.em + ':00-03:00').getTime() : 0;
    if (!ploLendo && (!t || Date.now() - t > PROD_LIDA) && Date.now() - prodTent > PROD_LIDA) { prodTent = Date.now(); ploAtualizar(true, true); }
    const all = prodCards().filter((d) => +d.etapaOrd > 17 && +d.etapaOrd < 19), fila = all.filter((d) => +d.etapaOrd < 18), emAc = all.filter((d) => +d.etapaOrd >= 18);
    const q = cpNorm(F.q).trim(), d10 = (v) => String(v || '').slice(0, 10);
    const L = (F.et === 'fila' ? fila : F.et === 'acab' ? emAc : all).filter((d) => !q || cpNorm([d.os, d.ref, d.desc, d.cli, d.canal, d.oficina, d.etapa].join(' ')).includes(q))
      .sort((a, b) => (+a.etapaOrd - +b.etapaOrd) || (d10(a.acabIni) || '9999').localeCompare(d10(b.acabIni) || '9999') || String(a.os).localeCompare(String(b.os), 'pt-BR', { numeric: true }));
    const pc = (x) => int(x.reduce((a, d) => a + (+d.qtd || 0), 0));
    let h = '<div class="today"><h1>Acabamento</h1><span class="sub"><b>' + fila.length + '</b> em Fila Acabamento (' + pc(fila) + ' pç) · <b>' + emAc.length + '</b> em Acabamento (' + pc(emAc) + ' pç) · ' + (ploLendo ? 'lendo o Ploomes…' : 'Ploomes lido ' + (u && u.em ? quando(u.em) : '—')) + '</span></div>';
    h += '<div class="cptool cptop fa-top"><div class="seg sm" role="tablist">' + [['', 'Todas', all.length], ['fila', 'Fila Acabamento', fila.length], ['acab', 'Acabamento', emAc.length]].map(([k, n, c]) => '<button type="button" role="tab" data-acabet="' + k + '" aria-selected="' + (F.et === k) + '">' + n + ' <small class="num">' + c + '</small></button>').join('') + '</div><span class="grow"></span>' +
      '<div class="gsearch" style="max-width:300px;flex:1"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="acabQ" type="search" placeholder="Buscar OS, peça, cliente, canal, assessoria" value="' + esc(F.q) + '" aria-label="Buscar no acabamento"></div></div>';
    const dt = (v) => prodD(v) || '<span class="fa-mut">—</span>';
    const of = (d) => { const o = String(d.oficina || '').trim(); return !o || FACP_ALOCAR.test(o) ? '<span class="fa-mut">sem assessoria</span>' : esc(o); };
    h += '<section class="panel"><div class="pscroll"><table class="ptab pr-tab ac-tab"><thead><tr><th>OS</th><th>Referência · descrição</th><th>Canal</th><th>Produzido por</th><th>Etapa</th><th class="r">Peças</th><th>Início do acabamento</th><th>Fim do acabamento</th></tr></thead><tbody>' +
      (L.length ? L.map((d) => { const p = prodPedidos(d)[0];
        return '<tr class="ac-row" tabindex="0"' + prodAlvo(d) + '><td class="num">' + esc(d.os) + (p ? facpAvisoIco(p) : '') + '</td><td><b>' + esc(d.desc || '') + '</b><small>' + esc(d.ref || '') + (d.cli ? ' · ' + esc(d.cli) : '') + '</small></td><td>' + (d.canal ? esc(d.canal) : '<span class="fa-mut">—</span>') + '</td><td>' + of(d) + '</td><td>' + esc(d.etapa || '') + '</td><td class="r num">' + int(+d.qtd || 0) + '</td><td class="num pr-c">' + dt(d.acabIni) + '</td><td class="num pr-c">' + dt(d.acabFim) + '</td></tr>'; }).join('')
        : '<tr><td colspan="8" class="cpempty">' + (all.length ? 'Nenhum card com esse filtro.' : 'Nenhum card em Fila Acabamento ou Acabamento no Ploomes.') + '</td></tr>') + '</tbody></table></div></section>';
    app.innerHTML = h;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-acabet]'); if (!b || view.tela !== 'facp') return; acabF().et = b.dataset.acabet; render(); });
  document.addEventListener('input', (e) => { if (view.tela === 'facp' && e.target.id === 'acabQ') { acabF().q = e.target.value; cpRerender('acabQ'); } });
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('ac-row') && view.tela === 'facp') { e.preventDefault(); const td = e.target.querySelector('td'); (td || e.target).click(); } });
  // card do funil sem pedido no sistema (raro: a leitura do Ploomes já cria os pedidos): cria o card da OS e abre igual à Alocação
  function prodAbrirCard(k){
    const d = prodCards().find((x) => String(x.deal || x.os) === String(k)); if (!d) return;
    const ex = prodPedidos(d)[0]; if (ex) { if (facpAAlocar(ex)) facpAlAbrir(ex.id); else { view.facpEd = JSON.parse(JSON.stringify(ex)); view.facpDel = false; view.modal = 'facp'; render(); } return; }
    const of = String(d.oficina || '').trim().toUpperCase(), sem = !of || FACP_ALOCAR.test(of), bg = /^BRAGAN/.test(cpNorm(of));
    const n = { id: 'pl' + d.deal, deal: String(d.deal), os: String(d.os), cli: d.cli || '', canal: '', refStoffa: d.ref || '', refCli: '', desc: d.desc || '', qtd: +d.qtd || 0,
      vPeca: null, vSemIcm: null, vPedido: d.valor == null || d.valor === '' ? null : +d.valor, saida: sem ? '' : (d.inicio || ''), acordada: sem ? '' : (d.acordada || ''),
      entrega: '', oficina: sem ? 'ALOCAR' : bg ? 'BRAGANÇA' : of, bg: bg ? 1 : 0, mo: null, vp: false, ficha: false, nf: '', pagoEm: '', obsPlan: '', log: [] };
    act('Card da OS ' + n.os + ' criado a partir do Ploomes.', () => { cpLog(n, 'Card criado a partir do funil Produção do Ploomes' + (sem ? '' : ' · assessoria ' + n.oficina)); S.facp.push(n); });
    if (sem) facpAlAbrir(n.id); else { view.facpEd = JSON.parse(JSON.stringify(n)); view.facpDel = false; view.modal = 'facp'; render(); }
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest || view.tela !== 'facp') return;
    const c = e.target.closest('[data-prodcard]'); if (!c || e.target.closest('button,a,input')) return;
    prodAbrirCard(c.dataset.prodcard);
  });
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('pr-card') && view.tela === 'facp') { e.preventDefault(); e.target.click(); } });
  // linha do tempo do card da OS em duas abas: Comentários (o que foi escrito na observação) e Logs (o resto)
  function facpTlDual(p){
    const L = facpTlCard(p) || [], ob = (l) => /^Obs: /.test(l.txt || '');
    return tlAbas(L.filter(ob), L.filter((l) => !ob(l)), 'Nenhum comentário ainda');
  }
  function tlAbas(C, G, vazioC){
    const t = view.facpTlTab === 'log' ? 'log' : 'obs';
    const tabs = '<div class="seg sm fa-tltab" role="tablist">' + [['obs', 'Comentários', C.length], ['log', 'Logs', G.length]].map(([k, n, q]) => '<button type="button" role="tab" data-facptl="' + k + '" aria-selected="' + (t === k) + '">' + n + ' <small class="num">' + q + '</small></button>').join('') + '</div>';
    return cpTl(t === 'obs' ? C : G, t === 'obs' ? vazioC : 'Sem registros ainda').replace('<h3>Linha do tempo</h3>', '<div class="fa-tlh"><h3>Linha do tempo</h3>' + tabs + '</div>');
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-facptl]'); if (!b) return; e.stopPropagation(); view.facpTlTab = b.dataset.facptl; render(); }, true);
  // Enter no campo de observação do card registra; Shift+Enter quebra linha
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'fpeObs' && view.modal === 'facp' && view.facpEd && view.facpEd.id) { e.preventDefault(); const b = document.querySelector('[data-facp="obsok"]'); if (b) b.click(); } });
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-prodvis]'); if (!b || view.tela !== 'facp') return; prodF().vis = b.dataset.prodvis; render(); });
  document.addEventListener('input', (e) => { if (view.tela === 'facp' && e.target.id === 'prodQ') { prodF().q = e.target.value; cpRerender('prodQ'); } });

  // =====================================================================
  // Ficha de costura (a "FICHA OFICINA" que ia preenchida à mão para a assessoria) — pedido do Lucca, 15/12.
  // Abre pelo card da OS e pelo Acompanhamento dos alocados: o PCP confere/preenche, gera o PDF (impressão do navegador)
  // e o que foi gerado fica salvo no pedido (histórico + linha do tempo). Produção e pré-produção da mesma referência
  // MRBL na mesma assessoria saem numa ficha só, uma linha de grade para cada OS.
  // =====================================================================
  const FC_CHECK = [['gabarito', 'Gabarito'], ['tabela', 'Tabela de medida']];
  // peça enviada para a assessoria: piloto OU base (uma só), com observação (pedido do Lucca, 15/12 15h)
  const fcPecaDe = (u) => (u && u.ck && (u.ck.peca || (u.ck.piloto ? 'piloto' : u.ck.base ? 'base' : ''))) || '';
  const FC_OBS = {};
  // corte e aviamento: COMPLETO ou PARCIAL; parcial leva o que falta entregar (pedido do Lucca, 15/12)
  const FC_PARTES = [['corte', 'Corte'], ['aviam', 'Aviamento']];
  // fichas antigas (antes de 15/12 13h40) tinham "Corte completo"/"Aviamento completo" e "Parcial"/"Falta entregar" soltos
  function fcParteDe(u, k){ if (u && u.partes && u.partes[k]) return Object.assign({}, u.partes[k]); if (!u) return { st: '', obs: '' };
    if (u.ck && u.ck[k]) return { st: 'completo', obs: '' }; const ob = [u.obs && u.obs.parcial, u.obs && u.obs.falta].filter(Boolean).join(' · ');
    return { st: u.ck && (u.ck.parcial || u.ck.falta) ? 'parcial' : '', obs: ob }; }
  const fcArq = (s) => String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  const FC_POLITICA = ['QUALQUER FALTA DE AVIAMENTO DEVE SER RECLAMADA AO ENCARREGADO NO PRAZO MÁXIMO DE 5 DIAS.',
    'TODA PRODUÇÃO DEVE SER ENTREGUES SEM OS SELOS DA ETIQUETAGEM E COM ARREMATES DE LINHA/FIO. O NÃO CUMPRIMENTO GERA DESCONTO DE R$ 2,50 POR PEÇA NÃO LIMPA(SEM SELO) E ARREMATADA.',
    'ATRASOS NA DATA ACORDADA, GERAM ATRASOS NO PRAZO DO PAGAMENTO, A CADA DIA DE ATRASO NA ENTREGA SÃO 5 DIAS DE ATRASO NO PAGAMENTO. ASSIM COMO ADIANTAMENTO NO PRAZO DA ENTREGA GERAM ADIANTAMENTO NO PRAZO DO PAGAMENTO.',
    'O PRAZO PARA O PAGAMENTO INICIA A PARTIR DA REVISÃO DE QUALIDADE.'];
  const fcCanal = (p) => String((facpPlo(p.os) || {}).canal || p.canal || '').replace(/\s*\.\s*$/, '').trim();
  const fcPre = (p) => /^PR[ÉE][\s-]*PRODU/i.test(cpNorm(fcCanal(p)).toUpperCase()) || /pre ?produ/.test(cpNorm(fcCanal(p)));
  const fcRef = (p) => String(p.refStoffa || '').trim().toUpperCase();
  const fcAberto = (p) => !p.entregaX && !p.pagoEm;
  // outras partes da mesma referência MRBL na mesma assessoria (produção + pré-produção)
  function fcGrupo(p){ const s = ctx.getS(), r = fcRef(p); if (!r || FACP_ALOCAR.test(p.oficina || '')) return [p];
    const o = (s.facp || []).filter((x) => x.id !== p.id && fcRef(x) === r && (x.oficina || '') === (p.oficina || '') && !!x.bg === !!p.bg && fcAberto(x) && !FACP_ALOCAR.test(x.oficina || ''));
    return [p].concat(o.sort((a, b) => fcPre(a) - fcPre(b) || String(a.os).localeCompare(String(b.os)))); }
  // grade desta parte: a gravada na alocação parcial; senão a do card do Ploomes; senão só o total
  function fcGradeLinha(x){ const g = x.grade && typeof x.grade === 'object' ? Object.entries(x.grade).filter(([, v]) => +v > 0).map(([t, v]) => [t, +v]) : [];
    if (g.length) return g; const pl = facpPlo(x.os); const gq = (pl && pl.gradeQ) || []; return gq.length ? gq.map(([t, v]) => [t, +v]) : []; }
  const fcTamOrd = (t) => { const n = parseInt(t, 10); if (/^\d+$/.test(t)) return n; const i = FACP_LETRAS.indexOf(t); return i < 0 ? 500 : 100 + i; };
  function fcLinhas(ps){ const L = ps.map((x) => ({ x, g: fcGradeLinha(x), lab: 'OS ' + x.os + ' · ' + (fcPre(x) ? 'Pré-produção' : (fcCanal(x) || 'Produção')) }));
    const tams = []; L.forEach((l) => l.g.forEach(([t]) => { if (!tams.includes(t)) tams.push(t); })); tams.sort((a, b) => fcTamOrd(a) - fcTamOrd(b));
    L.forEach((l) => { const m = {}; l.g.forEach(([t, v]) => { m[t] = v; }); l.m = m; l.tot = +l.x.qtd || 0; }); return { L, tams }; }
  function fcAbrir(id){ const s = ctx.getS(), p = (s.facp || []).find((x) => x.id === id); if (!p) return;
    if (FACP_ALOCAR.test(p.oficina || '') || !p.oficina) return cpErr('Aloque a OS numa assessoria antes de gerar a ficha de costura.');
    const of = p.bg ? 'BRAGANÇA' : p.oficina, u0 = (p.fcost || [])[(p.fcost || []).length - 1] || null, ps = fcGrupo(p);
    const u = u0 && (!u0.of || u0.of === of) ? u0 : null; // ficha feita para outra assessoria (antes de realocar) não preenche a nova
    view.fcost = { ids: ps.map((x) => x.id), prod: u ? u.prod : facpRefDesc(p), mo: p.mo != null && p.mo !== '' ? num(+p.mo) : '', tot: u && u.tot != null ? num(u.tot) : '', ck: u ? Object.assign({}, u.ck, { peca: fcPecaDe(u) }) : {}, obs: u ? Object.assign({}, u.obs) : {}, partes: { corte: fcParteDe(u, 'corte'), aviam: fcParteDe(u, 'aviam') }, ini: p.saida || '',
      gr: u ? (u.linhas || []).reduce((o, l) => { if (l.id && Object.keys(l.m || {}).length) o[l.id] = Object.assign({}, l.m); return o; }, {}) : {},
      gt: u ? (u.linhas || []).reduce((o, l) => { if (l.id && !Object.keys(l.m || {}).length) o[l.id] = l.tot; return o; }, {}) : {},
      volta: view.modal === 'facp' ? 'facp' : null };
    view.modal = 'facpFCost'; render(); }
  function fcLer(){ const F = view.fcost; if (!F) return; const g = (id) => document.getElementById(id);
    if (g('fc_prod')) F.prod = g('fc_prod').value; if (g('fc_mo')) F.mo = g('fc_mo').value; if (g('fc_tot')) F.tot = g('fc_tot').value;
    FC_CHECK.forEach(([k]) => { const c = g('fc_ck_' + k); if (c) F.ck[k] = c.checked; const o = g('fc_obs_' + k); if (o) F.obs[k] = o.value; });
    const pc = document.querySelector('input[name="fc_peca"]:checked'); if (pc) F.ck.peca = pc.value; ['peca', 'gabarito', 'tabela'].forEach((k) => { const o = g('fc_cobs_' + k); if (o) F.obs[k] = o.value; });
    F.partes = F.partes || {}; FC_PARTES.forEach(([k]) => { const P = F.partes[k] = F.partes[k] || { st: '', obs: '' }; const r = document.querySelector('input[name="fc_pt_' + k + '"]:checked'); if (r) P.st = r.value; const o = g('fc_ptobs_' + k); if (o) P.obs = o.value; });
    if (g('fc_ini')) F.ini = g('fc_ini').value;
    document.querySelectorAll('[data-fcg]').forEach((i) => { const [id, tm] = i.dataset.fcg.split('|'), v = cpParseQ(i.value || '0'); (F.gr = F.gr || {})[id] = F.gr[id] || {}; F.gr[id][tm] = isNaN(v) ? 0 : v; });
    document.querySelectorAll('[data-fct]').forEach((i) => { const v = cpParseQ(i.value || '0'); (F.gt = F.gt || {})[i.dataset.fct] = isNaN(v) ? 0 : v; });
    const sel = [...document.querySelectorAll('[data-fcinc]')]; if (sel.length) F.ids = [F.ids[0]].concat(sel.filter((c) => c.checked).map((c) => c.dataset.fcinc)); }
  function fcDados(){ const s = ctx.getS(), F = view.fcost, ps = F.ids.map((id) => (s.facp || []).find((x) => x.id === id)).filter(Boolean), p = ps[0];
    const { L, tams } = fcLinhas(ps), gr = F.gr || {}, gt = F.gt || {};
    L.forEach((l) => { const id = l.x.id; if (gr[id]) Object.keys(gr[id]).forEach((tm) => { if (!tams.includes(tm)) tams.push(tm); l.m[tm] = gr[id][tm]; });
      const ks = Object.keys(l.m); l.tot = ks.length ? ks.reduce((a, k) => a + (+l.m[k] || 0), 0) : (gt[id] != null ? gt[id] : (+l.x.qtd || 0)); });
    tams.sort((a, b) => fcTamOrd(a) - fcTamOrd(b));
    const qtd = L.reduce((a, l) => a + (+l.tot || 0), 0), mo = parseVal(String(F.mo || '')), sug = !isNaN(mo) && mo > 0 ? Math.round(mo * qtd * 100) / 100 : null;
    const pago = ps.every((x) => x.pagoEm) ? ps.reduce((a, x) => a + facpMO(x), 0) : null;
    const ent = ps.map((x) => x.entrega).filter(Boolean).sort().pop() || '';
    return { ps, p, L, tams, qtd, mo, sug, pago, ent, nAlt: (p.acAlt || []).length }; }
  function fcModal(){
    const F = view.fcost; if (!F) return ''; const D = fcDados(), p = D.p; if (!p) return cpShell('PCP · Ficha de costura', '', '<p class="cpempty">OS não encontrada.</p>', '', 'wide');
    const outras = fcGrupo(p).slice(1), info = (l, v) => '<div class="ffv"><span>' + l + '</span><b class="fc-ro">' + v + '</b></div>';
    const tot = D.tams.map((t) => D.L.reduce((a, l) => a + (+l.m[t] || 0), 0));
    const grade = '<table class="fa-tab fc-gr nosort"><thead><tr><th>OS / tamanho</th>' + D.tams.map((t) => '<th class="r">' + esc(t) + '</th>').join('') + '<th class="r">Total</th></tr></thead><tbody>' +
      D.L.map((l, li) => { const sem = !Object.keys(l.m).length;
        return '<tr><td>' + esc(l.lab) + (sem ? ' <small class="fa-late">sem grade no Ploomes</small>' : '') + '</td>' + D.tams.map((t) => '<td class="r">' + (sem ? '' : '<input class="fc-gi num r" inputmode="numeric" id="fcg_' + li + '_' + esc(t) + '" data-fcg="' + esc(l.x.id) + '|' + esc(t) + '" value="' + (l.m[t] ? int(l.m[t]) : '') + '">') + '</td>').join('') +
        '<td class="r num">' + (sem ? '<input class="fc-gi num r" inputmode="numeric" id="fct_' + li + '" data-fct="' + esc(l.x.id) + '" value="' + int(l.tot) + '">' : '<b>' + int(l.tot) + '</b>') + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><th>Total</th>' + tot.map((v) => '<th class="r num">' + int(v) + '</th>').join('') + '<th class="r num">' + int(D.qtd) + '</th></tr></tfoot></table>';
    const inc = outras.length ? '<div class="fc-inc"><span>Mesma referência nesta assessoria:</span>' + outras.map((x) => '<label><input type="checkbox" data-fcinc="' + esc(x.id) + '"' + (F.ids.includes(x.id) ? ' checked' : '') + '> OS ' + esc(x.os) + ' · ' + esc(fcPre(x) ? 'Pré-produção' : (fcCanal(x) || 'Produção')) + ' · ' + int(x.qtd) + ' pç</label>').join('') + '</div>' : '';
    // conferência: mesma ordem da planilha (peça piloto, gabarito, corte, aviamento | peça base, tabela medida);
    // corte e aviamento: completo/parcial, e o que falta ao lado quando parcial
    // conferência, uma linha por item: o que foi enviado + observação ao lado
    const obsIn = (k) => '<input id="fc_cobs_' + k + '" class="fc-cobs" placeholder="Observação (opcional)" autocomplete="off" value="' + esc(F.obs[k] || '') + '">';
    const ckItem = (k, l) => '<div class="fc-cr"><span class="fc-ptl">' + l + '</span><span class="fc-ptop"><label><input type="checkbox" id="fc_ck_' + k + '"' + (F.ck[k] ? ' checked' : '') + '> Enviado</label></span>' + obsIn(k) + '</div>';
    const pecaItem = '<div class="fc-cr"><span class="fc-ptl">Peça</span><span class="fc-ptop">' + [['piloto', 'Peça piloto'], ['base', 'Peça base']].map(([v, lv]) =>
      '<label><input type="radio" name="fc_peca" value="' + v + '"' + (F.ck.peca === v ? ' checked' : '') + '> ' + lv + '</label>').join('') + '</span>' + obsIn('peca') + '</div>';
    const ptItem = (k, l) => { const P = (F.partes || {})[k] || {};
      return '<div class="fc-cr fc-pt' + (P.st === 'parcial' ? ' fc-ptp' : '') + '"><span class="fc-ptl">' + l + '</span><span class="fc-ptop">' +
        [['completo', 'Completo'], ['parcial', 'Parcial']].map(([v, lv]) => '<label><input type="radio" name="fc_pt_' + k + '" value="' + v + '"' + (P.st === v ? ' checked' : '') + ' data-fcpt="1"> ' + lv + '</label>').join('') + '</span>' +
        (P.st === 'parcial' ? '<textarea id="fc_ptobs_' + k + '" rows="2" placeholder="Falta entregar do ' + l.toLowerCase() + '">' + esc(P.obs || '') + '</textarea>' : '<span class="fc-cobs"></span>') + '</div>'; };
    const ck = '<div class="fc-ck3">' + pecaItem + ckItem('gabarito', 'Gabarito') + ckItem('tabela', 'Tabela de medida') + ptItem('corte', 'Corte') + ptItem('aviam', 'Aviamento') + '</div>';
    const hist = (p.fcost || []).length ? fcHistHtml(p) + '<p class="cphint">Os campos vieram da última ficha gerada.</p>' : '';
    const b = '<section class="cpbox"><div class="fc-g4">' +
      '<label class="ffv fc-s3"><span>Produto</span><input id="fc_prod" value="' + esc(F.prod || '') + '" autocomplete="off"></label>' + info('Oficina', esc(p.bg ? 'BRAGANÇA' : p.oficina)) +
      info('Quantidade', int(D.qtd) + ' pç') + '<label class="ffv"><span>Valor MO (R$/peça)</span><input id="fc_mo" inputmode="decimal" class="r num" value="' + esc(F.mo || '') + '" placeholder="0,00"></label>' +
      '<div class="ffv"><span>Valor total acordado (R$)' + (D.sug != null ? ' · <button type="button" class="lnk fc-sugb" data-fcsug="1" title="MO × quantidade = ' + esc(money(D.sug)) + '">usar sugestão</button>' : '') + '</span><input id="fc_tot" inputmode="decimal" class="r num" value="' + esc(F.tot || '') + '" placeholder="' + (D.sug != null ? esc(num(D.sug)) : 'MO × quantidade') + '"></div>' +
      info('Valor pago', D.pago != null ? money(D.pago) : '<span class="fc-mut">depois do pagamento</span>') +
      (p.saida ? info('Início costura', dmy(p.saida)) : '<label class="ffv"><span>Início costura</span><input type="date" id="fc_ini" max="' + HOJE + '" value="' + esc(F.ini || '') + '" title="Ao gerar, vira a chegada na assessoria e o card vai para Costura no Ploomes"></label>') +
      info('Data acordada', (p.acordada ? dmy(p.acordada) : '—') + (D.nAlt ? ' <span class="chip c-warn">alterada ' + D.nAlt + (D.nAlt === 1 ? ' vez' : ' vezes') + '</span>' : '')) +
      info('Data entregue', D.ent ? dmy(D.ent) : '<span class="fc-mut">depois da entrega</span>') + '</div></section>' +
      '<section class="cpbox"><h3 class="cph3">Grade enviada <small class="fc-mut">a quantidade é a soma da grade (só nesta ficha; a OS não muda)</small></h3>' + inc + grade + '</section>' +
      '<section class="cpbox"><h3 class="cph3">Conferência</h3>' + ck + '</section>' +
      '<section class="fc-pol"><h3>Política de alocação</h3><ul>' + FC_POLITICA.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></section>' + hist;
    return cpShell('PCP · Ficha de costura', 'OS ' + esc(D.ps.map((x) => x.os).join(' + ')) + ' · ' + esc(p.bg ? 'BRAGANÇA' : p.oficina),
      D.ps.map(facpAvisoLe).join('') + b, (F.volta ? '<button type="button" class="btn" data-fcvolta="1">‹ Voltar ao card da OS</button>' : '') + '<span class="grow"></span><button type="button" class="btn y" data-fcgerar="1">Gerar PDF da ficha</button>', 'wide fc-m');
  }
  // documento A4 da ficha (mesmo desenho da planilha FICHA OFICINA)
  function fcDoc(sn){
    const e = esc, m = (v) => (v == null || v === '' ? '' : money(+v)), cel = (v) => '<td>' + v + '</td>';
    const gr = '<table class="g"><tr><th>OS / TAMANHO</th>' + sn.tams.map((t) => '<th>' + e(t) + '</th>').join('') + '<th>TOTAL</th></tr>' +
      sn.linhas.map((l) => '<tr><td class="l">' + e(l.lab) + '</td>' + sn.tams.map((t) => '<td>' + (l.m[t] ? int(l.m[t]) : '') + '</td>').join('') + '<td><b>' + int(l.tot) + '</b></td></tr>').join('') +
      '<tr class="t"><td class="l">TOTAL</td>' + sn.tams.map((t) => '<td>' + int(sn.linhas.reduce((a, l) => a + (+l.m[t] || 0), 0)) + '</td>').join('') + '<td>' + int(sn.qtd) + '</td></tr></table>';
    const pc = fcPecaDe(sn), ob = (k) => (sn.obs && sn.obs[k] ? '<em>' + e(sn.obs[k]) + '</em>' : '');
    const ck = [['piloto', 'PEÇA PILOTO'], ['base', 'PEÇA BASE']].map(([v, l]) => '<div class="c"><span class="bx">' + (pc === v ? '✓' : '') + '</span><span>' + l + (pc === v ? ' · SIM' + ob('peca') : ' · NÃO') + '</span></div>').join('') +
      [['gabarito', 'GABARITO'], ['tabela', 'TABELA DE MEDIDA']].map(([k, l]) => '<div class="c"><span class="bx">' + (sn.ck[k] ? '✓' : '') + '</span><span>' + l + (sn.ck[k] ? ' · SIM' : ' · NÃO') + ob(k) + '</span></div>').join('');
    return '<!doctype html><html><head><meta charset="utf-8"><title>' + e(sn.arq || ('Ficha de costura OS ' + sn.os.join(' + '))) + '</title><style>' +
      '@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0}body{font:11px/1.35 Arial,Helvetica,sans-serif;color:#111;padding:14mm 14mm 12mm}' +
      '.pts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}.pt{border:1px solid #111;padding:8px 10px}.pt h3{margin:0 0 6px;font-size:12px;letter-spacing:.05em}.pt .op{display:flex;gap:22px}' +
      '.pt.par{border:2px solid #b00020}.fe{margin-top:8px;background:#fde8eb;border-left:4px solid #b00020;padding:6px 8px}.fe b{display:block;color:#b00020;font-size:10.5px;letter-spacing:.04em}.fe div{font-size:12px;font-weight:700;white-space:pre-wrap;margin-top:2px}' +
      'h1{font-size:20px;margin:0 0 10px;text-align:center;letter-spacing:.06em;border:1.5px solid #111;padding:8px}' +
      'table{border-collapse:collapse;width:100%;margin-bottom:8px}td,th{border:1px solid #111;padding:5px 6px}th{background:#e6e6e6;font-size:10px;text-transform:uppercase}' +
      '.k{background:#e6e6e6;font-weight:700;font-size:10px;text-transform:uppercase;width:18%}.g td,.g th{text-align:center}.g td.l{text-align:left}.g .t td{font-weight:700;background:#f2f2f2}' +
      '.sec{font-weight:700;text-align:center;margin:10px 0 4px;letter-spacing:.05em}.cks{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(2,auto);grid-auto-flow:column;gap:6px 24px;border:1px solid #111;padding:10px;margin-bottom:8px}' +
      '.c{display:flex;gap:8px;align-items:flex-start}.bx{width:14px;height:14px;border:1.5px solid #111;display:inline-flex;align-items:center;justify-content:center;font-weight:700;flex:none}.c em{display:block;font-style:normal;color:#444;font-size:10px}' +
      '.pol{background:#fff5cc;border:1.5px solid #111;padding:8px 10px}.pol h2{font-size:12px;text-align:center;margin:0 0 6px;font-style:italic}.pol p{margin:0 0 6px;font-weight:700;font-size:10.5px}' +
      '.rod{margin-top:8px;font-size:9px;color:#555;text-align:right}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>' +
      '<h1>FICHA OFICINA</h1>' +
      '<table><tr><td class="k">Produto</td><td colspan="3"><b>' + e(sn.prod) + '</b></td><td class="k">Oficina</td><td><b>' + e(sn.of) + '</b></td></tr>' +
      '<tr><td class="k">Quantidade</td><td>' + int(sn.qtd) + ' pç</td><td class="k">Valor MO</td><td>' + (sn.mo != null ? m(sn.mo) + '/pç' : '') + '</td><td class="k">OS</td><td>' + e(sn.os.join(' + ')) + '</td></tr>' +
      '<tr><td class="k">Início costura</td><td>' + (sn.ini ? dmy(sn.ini) : '') + '</td><td class="k">Data acordada</td><td>' + (sn.acord ? dmy(sn.acord) : '') + '</td><td class="k">Data entregue</td><td>' + (sn.ent ? dmy(sn.ent) : '') + '</td></tr></table>' +
      '<div class="sec">GRADE ENVIADA</div>' + gr +
      '<table><tr><td class="k">Valor total acordado</td><td><b>' + m(sn.tot) + '</b></td><td class="k">Valor pago</td><td>' + m(sn.pago) + '</td></tr></table>' +
      '<div class="pts">' + FC_PARTES.map(([k, l]) => { const P = (sn.partes || {})[k] || fcParteDe(sn, k);
        return '<div class="pt' + (P.st === 'parcial' ? ' par' : '') + '"><h3>' + l.toUpperCase() + '</h3><div class="op">' + [['completo', 'COMPLETO'], ['parcial', 'PARCIAL']].map(([v, lv]) => '<div class="c"><span class="bx">' + (P.st === v ? '✓' : '') + '</span><span>' + lv + '</span></div>').join('') + '</div>' +
          (P.st === 'parcial' && P.obs ? '<div class="fe"><b>FALTA ENTREGAR</b><div>' + e(P.obs) + '</div></div>' : '') + '</div>'; }).join('') + '</div>' +
      '<div class="cks">' + ck + '</div>' +
      '<div class="pol"><h2>POLÍTICA DE ALOCAÇÃO</h2>' + FC_POLITICA.map((t) => '<p>- ' + e(t) + '</p>').join('') + '</div>' +
      '</body></html>';
  }
  function fcImprimir(html, arq){ const tit0 = document.title; if (arq) document.title = arq; const volta = () => { document.title = tit0; window.removeEventListener('afterprint', volta); };
    window.addEventListener('afterprint', volta); setTimeout(volta, 60000); let f = document.getElementById('fcPrintIf'); if (f) f.remove(); f = document.createElement('iframe'); f.id = 'fcPrintIf';
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    const d = f.contentWindow.document; d.open(); d.write(html); d.close(); setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(volta, 1500); } catch (e) { volta(); cpErr('Não deu para abrir a impressão: ' + e.message); } }, 300); }
  function fcGerar(){ fcLer(); const F = view.fcost, D = fcDados(), p = D.p; if (!p) return;
    const mo = String(F.mo || '').trim() === '' ? null : D.mo, tot = String(F.tot || '').trim() === '' ? null : parseVal(String(F.tot));
    if (mo != null && (isNaN(mo) || mo < 0)) return cpErr('Valor MO inválido. Use só números, ex.: 32,50.');
    if (tot != null && (isNaN(tot) || tot < 0)) return cpErr('Valor total acordado inválido. Use só números, ex.: 3.250,00.');
    if (!String(F.prod || '').trim()) return cpErr('Preencha o produto.');
    const sem = FC_PARTES.filter(([k]) => { const P = (F.partes || {})[k] || {}; return P.st === 'parcial' && !String(P.obs || '').trim(); });
    if (sem.length) return cpErr('Escreva o que falta entregar do ' + sem.map(([, l]) => l.toLowerCase()).join(' e do ') + '.');
    const ini = p.saida || (F.ini || ''); if (ini && ini > HOJE) return cpErr('O início da costura não pode ser no futuro.');
    const sn = { em: agora(), quem: S.user, os: D.ps.map((x) => x.os), ids: D.ps.map((x) => x.id), prod: String(F.prod).trim(), of: p.bg ? 'BRAGANÇA' : p.oficina, qtd: D.qtd, mo, tot, pago: D.pago,
      ini, acord: p.acordada || '', nAlt: D.nAlt, ent: D.ent, tams: D.tams, linhas: D.L.map((l) => ({ id: l.x.id, lab: l.lab, m: l.m, tot: l.tot })), ck: Object.assign({}, F.ck), obs: Object.assign({}, F.obs),
      partes: FC_PARTES.reduce((o, [k]) => { const P = (F.partes || {})[k] || {}; o[k] = { st: P.st || '', obs: P.st === 'parcial' ? String(P.obs || '').trim() : '' }; return o; }, {}),
      arq: fcArq((p.bg ? 'BRAGANÇA' : p.oficina) + ' - ' + (p.desc || F.prod)) };
    fcImprimir(fcDoc(sn), sn.arq);
    const r2m = (v) => (v == null ? null : Math.round(v * 100) / 100);
    act('Ficha de costura gerada: OS ' + sn.os.join(' + ') + ' · ' + sn.of + '.', () => { const s = ctx.getS();
      sn.ids.forEach((id) => { const x = (s.facp || []).find((y) => y.id === id); if (!x) return;
        if (mo != null && r2m(mo) !== r2m(x.mo == null || x.mo === '' ? null : +x.mo)) { cpLog(x, 'Valor pago por peça: ' + (x.mo != null && x.mo !== '' ? money(+x.mo) : '—') + ' → ' + money(mo) + ' (na ficha de costura)'); x.mo = mo; }
        if (!x.saida && ini) { x.saida = ini; cpLog(x, 'Chegou na assessoria ' + x.oficina + ' em ' + dmy(ini) + ' (registrado na ficha de costura)'); }
        (x.fcost = x.fcost || []).push(sn);
        cpLog(x, 'Ficha de costura gerada · ' + sn.of + ' · ' + int(sn.qtd) + ' pç' + (sn.os.length > 1 ? ' (OS ' + sn.os.join(' + ') + ')' : '') + (tot != null ? ' · total acordado ' + money(tot) : '')); });
      view.modal = F.volta || null; if (F.volta) view.facpEd = JSON.parse(JSON.stringify(p)); view.fcost = null; }); }
  // a mesma ficha de novo, como foi gerada (histórico)
  function fcReimprimir(id, i){ const s = ctx.getS(), p = (s.facp || []).find((x) => x.id === id), sn = p && (p.fcost || [])[+i]; if (sn) fcImprimir(fcDoc(sn), sn.arq || fcArq(sn.of + ' - ' + sn.prod)); }
  window.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('[data-fcost],[data-fcgerar],[data-fcsug],[data-fcvolta],[data-fcre]'); if (!t) return; e.stopPropagation(); e.preventDefault();
    if (t.dataset.fcost) { fcAbrir(t.dataset.fcost); return; }
    if (t.dataset.fcgerar) { fcGerar(); return; }
    if (t.dataset.fcre) { const [id, i] = t.dataset.fcre.split('|'); fcReimprimir(id, i); return; }
    if (t.dataset.fcsug) { fcLer(); const D = fcDados(); if (D.sug != null) view.fcost.tot = num(D.sug); fcRender(); return; }
    if (t.dataset.fcvolta) { fcLer(); view.modal = 'facp'; render(); } }, true);
  // redesenha a ficha mantendo a rolagem (o clique em Completo/Parcial jogava a tela para cima)
  function fcRender(){ const host = document.getElementById('modalHost'), all = host ? [...host.querySelectorAll('*')] : [], sc = [];
    all.forEach((el, i) => { if (el.scrollTop > 0) sc.push([i, el.scrollTop]); }); const wy = window.scrollY;
    render(); const all2 = host ? [...document.getElementById('modalHost').querySelectorAll('*')] : []; sc.forEach(([i, v]) => { if (all2[i]) all2[i].scrollTop = v; }); window.scrollTo(0, wy); }
  document.addEventListener('change', (e) => { if (view.modal === 'facpFCost' && e.target && e.target.dataset && (e.target.dataset.fcinc != null || e.target.dataset.fcpt != null)) { fcLer(); fcRender();
    const ta = e.target.dataset.fcpt != null && e.target.value === 'parcial' && document.getElementById('fc_ptobs_' + e.target.name.replace('fc_pt_', '')); if (ta) ta.focus({ preventScroll: true }); } });
  document.addEventListener('input', (e) => { if (view.modal === 'facpFCost' && e.target && e.target.dataset && (e.target.dataset.fcg != null || e.target.dataset.fct != null)) { fcLer(); cpRerender(e.target.id); } });
  document.addEventListener('input', (e) => { if (view.modal === 'facpFCost' && e.target && e.target.id === 'fc_mo') { fcLer(); const D = fcDados(), el = document.getElementById('fc_tot'); if (el && D.sug != null) el.placeholder = num(D.sug); } });
  // linha do Acompanhamento e card da OS: botão e situação da ficha
  const fcBtn = (p) => { const n = (p.fcost || []).length; return '<button type="button" class="lnk fc-lk" data-fcost="' + esc(p.id) + '" title="Gerar a ficha de costura para a assessoria">' + (n ? 'Ficha de costura ✓ ' + dm(String(p.fcost[n - 1].em).slice(0, 10)) : 'Gerar ficha de costura') + '</button>'; };
  function fcHistHtml(p){ const L = p.fcost || []; if (!L.length) return '';
    return '<div class="fc-hist"><b>Fichas de costura</b>' + L.map((sn, i) => '<span>' + esc(dmy(String(sn.em).slice(0, 10))) + ' · ' + esc(sn.quem || '') + ' · ' + int(sn.qtd) + ' pç <button type="button" class="lnk" data-fcre="' + esc(p.id) + '|' + i + '">abrir PDF</button></span>').slice().reverse().join('') + '</div>'; }

  // Alocação: produção e pré-produção da mesma referência MRBL ficam juntas na lista e podem ser alocadas de uma vez
  function alJuntos(p){ const s = ctx.getS(), r = fcRef(p); if (!r) return [];
    return (s.facp || []).filter((x) => x.id !== p.id && fcRef(x) === r && facpAAlocar(x)); }
  function alOrdena(L){ const ord = new Map(); L.forEach((p, i) => { const r = fcRef(p); if (r && !ord.has(r)) ord.set(r, i); });
    return L.map((p, i) => ({ p, i, k: fcRef(p) && ord.has(fcRef(p)) ? ord.get(fcRef(p)) : i })).sort((a, b) => a.k - b.k || fcPre(a.p) - fcPre(b.p) || a.i - b.i).map((x) => x.p); }
  function alGrupoCls(L, i){ const r = fcRef(L[i]); if (!r) return ''; const pr = i > 0 && fcRef(L[i - 1]) === r, nx = i < L.length - 1 && fcRef(L[i + 1]) === r;
    return pr || nx ? ' fa-gj' + (pr ? '' : ' fa-gj1') + (nx ? '' : ' fa-gjN') : ''; }
  function alJuntoCel(p, L, i){ const r = fcRef(p), pre = fcPre(p) ? ' <span class="chip c-info fa-pre">pré-produção</span>' : ''; if (!r) return pre;
    const pr = i > 0 && fcRef(L[i - 1]) === r; if (pr) return pre; const j = alJuntos(p).filter((x) => L.includes(x)); if (!j.length) return pre;
    return pre + '<button type="button" class="lnk fa-junto" data-aljunto="' + esc([p.id].concat(j.map((x) => x.id)).join(',')) + '" title="Abre a alocação desta OS já com as outras da mesma Referência MRBL">Alocar junto com OS ' + esc(j.map((x) => x.os).join(', ')) + '</button>'; }
  window.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('[data-aljunto]'); if (!t) return; e.stopPropagation(); e.preventDefault();
    const ids = t.dataset.aljunto.split(','); facpAlAbrir(ids[0]); if (view.facpAl) { view.facpAl.junto = ids.slice(1); render(); } }, true);
  const alIniCampo = (A) => '<label class="ffv"><span>Início da costura <small class="fc-mut">(opcional)</small></span><input type="date" id="fal_saida" max="' + HOJE + '" value="' + esc(A.saida || '') + '" title="Se já chegou na assessoria. Pode preencher depois."></label>';
  const alIniErro = (A) => !A.saida ? '' : A.saida > HOJE ? 'O início da costura não pode ser no futuro.' : ''; // data acordada antes do início é permitida, só sinalizada (QA 15/12)
  function alIniAplica(x, A){ if (!A.saida || x.saida) return; x.saida = A.saida; cpLog(x, 'Chegou na assessoria ' + x.oficina + ' em ' + dmy(A.saida) + ' (registrado na alocação)'); }
  function alJuntoBox(A){ const s = ctx.getS(), p = (s.facp || []).find((x) => x.id === A.id); if (!p) return ''; const j = alJuntos(p); if (!j.length) return '';
    const on = A.junto || []; return '<div class="fa-jbox"><span>Mesma referência <b>' + esc(p.refStoffa) + '</b> também a alocar — vai junto, inteira, para a mesma assessoria, data acordada e mão de obra:</span>' +
      j.map((x) => '<label><input type="checkbox" data-aljt="' + esc(x.id) + '"' + (on.includes(x.id) ? ' checked' : '') + '> OS ' + esc(x.os) + ' · ' + esc(fcPre(x) ? 'Pré-produção' : (fcCanal(x) || 'Produção')) + ' · ' + int(x.qtd) + ' pç</label>').join('') + '</div>'; }
  document.addEventListener('change', (e) => { if (view.modal === 'facpAloc' && view.facpAl && e.target && e.target.dataset && e.target.dataset.aljt != null) {
    const A = view.facpAl, id = e.target.dataset.aljt; A.junto = (A.junto || []).filter((x) => x !== id); if (e.target.checked) A.junto.push(id); } });
  // depois de alocar a principal: as marcadas vão inteiras para o mesmo destino
  function alJuntoAplica(A, dest, bg, mo, principal){ const s = ctx.getS(); (A.junto || []).forEach((id) => { const x = (s.facp || []).find((y) => y.id === id); if (!x || facpSit(x)[0] !== 'alocar') return;
    x.oficina = dest; x.bg = bg ? 1 : 0; if (!bg && !isNaN(mo)) x.mo = mo; x.acordada = A.acordada; alIniAplica(x, A);
    cpLog(x, 'Alocado para ' + dest + (bg ? ' (PCP BG)' : '') + ' · ' + int(x.qtd) + ' pç · acordada ' + dmy(A.acordada) + (bg || isNaN(mo) ? '' : ' · mão de obra ' + num(mo) + '/pç') + ' · junto com a OS ' + principal.os); }); }

  const MODAIS = { facp: () => facpModal(), facpAloc: () => facpAlModal(), facpMv: () => facpMvModal(), facpCap: () => facpCapModal(), facpFU: () => facpFUModal(), facpRes: () => facpResModal(),
    facpRank: () => facpRankModal(), facpRealoc: () => facpRealocModal(), facpAcAlt: () => facpAcAltModal(), facpFicha: () => facpFichaModal(), facpFUNa: () => facpFUNaModal(),
    facpDel: () => facpDelModal(), facpFat: () => facpFatModal(), facpAtr: () => facpAtrModal(), facpFx: () => facpFxModal(), facpKpi: () => facpKpiModal(), facpPg: () => facpPgModal(), facpOfCad: () => ofCadModal(), facpFCost: () => fcModal() };

  // filtros com busca das tabelas (mesma lista da Diretoria): fk = quadros do topo, fa = Alocação/Acompanhamento
  function msfDef(key){
    const p = String(key || '').split(':');
    if (p[0] === 'fk') { const A = view.facpKF || (view.facpKF = {}), k = p[1]; if (!Array.isArray(A[k])) A[k] = []; return { get: () => A[k], set: (a) => { A[k] = a; }, opts: () => { const o = (view.facpKOpc || {})[k] || []; return A.ord && A.ord.k === k && A.ord.d === 'desc' ? o.slice().reverse() : o; },
      sort: { get: () => A.ord && A.ord.k === k ? A.ord.d : '', set: (d) => { A.ord = A.ord && A.ord.k === k && A.ord.d === d ? null : { k, d }; } } }; }
    if (p[0] === 'fa') { const A = facpAlF(), k = p[1]; return { get: () => A[k], set: (a) => { A[k] = a; }, opts: () => { const o = (view.facpAlOpc || {})[k] || []; return A.ord && A.ord.k === k && A.ord.d === 'desc' ? o.slice().reverse() : o; },
      sort: { get: () => A.ord && A.ord.k === k ? A.ord.d : '', set: (d) => { A.ord = A.ord && A.ord.k === k && A.ord.d === d ? null : { k, d }; } } }; }
    return null;
  }
  // =====================================================================
  // Data acordada no passado ou antes da chegada na assessoria: permitido, mas sinalizado ao preencher (QA 15/12/2026)
  // =====================================================================
  const ACW_CAMPOS = [['fal_acord', 'fal_saida'], ['fpe_acord2', 'fpe_saida2'], ['fpe_acordada', 'fpe_saida'], ['fmv_acord', 'fmv_data']];
  const acwTexto = (acord, cheg) => { const av = [];
    if (acord && acord < HOJE) av.push('A data acordada já passou: o pedido vai aparecer como atrasado.');
    if (acord && cheg && acord < cheg) av.push('A data acordada é antes da chegada na assessoria (' + dmy(cheg) + ').');
    return av.join(' '); };
  function acwCheck(){ const host = document.getElementById('modalHost'); if (!host) return;
    ACW_CAMPOS.forEach(([ac, ch]) => { const i = host.querySelector('#' + ac); if (!i) return;
      const c = host.querySelector('#' + ch), t = acwTexto(i.value, c ? c.value : '');
      let w = i.parentElement.querySelector('.fa-acw[data-acw="' + ac + '"]');
      if (!t) { if (w) w.remove(); return; }
      if (!w) { w = document.createElement('small'); w.className = 'fa-acw'; w.dataset.acw = ac; w.setAttribute('role', 'status'); i.insertAdjacentElement('afterend', w); }
      w.textContent = '⚠ ' + t; }); }
  ['input', 'change'].forEach((ev) => document.addEventListener(ev, (e) => { const id = e.target && e.target.id; if (!id || !ACW_CAMPOS.some((x) => x.includes(id))) return; acwCheck(); setTimeout(acwCheck, 60); }));
  return {
    telas: PCPSP_TELAS, msfDef, acwTexto,
    // link direto (15/12/2026): abre o card do pedido e diz qual pedido está aberto
    abrirPedido(id){ const p = (ctx.getS().facp || []).find((x) => x.id === id); if (!p) return false; view.facpCardVolta = null; view.facpEd = JSON.parse(JSON.stringify(p)); view.facpDel = false; view.modal = 'facp'; render(); return true; },
    itemAtual: () => (view.modal === 'facp' && view.facpEd && view.facpEd.id ? view.facpEd.id : null),
    prepara, antesDeSalvar, ploSincroniza,
    // primeira carga: cria os pedidos que faltam com o que o servidor já mandou e pede uma leitura nova (se passou de 15 min)
    iniciar(){ const s = ctx.getS(); if (!s.pcp) return; prepara(); const n = ploSincroniza(); if (n) domAnt = fDom(); if (n) ctx.salvarCom('PCP: ' + n + (n === 1 ? ' pedido atualizado' : ' pedidos atualizados') + ' pelo Ploomes');
      ploPronto = new Promise((res) => { ploPrimeiraFim = res; }); setTimeout(ploPrimeiraOk, 25000); // não prende a tela se o Ploomes demorar
      ploAtualizar(false); if (!ploLendo) ploPrimeiraOk(); },
    pronto: () => !ploPrimeiraFim,
    esperarPronto: () => ploPronto || Promise.resolve(),
    render(){
      const s = ctx.getS(); if (!s.pcp) { document.getElementById('app').innerHTML = '<div class="today"><h1>PCP</h1></div><p>Sem acesso ao PCP.</p>'; return; }
      const gs = document.getElementById('gSearch'); if (gs) gs.closest('.gsearch').hidden = true;
      if (facpF().vis === 'prod') { renderProd(); return; }
      if (facpF().vis === 'acab') { renderAcab(); return; }
      renderFacp();
    },
    cfgOf: () => cadHtml(),
    // a mesma ficha técnica, montada para outra tela (Diretoria › Showroom). Não tirar: o Showroom usa.
    fichaDoc: (D, titulo) => fichaDoc(D, { titulo }),
    ehModal: (m) => Object.prototype.hasOwnProperty.call(MODAIS, m || ''),
    modal(){ const f = MODAIS[view.modal]; return f ? f() : ''; },
    // menu: os três itens apontam para a mesma tela, cada um numa visão
    nav(b){ const F = facpF(); F.vis = b.dataset.facpvis; if (F.vis === 'prod' || F.vis === 'acab') { view.modal = null; return; } if (F.vis === 'hist') F.hsub = 'des'; if (F.vis === 'aloc') F.asub = 'aloc'; view.modal = null; },
    pressed: (b) => b.dataset.tela === view.tela && (!b.dataset.facpvis || b.dataset.facpvis === facpF().vis),
    // número no menu: produtos para alocar
    badge(){ const nb = document.getElementById('navAlocN'); if (!nb) return; let n = 0; try { if (ctx.getS().pcp) { ensureFacp(); n = S.facp.filter((p) => !p.bg && !p.fora && facpAAlocar(p)).length; } } catch (e) {}
      nb.hidden = !n; nb.textContent = n ? String(n) : ''; nb.title = n ? n + (n === 1 ? ' produto para alocar' : ' produtos para alocar') : ''; nb.parentElement.setAttribute('aria-label', 'Alocação' + (n ? ', ' + n + ' para alocar' : '')); },
    depois(){ try { facpPvRows(); } catch (e) {} }
  };
}

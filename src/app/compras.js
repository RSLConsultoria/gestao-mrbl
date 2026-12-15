// Compras (Solicitações de compras e Devoluções), portado do protótipo aprovado (10/12/2026).
// Gerado por build_cmp.py a partir do bloco "COMPRAS" do protótipo; o que mudou em relação a ele:
//  - as faltas e as caixas que saíram do almoxarifado vêm do servidor (planilha que o n8n alimenta: FALTANTES e
//    CAIXAS GANHAS), sem dados de exemplo; o que Compras cria ou muda fica nas abas Cmp* e na Config cmpCfg;
//  - a prioridade usa o lead time e a previsão de faturamento da OS no funil Produção do Ploomes (S.cmpPlo);
//  - só Solicitações de compras no menu (Devoluções saiu em 10/12/2026);
//  - a lista de filtro com busca é a mesma da Diretoria (msfDef exportado).
/* eslint-disable */
// Devoluções ficou fora da produção a pedido do Lucca (10/12/2026); o código continua aqui, sem tela no menu.
export const CMP_TELAS = ['cpf'];
export const CMP_TITULO = { cpf: 'Solicitações de compras' };

export function criarCompras(ctx){
  const { view, render, act, toast, save, esc, money, num, dm, dmy, iso, parse, addDays, agora, quando, HOJE, TODAY, pad, parseVal, cbxOpen, cbxClose, loadJs, baixar } = ctx;
  const S = new Proxy({}, { get: (_, k) => ctx.getS()[k], set: (_, k, v) => { ctx.getS()[k] = v; return true; }, has: (_, k) => k in ctx.getS(), deleteProperty: (_, k) => { delete ctx.getS()[k]; return true; } });
  // Compra registrada (Realizar compra) vira conta em Contas a pagar, em destaque (cmpNovo) até o financeiro conferir.
  // Vencimento: data do pagamento informada no pedido (sem ela, a previsão de entrega). Parcelado: uma conta por mês.
  // Categoria: suprimentos em Despesas administrativas › Material uso consumo; faltas em Fornecedores (CMV); o financeiro ajusta.
  function cpContasPagar(p, forn, dCompra){
    if (p.solA === 'CLIENTE' || !(+p.valor > 0) || !Array.isArray(S.contas)) return;
    if (S.contas.some((c) => c.cmpPed === p.id)) return;
    const pg = p.pagto || {}, n = pg.forma === 'parcelado' && +pg.parcelas > 1 ? +pg.parcelas : 1, d0 = pg.data || p.prev || dCompra || HOJE;
    const sup = (p.itens || []).length && p.itens.every((i) => i.orig === 'sup' || cpIsSup(i.os));
    const cat = sup ? 'DESPESAS ADMINISTRATIVA' : 'FORNECEDORES (CMV)', sub = sup ? 'MATERIAL USO CONSUMO' : 'FORNECEDORES';
    const mes = (iso0, k) => { const [y, m, dd] = iso0.split('-').map(Number), x = new Date(y, m - 1 + k, 1), ult = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); return iso(new Date(x.getFullYear(), x.getMonth(), Math.min(dd, ult))); };
    const parte = Math.floor((+p.valor / n) * 100) / 100;
    for (let k = 0; k < n; k++) {
      const v = Array.isArray(pg.valores) && pg.valores[k] > 0 ? +pg.valores[k] : k === n - 1 ? Math.round((+p.valor - parte * (n - 1)) * 100) / 100 : parte, dt = (Array.isArray(pg.datas) && pg.datas[k]) || mes(d0, k);
      const c = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), data: dt, orig: null, forn, cat, sub, valor: v, pago: false, pagoEm: null, hist: [],
        cmpNovo: 1, cmpPed: p.id, cmpParc: n > 1 ? (k + 1) + '/' + n : '', log: [{ txt: 'Criada por Compras: ' + p.id + (p.verup ? ' (VERUP ' + p.verup + ')' : '') + (n > 1 ? ' · parcela ' + (k + 1) + '/' + n : '') + ' · vencimento ' + dmy(dt) + ' · ' + money(v), em: agora(), por: S.user }] };
      S.contas.push(c);
    }
    cpLog(p, 'Enviado para Contas a pagar' + (n > 1 ? ' em ' + n + ' parcelas' : '') + ' · ' + money(+p.valor) + ' · vencimento ' + dmy(d0) + ' · para o financeiro conferir');
  }
  // cadastro de fornecedor aberto pelo "+ Criar novo fornecedor" da lista (por cima do modal aberto)
  function cpFornNovoHTML(){ const fn = view.cpFornNovo; if (!fn) return '';
    const f = (lab, id, v, ph) => '<label class="ffv"><span>' + lab + '</span><input id="' + id + '" value="' + esc(v || '') + '" placeholder="' + esc(ph || '') + '" autocomplete="off"></label>';
    return cpShell('Compras · fornecedores', 'Novo fornecedor', '<div class="fbody cpsubf">' + f('Nome *', 'cpfnN', fn.nome, 'Ex.: Mercado Livre') + f('Telefone', 'cpfnT', '', 'Ex.: (11) 99999-9999') + f('Endereço', 'cpfnE', '', 'Rua, número, bairro') + f('Cidade', 'cpfnC', '', 'Ex.: São Paulo') + '</div>',
      '<span class="grow"></span><button type="button" class="btn y" data-cp="fornNovoSalvar">Salvar fornecedor</button>', '', true).replace('data-cp="subx"', 'data-cp="fornNovoX"'); }
  document.addEventListener('cbxcria', (e) => { const t = e.target; if (!t || !/^cp[gs]Forn$/.test(t.id)) return; view.cpFornNovo = { campo: t.id, nome: t.value.trim() }; render(); setTimeout(() => { const n = document.getElementById(view.cpFornNovo && view.cpFornNovo.nome ? 'cpfnT' : 'cpfnN'); if (n) n.focus(); }, 0); });
  // faltas marcadas no card da caixa para entrar no pedido (começa com todas; o que ficar desmarcado continua como falta)
  function cpCxSel(c){ const v = view.cpCxSel; if (!v || v.key !== c.key) view.cpCxSel = { key: c.key, ids: [] };
    const ab = new Set(c.abertos.map((f) => f.id)); view.cpCxSel.ids = view.cpCxSel.ids.filter((id) => ab.has(id)); return new Set(view.cpCxSel.ids); }
  document.addEventListener('change', (e) => { const t = e.target; if (!t.dataset || !(t.dataset.cpcxsel || t.dataset.cpcxall) || !view.cpCxSel) return; e.stopPropagation();
    const c = cpCaixas(cpPedMap()).find((x) => x.key === view.cpCxSel.key); if (!c) return; const s = cpCxSel(c);
    if (t.dataset.cpcxall) view.cpCxSel.ids = t.checked ? c.abertos.map((f) => f.id) : []; else { if (t.checked) s.add(t.dataset.cpcxsel); else s.delete(t.dataset.cpcxsel); view.cpCxSel.ids = c.abertos.map((f) => f.id).filter((id) => s.has(id)); }
    render(); }, true);
  let cpWaManual = 0;   // resposta do diretor registrada direto na prévia, sem enviar pelo WhatsApp
  const pxDias = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  // =====================================================================
  // COMPRAS (migrado do PCP MRBL): Solicitação de faltas do almoxarifado,
  // Suprimentos e Devoluções. Tudo em S.cp; telas cpf, cps e cpd.
  // =====================================================================
  const CP_TELAS = { cpf: 'Solicitações de compras', cpd: 'Devoluções' };
  const cpTela = () => /^cp[fsd]$/.test(view.tela);
  const CP_ETQ = { saiu: 'Saiu do almoxarifado com falta', antes: 'Faltas lançadas antes do corte', pos: 'Faltas lançadas pós corte real', sup: 'Solicitação de suprimentos' };
  const CP_ETQC = { saiu: 'Saída de almoxarifado', antes: 'Antes do corte', pos: 'Corte real', sup: 'Suprimentos' };
  const CP_LOCAIS = ['Bragança', 'São Paulo', 'Assessoria', 'Cliente'];
  const CP_TIPOS = [
    ['etiqueta', 'Etiquetas', /^(ETIQ|ETQ|CODIGO DE BARRA|ADESIVO)/],
    ['tag', 'Tags e lacres', /^(TAG|LACRE|PIERCING|TRAVA)/],
    ['ziper', 'Zíperes e puxadores', /^(ZIPER|ZIPPER|PUXADOR|CURSOR|FECHO)/],
    ['botao', 'Botões e metais', /^(BOTAO|BOTOES|COLCHETE|ARGOLA|FIVELA|ILHOS|ILHOES|REBITE|GANCHO|PRESSAO|ENTREMEIO)/],
    ['linha', 'Linhas', /^(LINHA|FIO)/],
    ['vies', 'Viés, fitas e cordões', /^(VIES|FITA|FITILHO|CORDAO|CADARCO|GALAO|PASSAMANARIA|ALCA)/],
    ['elastico', 'Elásticos', /^(ELASTICO|LASTEX)/],
    ['ponteira', 'Ponteiras', /^(PONTEIRA|PONT\b)/],
    ['embalagem', 'Embalagem', /^(SACO|SAQUINHO|ENVELOPE|CABIDE|KIT|CAIXA|PAPEL)/],
    ['entretela', 'Entretelas e forros', /^(ENTRETELA|FORRO|TELA)/]
  ];
  const CP_SUP_ET = [['requisicao', 'Solicitação de suprimentos', 'Pedidos internos de compra entram aqui. Cotações são opcionais.'], ['aprovacao', 'Aguardando aprovação', 'Requisições esperando o ADM aprovar.'], ['pedido', 'Aguardando chegada do pedido', 'Compras realizadas, esperando o material chegar.'], ['recebido', 'Recebido', 'Compras recebidas nos últimos 30 dias.']];
  const CP_DEV_ET = [['recebida', 'Sobra recebida em Compras', 'Sobras de tecido, aviamentos etc. que precisam voltar para a Veste entram aqui.'], ['aguardando_nf', 'Aguardando NF do Financeiro', 'Financeiro acionado para emitir a NF de devolução.'], ['nf', 'NF emitida · pronta para devolver', 'NF de devolução emitida; falta enviar a sobra.'], ['devolvida', 'Devolvida à Veste', 'Devoluções concluídas nos últimos 30 dias.']];
  const CP_DEV_TIPOS = ['Tecido', 'Aviamento', 'Linha', 'Etiqueta', 'Embalagem', 'Outro'];
  const CP_PRIO = { '': 0, BAIXA: 1, MEDIA: 2, ALTA: 3, MUITO_ALTA: 4 };
  const CP_PRION = { BAIXA: 'baixa', MEDIA: 'média', ALTA: 'alta', MUITO_ALTA: 'muito alta' };
  const CP_PRIOC = { BAIXA: 'p-b', MEDIA: 'p-m', ALTA: 'p-a', MUITO_ALTA: 'p-ma' };
  const XSVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const LIXO = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>';

  const r2 = (v) => Math.round((+v || 0) * 100) / 100;
  const cpN = (v) => r2(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const cpNorm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const cpTipo = (nome) => { const n = cpNorm(nome).replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); const c = CP_TIPOS.find((x) => x[2].test(n)); return c ? c[0] : 'outros'; };
  const cpTipoNome = (k) => (CP_TIPOS.find((x) => x[0] === k) || [k, 'Outros'])[1];
  const cpSec = (s) => s === 'SUP' ? 'Suprimentos' : s === 'ACABAMENTO' ? 'Acabamento' : 'Costura';
  // solicitações de suprimentos (material da fábrica, sem OS) entram como faltas de uma "caixa" SUP com o nº da solicitação no lugar da OS
  const cpIsSup = (os) => !!(S.cp && S.cp.caixas && S.cp.caixas[String(os) + '|SUP']);
  const cpOsL = (os) => cpIsSup(os) ? 'Suprimentos ' + os : 'OS ' + os;
  const cpOsJ = (L) => { const a = L.filter((x) => !cpIsSup(x)), b = L.filter(cpIsSup); return [a.length ? 'OS ' + a.join(', ') : '', b.length ? 'Suprimentos ' + b.join(', ') : ''].filter(Boolean).join(' · '); };
  // tipo de demanda (faixa colorida no topo do card): suprimentos = roxa; só tecido/entretela = amarela; aviamento = laranja
  const CP_TEC_RX = /^(TECIDO|MALHA|TRICOLINE|SARJA|LINHO|JEANS|DENIM|VISCOSE|CREPE|SEDA|CETIM|ALGODAO|MOLETOM|TULE|RENDA|VELUDO|SUEDE|POPELINE|CHIFFON|OXFORD|GABARDINE|ORGANZA|TRICO|MOUSSELINE|ENTRETELA|FORRO|TELA)\b/;
  const cpDem = (its) => { const L = (its || []).filter(Boolean); if (!L.length) return ''; if (L.some((i) => i.sup || i.sec === 'SUP' || cpIsSup(i.os))) return 'sup'; return L.every((i) => i.tecido || CP_TEC_RX.test(cpNorm(i.item || '').trim())) ? 'tec' : 'avi'; };
  const cpDemCls = (its) => { const d = cpDem(its); return d ? ' dm-' + d : ''; };
  // recebimentos parciais do pedido: cada registro guarda quanto chegou de cada item (pela posição do item) e a conferência
  const cpRecJa = (p, k) => (p.recs || []).reduce((a, r) => a + (+((r.itens || {})[k]) || 0), 0);
  const cpRecFalta = (p, k) => Math.max(0, r2((+p.itens[k].qtd || 0) - cpRecJa(p, k)));
  const cpRecInfo = (p) => { const n = p.itens.length, ok = p.itens.filter((i, k) => cpRecFalta(p, k) <= 0).length, alg = p.itens.filter((i, k) => cpRecJa(p, k) > 0).length; return { n, ok, alg, parcial: (p.recs || []).length > 0 && ok < n }; };
  const cpSubId = (p) => { const n = S.cp.pedidos.filter((x) => x.paiId === p.id).length; return p.id + '-' + String.fromCharCode(65 + n); };
  function cpRecConcluir(p, r, extra){ p.etapa = 'concluido'; p.etapaDesde = agora(); p.rec = { data: r.d, local: r.lo, quem: r.qm, em: agora(), por: S.user, conf: r.cf, obs: r.ob };
    cpLog(p, (extra ? extra + ' · ' : '') + 'Recebido em ' + dmy(r.d) + ' · ' + r.lo + ' · recebido por ' + r.qm + ' · ' + (r.cf === 'div' ? 'conferência com divergência' : 'conferência ok') + '. Baixa dada nas caixas.' + (r.ob ? '\nObs: ' + r.ob : '')); view.cpSub = null; }
  const CP_PAGS = ['À vista', 'PIX', 'Boleto 28 dias', '30 dias', '30/60 dias', '30/60/90 dias', 'Cartão de crédito', 'Parcelado no cartão'];
  const CP_PROB = [['qtd', 'Quantidade diferente'], ['errado', 'Item ou cor errado'], ['avaria', 'Veio com avaria'], ['outro', 'Outro problema']];
  const CP_ACAO = [['troca', 'Trocar com o fornecedor'], ['devolver', 'Devolver ao fornecedor'], ['acionar', 'Acionar o fornecedor (cobrar ou abater)'], ['recomprar', 'Comprar de novo'], ['aceitar', 'Aceitar assim mesmo']];
  const cpProbNome = (v) => (CP_PROB.find((x) => x[0] === v) || [v, v])[1];
  const cpAcaoNome = (v) => (CP_ACAO.find((x) => x[0] === v) || [v, v])[1];
  const cpProbN = (p) => (p.itens || []).filter((i) => i.prob && !i.prob.resolvido && !i.prob.liberado).length;
  function cpItensTab(p, os){
    return '<table class="cprpt cpvis"><colgroup><col><col style="width:130px"><col style="width:70px"><col style="width:84px"></colgroup><thead><tr><th>Item</th><th>Cor</th><th>Entrega</th><th class="r">Qtd.</th></tr></thead><tbody>' +
      os.map((o) => { const pr = cpPrio(o), its = p.itens.filter((i) => i.os === o), i0 = its[0], sup = cpIsSup(o), sm = sup ? cpSupM(o + '|SUP') : null, pl = sup ? null : cpPlo(o);
        const lt = sup ? (sm && sm.necessidade ? 'precisa até ' + dm(sm.necessidade) : '') : pl && pl.lead ? 'lead time ' + dmy(pl.lead) : 'sem lead time';
        return '<tr class="cprpos"><td colspan="4"><b class="num">' + esc(cpOsL(o)) + '</b> <span>' + esc(sup ? (sm && sm.titulo) || i0.peca || '' : (i0.peca || '') + ' · ' + cpSec(i0.sec) + ' · ' + i0.cli) + '</span><em>' + (lt ? '<span class="' + (pl && pl.lead && pl.lead < HOJE ? 'cplate' : '') + '">' + esc(lt) + '</span>' : '') + (pr.niv ? ' · <b class="cpvpr ' + CP_PRIOC[pr.niv] + '">prioridade ' + CP_PRION[pr.niv] + '</b>' : '') + '</em></td></tr>' +
          its.map((i) => { const k = p.itens.indexOf(i), late = p.etapa === 'aguardando' && (i.prev || p.prev) < HOJE, pbx = i.prob && !i.prob.resolvido;
            return '<tr class="cprpr' + (pbx ? ' bad' : '') + '"><td title="' + esc(i.item) + '">' + (pbx ? '<b class="cplate">⚠</b> ' : '') + esc(i.item) + '</td><td class="cprpc">' + ((i.cor || i.corCod) ? esc(cpCorTxt(i)) : '—') + '</td><td class="num' + (late ? ' cplate' : '') + '">' + dm(i.prev || p.prev) + '</td><td class="r num">' + cpN(i.qtd) + ' ' + esc(i.un) + '</td></tr>' +
              (pbx ? '<tr class="cprpx"><td colspan="4">' + cpProbBox(p, i, k) + '</td></tr>' : ''); }).join(''); }).join('') + '</tbody></table>';
  }
  function cpProbBox(p, i, k){ const pb = i.prob, ac = pb.acoes || [];
    return '<div class="cpprobx"><div class="cpprobh">⚠ <b>' + esc(cpProbNome(pb.tipo)) + '</b> · ' + esc(pb.desc) + ' <small>conferido em ' + dm(pb.data) + ' por ' + esc(pb.por) + '</small></div>' +
      (ac.length ? '<ul class="cpproba">' + ac.map((a) => '<li><b>' + esc(cpAcaoNome(a.acao)) + '</b>' + (a.obs ? ' · ' + esc(a.obs) : '') + ' <small>' + quando(a.em) + ' por ' + esc(a.por) + '</small></li>').join('') + '</ul>' : '') +
      (p.etapa !== 'aguardando' ? '' : pb.liberado ? '<div class="cpprobok">✓ Resolvido em ' + dm(String(pb.liberado).slice(0, 10)) + (pb.libPor ? ' por ' + esc(pb.libPor) : '') + ' · item liberado para registrar o recebimento de novo</div>' : ac.length ? '<div class="cpprobr"><span>Ação definida. Quando o problema estiver resolvido, marque aqui para liberar o recebimento do item.</span><button type="button" class="btn sm cpresbtn" data-cp="probRes:' + k + '">✓ Marcar como resolvido</button></div>' : '<div class="cpprobf"><select id="cpPbA' + k + '"><option value="">O que vai ser feito?</option>' + CP_ACAO.map(([v, t]) => '<option value="' + v + '">' + t + '</option>').join('') + '</select><input id="cpPbO' + k + '" placeholder="Detalhe (opcional): prazo da troca, contato, NF de devolução…"><button type="button" class="btn sm" data-cp="probAcao:' + k + '">Registrar</button></div>') + '</div>'; }
  // quantidade que faltava na produção quando o pedido foi feito (pedidos novos guardam; antigos: falta atual, se houver)
  const cpRecFaltava = (it) => it.falta != null ? +it.falta : null;
  // itens marcados com quantidade que chegou diferente do que falta receber
  function cpRecDifN(s){ const p = s && S.cp.pedidos.find((x) => x.id === s.id); if (!p || !s.qc) return 0; return p.itens.filter((it, k) => (s.modo === 'tudo' || (s.mk || {})[k]) && s.qc[k] != null && cpParseQ(s.qc[k]) !== cpRecFalta(p, k)).length; }
  function cpRecCab(){ const s0 = view.cpSub; if (!s0) return; const g = (id) => { const e = document.getElementById(id); return e ? e.value : null; }; const d = g('cpsData'), lo = g('cpsLocal'), qm = g('cpsQuem'); if (d != null) s0.d = d; if (lo != null) s0.lo = lo; if (qm != null) s0.qm = qm; }
  const CP_CONF = [['ok', 'Conferido, está certo'], ['qtd', 'Quantidade diferente'], ['errado', 'Item ou cor errado'], ['avaria', 'Veio com avaria']];
  const cpSupM = (key) => (S.cp.caixas[key] || {}).sup || null;
  // Linhas: sempre em gramas e em cones. Quando a caixa não informa um dos dois, estima por CP_G_CONE g por cone (com ≈).
  const CP_G_CONE = 50;
  const cpGpc = (f) => f && f.un === 'cones' && f.faltaG && f.falta ? f.faltaG / f.falta : 0;
  const cpQL = (item, un, q, gpc) => {
    if (!(un === 'g' || un === 'cones') || cpTipo(item) !== 'linha') return cpN(q) + ' ' + un;
    let g, c, eg = '', ec = '';
    if (un === 'g') { g = q; c = Math.max(1, Math.ceil(r2(q) / CP_G_CONE - 1e-9)); ec = '≈'; }
    else { c = q; if (gpc) g = Math.round(q * gpc); else { g = q * CP_G_CONE; eg = '≈'; } }
    return eg + cpN(g) + 'g · ' + ec + cpN(c) + (c === 1 ? ' cone' : ' cones');
  };
  // HTML padrão de quantidade: linha = gramas em cima e cones logo abaixo, alinhados.
  const cpQH = (t) => { t = String(t); if (!t.includes(' · ')) return esc(t); const [a, b] = t.split(' · '); return '<span class="cpqs"><span>' + esc(a) + '</span><span>' + esc(b) + '</span></span>'; };
  const cpQtd = (f, q) => cpQL(f.item, f.un, q, cpGpc(f));
  const cpParseQ = (s) => { const t = String(s == null ? '' : s).trim(); if (!t) return NaN; const v = parseFloat(t.replace(/\./g, '').replace(',', '.')); return isNaN(v) ? NaN : r2(v); };
  const cpLocal = (z) => { if (!z) return ''; if (!/Z$|[+-]\d\d:\d\d$/.test(z)) return String(z).slice(0, 16); const d = new Date(z); return isNaN(d) ? '' : iso(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const cpDias = (desde) => { if (!desde) return null; const d = parse(String(desde).slice(0, 10)); return isNaN(d) ? null : Math.max(0, Math.round((TODAY - d) / 864e5)); };
  const cpDiasTag = (desde) => { const n = cpDias(desde); return n == null ? '' : '<span class="cpd" title="Dias nesta etapa">' + n + 'd</span>'; };
  const cpLog = (o, txt) => { (o.log = o.log || []).push({ em: agora(), por: S.user, txt }); };
  const cpEmailOk = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s).trim());

  // ---------- dados (produção) ----------
  // As faltas e as caixas que saíram do almoxarifado vêm do servidor, lidas da planilha que o n8n alimenta
  // ("MRBL - Acompanhamento falta almoxarifado": FALTANTES e CAIXAS GANHAS). O que Compras cria ou muda fica
  // nas abas Cmp*: pedidos, faltas novas ou alteradas (restante de pedido, suprimentos), chaves (caixas de
  // suprimentos, prioridade manual, cobranças), suprimentos antigos, devoluções, fornecedores e a Config cmpCfg.
  let cpBase = { faltas: new Map(), caixas: {} };
  const cpJ = (o) => JSON.stringify(o);
  const cpSplitCor = (f) => { const mm = f && !f.corCod && /^\s*(\d+)\s+(.+)$/.exec(f.cor || ''); if (mm) { f.corCod = mm[1]; f.cor = mm[2]; } return f; };
  // lead time e previsão de faturamento da OS, do funil Produção do Ploomes (lido pelo PCP)
  const cpPlo = (os) => { const k = String(os).replace(/^0+/, ''); return (S.cmpPlo || []).find((x) => String(x.os).replace(/^0+/, '') === k) || null; };
  const CP_SETORES = ['Corte', 'Costura', 'Acabamento', 'Almoxarifado', 'Expedição', 'Administrativo'];
  function cpMontar(){
    const s = ctx.getS();
    const base = (s.cmpFaltasBase || []).map((f) => cpSplitCor(Object.assign({}, f)));
    cpBase = { faltas: new Map(base.map((f) => [String(f.id), cpJ(f)])), caixas: Object.assign({}, s.cmpCaixasBase || {}) };
    // Falta da planilha que Compras dividiu (pedido menor que a falta): guarda só quanto saiu dela (redu), para a
    // quantidade continuar seguindo o almoxarifado. Falta criada por Compras: objeto inteiro; some quando a falta de
    // origem (fbase) já foi resolvida no almoxarifado.
    const fal = new Map(base.map((f) => [String(f.id), f]));
    (s.cmpFal || []).forEach((x) => { if (!x || x.id == null) return; const id = String(x.id), f = fal.get(id);
      if (cpBase.faltas.has(id)) { if (!f) return; if (x.apagada) { fal.delete(id); return; }
        if (+x.redu) f.falta = Math.max(0, Math.round((f.falta - x.redu) * 100) / 100); if (+x.reduG && f.faltaG) f.faltaG = Math.max(0, Math.round((f.faltaG - x.reduG) * 100) / 100); return; }
      if (x.fbase && !cpBase.faltas.has(String(x.fbase))) return;
      fal.set(id, Object.assign({}, x)); });
    const caixas = JSON.parse(cpJ(cpBase.caixas)), prev = {}, cob = {};
    (s.cmpPlo || []).forEach((x) => { if (x.prevFat) prev[String(x.os)] = { prevFat: x.prevFat, urg: '' }; });
    (s.cmpCh || []).forEach((x) => {
      const id = String(x.id || ''), k = id.slice(3), v = x.v;
      if (id.startsWith('cx:')) caixas[k] = Object.assign({}, caixas[k] || {}, v || {});
      else if (id.startsWith('pv:')) prev[k] = Object.assign({}, prev[k] || {}, v || {});
      else if (id.startsWith('cb:') && v) cob[k] = v;
    });
    const cfg = s.cmpCfg && typeof s.cmpCfg === 'object' ? s.cmpCfg : {};
    s.cp = {
      faltas: [...fal.values()].filter((f) => !f.apagada), caixas, prev, cob,
      pedidos: (s.cmpPed || []).map((x) => Object.assign({}, x)), sup: (s.cmpSup || []).map((x) => Object.assign({}, x)),
      dev: (s.cmpDev || []).map((x) => Object.assign({}, x)), forn: (s.cmpForn || []).map((x) => Object.assign({}, x)),
      emails: Object.assign({ compras: [], ger: [], fin: [], pcp: [] }, cfg.emails || {}), resps: Array.isArray(cfg.resps) ? cfg.resps.slice() : (s.cmpRespsBase || []).slice(),
      adms: Array.isArray(cfg.adms) ? cfg.adms.slice() : [], wa: cfg.wa || { diretor: '', fone: '', lim: {} }, fila: [],
      seq: Object.assign({ ped: 0, pc: 0, rc: 0, dv: 0 }, cfg.seq || {}), setores: Array.isArray(cfg.setores) ? cfg.setores.slice() : CP_SETORES.slice(), supMerged: 1
    };
  }
  // Antes de gravar: o que mudou em S.cp vira as coleções das abas Cmp* (o sincronizador manda só a diferença).
  function cpParaAbas(){
    const s = ctx.getS(); if (!s.cmp || !s.cp) return;
    const c = s.cp;
    s.cmpPed = c.pedidos; s.cmpSup = c.sup; s.cmpDev = c.dev; s.cmpForn = c.forn;
    const vivos = new Set(c.faltas.map((f) => String(f.id)));
    s.cmpFal = c.faltas.filter((f) => cpBase.faltas.get(String(f.id)) !== cpJ(f)).map((f) => { const bj = cpBase.faltas.get(String(f.id)); if (!bj) return f;
        const b0 = JSON.parse(bj); return { id: f.id, os: f.os, sec: f.sec, item: f.item, redu: Math.round(((+b0.falta || 0) - (+f.falta || 0)) * 100) / 100, reduG: Math.round(((+b0.faltaG || 0) - (+f.faltaG || 0)) * 100) / 100 }; })
      .concat([...cpBase.faltas.keys()].filter((id) => !vivos.has(id)).map((id) => { const b0 = JSON.parse(cpBase.faltas.get(id)); return { id, os: b0.os, sec: b0.sec, item: b0.item, apagada: 1 }; }));
    const ch = [];
    Object.keys(c.caixas || {}).forEach((k) => { if (cpJ(c.caixas[k]) !== cpJ(cpBase.caixas[k])) ch.push({ id: 'cx:' + k, v: c.caixas[k] }); });
    Object.keys(c.prev || {}).forEach((k) => { if (c.prev[k] && c.prev[k].urg) ch.push({ id: 'pv:' + k, v: { urg: c.prev[k].urg } }); });
    Object.keys(c.cob || {}).forEach((k) => { if (c.cob[k]) ch.push({ id: 'cb:' + k, v: c.cob[k] }); });
    s.cmpCh = ch;
    s.cmpCfg = { emails: c.emails, resps: c.resps, adms: c.adms, wa: c.wa || null, seq: c.seq, setores: c.setores };
  }
  function ensureCp(){
    if (!S.cp || !Array.isArray(S.cp.faltas)) { cpMontar(); setTimeout(cpFormImportar, 0); }
    const c = S.cp;
    ['pedidos', 'sup', 'dev', 'forn', 'fila', 'resps', 'adms', 'faltas'].forEach((k) => { if (!Array.isArray(c[k])) c[k] = []; });
    ['caixas', 'prev', 'cob'].forEach((k) => { if (!c[k] || typeof c[k] !== 'object') c[k] = {}; });
    c.emails = Object.assign({ compras: [], ger: [], fin: [], pcp: [] }, c.emails || {});
    c.seq = Object.assign({ ped: 0, pc: 0, rc: 0, dv: 0 }, c.seq || {});
    if (!view.cp) view.cp = { f: { q: '', st: '', tipos: [], cli: '', vis: 'kanban' }, s: { q: '', vis: 'kanban', canc: false }, d: { q: '', vis: 'kanban', canc: false }, pf: { cpf: {}, cps: {}, cpd: {} }, sel: [], tipoOpen: false };
  }
  // Numeração: segue o maior número já usado (inclusive os pedidos migrados do software antigo), para dois usuários não repetirem.
  const CP_NUMX = { ped: (p) => p.id, rc: (r) => r.numero, dv: (d) => d.numero };
  const cpNum = (k, pre) => {
    const L = k === 'ped' ? S.cp.pedidos : k === 'rc' ? S.cp.sup : k === 'dv' ? S.cp.dev : [];
    const mx = L.reduce((a, o) => { const m = /^[A-Z]+-(\d+)/.exec(String((CP_NUMX[k] || ((x) => x.id))(o) || '')); return m ? Math.max(a, +m[1]) : a; }, 0);
    S.cp.seq[k] = Math.max(S.cp.seq[k] || 0, mx) + 1; return pre + '-' + String(S.cp.seq[k]).padStart(4, '0');
  };

  // quanto de cada falta já está em pedido (pedidos não cancelados)
  function cpPedMap(){ const m = {}; S.cp.pedidos.forEach((p) => { if (p.etapa === 'cancelado' || p.semCont) return; p.itens.forEach((i) => { m[i.fid] = r2((m[i.fid] || 0) + i.qtd); }); }); return m; }
  const cpAPedir = (f, m) => Math.max(0, r2(f.falta - (m[f.id] || 0)));
  const cpFalta = (id) => S.cp.faltas.find((f) => f.id === id);
  function cpCaixaEt(key, itens){
    if (/\|SUP$/.test(key)) { const L = itens.map((f) => f.lanc).filter(Boolean).sort(); return { et: 'sup', desde: L[0] || '' }; }
    const cx = S.cp.caixas[key];
    if (cx && cx.saiuEm) return { et: 'saiu', desde: cx.saiuEm };
    const pos = itens.filter((f) => f.ciclo !== 'PEDIDO');
    const L = (pos.length ? pos : itens).map((f) => f.lanc).filter(Boolean).sort();
    return { et: pos.length ? 'pos' : 'antes', desde: L[0] || '' };
  }
  const cpOrig = (f) => { if (f.sup) return 'sup'; const cx = S.cp.caixas[f.os + '|' + f.sec]; return cx && cx.saiuEm ? 'saiu' : f.ciclo === 'PEDIDO' ? 'antes' : 'pos'; };
  function cpCaixas(m){
    const by = new Map();
    S.cp.faltas.forEach((f) => { const k = f.os + '|' + f.sec; if (!by.has(k)) by.set(k, []); by.get(k).push(f); });
    const out = [];
    by.forEach((itens, key) => {
      const f0 = itens[0], e = cpCaixaEt(key, itens);
      out.push({ key, os: f0.os, sec: f0.sec, cli: f0.cli, peca: f0.peca, ref: f0.ref, itens, abertos: itens.filter((f) => cpAPedir(f, m) > 0), et: e.et, desde: e.desde });
    });
    return out;
  }
  function cpPrio(os){
    // a data que manda na prioridade é o lead time da OS (produção no Ploomes); sem lead time, usa a previsão de faturamento
    const p = S.cp.prev[os] || {}; let lt = ''; try { if (!cpIsSup(os) && true) { const pl = cpPlo(os); lt = pl && pl.lead ? pl.lead : ''; } } catch (e) { lt = ''; }
    const pf = lt || p.prevFat || '', src = lt ? 'lead' : p.prevFat ? 'fat' : '';
    const dias = pf ? Math.round((parse(pf) - TODAY) / 864e5) : null;
    const auto = dias === null ? '' : dias <= 7 ? 'MUITO_ALTA' : dias <= 15 ? 'ALTA' : dias <= 30 ? 'MEDIA' : 'BAIXA';
    const man = CP_PRIO[p.urg] !== undefined ? (p.urg || '') : '';
    const niv = CP_PRIO[man] > CP_PRIO[auto] ? man : auto;
    return { pf, src, dias, auto, man, niv, rank: CP_PRIO[niv] || 0, ger: niv === 'ALTA' || niv === 'MUITO_ALTA' };
  }
  const cpPrioPill = (p, comFat) => p.niv ? '<span class="cpp ' + CP_PRIOC[p.niv] + '">' + (p.niv === 'MUITO_ALTA' ? '⚠ ' : '') + 'Prioridade ' + CP_PRION[p.niv] + (comFat && p.pf ? (p.src === 'fat' ? ' · fatura ' : ' · lead time ') + dm(p.pf) : '') + '</span>' : '';
  const cpDiasFat = (d) => d === null ? '' : d < 0 ? 'venceu há ' + (-d) + (d === -1 ? ' dia' : ' dias') : d === 0 ? 'é hoje' : 'em ' + d + (d === 1 ? ' dia' : ' dias');
  const cpPrioCmp = (a, b) => { const x = cpPrio(a.os), y = cpPrio(b.os); return y.rank - x.rank || (x.dias == null ? 1e9 : x.dias) - (y.dias == null ? 1e9 : y.dias); };
  const cpCob = (key) => S.cp.cob[key];
  // Cor = cor e código da cor como vêm na explosão (código primeiro).
  const cpCorTxt = (x) => x.corCod ? x.corCod + ' - ' + (x.cor || '') : (x.cor || '');
  const cpCorTd = (x) => x.corCod ? '<b class="num">' + esc(x.corCod) + '</b> - ' + esc(x.cor || '') : esc(x.cor || '—');

  // ---------- "!" nas abas com card novo ----------
  const CPVK = 'mrbl-cp-vistos';
  function cpIds(t){
    if (t === 'cpf') { const m = cpPedMap(); return cpCaixas(m).filter((c) => c.abertos.length).map((c) => c.key); }
    if (t === 'cps') return S.cp.sup.map((r) => r.id);
    return S.cp.dev.map((d) => d.id);
  }
  function cpVistos(){ try { return JSON.parse(localStorage.getItem(CPVK)) || {}; } catch (e) { return {}; } }
  function cpBadges(){
    const all = cpVistos(), mine = all[S.user] || null, novo = {};
    let mudou = false;
    const me = mine || {};
    Object.keys(CP_TELAS).forEach((t) => {
      const ids = cpIds(t);
      if (!mine || view.tela === t || !me[t]) { me[t] = ids; mudou = true; novo[t] = false; }
      else { const s = new Set(me[t]); novo[t] = ids.some((i) => !s.has(i)); }
      const b = document.querySelector('[data-tela="' + t + '"] .cpbadge'); if (b) b.hidden = !novo[t];
    });
    if (mudou) { all[S.user] = me; try { localStorage.setItem(CPVK, JSON.stringify(all)); } catch (e) {} }
    const g = document.querySelector('[data-grptog="cmp"] .cpbadge'); if (g) g.hidden = !Object.values(novo).some(Boolean);
  }

  // ---------- topo ----------
  function cpTopo(){
    const b = document.getElementById('btnNew');
    const n = view.tela === 'cpf' ? (view.cp.f.vis === 'planilha' ? view.cp.sel.length : 0) : 0;
    b.hidden = false;
    b.textContent = view.tela === 'cpf' ? (n ? 'Inserir pedido (' + n + ')' : '+ Novo') : view.tela === 'cps' ? '+ Nova requisição' : '+ Nova devolução';
    const q = document.getElementById('cpQ'), st = view.cp[view.tela.slice(2)];
    if (q) { if (document.activeElement !== q) q.value = st.q || ''; q.placeholder = view.tela === 'cpf' ? 'Buscar OS, solicitação, peça, item, fornecedor ou pedido' : view.tela === 'cps' ? 'Buscar requisição, pedido, item ou fornecedor' : 'Buscar devolução, OS, item ou NF'; }
  }
  const segVis = (k, v) => '<div class="seg sm" role="tablist" aria-label="Visão"><button type="button" role="tab" data-cp="vis:' + k + ':kanban" aria-selected="' + (v === 'kanban') + '">Kanban</button><button type="button" role="tab" data-cp="vis:' + k + ':planilha" aria-selected="' + (v === 'planilha') + '">Planilha</button></div>' + (v === 'planilha' ? '<button type="button" class="btn cpxls" data-cp="planXls" id="cpXls">Exportar Excel</button>' : '');
  const selF = (id, lab, opts, val) => '<label class="cpsel"><span>' + lab + '</span><select id="' + id + '">' + opts.map(([v, t]) => '<option value="' + esc(v) + '"' + (v === val ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>';
  const col = (nome, qtd, cor, vazio, cards, extra) => '<section class="cpcol' + (extra || '') + '"><header><i style="background:' + cor + '"></i><h2>' + esc(nome) + '</h2><b class="num">' + qtd + '</b></header>' + (cards || '<p class="cpvazio">' + esc(vazio) + '</p>') + '</section>';

  function renderCp(){
    ensureCp(); cpTopo();
    if (view.tela === 'cpf') return cpRenderF();
    if (view.tela === 'cps') return cpRenderS();
    return cpRenderD();
  }

  // ======================= FALTAS DO ALMOXARIFADO =======================
  function cpFiltroF(m, soBusca){
    // Na planilha os filtros ficam nas colunas: aqui vale só a busca.
    const F = soBusca ? { q: view.cp.f.q, st: '', cli: '', tipos: [], dem: [] } : view.cp.f, q = cpNorm(F.q).trim(), tipos = new Set(F.tipos);
    const itemOk = (f) => (!tipos.size || tipos.has(cpTipo(f.item)));
    const cx = cpCaixas(m).filter((c) => c.abertos.length).map((c) => Object.assign({}, c, { abertos: c.abertos.filter(itemOk) })).filter((c) => c.abertos.length &&
      (!F.st || c.et === F.st) && (!F.cli || c.cli === F.cli) && (!(F.dem || []).length || F.dem.includes(cpDem(c.itens))) &&
      (!q || cpNorm(c.os + ' ' + c.peca + ' ' + c.cli + ' ' + c.ref + ' ' + c.abertos.map((f) => f.item + ' ' + f.cor).join(' ')).includes(q)));
    const peds = S.cp.pedidos.filter((p) => p.etapa !== 'cancelado' && (soBusca || ['aguardando', 'aprovacao', 'reprovado', 'concluido'].includes(p.etapa) || cpDias(p.rec && p.rec.data) <= 30)).filter((p) =>
      (!F.st || p.itens.some((i) => i.orig === F.st)) && (!(F.dem || []).length || F.dem.includes(cpDem(p.itens))) && (!F.cli || p.itens.some((i) => i.cli === F.cli)) && (!tipos.size || p.itens.some((i) => tipos.has(cpTipo(i.item)))) &&
      (!q || cpNorm(p.id + ' ' + (p.verup || '') + ' ' + p.para + ' ' + p.resp + ' ' + p.itens.map((i) => i.os + ' ' + i.item + ' ' + i.cor + ' ' + i.cli).join(' ')).includes(q)));
    return { cx, peds };
  }
  function cpRenderF(){
    const app = document.getElementById('app'), F = view.cp.f, m = cpPedMap();
    const todas = cpCaixas(m).filter((c) => c.abertos.length), nIt = todas.reduce((a, c) => a + c.abertos.length, 0);
    const ag = S.cp.pedidos.filter((p) => p.etapa === 'aguardando');
    const nSup = todas.filter((c) => c.sec === 'SUP').length, nCx = todas.length - nSup, nItF = todas.filter((c) => c.sec !== 'SUP').reduce((a, c) => a + c.abertos.length, 0);
    let h = '<div class="today"><h1>Solicitações de compras</h1><span class="sub"><b>' + nItF + '</b> ' + (nItF === 1 ? 'falta' : 'faltas') + ' sem pedido em <b>' + nCx + '</b> ' + (nCx === 1 ? 'caixa' : 'caixas') + ' · <b>' + nSup + '</b> ' + (nSup === 1 ? 'solicitação de suprimentos' : 'solicitações de suprimentos') + ' · <b>' + ag.length + '</b> ' + (ag.length === 1 ? 'pedido aguardando' : 'pedidos aguardando') + ' entrega</span>'+'<span class="cpleg" aria-label="Legenda do tipo de demanda"><span><i style="background:#E8730C"></i>Aviamento</span><span><i style="background:#E2B714"></i>Tecido/entretela</span><span><i style="background:#7B4FC9"></i>Suprimentos</span></span>'+'</div>';
    { const al = todas.filter((c) => { const b = cpCob(c.key); return b && b.pcp && !b.visto; });
      if (al.length) h += '<div class="cpalert red cpurg"><b>⚠ Reposição urgente pedida pelo PCP · ' + al.length + (al.length === 1 ? ' caixa' : ' caixas') + '</b>' + al.map((c) => { const b = cpCob(c.key);
        return '<div class="cpurgr"><span><b class="num">OS ' + esc(c.os) + '</b> · ' + esc(c.peca) + ' · ' + cpSec(c.sec) + ' — a peça está ' + esc(b.aloc || 'sendo alocada') + '. Prioridade subiu para <b>muito alta</b>.' + (b.obs ? ' <i>“' + esc(b.obs) + '”</i>' : '') + ' <small>Cobrado ' + quando(b.em) + ' por ' + esc(b.por) + ' · ' + c.abertos.length + (c.abertos.length === 1 ? ' item' : ' itens') + ' sem pedido</small></span><button type="button" class="btn sm" data-cp="cx:' + esc(c.key) + '">Abrir caixa</button><button type="button" class="lnk" data-cpciente="' + esc(c.key) + '">Ciente</button></div>'; }).join('') + '</div>'; }
    const clis = [...new Set(S.cp.faltas.map((f) => f.cli))].sort();
    const tiposAll = [...new Set(S.cp.faltas.map((f) => cpTipo(f.item)))].sort((a, b) => (a === 'outros') - (b === 'outros') || cpTipoNome(a).localeCompare(cpTipoNome(b)));
    const plan = F.vis === 'planilha';
    // Uma linha só no topo: busca, Gerar pedido, filtros (só no kanban) e Kanban/Planilha.
    h += '<div class="cptool cptop">' + (plan ? '' : (() => { const dem = F.dem || [], nF = (F.st ? 1 : 0) + (F.cli ? 1 : 0) + (F.tipos.length ? 1 : 0) + (dem.length ? 1 : 0);
        const DEM = [['avi', 'Aviamento', '#E8730C'], ['tec', 'Tecido/entretela', '#E2B714'], ['sup', 'Suprimentos', '#7B4FC9']];
        return '<div class="cpmulti cpfilt"><button type="button" class="btn cpfbtn' + (nF ? ' on' : '') + '" data-cp="tipos" aria-expanded="' + !!view.cp.tipoOpen + '"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>Filtros' + (nF ? ' <b class="cpfn">' + nF + '</b>' : '') + '</button>' +
          (view.cp.tipoOpen ? '<div class="cpfpanel" role="dialog" aria-label="Filtros">' +
            '<div class="cpfsec"><h4>Cor do card</h4>' + DEM.map(([k, t, c]) => '<label class="cpfck"><input type="checkbox" data-cpdem="' + k + '"' + (dem.includes(k) ? ' checked' : '') + '><i style="background:' + c + '"></i>' + t + '</label>').join('') + '</div>' +
            '<div class="cpfsec"><h4>Cliente</h4><select id="cpfCli">' + [['', 'Todos']].concat(clis.map((c) => [c, c])).map(([v, t]) => '<option value="' + esc(v) + '"' + (v === F.cli ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>' +
            '<h4>Origem</h4><select id="cpfSt">' + [['', 'Todas'], ['saiu', CP_ETQ.saiu], ['antes', CP_ETQ.antes], ['pos', CP_ETQ.pos]].map(([v, t]) => '<option value="' + v + '"' + (v === F.st ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></div>' +
            '<div class="cpfsec cpftip"><h4>Tipo de item</h4><div class="cpfscroll">' + tiposAll.map((k) => '<label class="cpfck"><input type="checkbox" data-cptipo="' + k + '"' + (F.tipos.includes(k) ? ' checked' : '') + '>' + esc(cpTipoNome(k)) + '</label>').join('') + '</div></div>' +
            '<div class="cpffoot">' + (nF ? '<button type="button" class="lnk" data-cp="limparF">Limpar filtros</button>' : '<span></span>') + '<button type="button" class="btn sm y" data-cp="tipos">Fechar</button></div></div>' : '') + '</div>'; })()) +
      '<span class="grow"></span>' + segVis('f', F.vis) + '</div>';
    const { cx, peds } = cpFiltroF(m, plan);
    h += plan ? cpPlanF(cx, peds) : cpKanbanF(cx, peds);
    app.innerHTML = h;
  }
  // Cards do kanban: informação em texto, cor só onde tem significado (prioridade = filete + ponto; cobrado = texto vermelho).
  const CP_ETQK = { saiu: 'Saiu com falta', antes: 'Antes do corte', pos: 'Pós-corte real', sup: 'Suprimentos · uso da fábrica' };
  const cpPrioMeta = (p, comFat) => p && p.niv ? '<li class="cpm-pr ' + CP_PRIOC[p.niv] + '" title="Prioridade"><i aria-hidden="true"></i>Prioridade ' + CP_PRION[p.niv] + (comFat && p.pf ? '<span>· ' + (p.src === 'fat' ? 'fatura ' : 'lead time ') + dm(p.pf) + '</span>' : '') + '</li>' : '';
  function cpCardCx(c){
    const p = cpPrio(c.os), cob = cpCob(c.key), sm = cpSupM(c.key);
    const pedidos = [...new Set(S.cp.pedidos.filter((x) => x.etapa === 'aguardando' && x.itens.some((i) => i.os === c.os && i.sec === c.sec)).map((x) => x.id))];
    return '<article class="cpcard' + (p.niv ? ' r-' + CP_PRIOC[p.niv] : '') + (cob ? ' cob' : '') + cpDemCls(c.itens) + '" data-cp="cx:' + esc(c.key) + '" tabindex="0">' +
      '<div class="cpc-top"><b class="cpc-id">' + esc(cpIsSup(c.os) ? c.os : 'OS ' + c.os) + '</b><span class="cpc-sec">' + cpSec(c.sec) + '</span>' + cpDiasTag(c.desde) + '</div>' +
      (sm ? '<p class="cpc-peca"><b>' + esc(sm.titulo || c.peca) + '</b><span>' + [sm.setor, sm.solicitante ? 'Solic.: ' + sm.solicitante : '', 'aberta ' + dm(c.desde)].filter(Boolean).map(esc).join(' · ') + '</span></p>'
        : '<p class="cpc-peca"><b>' + esc(c.peca) + '</b><span>' + esc(c.cli) + ' · ' + (c.et === 'saiu' ? 'saiu ' : 'lançada ') + dm(c.desde) + '</span></p>') +
      '<ul class="cpc-meta">' + cpPrioMeta(p, true) + (c.et === 'sup' ? '' : '<li class="cpm-et">' + esc(CP_ETQK[c.et] || CP_ETQ[c.et]) + '</li>') + (cob ? '<li class="cpm-cob"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>Cobrado ' + quando(cob.em) + '</li>' : '') + '</ul>' +
      '<footer><span><b class="num">' + c.abertos.length + '</b> ' + (sm ? (c.abertos.length === 1 ? 'item sem pedido' : 'itens sem pedido') : c.abertos.length === 1 ? 'falta sem pedido' : 'faltas sem pedido') + (sm && sm.necessidade ? ' · precisa até <b class="num">' + dm(sm.necessidade) + '</b>' : '') + (sm && sm.origem === 'forms' ? ' · via formulário' : '') + '</span>' + (pedidos.length ? '<small>parte em ' + pedidos.join(', ') + '</small>' : '') + '</footer></article>';
  }
  function cpCardPed(p){
    if (CPX_ET[p.etapa]) return cpxCardAp(p);
    const late = p.etapa === 'aguardando' && p.prev && p.prev < HOJE;
    const os = [...new Set(p.itens.map((i) => i.os))];
    const pt = os.map(cpPrio).sort((a, b) => b.rank - a.rank)[0], ger = p.etapa === 'aguardando' && os.some((o) => cpPrio(o).ger);
    return '<article class="cpcard' + (ger && pt && pt.niv ? ' r-' + CP_PRIOC[pt.niv] : '') + cpDemCls(p.itens) + '" data-cp="ped:' + p.id + '" tabindex="0">' +
      '<div class="cpc-top"><b class="cpc-id">' + esc(p.id) + '</b>' + cpWaEmo(p) + (cpProbN(p) ? '<span class="cpc-warn" title="Item com problema">⚠️</span>' : '') + '<span class="cpc-sec">' + (p.solA === 'CLIENTE' ? 'Cliente' : 'Fornecedor') + '</span>' + cpDiasTag(p.etapa === 'concluido' ? p.rec.data : p.criadoEm) + '</div>' +
      '<p class="cpc-peca"><b>' + esc(cpVer(p) || cpPara(p)) + '</b><span>' + p.itens.length + (p.itens.length === 1 ? ' item' : ' itens') + ' · ' + esc(cpOsJ(os.slice(0, 3))) + (os.length > 3 ? ' +' + (os.length - 3) : '') + '</span></p>' +
      '<ul class="cpc-meta">' + (ger ? cpPrioMeta(pt, false) : '') + (cpProbN(p) ? (() => { const L = p.itens.filter((i) => i.prob && !i.prob.resolvido), ua = L.map((i) => (i.prob.acoes || []).slice(-1)[0]).filter(Boolean)[0]; return '<li class="cpm-cob">⚠ ' + L.length + (L.length === 1 ? ' item com problema' : ' itens com problema') + (ua ? ' · ' + esc(cpAcaoNome(ua.acao)) : ' · definir o que fazer') + '</li>'; })() : '') + ((p.subs || []).length && p.etapa === 'aguardando' ? '<li class="cpm-parc">📦 Parte já chegou · ' + esc(p.subs.join(', ')) + '</li>' : '') + (p.paiId ? '<li class="cpm-et">Parte do ' + esc(p.paiId) + '</li>' : '') + (p.etapa === 'aguardando' && (p.recs || []).length ? (() => { const r = cpRecInfo(p); return '<li class="cpm-parc">📦 Chegou parcialmente · ' + r.ok + ' de ' + r.n + (r.n === 1 ? ' item completo' : ' itens completos') + '</li>'; })() : '') + '<li class="cpm-et">' + [...new Set(p.itens.map((i) => i.orig))].map((o) => esc(CP_ETQC[o])).join(' · ') + '</li></ul>' +
      '<footer><span>' + (p.semCont ? '<b class="cplate">🔴 Compra reprovada e sem continuidade</b>' : p.etapa === 'concluido' ? 'Recebido ' + dm(p.rec.data) + (p.rec.local ? ' · ' + esc(p.rec.local) : '') : (late ? '<b class="cplate">Previsão ' + dm(p.prev) + ' · atrasado</b>' : 'Previsão ' + dm(p.prev)) + (p.local ? ' · ' + esc(p.local) : '')) + '</span></footer></article>';
  }

  function cpKanbanF(cx, peds){
    const cobr = (c) => cpCob(c.key) ? 1 : 0;
    const L = cx.slice().sort((a, b) => cobr(b) - cobr(a) || cpPrioCmp(a, b) || (a.desde || '').localeCompare(b.desde || ''));
    const agC = peds.filter((p) => p.etapa === 'aguardando' && p.solA === 'CLIENTE').sort((a, b) => (a.prev || '').localeCompare(b.prev || ''));
    const agF = peds.filter((p) => p.etapa === 'aguardando' && p.solA !== 'CLIENTE').sort((a, b) => (a.prev || '').localeCompare(b.prev || ''));
    const fim = peds.filter((p) => p.etapa === 'concluido').sort((a, b) => (b.rec.em || '').localeCompare(a.rec.em || ''));
    const busca = !!(view.cp.f.q || view.cp.f.st || view.cp.f.cli || view.cp.f.tipos.length || (view.cp.f.dem || []).length);
    return '<div class="cpboard c5">' +
      col('Solicitações de Compras', L.length, 'var(--yellow)', busca ? 'Nenhuma caixa atende aos filtros.' : 'As faltas lançadas no almoxarifado e as solicitações de suprimentos aparecem aqui até o pedido ser gerado.', L.map(cpCardCx).join('')) +
      (() => { const ap = peds.filter((x) => CPX_ET[x.etapa]).sort((a, b) => (a.etapa === 'reprovado' ? 0 : 1) - (b.etapa === 'reprovado' ? 0 : 1) || (a.criadoEm || '').localeCompare(b.criadoEm || '')); return col('Aguardando aprovação', ap.length, 'var(--yellow)', 'Pedidos ao fornecedor esperando o ADM aprovar. Reprovados voltam aqui para refazer a cotação.', ap.map(cpCardPed).join('')); })() +
      col('Aguardando entrega do cliente', agC.length, 'var(--navy)', 'Pedidos feitos ao cliente ficam aqui até a entrega.', agC.map(cpCardPed).join('')) +
      col('Aguardando entrega do fornecedor', agF.length, 'var(--navy)', 'Pedidos feitos ao fornecedor ficam aqui até a entrega.', agF.map(cpCardPed).join('')) +
      col('Concluído', fim.length, 'var(--ok-ink)', 'Pedidos recebidos, guardados para consulta.', fim.map(cpCardPed).join(''), ' fim') + '</div>';
  }

  // ---------- filtro com busca + selecionar todos (Gerar pedido e planilhas) ----------
  // Cada filtro guarda uma lista de valores escolhidos; lista vazia = sem filtro.
  let msf = null;
  const MSF_G = { fSit: 'Situação', fCli: 'Cliente', fTipos: 'Aviamento', fOs: 'OS' };
  function msfDef(key){
    key = String(key || ''); if (!/^(g|pf):/.test(key)) return null;
    const p = key.split(':');
    if (p[0] === 'g') { const g = view.cpg; if (!g) return null; return { get: () => g[p[1]] || [], set: (a) => { g[p[1]] = a; }, opts: () => (g.opc && g.opc[p[1]]) || [] }; }
    const pf = view.cp && view.cp.pf[p[1]]; if (!pf) return null;
    return { get: () => Array.isArray(pf[p[2]]) ? pf[p[2]] : [], set: (a) => { pf[p[2]] = a; if (p[2] === 'item_g') pf.item = []; }, opts: () => ((view.cp.pfOpc || {})[p[1]] || {})[p[2]] || [] };
  }
  const msfTxt = (sel, opts, vazio) => { if (!sel.length) return vazio; if (sel.length === 1) { const o = opts.find((x) => x[0] === sel[0]); return o ? o[1] : sel[0]; } return sel.length + ' selecionados'; };
  const msfBtnG = (id, k, vazio) => { const g = view.cpg, o = (g.opc || {})[k] || [], sel = g[k] || []; return '<button type="button" class="cpmbtn msfb' + (sel.length ? ' on' : '') + '" id="' + id + '" data-msf="g:' + k + '" aria-haspopup="dialog" aria-expanded="false"><span>' + MSF_G[k] + '</span><b>' + esc(msfTxt(sel, o, vazio)) + '</b></button>'; };
  // planilha: cada coluna tem filtro com busca e seleção múltipla
  // Colunas numéricas: filtro só digitado, sem lista de opções.
  const CP_PF_LIVRE = ['qtd', 'val', 'dcp', 'drc'];
  // Largura fixa de cada coluna da planilha (px); o texto quebra dentro da célula.
  const CP_PF_W = { dcp: 112, cqm: 130, drc: 112, dem: 150, prio: 168, peca: 210, os: 92, cli: 140, item: 250, cor: 130, qtd: 120, ped: 100, sol: 120, forn: 150, st: 180, et: 170, prev: 96, dest: 120, resp: 130, rc: 104, tit: 240, setor: 120, nec: 104, pc: 104, val: 116, dv: 104, its: 280, nf: 96, cri: 100, dev: 110 };
  // Ordem das colunas escolhida pelo usuário (arrastar o cabeçalho). Fica salva neste navegador.
  const CP_COLK = 'mrbl.cpColOrd';
  let cpColOrd = (() => { try { return JSON.parse(localStorage.getItem(CP_COLK)) || {}; } catch (e) { return {}; } })();
  const cpColSave = () => { try { localStorage.setItem(CP_COLK, JSON.stringify(cpColOrd)); } catch (e) {} };
  function cpPlan(tela, cols0, rows, opts){
    const ord = cpColOrd[tela] || [], pos = (k) => { const i = ord.indexOf(k); return i < 0 ? 999 + cols0.findIndex((c) => c[0] === k) : i; };
    const cols = cols0.slice().sort((a, b) => pos(a[0]) - pos(b[0]));
    const pf = view.cp.pf[tela] || (view.cp.pf[tela] = {});
    // Opções pré-cadastradas de cada coluna = valores que existem nas linhas. Escolher uma opção filtra pelo valor exato; digitar outro texto filtra por "contém".
    const opc = {}; cols.forEach((c) => { const fx = Array.isArray(c[3]) ? c[3] : []; opc[c[0]] = fx.concat([...new Set(rows.map((r) => r.v[c[0]]).filter((v) => v != null && String(v).trim() !== '').map(String))].filter((v) => !fx.includes(v)).sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))).slice(0, 300); });
    // Coluna Item: filtro em duas partes — primeiro o grupo (Linhas, Etiquetas…), depois o item dentro do grupo.
    const temGrp = cols.some((c) => c[0] === 'item'), grpDe = (r) => cpTipoNome(cpTipo(r.v.item || ''));
    const grps = temGrp ? [...new Set(rows.filter((r) => r.v.item).map(grpDe))].sort((a, b) => (a === 'Outros') - (b === 'Outros') || a.localeCompare(b, 'pt-BR')) : [];
    const gSel = temGrp && Array.isArray(pf.item_g) ? pf.item_g : [];
    const noGrp = (r) => !gSel.length || gSel.includes(grpDe(r));
    if (gSel.length) opc.item = [...new Set(rows.filter((r) => r.v.item && noGrp(r)).map((r) => String(r.v.item)))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })).slice(0, 300);
    const livre = (k) => CP_PF_LIVRE.includes(k);
    cols.forEach((c) => { if (!livre(c[0]) && !Array.isArray(pf[c[0]])) pf[c[0]] = []; }); if (temGrp && !Array.isArray(pf.item_g)) pf.item_g = [];
    const VAZ = '\u0000', valDe = (r, k) => { const v = r.v[k]; return v == null || String(v).trim() === '' ? VAZ : String(v); };
    const opcs = {}; cols.forEach((c) => { if (livre(c[0])) return; opcs[c[0]] = opc[c[0]].map((v) => [v, v]).concat(rows.some((r) => valDe(r, c[0]) === VAZ) ? [[VAZ, '(vazio)']] : []); });
    if (temGrp) opcs.item_g = grps.map((g) => [g, g]);
    (view.cp.pfOpc || (view.cp.pfOpc = {}))[tela] = opcs;
    const selN = {}; cols.forEach((c) => { if (!livre(c[0])) selN[c[0]] = new Set(pf[c[0]].map((v) => v === VAZ ? VAZ : cpNorm(v).trim())); });
    const vis = rows.filter((r) => noGrp(r) && cols.every((c) => { const k = c[0];
      if (livre(k)) { const q = cpNorm(pf[k] || '').trim(); return !q || cpNorm(r.v[k]).trim().includes(q); }
      if (!selN[k].size) return true; const v = valDe(r, k); return selN[k].has(v === VAZ ? VAZ : cpNorm(v).trim()); }));
    (view.cp.exp || (view.cp.exp = {})).plan = { tela, cols, vis, total: rows.length };
    const ck = opts && opts.check;
    let h = '<section class="panel cpplan" data-pgt="' + tela + '"><div class="pscroll"><table class="cpt cpgrid" style="min-width:' + (cols.reduce((t, c) => t + (CP_PF_W[c[0]] || 120), 0) + (ck ? 40 : 0)) + 'px"><colgroup>' + (ck ? '<col style="width:40px">' : '') + cols.map((c) => '<col style="width:' + (CP_PF_W[c[0]] || 120) + 'px">').join('') + '</colgroup><thead><tr>' + (ck ? '<th class="ck"></th>' : '') + cols.map((c) => '<th draggable="true" data-pfcol="' + tela + ':' + c[0] + '" title="Arraste para mudar a coluna de lugar" class="pfdrag' + (c[2] ? ' ' + c[2] : '') + '"><span class="pfgrip" aria-hidden="true">⋮⋮</span>' + esc(c[1]) + '</th>').join('') + '</tr>' +
      '<tr class="cpfil">' + (ck ? ((ids) => { view.cp.visSel = ids; const n = ids.filter((i) => view.cp.sel.includes(i)).length; return '<th class="ck"><input type="checkbox" data-cpall="1" title="Selecionar tudo que está filtrado (' + ids.length + ')" aria-label="Selecionar tudo que está filtrado"' + (ids.length && n === ids.length ? ' checked' : '') + (n && n < ids.length ? ' data-meio="1"' : '') + (ids.length ? '' : ' disabled') + '></th>'; })(vis.filter((r) => r.sel).map((r) => r.sel)) : '') + cols.map((c) => { const k = c[0];
        const bt = (col, vazio) => { const sel = pf[col] || [], id = 'cppf-' + tela + '-' + col; return '<div class="pfw"><button type="button" class="pfb' + (sel.length ? ' on' : '') + '" id="' + id + '" data-msf="pf:' + tela + ':' + col + '" aria-haspopup="dialog" aria-expanded="false" aria-label="Filtrar ' + esc(col === 'item_g' ? 'grupo do item' : c[1]) + '">' + esc(sel.length > 1 ? sel.length + ' sel.' : msfTxt(sel, opcs[col] || [], vazio)) + '</button>' + (sel.length ? '<button type="button" class="pfclr" data-cp="pfclr:' + tela + ':' + col + '" aria-label="Limpar filtro" title="Limpar">×</button>' : '') + '</div>'; };
        if (livre(k)) return '<th class="pfth"><div class="pfw"><input data-cppf="' + tela + ':' + k + '" id="cppf-' + tela + '-' + k + '" value="' + esc(pf[k] || '') + '" placeholder="Filtrar" autocomplete="off" aria-label="Filtrar ' + esc(c[1]) + '">' + (pf[k] ? '<button type="button" class="pfclr" data-cp="pfclr:' + tela + ':' + k + '" aria-label="Limpar filtro ' + esc(c[1]) + '" title="Limpar">×</button>' : '') + '</div></th>';
        return '<th class="pfth' + (k === 'item' ? ' pf2' : '') + '">' + (k === 'item' ? bt('item_g', '1º Grupo') : '') + bt(k, k === 'item' ? '2º Item' : 'Filtrar') + '</th>'; }).join('') + '</tr></thead><tbody>';
    if (!vis.length) h += '<tr><td colspan="' + (cols.length + (ck ? 1 : 0)) + '" class="cpempty">' + (rows.length ? 'Nenhuma linha com esses filtros.' : esc((opts && opts.vazio) || 'Nada por aqui.')) + '</td></tr>';
    // paginação: linhas por página cabem na tela, sem rolar
    const PG = view.cp.pg || (view.cp.pg = {}), SG = view.cp.pgSig || (view.cp.pgSig = {}), sig = JSON.stringify(pf) + '|' + vis.length + '|' + (view.cp.f && view.cp.f.q || '');
    if (SG[tela] !== sig) { SG[tela] = sig; PG[tela] = 1; }
    const PPF = view.cp.ppFix || (view.cp.ppFix = {}), pp = Math.max(1, vis.length), nPg = Math.max(1, Math.ceil(vis.length / pp)), pg = Math.min(Math.max(1, PG[tela] || 1), nPg); PG[tela] = pg;
    vis.slice((pg - 1) * pp, pg * pp).forEach((r) => {
      h += '<tr data-cp="' + r.open + '"' + (r.late ? ' class="late"' : '') + '>' + (ck ? '<td class="ck">' + (r.sel ? '<input type="checkbox" data-cpsel="' + r.sel + '"' + (view.cp.sel.includes(r.sel) ? ' checked' : '') + ' aria-label="Marcar para o pedido">' : '') + '</td>' : '') +
        cols.map((c) => { const v = r.v[c[0]]; let x; if (r.h && r.h[c[0]] != null) x = r.h[c[0]]; else if (v == null || v === '') x = '—'; else if (c[0] === 'qtd') x = cpQH(v); else x = esc(v); return '<td' + (c[2] ? ' class="' + c[2] + '"' : '') + '>' + x + '</td>'; }).join('') + '</tr>';
    });
    const pb = (n, lab, dis, cur) => '<button type="button" class="cppg-b' + (cur ? ' on' : '') + '" data-cp="pg:' + tela + ':' + n + '"' + (dis ? ' disabled' : '') + (cur ? ' aria-current="page"' : '') + ' aria-label="' + (typeof lab === 'number' ? 'Página ' + lab : lab === '‹' ? 'Página anterior' : 'Próxima página') + '">' + lab + '</button>';
    const nums = []; for (let i = 1; i <= nPg; i++) if (i === 1 || i === nPg || Math.abs(i - pg) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…');
    const pager = nPg > 1 ? '<nav class="cppg" aria-label="Páginas">' + pb(pg - 1, '‹', pg === 1) + nums.map((i) => i === '…' ? '<span class="cppg-e">…</span>' : pb(i, i, false, i === pg)).join('') + pb(pg + 1, '›', pg === nPg) + '</nav>' : '';
    h += '</tbody></table></div><div class="cpfoot"><span>' + vis.length + (vis.length === rows.length ? ' linhas' : ' linhas filtradas (de ' + rows.length + ')') + (opts && opts.nota ? ' · ' + opts.nota : '') + '</span>' + pager + '</div></section>';
    return h;
  }
  // Valor do pedido na planilha. Subpedido (parte que chegou) mostra o valor do pedido de origem, indicando qual é.
  function cpPlanVal(p){ if (p.valor != null && p.valor !== '') return money(+p.valor); let o = p, n = 0; while (o && o.paiId && n++ < 10) o = S.cp.pedidos.find((x) => x.id === o.paiId); return o && o !== p && o.valor != null && o.valor !== '' ? money(+o.valor) + ' (total do ' + o.id + ')' : ''; }
  const CP_ET_KAN = ['Solicitações de Compras', 'Aguardando aprovação', 'Aguardando entrega do cliente', 'Aguardando entrega do fornecedor', 'Concluído'];
  function cpPlanF(cx, peds, ax){
    const m = cpPedMap(), rows = [], DN = { avi: ['Aviamento', '#E8730C'], tec: ['Tecido/entretela', '#E2B714'], sup: ['Suprimentos', '#7B4FC9'] };
    const dH = (d) => DN[d] ? '<span class="cpdemc"><i style="background:' + DN[d][1] + '"></i>' + DN[d][0] + '</span>' : '—';
    cx.forEach((c) => { const p = cpPrio(c.os), dm0 = cpDem(c.itens); c.abertos.forEach((f) => rows.push({ sel: ax ? '' : f.id, open: (ax ? 'axcx:' : 'cx:') + c.key,
      v: { dem: (DN[dm0] || [''])[0], prio: p.niv ? CP_PRION[p.niv] : '', peca: c.peca, os: c.os, cli: c.cli, item: f.item, cor: cpCorTxt(f), qtd: cpQtd(f, cpAPedir(f, m)), ped: '', sol: '', forn: '', st: CP_ETQ[cpOrig(f)] || '', et: 'Solicitações de Compras', prev: '', dest: '', resp: '', dcp: '', cqm: '', val: '', drc: '' },
      h: { dem: dH(dm0), prio: cpPrioPill(p, false) || '—' } })); });
    peds.forEach((p) => { const dp = cpDem(p.itens); p.itens.forEach((i) => { const pr = cpPrio(i.os), late = p.etapa === 'aguardando' && (i.prev || p.prev) < HOJE;
      rows.push({ open: ax ? 'axcx:' + i.os + '|' + i.sec : 'ped:' + p.id, late,
        v: { dem: (DN[dp] || [''])[0], prio: pr.niv ? CP_PRION[pr.niv] : '', peca: i.peca, os: i.os, cli: i.cli, item: i.item, cor: cpCorTxt(i), qtd: cpQL(i.item, i.un, i.qtd, cpGpc(cpFalta(i.fid))), ped: p.id, sol: p.solA === 'CLIENTE' ? 'Cliente' : 'Fornecedor', forn: cpPara(p) + (p.verup ? ' · ' + cpVer(p) : ''), st: CP_ETQ[i.orig] || '', et: CPX_ET[p.etapa] ? 'Aguardando aprovação' : p.etapa === 'concluido' ? 'Concluído' : p.solA === 'CLIENTE' ? 'Aguardando entrega do cliente' : 'Aguardando entrega do fornecedor', prev: dm(i.prev || p.prev), dest: p.local, resp: p.resp, dcp: p.aprov && p.aprov.data ? dmy(p.aprov.data) : '', cqm: p.aprov && p.aprov.data ? p.aprov.quem || '' : '', val: cpPlanVal(p), drc: p.etapa === 'concluido' && p.rec && p.rec.data ? dmy(p.rec.data) : '' },
        h: { dem: dH(dp), prio: cpPrioPill(pr, false) || '—' } }); }); });
    return cpPlan(ax ? 'axs' : 'cpf', [['dem', 'Cor do card', '', ['Aviamento', 'Tecido/entretela', 'Suprimentos']], ['prio', 'Prioridade', '', ['muito alta', 'alta', 'média', 'baixa']], ['peca', 'Peça'], ['os', 'OS', 'num'], ['cli', 'Cliente'], ['item', 'Item', 'w'], ['cor', 'Cor'], ['qtd', 'Qtd', 'r num'], ['ped', 'Pedido', 'num'], ['sol', 'Solicitado a'], ['forn', 'Fornecedor', 'w2'], ['st', 'Status'], ['et', 'Etapa', '', CP_ET_KAN], ['prev', 'Previsão', 'num'], ['dest', 'Destino'], ['resp', 'Responsável']].concat(ax ? [] : [['dcp', 'Comprado em', 'num'], ['cqm', 'Comprado por'], ['val', 'Valor do pedido', 'r num'], ['drc', 'Recebido em', 'num']]), rows,
      ax ? { vazio: 'Nenhuma falta nem pedido.', nota: 'Clique na linha para abrir a caixa. Linha vermelha: previsão passou e o material não chegou.' } : { check: true, vazio: 'Nenhuma falta nem pedido.', nota: 'Marque as faltas e clique em Inserir pedido, no topo. Linha vermelha: previsão passou e o material não chegou.' });
  }

  // ---------- modal: consulta da caixa ----------
  function cpModalCx(){
    const key = view.cpCx, m = cpPedMap();
    const c = cpCaixas(m).find((x) => x.key === key); if (!c) { view.modal = null; return ''; }
    const p = cpPrio(c.os), cob = cpCob(key);
    const peds = S.cp.pedidos.filter((x) => x.etapa !== 'cancelado' && x.itens.some((i) => i.os === c.os && i.sec === c.sec));
    const pcp = !cpTela(), its = peds.flatMap((x) => x.itens.filter((i) => i.os === c.os && i.sec === c.sec).map((i) => ({ x, i })));
    const stP = (x, i) => { const pv = i.prev || x.prev; if (x.etapa === 'concluido') return ['ok', 'Recebido ' + dm(x.rec && x.rec.data)]; if (x.etapa === 'aprovacao') return ['ap', 'Pedido feito · em aprovação']; if (x.etapa === 'reprovado') return ['rp', 'Pedido reprovado · Compras vai refazer'];
      return pv && pv < HOJE ? ['lt', 'Pedido · entrega atrasada (' + pxDias(pv, HOJE) + 'd)'] : ['ag', 'Pedido · aguardando entrega']; };
    const volta = view.cxVolta, vLab = volta === 'facp' ? 'Voltar ao pedido' + (view.facpEd && view.facpEd.os ? ' OS ' + view.facpEd.os : '') : volta === 'facpAloc' ? 'Voltar à alocação' : volta === 'facpFx' ? 'Voltar à lista de faltas' : volta === 'facpKpi' ? 'Voltar ao resumo' : 'Voltar';
    const sm = cpSupM(key);
    let b = (volta ? '<button type="button" class="lnk cxvolta" data-cxvolta="1">‹ ' + esc(vLab) + '</button>' : '') + (sm ? '<div class="cpinfo">' + [['Solicitação', c.os], ['Título', sm.titulo], ['Setor', sm.setor], ['Solicitante', sm.solicitante], ['Precisa até', sm.necessidade ? dmy(sm.necessidade) : ''], ['Prioridade', sm.prioridade === 'urgente' ? 'Urgente' : 'Normal'], ['Aberta em', dm(c.desde)], ['Origem', sm.origem === 'forms' ? 'Formulário de solicitação' : 'Criada em Compras' + (sm.por ? ' por ' + sm.por : '')]].map(([k, v]) => '<div><span>' + k + '</span><b>' + esc(v || '—') + '</b></div>').join('') + '</div>' + (sm.obs ? '<div class="cpalert lil"><b>Observação da solicitação</b><span>' + esc(sm.obs) + '</span></div>' : '') : '') + (sm ? '' : '<div class="cpinfo">' + [['OS', c.os], ['Cliente', c.cli], ['Caixa', cpSec(c.sec)], ['Referência', c.ref], [c.et === 'saiu' ? 'Saiu do almoxarifado' : 'Lançada em', dm(c.desde)], ['Etapa', CP_ETQ[c.et]]].map(([k, v]) => '<div><span>' + k + '</span><b>' + esc(v || '—') + '</b></div>').join('') + '</div>');
    if (cob) b += '<div class="cpalert red"><b>✉ Compras foi cobrado em ' + quando(cob.em) + (cob.pcp ? ' · reposição urgente' : '') + '</b><span>por ' + esc(cob.por) + (cob.obs ? ': “' + esc(cob.obs) + '”' : '') + (cob.pcp ? '. A peça está ' + esc(cob.aloc || 'sendo alocada') + '; a prioridade subiu para muito alta' : '') + '. O card fica vermelho e no topo até o pedido ser gerado.</span></div>';
    if (!sm) b += '<div class="cpprio ' + (p.niv ? CP_PRIOC[p.niv] : '') + '"><div class="cpprio-l"><span>' + (p.src === 'fat' ? 'Previsão de faturamento (OS sem lead time)' : 'Lead time da OS') + '</span><b class="num">' + (p.pf ? dmy(p.pf) : '—') + '</b>' + (p.pf ? '<small>' + cpDiasFat(p.dias) + '</small>' : '') + cpPrioPill(p, false) + '</div>' +
      (!pcp ? '<div class="cpsel cpselro"><span>Prioridade</span><b>' + (p.niv ? CP_PRION[p.niv].replace(/^./, (x) => x.toUpperCase()) + (p.man && p.man === p.niv && p.man !== p.auto ? ' (definida pelo PCP)' : ' (automática)') : 'Sem prioridade') + '</b></div>' : '<label class="cpsel"><span>Prioridade</span><select id="cpUrg"><option value="">Automática' + (p.auto ? ' (' + CP_PRION[p.auto] + ')' : ' (sem lead time)') + '</option>' + ['MUITO_ALTA', 'ALTA', 'MEDIA', 'BAIXA'].map((k) => '<option value="' + k + '"' + (p.man === k ? ' selected' : '') + '>' + CP_PRION[k].replace(/^./, (x) => x.toUpperCase()) + '</option>').join('') + '</select></label>') +
      '<p class="cphint">' + (!pcp ? 'Só visualização em Compras. ' : '') + 'A prioridade vem do lead time da OS (data final da produção no Ploomes): até 7 dias é muito alta, até 15 alta, até 30 média e depois baixa. Se a OS ainda não tem lead time, vale a previsão de faturamento.' + (pcp ? ' Escolher outra só vale se for mais alta que a automática.' : '') + '</p></div>';
    if (pcp) { const n = { ok: 0, ag: 0, lt: 0, ap: 0, rp: 0 }; its.forEach(({ x, i }) => n[stP(x, i)[0]]++);
      const prevs = its.filter(({ x }) => x.etapa === 'aguardando').map(({ x, i }) => i.prev || x.prev).filter(Boolean).sort();
      b += '<div class="cpinfo cpst">' + [['Sem pedido de Compras', c.abertos.length, c.abertos.length ? 'bad' : ''], ['Em aprovação', n.ap + n.rp, ''], ['Pedido · aguardando entrega', n.ag + n.lt, n.lt ? 'bad' : ''], ['Previsão de entrega', prevs.length ? dm(prevs[prevs.length - 1]) + (prevs.length > 1 && prevs[0] !== prevs[prevs.length - 1] ? ' (1ª ' + dm(prevs[0]) + ')' : '') : '—', ''], ['Recebidos', n.ok, '']]
        .map(([k, v, cl]) => '<div' + (cl ? ' class="' + cl + '"' : '') + '><span>' + k + '</span><b>' + v + '</b></div>').join('') + '</div>'; }
    b += '<h3 class="cph3">' + (pcp ? 'Ainda sem pedido de Compras' : sm ? 'Itens sem pedido' : 'Faltas sem pedido') + ' <b class="num">' + c.abertos.length + '</b></h3>';
    const cxHead = (n) => '<tr class="cprpos"><td colspan="' + n + '"><b class="num">' + esc(cpOsL(c.os)) + '</b> <span>' + esc((sm ? (sm.titulo || c.peca) : c.peca + ' · ' + cpSec(c.sec) + ' · ' + c.cli)) + '</span></td></tr>';
    const csel = cpCxSel(c), ckc = !pcp && c.abertos.length;
    b += c.abertos.length ? '<table class="cprpt cpcxt"><colgroup>' + (ckc ? '<col style="width:38px">' : '') + '<col style="width:34%"><col style="width:16%"><col style="width:11%"><col style="width:11%"><col style="width:14%"><col style="width:14%"></colgroup><thead><tr>' + (ckc ? '<th class="ck"><input type="checkbox" data-cpcxall="1" aria-label="Marcar todas as faltas"' + (csel.size === c.abertos.length ? ' checked' : csel.size ? ' data-meio="1"' : '') + '></th>' : '') + '<th>Item</th><th>Cor</th><th class="r">Necessário</th><th class="r">Falta</th><th>Origem</th><th>' + (pcp ? 'Status' : 'Observação') + '</th></tr></thead><tbody>' + cxHead(ckc ? 7 : 6) +
      c.abertos.map((f) => '<tr' + (ckc && !csel.has(f.id) ? ' class="cpcxfora"' : '') + '>' + (ckc ? '<td class="ck"><input type="checkbox" data-cpcxsel="' + esc(f.id) + '" aria-label="Incluir ' + esc(f.item) + ' no pedido"' + (csel.has(f.id) ? ' checked' : '') + '></td>' : '') + '<td title="' + esc(f.item + ' · ' + cpTipoNome(cpTipo(f.item))) + '">' + esc(f.item) + '</td><td class="cprpc">' + ((f.cor || f.corCod) ? esc(cpCorTxt(f)) : '—') + '</td><td class="r num">' + (f.nec ? cpQH(cpQL(f.item, f.un, f.nec, cpGpc(f))) : '—') + '</td><td class="r num cpfal">' + cpQH(cpQtd(f, cpAPedir(f, m))) + '</td><td title="' + esc(CP_ETQC[cpOrig(f)] + ' · lançada ' + dm(f.lanc)) + '">' + esc(({ saiu: 'Saída almox.', antes: 'Antes do corte', pos: 'Corte real', sup: 'Suprimentos' })[cpOrig(f)] || '') + ' · ' + dm(f.lanc) + '</td><td title="' + esc(f.obs || '') + '">' + (pcp ? '<span class="cpstx bad">Aguardando Compras</span>' : esc(f.obs || '—')) + '</td></tr>').join('') + '</tbody></table>'
      : '<p class="cphint">Todas as faltas desta caixa já estão em pedido.</p>';
    if (peds.length) b += '<h3 class="cph3">' + (pcp ? 'Já pedidos por Compras' : 'Já pedidos') + '</h3><table class="cprpt cpcxt"><colgroup><col style="width:12%"><col style="width:34%"><col style="width:11%"><col style="width:15%"><col style="width:11%"><col style="width:17%"></colgroup><thead><tr><th>Pedido</th><th>Item</th><th class="r">Qtd</th><th>Para</th><th>' + (pcp ? 'Prazo acordado' : 'Previsão') + '</th><th>Situação</th></tr></thead><tbody>' + cxHead(6) +
      peds.flatMap((x) => x.itens.filter((i) => i.os === c.os && i.sec === c.sec).map((i) => '<tr data-cp="ped:' + x.id + '" class="clk"><td class="num"><b>' + esc(x.id) + '</b></td><td>' + esc(i.item) + '</td><td class="r num">' + cpQH(cpQL(i.item, i.un, i.qtd, cpGpc(cpFalta(i.fid)))) + '</td><td title="' + esc(cpPara(x) + (x.verup ? ' · ' + cpVer(x) : '')) + '">' + esc(cpPara(x)) + '</td><td class="num">' + (i.prev || x.prev ? dm(i.prev || x.prev) : '—') + '</td><td><span class="cpstx ' + stP(x, i)[0] + '">' + stP(x, i)[1] + '</span></td></tr>')).join('') + '</tbody></table>';
    const foot = (volta ? '<button type="button" class="btn" data-cxvolta="1">‹ ' + esc(vLab) + '</button>' : '') + (pcp ? '<span class="cphint">Acompanhamento. Quem gera o pedido é a equipe de Compras.</span><span class="grow"></span>' + (c.abertos.length ? '<button type="button" class="btn" data-px="cobrar:' + esc(key) + '">✉ Cobrar Compras</button>' : '')
      : (sm && cpxAdm() ? '<button type="button" class="btn del ghost" data-cp="supDel:' + esc(key) + '" title="Excluir a solicitação (só Administrador)">' + LIXO + 'Excluir</button>' : '') + '<span class="cphint">' + (sm ? 'Solicitação de suprimentos · material de uso da fábrica, sem OS.' : 'As faltas vêm da aba Aviamentos do almoxarifado.') + '</span><span class="grow"></span>' + (c.abertos.length ? '<button type="button" class="btn y" data-cp="gerarCx:' + esc(key) + '"' + (cpCxSel(c).size ? '' : ' disabled') + '>' + (!cpCxSel(c).size ? 'Marque as faltas do pedido' : cpCxSel(c).size === c.abertos.length ? (sm ? 'Inserir pedido destes itens' : 'Inserir pedido destas faltas') : 'Inserir pedido de ' + cpCxSel(c).size + ' de ' + c.abertos.length + (c.abertos.length === 1 ? ' item' : ' itens')) + '</button>' : ''));
    return cpShell(pcp ? 'Faltas da OS · status com Compras' : (cpIsSup(c.os) ? 'Solicitação de suprimentos' : 'Solicitações de Compras · consulta'), esc(cpOsL(c.os)) + ' · ' + esc(c.peca), b, foot, 'xwide');
  }
  // padrão dos modais com linha do tempo: observação fica na coluna da esquerda (com os campos) e a direita é só a linha do tempo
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

  // ---------- modal: pedido (só leitura) ----------
  // Pedido concluído: histórico da compra, só consulta (o que foi comprado, de quem, quanto custou, como pagou, quanto tempo levou)
  function cpModalPedHist(p){
    const os = [...new Set(p.itens.map((i) => i.os))], d10 = (x) => String(x || '').slice(0, 10), cli = p.solA === 'CLIENTE';
    const dias = (a, z) => { a = d10(a); z = d10(z); if (!/^\d{4}-\d{2}-\d{2}$/.test(a) || !/^\d{4}-\d{2}-\d{2}$/.test(z)) return null; return Math.round((new Date(z + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5); };
    const nd = (n) => n + (n === 1 ? ' dia' : ' dias'), r = p.rec || {}, ap = p.aprov || {};
    const dPed = dias(p.criadoEm, r.data), dCmp = dias(ap.data, r.data), dPrz = dias(p.prev, r.data);
    const tempo = dPed == null ? '—' : (dPed === 0 ? 'No mesmo dia do pedido' : nd(dPed) + ' desde o pedido') + (dCmp != null && dCmp !== dPed && !cli ? ' (' + nd(dCmp) + ' desde a compra)' : '');
    const prazo = dPrz == null ? '—' : dPrz > 0 ? nd(dPrz) + ' de atraso' : dPrz < 0 ? nd(-dPrz) + ' antes da previsão' : 'No dia previsto';
    const val = cli ? 'Sem custo (material do cliente)' : (cpPlanVal(p) || '—'), pag = cli ? '—' : (cpPagTxt(p.pagto) || p.pagamento || '—');
    const cel = (k, v, cls) => '<div' + (cls ? ' class="' + cls + '"' : '') + '><span>' + k + '</span><b>' + esc(v || '—') + '</b></div>';
    let b = '<div class="cpalert ok cphist-top"><b>Compra concluída · só consulta</b><span>Recebido em ' + dmy(r.data) + (r.local ? ' · ' + esc(r.local) : '') + (r.quem ? ' · recebido por ' + esc(r.quem) : '') + (r.conf === 'div' ? ' · <b class="cplate">conferência com divergência' + (r.obs ? ': ' + esc(r.obs) : '') + '</b>' : r.conf ? ' · conferência ok' : '') + '</span></div>';
    b += '<h3 class="cph3 up cphist-h">Resumo da compra</h3><div class="cpinfo cpinfo4 cphist">' +
      cel('Pedido', p.id + (p.paiId ? ' (parte de ' + p.paiId + ')' : '')) + cel('Solicitado ao', cli ? 'Cliente' : 'Fornecedor') + cel(cli ? 'Cliente' : 'Fornecedor', cpPara(p)) + cel(cli ? 'Nº do chamado' : 'Nº pedido VERUP', cli ? (p.chamado || (p.verup ? 'VERUP ' + p.verup : 'Pedido por e-mail')) : p.verup) +
      cel('Valor da compra', val, 'cphist-v') + cel('Forma de pagamento', pag) + cel('Pedido feito em', p.criadoEm ? dmy(d10(p.criadoEm)) + (p.resp ? ' · ' + p.resp : '') : '') + cel(cli ? 'Solicitado em' : 'Compra aprovada em', ap.data ? dmy(ap.data) + (ap.quem ? ' · ' + ap.quem : '') : '') +
      cel('Previsão de entrega', p.prev ? dmy(p.prev) : '') + cel('Recebido em', r.data ? dmy(r.data) + (r.local ? ' · ' + r.local : '') : '') + cel('Tempo até chegar', tempo, 'cphist-v') + cel('Prazo', prazo, dPrz > 0 ? 'cphist-late' : '') + '</div>';
    if ((p.cotArq || []).length) b += '<p class="cpanxl">📎 Cotação anexada: ' + p.cotArq.map((x) => '<b>' + esc(x.nome) + '</b>').join(', ') + '</p>';
    if ((p.subs || []).length) b += '<div class="cpalert warn"><b>Parte deste pedido chegou antes</b><span>Itens recebidos antes estão em ' + p.subs.map((x) => '<button type="button" class="lnk" data-cp="ped:' + esc(x) + '">' + esc(x) + '</button>').join(', ') + '.</span></div>';
    if (p.paiId) b += '<div class="cpalert ok"><b>Parte do pedido ' + esc(p.paiId) + '</b><span>Itens que chegaram antes do restante. <button type="button" class="lnk" data-cp="ped:' + esc(p.paiId) + '">Abrir ' + esc(p.paiId) + '</button></span></div>';
    b += '<h3 class="cph3 up cphist-h">Itens comprados <b class="num">' + p.itens.length + '</b></h3>' + cpItensTab(p, os);
    const foot = '<button type="button" class="btn" data-cp="pdf:' + esc(p.id) + '">PDF do pedido</button>' + (cpxAdm() ? '<button type="button" class="btn del ghost" data-cp="pedDel:' + esc(p.id) + '" title="Excluir o pedido (só Administrador)">' + LIXO + 'Excluir</button>' : '') + '<span class="cphint">Pedido concluído: fica guardado só para consulta.</span>';
    return cpShell('Concluído · histórico', 'Pedido ' + esc(p.id) + ' · ' + esc(cpPara(p)), '<div class="egrid cpg2"><div>' + b + '</div><div class="cpdir">' + cpTl(p.log) + '</div></div>', foot, 'xwide') + cpSubHTML();
  }
  function cpModalPed(){
    const p = S.cp.pedidos.find((x) => x.id === view.cpPed); if (!p) { view.modal = null; return ''; }
    if (CPX_ET[p.etapa]) return cpxModalAp(p);
    if (p.etapa === 'concluido' && !p.semCont && p.rec) return cpModalPedHist(p);
    const os = [...new Set(p.itens.map((i) => i.os))];
    let b = '<div class="cpinfo cpinfo4">' + [['Pedido', p.id], ['Solicitado ao', p.solA === 'CLIENTE' ? 'Cliente' + (p.para ? ' · ' + p.para : '') : 'Fornecedor' + (p.para ? ' · ' + p.para : '')], (p.solA === 'CLIENTE' ? ['Nº do chamado', p.chamado || (p.verup ? 'VERUP ' + p.verup : 'Pedido por e-mail')] : ['Nº pedido VERUP', p.verup]), ['Valor do pedido', p.valor ? money(p.valor) : '—'], ['Pagamento', cpPagTxt(p.pagto) || '—'], ['Previsão de entrega', dmy(p.prev)], ['Gerado por', p.resp]].concat(p.local ? [['Local de entrega', p.local]] : []).map(([k, v]) => '<div><span>' + k + '</span><b>' + esc(v || '—') + '</b></div>').join('') + '</div>' + ((p.cotArq || []).length ? '<p class="cpanxl">📎 Cotação anexada: ' + p.cotArq.map((x) => '<b>' + esc(x.nome) + '</b>').join(', ') + '</p>' : '');
    if (p.semCont) b += '<div class="cpalert red"><b>🔴 Compra reprovada e sem continuidade</b><span>Motivo: ' + esc(p.motivoReprova || '—') + '. As faltas deste pedido voltaram para a fila de reposição.</span></div>';
    else if (p.etapa === 'concluido') b += '<div class="cpalert ' + (p.rec.conf === 'div' ? 'warn' : 'ok') + '"><b>Recebido em ' + dmy(p.rec.data) + ' · ' + esc(p.rec.local) + ' · recebido por ' + esc(p.rec.quem) + '</b><span>' + (p.rec.conf === 'div' ? 'Conferência com divergência' + (p.rec.obs ? ': ' + esc(p.rec.obs) : '') + '. ' : p.rec.conf ? 'Conferência ok. ' : '') + 'Baixa registrada nas caixas em ' + quando(p.rec.em) + ' por ' + esc(p.rec.por) + '.</span></div>';
    else if (p.prev < HOJE && !(p.recs || []).length) b += '<div class="cpalert red"><b>Previsão de entrega passou (' + dmy(p.prev) + ')</b><span>O material ainda não chegou.</span></div>';
    if (cpProbN(p)) b += '<div class="cpalert red"><b>⚠️ ' + cpProbN(p) + (cpProbN(p) === 1 ? ' item chegou com problema' : ' itens chegaram com problema') + '</b><span>Veja o item na lista abaixo e registre o que vai ser feito (troca, devolução, acionar o fornecedor…). Quando o item certo chegar, registre um novo recebimento.</span></div>';
    if ((p.subs || []).length) b += '<div class="cpalert warn"><b>📦 Parte deste pedido já chegou</b><span>Itens recebidos foram para ' + p.subs.map((x) => '<button type="button" class="lnk" data-cp="ped:' + esc(x) + '">' + esc(x) + '</button>').join(', ') + ' (Concluído). Aqui ficam só os itens que ainda faltam chegar.</span></div>';
    if (p.paiId) b += '<div class="cpalert ok"><b>Subpedido de ' + esc(p.paiId) + '</b><span>Itens que chegaram antes do restante. <button type="button" class="lnk" data-cp="ped:' + esc(p.paiId) + '">Abrir ' + esc(p.paiId) + '</button></span></div>';
    if ((p.recs || []).length) { const ri = cpRecInfo(p);
      b += '<div class="cpalert ' + (ri.ok === ri.n ? 'ok' : 'warn') + '"><b>' + (ri.ok === ri.n ? 'Tudo chegou' : '📦 Chegou parcialmente · ' + ri.ok + ' de ' + ri.n + (ri.n === 1 ? ' item completo' : ' itens completos')) + '</b><span>' + p.recs.map((r) => dm(r.data) + ' · ' + esc(r.local) + ' · recebido por ' + esc(r.quem) + ' · ' + Object.keys(r.itens).length + (Object.keys(r.itens).length === 1 ? ' item' : ' itens') + (Object.values(r.conf || {}).some((c) => c !== 'ok') ? ' · <b class="cplate">conferência com divergência</b>' : ' · conferência ok')).join('<br>') + '</span></div>'; }
    // itens agrupados por OS: cabeçalho da OS (lead time final, faturamento, prioridade) e, embaixo, o que foi comprado
    b += cpItensTab(p, os);
    b += '<div class="cpobsbx cpobsfim">' + cpObs('cpPedObs').replace('class="ff cpobs"', 'class="ff cpobs cpobsx"') + '<div class="fa-obsact"><button type="button" class="btn" data-cp="pedObs">Salvar observação</button></div></div>';
    const dir = cpTl(p.log);
    const foot = (cpxAdm() ? '<button type="button" class="btn del ghost" data-cp="pedDel:' + esc(p.id) + '" title="Excluir o pedido (só Administrador)">' + LIXO + 'Excluir</button>' : '') + '<span class="cphint">Depois de gerado, o pedido não é editado.</span><span class="grow"></span>' + (p.etapa === 'aguardando' ? '<button type="button" class="btn y" data-cp="concluir">Registrar recebimento</button>' : '');
    return cpShell(p.semCont ? 'Concluído · sem continuidade' : p.etapa === 'concluido' ? 'Concluído' : p.solA === 'CLIENTE' ? 'Aguardando entrega do cliente' : 'Aguardando entrega do fornecedor', 'Pedido ' + esc(p.id) + ' · ' + esc(cpVer(p) || cpPara(p)), '<div class="egrid cpg2"><div>' + b + '</div><div class="cpdir">' + dir + '</div></div>', '<button type="button" class="btn" data-cp="pdf:' + esc(p.id) + '">PDF do pedido</button>' + foot, 'xwide') + cpSubHTML();
  }

  // ---------- gerar pedido (2 passos) ----------
  function cpGerAbrir(ids, passo){
    const m = cpPedMap();
    view.cpg = { sel: (ids || []).filter((id) => { const f = cpFalta(id); return f && cpAPedir(f, m) > 0; }), q: '', fSit: [], fCli: [], fTipos: [], tipoOpen: false, fOs: [], solA: '', para: '', local: '', prev: '', resp: '', qtd: {}, prevIt: {}, qIt: '', cot: [], cotNova: null };
    view.modal = passo === 2 && view.cpg.sel.length ? 'cp:g2' : 'cp:g1'; view.cpSub = null; render();
  }
  function cpG1Lista(){
    const g = view.cpg, m = cpPedMap(), q = cpNorm(g.q).trim();
    return cpCaixas(m).filter((c) => c.abertos.length && (!g.fCli.length || g.fCli.includes(c.cli)) && (!g.fOs.length || g.fOs.includes(String(c.os))) && (!g.fSit.length || g.fSit.includes(c.et === 'saiu' ? 'saiu' : 'almox')) && (!(g.fDem || []).length || g.fDem.includes(cpDem(c.itens))))
      .map((c) => Object.assign({}, c, { abertos: c.abertos.filter((f) => (!g.fTipos.length || g.fTipos.includes(cpTipo(f.item))) && (!q || cpNorm(c.os + ' ' + c.cli + ' ' + c.peca + ' ' + f.item + ' ' + f.cor + ' ' + (f.corCod || '') + ' ' + cpTipoNome(cpTipo(f.item))).includes(q))) }))
      .filter((c) => c.abertos.length).sort((a, b) => (cpCob(b.key) ? 1 : 0) - (cpCob(a.key) ? 1 : 0) || cpPrioCmp(a, b));
  }
  function cpModalG1(){
    const g = view.cpg, m = cpPedMap(), L = cpG1Lista(), ids = L.flatMap((c) => c.abertos.map((f) => f.id)), sel = new Set(g.sel);
    const todos = ids.length && ids.every((i) => sel.has(i));
    const base = cpCaixas(m).filter((c) => c.abertos.length);
    const opt = (arr) => arr.map((x) => [x, x]);
    let b = '<div class="cpg1top"><div class="gsearch cpgq"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" id="cpgQ" value="' + esc(g.q) + '" placeholder="Buscar por OS, cliente, peça, item ou tipo (ex.: zíper, etiqueta)" autocomplete="off"></div>' +
      (() => { const ts = [...new Set(base.flatMap((c) => c.abertos.map((f) => cpTipo(f.item))))].sort((a, b) => (a === 'outros') - (b === 'outros') || cpTipoNome(a).localeCompare(cpTipoNome(b)));
        g.opc = { fSit: [['saiu', 'Já saiu do almoxarifado'], ['almox', 'Ainda no almoxarifado']], fCli: opt([...new Set(base.map((c) => c.cli))].sort()), fTipos: ts.map((k) => [k, cpTipoNome(k)]), fOs: opt([...new Set(base.map((c) => String(c.os)))].sort((a, b) => +a - +b)) };
        g.opc.fDem = [['avi', 'Aviamento', '#E8730C'], ['tec', 'Tecido/entretela', '#E2B714'], ['sup', 'Suprimentos', '#7B4FC9']]; if (!Array.isArray(g.fDem)) g.fDem = [];
        const nF = ['fDem', 'fSit', 'fCli', 'fTipos', 'fOs'].filter((k) => (g[k] || []).length).length;
        const ck = (k) => g.opc[k].map(([v, t, c]) => '<label class="cpfck"><input type="checkbox" data-cpg1f="' + k + '|' + esc(v) + '"' + (g[k].includes(v) ? ' checked' : '') + '>' + (c ? '<i style="background:' + c + '"></i>' : '') + esc(t) + '</label>').join('');
        return '<div class="cpmulti cpg1filt"><button type="button" class="btn cpfbtn' + (nF ? ' on' : '') + '" data-cp="g1filt" aria-expanded="' + !!g.fOpen + '"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>Filtros' + (nF ? ' <b class="cpfn">' + nF + '</b>' : '') + '</button>' +
          (g.fOpen ? '<div class="cpfpanel cpg1p" role="dialog" aria-label="Filtros">' +
            '<div class="cpfsec"><h4>Cor do card</h4>' + ck('fDem') + '<h4>Situação</h4>' + ck('fSit') + '</div>' +
            '<div class="cpfsec"><h4>Cliente</h4><div class="cpfscroll">' + ck('fCli') + '</div></div>' +
            '<div class="cpfsec"><h4>Tipo de item</h4><div class="cpfscroll">' + ck('fTipos') + '</div></div>' +
            '<div class="cpfsec cpfos"><h4>OS / solicitação</h4><div class="cpfscroll cpfosl">' + ck('fOs') + '</div></div>' +
            '<div class="cpffoot">' + (nF ? '<button type="button" class="lnk" data-cp="g1limpar">Limpar filtros</button>' : '<span></span>') + '<button type="button" class="btn sm y" data-cp="g1filt">Fechar</button></div></div>' : '') + '</div>'; })() +
      '</div>';
    b += '<div class="cpg1h"><h3>Faltas sem pedido <span class="cpcount">' + g.sel.length + ' ' + (g.sel.length === 1 ? 'marcada' : 'marcadas') + '</span></h3>' + (1 ? '<button type="button" class="btn sm" data-cp="g1tudo"' + (ids.length ? '' : ' disabled') + '>' + (todos ? 'Desmarcar os ' + ids.length + ' filtrados' : 'Selecionar tudo que está filtrado (' + ids.length + ')') + '</button>' : '') + '</div>';
    b += '<p class="cphint">Itens em aberto que ainda não estão em nenhum pedido. Marque itens de uma ou várias OS e clique em Continuar.</p>';
    // Paginação por item (40 por página); a caixa repete o cabeçalho quando passa de uma página para outra.
    const PGN = 40, nPg = Math.max(1, Math.ceil(ids.length / PGN)), sig = JSON.stringify([g.q, g.fSit, g.fCli, g.fTipos, g.fOs, g.fDem]);
    if (g.pgSig !== sig) { g.pgSig = sig; g.pg = 0; } g.pg = Math.min(Math.max(0, g.pg || 0), nPg - 1);
    let kk = 0; const ini = g.pg * PGN, LP = L.map((c) => { const a = c.abertos.filter(() => { const ok = kk >= ini && kk < ini + PGN; kk++; return ok; }); return a.length ? Object.assign({}, c, { abertos: a, todos: c.abertos }) : null; }).filter(Boolean);
    b += LP.length ? '<table class="cprpt cpg1t"><colgroup><col style="width:30px"><col><col style="width:150px"><col style="width:100px"></colgroup><thead><tr><th></th><th>Item</th><th>Cor</th><th class="r">A pedir</th></tr></thead><tbody>' + LP.map((c) => { const all = c.todos.every((f) => sel.has(f.id)), p = cpPrio(c.os);
      return '<tr class="cprpos"><td><input type="checkbox" id="cpgcx' + esc(c.key).replace(/[^\w]/g, '_') + '" data-cpgcx="' + esc(c.key) + '"' + (all ? ' checked' : '') + '></td><td colspan="3"><label for="cpgcx' + esc(c.key).replace(/[^\w]/g, '_') + '"><b class="num">' + esc(cpOsL(c.os)) + '</b> <span>' + esc(c.sec === 'SUP' ? c.peca : c.peca + ' · ' + cpSec(c.sec) + ' · ' + c.cli) + '</span></label>' + (cpCob(c.key) ? '<span class="cpcobr">✉ Cobrado</span>' : '') + '<em>' + (cpPrioPill(p, true) || '') + '</em></td></tr>' +
        c.abertos.map((f) => '<tr class="cprpr' + (sel.has(f.id) ? ' on' : '') + '"><td><input type="checkbox" id="cpgit' + f.id + '" data-cpgit="' + f.id + '"' + (sel.has(f.id) ? ' checked' : '') + '></td><td><label for="cpgit' + f.id + '">' + esc(f.item) + '</label></td><td class="cprpc">' + ((f.cor || f.corCod) ? esc(cpCorTxt(f)) : '—') + '</td><td class="r num">' + cpQH(cpQtd(f, cpAPedir(f, m))) + '</td></tr>').join(''); }).join('') + '</tbody></table>'
      : '<p class="cpvazio">Nenhuma falta com esse filtro.</p>';
    const pager = nPg > 1 ? '<span class="cpgpag"><button type="button" class="btn sm" data-cp="g1pg:' + (g.pg - 1) + '"' + (g.pg ? '' : ' disabled') + '>‹ Anterior</button><span class="num">' + (ini + 1) + '–' + Math.min(ids.length, ini + PGN) + ' de ' + ids.length + ' · página <b>' + (g.pg + 1) + '</b> de ' + nPg + '</span><button type="button" class="btn sm" data-cp="g1pg:' + (g.pg + 1) + '"' + (g.pg < nPg - 1 ? '' : ' disabled') + '>Próxima ›</button></span>' : '';
    const foot = '<span class="cphint" id="cpg1n">' + g.sel.length + (g.sel.length === 1 ? ' item marcado' : ' itens marcados') + '</span>' + pager + '<span class="grow"></span><button type="button" class="btn y" data-cp="g1ok"' + (g.sel.length ? '' : ' disabled') + '>Continuar</button>';
    return cpShell('Gerar pedido · passo 1 de 2', 'Escolha as faltas do pedido', b, foot, 'wide cpw');
  }
  function cpG2Cab(){ const g = view.cpg; if (!g.solA || !g.prev) return false;
    if (g.solA === 'CLIENTE') return !cpG2Animale() || !!String(g.chamado || '').trim();
    return !!(String(g.verup || '').trim() && String(g.forn || '').trim() && parseVal(g.valor) > 0 && (g.pag !== 'parcelado' || cpG2ParcOk())); }
  const CP_PARC_MAX = 24;
  // valores das parcelas: o que a pessoa digitou ou, sem digitar, a divisão igual (a última ajusta os centavos)
  function cpG2ParcVals(){ const g = view.cpg, n = Math.min(CP_PARC_MAX, +g.parc || 0), v = parseVal(g.valor) > 0 ? parseVal(g.valor) : 0, pt = n ? Math.floor(v / n * 100) / 100 : 0, pv = g.parcVal || [];
    return Array.from({ length: n }, (_, k) => pv[k] != null && String(pv[k]).trim() !== '' ? parseVal(pv[k]) : (k === n - 1 ? Math.round((v - pt * (n - 1)) * 100) / 100 : pt)); }
  function cpG2ParcSoma(){ const g = view.cpg, v = parseVal(g.valor) > 0 ? parseVal(g.valor) : 0, s = Math.round(cpG2ParcVals().reduce((a, x) => a + (+x || 0), 0) * 100) / 100; return { v, s, dif: Math.round((v - s) * 100) / 100 }; }
  function cpG2ParcOk(){ const g = view.cpg, n = +g.parc || 0; if (!(n > 1 && n <= CP_PARC_MAX)) return false; const d = g.parcDt || []; for (let k = 0; k < n; k++) if (!d[k]) return false;
    if (cpG2ParcVals().some((x) => !(x > 0))) return false; return cpG2ParcSoma().dif === 0; }
  function cpG2ParcStatus(){ const { v, s, dif } = cpG2ParcSoma(); if (!v) return 'Informe o valor do pedido.';
    return dif === 0 ? '<span class="cpparc-ok">Soma das parcelas: ' + money(s) + ' · confere com o valor do pedido</span>' : '<span class="cpparc-bad">Soma das parcelas: ' + money(s) + ' · ' + (dif > 0 ? 'faltam ' + money(dif) : 'passou ' + money(-dif)) + ' para o valor do pedido (' + money(v) + ')</span>'; }
  function cpG2ParcHTML(){ const g = view.cpg, n = Math.min(CP_PARC_MAX, +g.parc || 0), d = g.parcDt || [], pv = g.parcVal || [], vs = cpG2ParcVals();
    if (+g.parc > CP_PARC_MAX) return '<div class="cpparcs"><p class="cplate">No máximo ' + CP_PARC_MAX + ' parcelas.</p></div>';
    return '<div class="cpparcs"><div class="cpparcs-t">Vencimento e valor de cada parcela *<span> · o valor vem dividido por igual; mude se a divisão for outra</span></div><div class="cpparcs-g">' +
      Array.from({ length: n }, (_, k) => '<div class="cpparc"><span class="cpparc-n">Parcela ' + (k + 1) + '/' + n + '</span><input type="date" data-cpgpd="' + k + '" value="' + esc(d[k] || '') + '"' + (d[k] ? '' : ' class="cpreq"') + ' aria-label="Vencimento da parcela ' + (k + 1) + '"><input id="cpgPv' + k + '" data-cpgpv="' + k + '" class="r num' + (vs[k] > 0 ? '' : ' cpreq') + '" inputmode="decimal" value="' + esc(pv[k] != null && String(pv[k]).trim() !== '' ? pv[k] : (vs[k] > 0 ? cpN(vs[k]) : '')) + '" placeholder="Valor" aria-label="Valor da parcela ' + (k + 1) + '"></div>').join('') + '</div><div class="cpparc-st" id="cpgParcSt">' + cpG2ParcStatus() + '</div></div>'; }
  // Cliente Animale: a reposição é pedida por chamado (nº obrigatório). Os outros clientes: por e-mail.
  function cpG2Animale(){ const g = view.cpg; if (!g || g.solA !== 'CLIENTE') return false; const its = g.sel.map(cpFalta).filter(Boolean); return its.some((f) => /animale/i.test(f.cli || '')); }
  function cpG2Email(){ const g = view.cpg, m = cpPedMap(), its = g.sel.map(cpFalta).filter(Boolean);
    const oss = [...new Set(its.map((f) => f.os))], nomeOs = (os) => { const f = its.find((x) => x.os === os); return 'OS ' + os + (f && f.peca ? ' - ' + f.peca : ''); };
    const jun = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
    const lin = (f) => { const q = cpParseQ(g.qtd[f.id]) > 0 ? cpParseQ(g.qtd[f.id]) : cpAPedir(f, m); return '* ' + f.item + (cpCorTxt(f) ? ' · cor ' + cpCorTxt(f) : '') + ' · ' + cpN(q) + ' ' + (q === 1 && /^cones$/i.test(f.un || '') ? 'cone' : (f.un || '')); };
    const lista = oss.length < 2 ? its.map(lin).join('\n') : oss.map((os) => nomeOs(os) + ':\n' + its.filter((f) => f.os === os).map(lin).join('\n')).join('\n\n');
    return { ass: 'Solicitação de reposição de materiais | ' + oss.map(nomeOs).join(' | '),
      corpo: 'Olá, tudo bem?\nIdentificamos a necessidade de reposição dos materiais listados abaixo, referentes ' + (oss.length < 2 ? 'à ' : 'às ') + jun(oss.map(nomeOs)) + ', para dar continuidade à produção:\n\n' + lista +
        '\n\n\nPor gentileza, poderiam verificar a disponibilidade desses materiais e nos informar a previsão de envio? Dessa forma, conseguimos alinhar nosso planejamento e minimizar possíveis impactos no cronograma de produção.\n\nAgradecemos desde já pela atenção e ficamos no aguardo do retorno.\nAtenciosamente,\nEquipe MRBL Confecção' }; }
  function cpCopiarTxt(txt, ok){ const fim = () => toast(ok);
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(fim, () => cpCopiarVelho(txt, fim)); else cpCopiarVelho(txt, fim); }
  function cpCopiarVelho(txt, fim){ const t = document.createElement('textarea'); t.value = txt; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); fim(); } catch (e) { toast('Não deu para copiar. Selecione o texto manualmente.', false); } t.remove(); }
  const cpPara = (p) => p.para || p.fornecedor || (p.solA === 'CLIENTE' ? 'Cliente' : 'Fornecedor');
  const cpVer = (p) => p.verup ? 'VERUP ' + p.verup : p.chamado ? 'Chamado ' + p.chamado : '';
  function cpModalG2Mail(){
    const e = cpG2Email(), its = view.cpg.sel.map(cpFalta).filter(Boolean), cli = its.length ? its[0].cli : '';
    const b = '<section class="cpbox cpmail"><p class="cphint">Copie o assunto e o corpo, envie o e-mail ao cliente' + (cli ? ' <b>' + esc(cli) + '</b>' : '') + ' e depois confirme aqui para salvar o pedido.</p>' +
      '<div class="cpmail-l"><span>Assunto</span><button type="button" class="btn sm" data-cp="g2mailCp:ass">Copiar assunto</button></div><input class="cpmail-ass" readonly value="' + esc(e.ass) + '">' +
      '<div class="cpmail-l"><span>Corpo do e-mail</span><button type="button" class="btn sm y" data-cp="g2mailCp:corpo">Copiar corpo do e-mail</button></div><textarea class="cpmail-txt" readonly rows="' + Math.min(24, e.corpo.split('\n').length + 1) + '">' + esc(e.corpo) + '</textarea>' +
      '<label class="cpmail-ok"><input type="checkbox" id="cpMailOk"> E-mail enviado ao cliente</label></section>';
    const foot = '<button type="button" class="btn del ghost" data-cp="g2mailVoltar">‹ Voltar ao pedido</button><span class="grow"></span><button type="button" class="btn y" data-cp="g2mailOk" id="cpMailSalvar" disabled>Salvar pedido</button>';
    return cpShell('Gerar pedido · e-mail ao cliente', 'E-mail para o cliente', b, foot, 'wide cpw');
  }
  function cpModalG2(){
    const g = view.cpg, m = cpPedMap();
    const its = g.sel.map(cpFalta).filter(Boolean);
    const clis = [...new Set(its.map((f) => f.cli))], multi = clis.length > 1;
    const temSup = its.some((f) => f.sup);
    if (g.solA === 'CLIENTE' && (multi || temSup)) { g.solA = ''; g.para = ''; }
    if (g.solA === 'CLIENTE') g.para = clis[0] || '';
    const req = (v) => v ? '' : ' class="cpreq"';
    const forns = S.cp.forn.map((f) => f.nome).sort();
    let b = '<section class="cpbox"><h3 class="cph3 up">Informações do pedido</h3><div class="cpform3 cpform4">' +
      '<label class="ffv"><span>Solicitado ao *</span><select id="cpgSolA"' + req(g.solA) + '><option value="">Selecionar</option><option value="CLIENTE"' + (g.solA === 'CLIENTE' ? ' selected' : '') + (multi || temSup ? ' disabled' : '') + '>Cliente</option><option value="FORNECEDOR"' + (g.solA === 'FORNECEDOR' ? ' selected' : '') + '>Fornecedor</option></select></label>' +
      (g.solA === 'FORNECEDOR' ? '<label class="ffv"><span>Fornecedor *</span><input id="cpgForn" data-cbx="cpgFornL" data-cbxcria="Criar novo fornecedor" value="' + esc(g.forn || '') + '" placeholder="Escolha ou digite o fornecedor" autocomplete="off"' + req(String(g.forn || '').trim()) + '><datalist id="cpgFornL">' + forns.map((n) => '<option value="' + esc(n) + '">').join('') + '</datalist></label>' : '') +
      (g.solA === 'CLIENTE' ? (cpG2Animale() ? '<label class="ffv"><span>Nº do chamado (Animale) *</span><input id="cpgCham" value="' + esc(g.chamado || '') + '" placeholder="Ex.: 123456" autocomplete="off"' + req(String(g.chamado || '').trim()) + '></label>' : '') : !g.solA ? '' : '<label class="ffv"><span>Nº pedido VERUP *</span><input id="cpgVerup" value="' + esc(g.verup || '') + '" placeholder="Ex.: 12345" autocomplete="off" inputmode="numeric"' + req(g.verup) + '></label>') +
      (g.solA ? '<label class="ffv"><span>Previsão de entrega *</span><input type="date" id="cpgPrev" min="' + HOJE + '" value="' + esc(g.prev) + '"' + req(g.prev) + '></label>' : '') +
      (g.solA !== 'FORNECEDOR' ? '' : '<label class="ffv"><span>Valor do pedido (R$) *</span><input id="cpgValor" class="r num' + (parseVal(g.valor) > 0 ? '' : ' cpreq') + '" value="' + esc(g.valor || '') + '" placeholder="Ex.: 1.250,00" autocomplete="off" inputmode="decimal"></label>') +
      (g.solA === 'FORNECEDOR' ? '<div class="ffv"><span>Cotação (anexo, opcional)</span><label class="btn cpcotbtn cpanx"><input type="file" id="cpgCotArq" accept="image/*,.pdf,.xls,.xlsx,.csv,.doc,.docx" multiple>' + ((g.cotArq || []).length ? '📎 ' + esc((g.cotArq || []).length === 1 ? g.cotArq[0].nome : g.cotArq.length + ' arquivos') : '📎 Anexar cotação') + '</label>' + ((g.cotArq || []).length ? '<button type="button" class="lnk cpanxrm" data-cp="cotArqRm">Remover anexo</button>' : '') + '</div>' +
        '<label class="ffv"><span>Forma de pagamento</span><select id="cpgPag"><option value="">Selecionar</option>' + [['credito', 'Crédito'], ['avista', 'À vista'], ['parcelado', 'Parcelado'], ['outro', 'Outro']].map(([k, t]) => '<option value="' + k + '"' + (g.pag === k ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>' +
        (g.pag === 'outro' ? '<label class="ffv"><span>Qual forma? *</span><input id="cpgPagOut" value="' + esc(g.pagOut || '') + '" placeholder="Escreva a forma de pagamento"' + req(String(g.pagOut || '').trim()) + '></label>' : '') +
        (g.pag === 'parcelado' ? '<label class="ffv"><span>Nº de parcelas *</span><input id="cpgParc" class="r num" inputmode="numeric" value="' + esc(g.parc || '') + '" placeholder="Ex.: 3"' + req(+g.parc > 1) + '></label>' : '') +
        (g.pag === 'parcelado' && +g.parc > 1 ? '' : '<label class="ffv"><span>Data do pagamento</span><input type="date" id="cpgDtPag" value="' + esc(g.dtPag || '') + '"></label>') : '') + '</div>' + (g.solA === 'FORNECEDOR' && g.pag === 'parcelado' && +g.parc > 1 ? cpG2ParcHTML() : '') +
      (g.solA === 'CLIENTE' && !multi ? (cpG2Animale() ? '<p class="cphint">Pedido à Animale: informe o nº do chamado aberto com o cliente. Não passa por aprovação: ao salvar, vai direto para <b>Aguardando entrega do cliente</b>.</p>' : '<p class="cphint">Pedido ao cliente por e-mail: ao clicar em <b>Salvar pedido</b>, abre a prévia do e-mail com os itens para copiar e enviar. Não passa por aprovação: depois de salvo, vai direto para <b>Aguardando entrega do cliente</b>.</p>') : '') +
      (multi ? '<div class="cpalert warn"><b>Itens de clientes diferentes</b><span>' + esc(clis.join(', ')) + '. Para pedir ao cliente, gere um pedido por cliente.</span></div>' : '') + '</section>';

    const lib = cpG2Cab(), qi = cpNorm(g.qIt).trim();
    const vis = its.filter((f) => !qi || cpNorm(f.os + ' ' + f.item + ' ' + f.cor).includes(qi));
    const ok = its.filter((f) => cpParseQ(g.qtd[f.id]) > 0).length;
    b += '<div class="cpg2h"><h3 class="cph3 up">Itens do pedido <b class="num">' + its.length + '</b>' + (its.length - ok ? ' <span class="cpp p-ma sm" id="cpgSem">' + (its.length - ok) + ' sem quantidade</span>' : '') + '</h3></div>';
    b += '<section class="cpbox cpits' + (lib ? '' : ' lock') + '">' + (lib ? '' : '<div class="cplock">🔒 Preencha as informações do pedido acima para liberar os itens.</div>') +
      '<div class="cpitbar"><input type="search" id="cpgQi" value="' + esc(g.qIt) + '" placeholder="Filtrar por OS, descrição ou cor" autocomplete="off"' + (lib ? '' : ' disabled') + '><span class="cphint">' + vis.length + ' de ' + its.length + ' itens</span><span class="grow"></span><button type="button" class="btn sm" data-cp="g2tudo"' + (lib ? '' : ' disabled') + '>Pedir tudo que falta</button></div>' +
      '<table class="cprpt cpw2 cpitt"><colgroup><col style="width:34px"><col><col style="width:110px"><col style="width:90px"><col style="width:150px"><col style="width:130px"><col style="width:36px"></colgroup><thead><tr><th>#</th><th>Item</th><th>Cor</th><th class="r">Falta</th><th class="r">Qtd. pedida</th><th>Previsão</th><th></th></tr></thead><tbody>' +
      [...new Set(vis.map((f) => f.os + '|' + f.sec))].map((gk) => { const gi = vis.filter((f) => f.os + '|' + f.sec === gk), f0 = gi[0];
        return '<tr class="cprpos"><td colspan="7"><b class="num">' + esc(cpOsL(f0.os)) + '</b> <span>' + esc(f0.sup ? f0.peca : f0.peca + ' · ' + cpSec(f0.sec) + ' · ' + f0.cli) + '</span><em>' + gi.length + (gi.length === 1 ? ' item' : ' itens') + '</em></td></tr>' +
      gi.map((f) => { const k = its.indexOf(f) + 1, ap = cpAPedir(f, m), v = cpParseQ(g.qtd[f.id]), bad = !(v > 0);
        return '<tr data-cpgrow="' + f.id + '"' + (bad ? ' class="bad"' : '') + '><td><span class="cpnum">' + k + '</span></td><td><b>' + esc(f.item) + '</b></td><td class="cprpc">' + (f.sup ? '—' : esc(cpCorTxt(f) || '—')) + '</td><td class="r num">' + cpQH(cpQtd(f, ap)) + '</td>' +
          '<td class="r"><div class="cpqin"><input class="cin r num" data-cpgq="' + f.id + '" value="' + esc(g.qtd[f.id] || '') + '" inputmode="decimal" aria-label="Quantidade pedida"' + (lib ? '' : ' disabled') + '><span>' + esc(f.un) + '</span></div><small class="cpqerr' + (v > 0 && v < ap ? ' rest' : '') + '">' + (v > 0 && v < ap ? 'restante ' + cpN(r2(ap - v)) + ' vira nova falta' : '') + '</small></td>' +
          '<td><input type="date" class="cin" data-cpgp="' + f.id + '" min="' + HOJE + '" value="' + esc(g.prevIt[f.id] || '') + '" aria-label="Previsão do item"' + (lib ? '' : ' disabled') + '></td>' +
          '<td><button type="button" class="icon" data-cp="g2rm:' + f.id + '" aria-label="Tirar do pedido" title="Tirar do pedido">' + XSVG.replace(/16/g, '13') + '</button></td></tr>'; }).join(''); }).join('') +
      '</tbody></table><div class="cpfoot"><span id="cpgOk">' + ok + ' de ' + its.length + ' preenchidos</span><span class="grow"></span><span>Previsão em branco = previsão do pedido</span></div></section>';
    const pronto = lib && ok === its.length && its.length;
    const foot = '<button type="button" class="btn del ghost" data-cp="g2voltar">‹ Voltar às faltas</button><span class="grow"></span><button type="button" class="btn y" data-cp="g2ok" id="cpgGerar"' + (pronto ? '' : ' disabled') + '>' + (g.solA === 'CLIENTE' ? 'Salvar pedido' : 'Salvar e enviar para aprovação') + '</button>';
    return cpShell('Gerar pedido · passo 2 de 2', 'Gerar pedido', b, foot, 'wide cpw');
  }
  function cpG2Atualiza(){
    const g = view.cpg, m = cpPedMap(), its = g.sel.map(cpFalta).filter(Boolean);
    let ok = 0;
    its.forEach((f) => { const ap = cpAPedir(f, m), v = cpParseQ(g.qtd[f.id]), good = v > 0; if (good) ok++;
      const tr = document.querySelector('[data-cpgrow="' + f.id + '"]'); if (tr) { tr.classList.toggle('bad', !good); const e = tr.querySelector('.cpqerr'); if (e) { e.textContent = (v > 0 && v < ap ? 'restante ' + cpN(r2(ap - v)) + ' vira nova falta' : ''); e.classList.toggle('rest', v > 0 && v < ap); } } });
    const a = document.getElementById('cpgOk'); if (a) a.textContent = ok + ' de ' + its.length + ' preenchidos';
    const s = document.getElementById('cpgSem'); if (s) { s.textContent = (its.length - ok) + ' sem quantidade'; s.hidden = ok === its.length; }
    const bt = document.getElementById('cpgGerar'); if (bt) bt.disabled = !(cpG2Cab() && ok === its.length && its.length);
  }
  function cpGerar(enviado){
    const g = view.cpg, m = cpPedMap(), its = g.sel.map(cpFalta).filter(Boolean);
    { const pf = document.getElementById('cpgForn'); if (pf) g.forn = pf.value.trim(); const pe = document.getElementById('cpgVerup'); if (pe) g.verup = pe.value.trim(); const pv = document.getElementById('cpgValor'); if (pv) g.valor = pv.value.trim(); const pp = document.getElementById('cpgParc'); if (pp) g.parc = pp.value.replace(/\D/g, ''); const pd = document.getElementById('cpgDtPag'); if (pd) g.dtPag = pd.value; const po = document.getElementById('cpgPagOut'); if (po) g.pagOut = po.value.trim(); }
    if (g.solA === 'FORNECEDOR' && g.pag === 'outro' && !String(g.pagOut || '').trim()) return cpErr('Escreva qual é a forma de pagamento (Outro).');
    if (g.solA === 'FORNECEDOR' && g.pag === 'parcelado' && !(+g.parc > 1)) return cpErr('Informe em quantas vezes o pagamento é parcelado (2 ou mais).');
    const pagto = g.solA === 'FORNECEDOR' && (g.pag || g.dtPag) ? { forma: g.pag || '', outro: g.pag === 'outro' ? String(g.pagOut || '').trim() : '', parcelas: g.pag === 'parcelado' ? +g.parc : 0, data: g.pag === 'parcelado' ? ((g.parcDt || [])[0] || '') : (g.dtPag || ''), datas: g.pag === 'parcelado' ? (g.parcDt || []).slice(0, +g.parc) : [], valores: g.pag === 'parcelado' ? cpG2ParcVals() : [] } : null;
    const valorPed = String(g.valor || '').trim() ? parseVal(g.valor) : null; if (valorPed != null && !(valorPed > 0)) return cpErr('Valor do pedido inválido. Use só números, ex.: 1.250,00.');
    if (g.solA === 'FORNECEDOR' && !(valorPed > 0)) return cpErr('Informe o valor do pedido.');
    g.para = g.solA === 'CLIENTE' ? ([...new Set(its.map((f) => f.cli))][0] || '') : '';
    if (!cpG2Cab()) return cpErr('Preencha todas as informações do pedido.');
    const bad = its.find((f) => !(cpParseQ(g.qtd[f.id]) > 0));
    if (bad) return cpErr('Confira a quantidade de ' + bad.item + ' (OS ' + bad.os + ').');
    const para = g.para.trim(), verup = String(g.verup || '').trim(), fornP = g.solA === 'FORNECEDOR' ? String(g.forn || '').trim() : '';
    // antes de salvar: prévia da mensagem do WhatsApp; só ao enviar o pedido vai para Aguardando aprovação
    const cli = g.solA === 'CLIENTE', cham = cli && cpG2Animale() ? String(g.chamado || '').trim() : '';
    if (!enviado && cli && !cham) { view.modal = 'cp:g2mail'; render(); return; }
    if (!enviado && !cli) { const vc = g.solA === 'FORNECEDOR' ? cpxMenor(g.cot || []) : null;
      view.cpWaPrev = { tipo: 'ped', volta: 'cp:g2', o: { id: '', solA: g.solA, para, fornecedor: fornP, verup, valor: valorPed, pagto, cotacoes: g.solA === 'FORNECEDOR' ? (g.cot || []).slice() : [], vencedora: vc ? vc.id : '', itens: its.map((f) => ({ fid: f.id, item: f.item, cor: f.cor, corCod: f.corCod, un: f.un, qtd: cpParseQ(g.qtd[f.id]) })) } };
      view.modal = 'cp:waprev'; render(); return; }
    let id;
    act((cli ? 'Pedido ao cliente salvo' + (cham ? ' (chamado ' + cham + ')' : '') : 'Pedido salvo e enviado para aprovação (VERUP ' + verup + ')') + ' com ' + its.length + (its.length === 1 ? ' item' : ' itens') + ' (' + cpOsJ([...new Set(its.map((f) => f.os))]) + ').', () => {
      id = cpNum('ped', 'PED');
      if (fornP && !S.cp.forn.some((f) => cpNorm(f.nome) === cpNorm(fornP))) S.cp.forn.push({ id: 'cf' + Date.now(), nome: fornP, endereco: '', telefone: '', contato: '' });
      const p = { id, solA: g.solA, para, fornecedor: fornP, verup: cli ? '' : verup, chamado: cham, valor: cli ? null : valorPed, pagto, cotArq: g.solA === 'FORNECEDOR' ? (g.cotArq || []).slice() : [], local: '', prev: g.prev, resp: S.user, criadoEm: agora(), criadoPor: S.user, etapa: cli ? 'aguardando' : 'aprovacao', etapaDesde: agora(), aprov: cli ? { quem: S.user, data: HOJE, em: agora(), cliente: 1 } : null, cotacoes: g.solA === 'FORNECEDOR' ? (g.cot || []).slice() : [], vencedora: g.solA === 'FORNECEDOR' && cpxMenor(g.cot || []) ? cpxMenor(g.cot || []).id : '', ger: {}, log: [],
        itens: its.map((f) => ({ fid: f.id, os: f.os, sec: f.sec, cli: f.cli, peca: f.peca, item: f.item, cor: f.cor, corCod: f.corCod, un: f.un, qtd: cpParseQ(g.qtd[f.id]), falta: cpAPedir(f, m), prev: g.prevIt[f.id] || g.prev, orig: cpOrig(f) })) };
      if (cli) cpLog(p, 'Pedido ao cliente' + (para ? ' ' + para : '') + (cham ? ' · chamado ' + cham : ' · e-mail enviado ao cliente (confirmado por ' + S.user + ')') + ' · sem aprovação · entrega até ' + dmy(g.prev));
      else cpLog(p, 'Enviado para aprovação' + (g.solA === 'FORNECEDOR' ? (cpxVenc(p) ? ' · cotação de ' + cpxVenc(p).fornecedor + ' · ' + money(+cpxVenc(p).valor) : ' · sem cotação') : '') + ' · ' + 'Pedido gerado · VERUP ' + verup + (valorPed ? ' · valor ' + money(valorPed) : '') + (pagto ? ' · pagamento ' + cpPagTxt(pagto) : '') + (g.solA === 'FORNECEDOR' && (g.cotArq || []).length ? ' · cotação anexada: ' + g.cotArq.map((x) => x.nome).join(', ') : '') + ' · ' + (g.solA === 'CLIENTE' ? 'solicitado ao cliente' + (para ? ' ' + para : '') : 'solicitado ao fornecedor') + ' · entrega até ' + dmy(g.prev));
      S.cp.pedidos.push(p);
      // Pedido menor que a falta: o restante vira uma falta nova (aparece de novo em "Solicitações de Compras").
      its.forEach((f) => { const ap = cpAPedir(f, m), v = cpParseQ(g.qtd[f.id]); if (!(v < ap)) return;
        const rest = r2(ap - v), gR = f.faltaG && f.falta ? r2(f.faltaG * rest / f.falta) : 0;
        const nf = Object.assign({}, f, { id: 'fr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), falta: rest, faltaG: gR || f.faltaG, lanc: agora(), obs: 'Restante do ' + id + ' (pedido ' + cpN(v) + ' de ' + cpN(ap) + ' ' + f.un + ')', restoDe: id, fbase: f.fbase || (f.sup ? '' : f.id) });
        if (gR) f.faltaG = r2(f.faltaG - gR); f.falta = r2(f.falta - rest); S.cp.faltas.push(nf);
        cpLog(p, 'Restante de ' + f.item + ' (OS ' + f.os + '): ' + cpN(rest) + ' ' + f.un + ' voltou para Faltas como nova falta'); });
      [...new Set(its.map((f) => f.os + '|' + f.sec))].forEach((k) => { if (S.cp.cob[k] && !cpCaixas(cpPedMap()).find((c) => c.key === k && c.abertos.length)) delete S.cp.cob[k]; });
      view.cp.sel = view.cp.sel.filter((x) => !g.sel.includes(x));
      view.modal = null; view.cpg = null;
    });
    if (id) { const p0 = S.cp.pedidos.find((x) => x.id === id), inf = cpWaInfo(p0, 'ped', { force: true });
      if (p0 && inf && p0.solA !== 'CLIENTE') { p0.wa = { valor: inf.valor, enviadoEm: agora(), por: S.user, forcado: !inf.obrig }; cpLog(p0, cpWaManual ? 'Resposta do diretor registrada no sistema (sem enviar pelo WhatsApp)' : 'Aprovação enviada ao diretor pelo WhatsApp' + (inf.valor ? ' · ' + money(inf.valor) : '')); save(); }
      view.cpPdf = id; view.cpPdfVolta = 'fim'; view.modal = 'cp:pdf'; render(); }
  }
  // PDF do pedido: abre depois de salvar (e pelo botão no modal do pedido) para baixar se precisar
  function cpModalPdf(){
    const p = S.cp.pedidos.find((x) => x.id === view.cpPdf); if (!p) { view.modal = null; return ''; }
    const v = p.solA === 'FORNECEDOR' ? cpxVenc(p) : null;
    const lin = (k, val) => '<div class="cpdl"><span>' + k + '</span><b>' + (val == null || val === '' ? '—' : val) + '</b></div>';
    const doc = '<div class="cpdoc" id="cpPedDoc"><header><div><b>MRBL Confecções</b><span>Pedido de compra</span></div><div class="r"><b class="num">' + esc(p.id) + '</b><span>' + dmy(String(p.criadoEm || '').slice(0, 10) || HOJE) + '</span></div></header>' +
      '<div class="cpdg">' + lin('Solicitado ao', esc(p.solA === 'CLIENTE' ? 'Cliente' + (p.para ? ' · ' + p.para : '') : 'Fornecedor' + (v ? ' · ' + v.fornecedor : p.para ? ' · ' + p.para : ''))) + (p.solA === 'CLIENTE' ? lin('Nº do chamado', esc(p.chamado || (p.verup ? 'VERUP ' + p.verup : 'Pedido por e-mail'))) : lin('Nº pedido VERUP', esc(p.verup || ''))) + lin('Previsão de entrega', dmy(p.prev)) +
        lin('Valor do pedido', p.valor ? money(p.valor) : v ? money(+v.valor) : '') + (v ? lin('Prazo', esc(v.prazo ? v.prazo + ' dias' : '')) + lin('Pagamento', esc(v.pagamento || '')) : '') + lin('Gerado por', esc(p.resp || '')) + (p.local ? lin('Local de entrega', esc(p.local)) : '') + '</div>' +
      '<table class="cprpt cpvis cppdft"><colgroup><col><col style="width:150px"><col style="width:80px"><col style="width:90px"></colgroup><thead><tr><th>Item</th><th>Cor</th><th>Entrega</th><th class="r">Qtd.</th></tr></thead><tbody>' +
        [...new Set(p.itens.map((i) => i.os))].map((o) => { const its = p.itens.filter((i) => i.os === o), i0 = its[0], sup = cpIsSup(o), sm = sup ? cpSupM(o + '|SUP') : null;
          return '<tr class="cprpos"><td colspan="4"><b class="num">' + esc(cpOsL(o)) + '</b> <span>' + esc(sup ? (sm && sm.titulo) || i0.peca || '' : (i0.peca || '') + ' · ' + cpSec(i0.sec) + ' · ' + i0.cli) + '</span><em>' + its.length + (its.length === 1 ? ' item' : ' itens') + '</em></td></tr>' +
            its.map((i) => '<tr><td>' + esc(i.item) + '</td><td class="cprpc">' + ((i.cor || i.corCod) ? esc(cpCorTxt(i)) : '—') + '</td><td class="num">' + dm(i.prev || p.prev) + '</td><td class="r num">' + cpN(i.qtd) + ' ' + esc(i.un || '') + '</td></tr>').join(''); }).join('') + '</tbody></table>' +
      '<p class="cpdn">' + p.itens.length + (p.itens.length === 1 ? ' item' : ' itens') + ' · ' + esc(cpOsJ([...new Set(p.itens.map((i) => i.os))])) + ' · gerado em ' + dmy(HOJE) + '</p></div>';
    const volta = view.cpPdfVolta === 'ped' ? '<button type="button" class="btn" data-cp="pdfVolta">‹ Voltar ao pedido</button>' : '<button type="button" class="btn" data-cp="pdfVolta">Fechar</button>';
    return cpShell(view.cpPdfVolta === 'ped' ? 'Pedido' : 'Pedido salvo', 'PDF do pedido ' + esc(p.id), doc, volta + '<span class="grow"></span><button type="button" class="btn y" data-cp="pdfBaixar">Baixar PDF</button>', 'wide cppdfm');
  }
  // aviso de validação: abre um modal de aviso por cima do modal atual (sem perder o que já foi preenchido)
  function cmpAviso(msg){ cmpAvisoFecha(); const d = document.createElement('div'); d.id = 'cmpAviso'; d.className = 'cpav-bg';
    d.innerHTML = '<div class="cpav" role="alertdialog" aria-modal="true" aria-labelledby="cpAvT" aria-describedby="cpAvM"><div class="cpav-h"><span class="cpav-ic" aria-hidden="true">!</span><b id="cpAvT">Atenção</b></div><p id="cpAvM"></p><div class="cpav-f"><button type="button" class="btn y" data-cpav="ok">Entendi</button></div></div>';
    d.querySelector('#cpAvM').textContent = msg; document.body.appendChild(d); cmpAviso.volta = document.activeElement; setTimeout(() => { const b = d.querySelector('[data-cpav]'); if (b) b.focus(); }, 0); }
  // confirmação antes de gravar: mesmo visual do aviso, com Voltar / Sim, registrar
  function cpConfirma(tit, msg, okTxt, cb, okCls, noTxt, ic){ cmpAviso(msg); const d = document.getElementById('cmpAviso'); d.querySelector('#cpAvT').textContent = tit; d.querySelector('.cpav-ic').textContent = ic || '?';
    d.querySelector('.cpav-f').innerHTML = '<button type="button" class="btn" data-cpav="no">' + esc(noTxt || 'Voltar') + '</button><button type="button" class="btn ' + (okCls || 'y') + '" data-cpav="sim">' + esc(okTxt || 'Sim, registrar') + '</button>'; cmpAviso.cb = cb; setTimeout(() => { const b = d.querySelector('[data-cpav="sim"]'); if (b) b.focus(); }, 0); }
  function cmpAvisoFecha(){ const d = document.getElementById('cmpAviso'); if (!d) return false; d.remove(); const v = cmpAviso.volta; cmpAviso.volta = null; if (v && v.focus && document.contains(v)) v.focus(); return true; }
  document.addEventListener('click', (e) => { if (!document.getElementById('cmpAviso')) return; const bt = e.target.closest('[data-cpav]'); if (bt || e.target.id === 'cmpAviso') { e.stopPropagation(); e.preventDefault(); const cb = bt && bt.dataset.cpav === 'sim' ? cmpAviso.cb : null; cmpAviso.cb = null; cmpAvisoFecha(); if (cb) cb(); } else if (e.target.closest('#cmpAviso')) e.stopPropagation(); }, true);
  document.addEventListener('keydown', (e) => { if (!document.getElementById('cmpAviso')) return; if (e.key === 'Escape' || e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); const cb = e.key === 'Enter' && document.activeElement && document.activeElement.dataset.cpav === 'sim' ? cmpAviso.cb : null; cmpAviso.cb = null; cmpAvisoFecha(); if (cb) cb(); }
    else if (e.key === 'Tab') { e.preventDefault(); const bs = [...document.querySelectorAll('#cmpAviso [data-cpav]')]; const i = bs.indexOf(document.activeElement); if (bs.length) bs[(i + 1) % bs.length].focus(); } }, true);
  const cpErr = (msg, sub) => { const e = document.getElementById('cpErr' + (sub ? '2' : '')); if (e) e.textContent = ''; cmpAviso(msg); };

  // ---------- sub-modais (recebimento, gerência, aprovação etc.) ----------
  function cpSubHTML(){
    const s = view.cpSub; if (!s) return '';
    if (/^p(apr|rep)$/.test(s.t)) return cpxSub(s);
    const fld = (lab, ctl) => '<label class="ffv"><span>' + lab + '</span>' + ctl + '</label>';
    const resps = (id, v) => '<select id="' + id + '"><option value="">Selecionar</option>' + S.cp.resps.map((r) => '<option' + (r === v ? ' selected' : '') + '>' + esc(r) + '</option>').join('') + '</select>';
    if (s.t === 'rec') { const p = S.cp.pedidos.find((x) => x.id === s.id); if (!p) return '';
      const nArr = s.modo === 'tudo' ? p.itens.length : Object.values(s.mk || {}).filter(Boolean).length, nPb = s.conf && !s.conf.ok ? Object.keys(s.conf.pb || {}).length : 0;
      const op = (k, t, sub) => '<button type="button" class="cprecop-b' + (s.modo === k ? ' on' : '') + '" data-cp="recModo:' + k + '"><b>' + t + '</b><span>' + sub + '</span></button>';
      const conf = s.modo ? '<div class="cprecconf"><button type="button" class="btn ' + (s.conf ? '' : 'y') + '" data-cp="recConfAbrir">' + (s.conf ? 'Refazer a conferência' : 'Conferência do que veio') + '</button><span class="cpstx ' + (!s.conf ? 'ag' : s.conf.ok ? 'ok' : 'lt') + '">' + (!s.conf ? 'Conferência pendente' : s.conf.ok ? 'Conferido: tudo certo' : '⚠ ' + nPb + (nPb === 1 ? ' item com problema' : ' itens com problema')) + '</span></div>' : '';
      return cpShell('Registrar recebimento · ' + s.id, 'O que chegou e a conferência', '<div class="fbody cpsubf"><div class="cpform3">' + fld('Data do recebimento *', '<input type="date" id="cpsData" max="' + HOJE + '" value="' + esc(s.d || HOJE) + '">') + fld('Onde chegou *', '<select id="cpsLocal">' + CP_LOCAIS.map((l) => '<option' + (l === (s.lo || s.local) ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>') + fld('Quem recebeu *', resps('cpsQuem', s.qm || '')) + '</div>' +
        '<div class="cprecop cprecop1"><button type="button" class="cprecop-b' + (s.modo ? ' on' : '') + '" data-cp="recModo:parc"><b>' + (s.modo ? '✓ ' : '') + 'Registrar chegada</b><span>' + (s.modo ? (s.modo === 'tudo' ? 'Chegou tudo: ' : '') + nArr + ' de ' + p.itens.length + (p.itens.length === 1 ? ' item' : ' itens') + ' marcados' + (cpRecDifN(s) ? ' · ' + cpRecDifN(s) + ' com quantidade diferente' : '') + ' · clique para alterar' : 'Marque os itens que chegaram (ou tudo) e a quantidade que chegou') + '</span></button></div>' + conf +
        '<p class="cphint">O que chegou e está certo vira um subpedido em Concluído. Itens com problema e os que ainda não chegaram continuam neste card.</p></div>',
        '<span class="grow"></span><button type="button" class="btn y" data-cp="recSalvar">Salvar</button>', 'wide', true); }
    if (s.t === 'recParc') { const p = S.cp.pedidos.find((x) => x.id === s.id); if (!p) return ''; const mk = s.mk || {};
      const nm = p.itens.filter((i, k) => mk[k]).length;
      const oss = [...new Set(p.itens.map((x) => x.os))];
      const qc = s.qc || (s.qc = {}), todos = p.itens.every((x, k) => mk[k]);
      const tab = '<div class="cprtudo"><label class="cpchk"><input type="checkbox" data-cprtudo="1"' + (todos ? ' checked' : '') + '> <b>Chegou tudo que falta</b></label><span class="cphint">Ou marque só os itens que chegaram. Em “Chegou”, corrija se veio quantidade diferente do pedido.</span></div>' +
        '<table class="cprpt cprpq"><colgroup><col style="width:30px"><col><col style="width:120px"><col style="width:96px"><col style="width:96px"><col style="width:150px"></colgroup><thead><tr><th></th><th>Item</th><th>Cor</th><th class="r">Faltava</th><th class="r">Pedido</th><th class="r">Chegou</th></tr></thead><tbody>' +
        oss.map((o) => { const ks = p.itens.map((x, k) => k).filter((k) => p.itens[k].os === o), all = ks.every((k) => mk[k]), some = ks.some((k) => mk[k]), i0 = p.itens[ks[0]];
          return '<tr class="cprpos"><td><input type="checkbox" data-cprpos="' + esc(o) + '"' + (all ? ' checked' : '') + (some && !all ? ' data-ind="1"' : '') + ' aria-label="Marcar todos da OS"></td><td colspan="5"><b class="num">' + esc(cpOsL(o)) + '</b> <span>' + esc((i0.peca || '') + (cpIsSup(o) ? '' : ' · ' + cpSec(i0.sec) + ' · ' + i0.cli)) + '</span><em>' + ks.filter((k) => mk[k]).length + ' de ' + ks.length + '</em></td></tr>' +
            ks.map((k) => { const it = p.itens[k]; return '<tr class="cprpr' + (mk[k] ? ' on' : '') + '"><td><input type="checkbox" id="cprpk' + k + '" data-cprp="' + k + '"' + (mk[k] ? ' checked' : '') + '></td><td><label for="cprpk' + k + '">' + esc(it.item) + (it.prob ? ' <b class="cplate">⚠</b>' : '') + '</label></td><td class="cprpc">' + ((it.cor || it.corCod) ? esc(cpCorTxt(it)) : '—') + '</td><td class="r num">' + (cpRecFaltava(it) != null ? cpN(cpRecFaltava(it)) + ' ' + esc(it.un) : '—') + '</td><td class="r num">' + cpN(cpRecFalta(p, k)) + ' ' + esc(it.un) + '</td>' +
              '<td class="r"><div class="cpqin cprq"><input class="cin r num' + (mk[k] && qc[k] != null && cpParseQ(qc[k]) !== cpRecFalta(p, k) ? ' dif' : '') + '" data-cprq="' + k + '" inputmode="decimal" value="' + esc(qc[k] != null ? qc[k] : cpN(cpRecFalta(p, k))) + '"' + (mk[k] ? '' : ' disabled') + ' aria-label="Quantidade que chegou"><span>' + esc(it.un) + '</span></div></td></tr>'; }).join(''); }).join('') + '</tbody></table>';
      return cpShell('Registrar chegada · ' + s.id, 'O que chegou e quanto chegou', tab,
        '<button type="button" class="btn" data-cp="recVolta">‹ Voltar</button><span class="cphint" id="cprpN">' + nm + ' de ' + p.itens.length + ' marcados</span><span class="grow"></span><button type="button" class="btn y" data-cp="recParcOk">Continuar para a conferência</button>', 'wide cprecp', true); }
    if (s.t === 'recConf') { const p = S.cp.pedidos.find((x) => x.id === s.id); if (!p) return ''; const c = s.cfTmp || (s.cfTmp = { ok: null, pb: {} });
      const arr = s.modo === 'tudo' ? p.itens.map((x, k) => k) : Object.keys(s.mk || {}).filter((k) => s.mk[k]).map(Number);
      const op = (v, t, sub) => '<button type="button" class="cprecop-b' + (c.ok === v ? ' on' : '') + (v ? '' : ' bad') + '" data-cp="recConfOp:' + (v ? 1 : 0) + '"><b>' + t + '</b><span>' + sub + '</span></button>';
      let body = '<p class="cphint cprph">Confira os ' + arr.length + (arr.length === 1 ? ' item que chegou.' : ' itens que chegaram.') + '</p><div class="cprecop">' + op(true, 'Tudo estava correto', 'Quantidade, item, cor e estado conferidos') + op(false, 'Teve problemas', 'Marcar os itens com problema e dizer qual foi') + '</div>';
      if (c.ok === false) { const oss = [...new Set(arr.map((k) => p.itens[k].os))];
        body += '<p class="cphint cprph">Marque os itens que tiveram problema e diga qual foi.</p><table class="cprpt cprpb"><colgroup><col style="width:30px"><col><col style="width:130px"><col style="width:84px"></colgroup><thead><tr><th></th><th>Item</th><th>Cor</th><th class="r">Qtd.</th></tr></thead><tbody>' +
          oss.map((o) => { const ks = arr.filter((k) => p.itens[k].os === o), i0 = p.itens[ks[0]], nb = ks.filter((k) => c.pb[k]).length;
            return '<tr class="cprpos"><td></td><td colspan="3"><b class="num">' + esc(cpOsL(o)) + '</b> <span>' + esc((i0.peca || '') + (cpIsSup(o) ? '' : ' · ' + cpSec(i0.sec) + ' · ' + i0.cli)) + '</span><em>' + (nb ? nb + ' com problema' : ks.length + (ks.length === 1 ? ' item' : ' itens')) + '</em></td></tr>' +
              ks.map((k) => { const it = p.itens[k], pb = c.pb[k];
                return '<tr class="cprpr' + (pb ? ' bad' : '') + '"><td><input type="checkbox" id="cprbk' + k + '" data-cprpb="' + k + '"' + (pb ? ' checked' : '') + '></td><td><label for="cprbk' + k + '">' + esc(it.item) + '</label></td><td class="cprpc">' + ((it.cor || it.corCod) ? esc(cpCorTxt(it)) : '—') + '</td><td class="r num">' + cpN(it.qtd) + ' ' + esc(it.un) + '</td></tr>' +
                  (pb ? '<tr class="cprpx"><td></td><td colspan="3"><span class="cpprbf"><select data-cprpt="' + k + '"><option value="">Qual foi o problema? *</option>' + CP_PROB.map(([v, t]) => '<option value="' + v + '"' + (pb.tipo === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select><input data-cprpd="' + k + '" value="' + esc(pb.desc || '') + '" placeholder="Descreva o problema *"></span>' +
                    '<span class="cpprbf cpprba"><select data-cprpa="' + k + '"><option value="">O que vai ser feito? *</option>' + CP_ACAO.map(([v, t]) => '<option value="' + v + '"' + (pb.acao === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select><input data-cprpo="' + k + '" value="' + esc(pb.aobs || '') + '" placeholder="Detalhe (opcional): prazo da troca, contato, NF de devolução…"></span></td></tr>' : ''); }).join(''); }).join('') + '</tbody></table>'; }
      return cpShell('Conferência · ' + s.id, 'O que chegou está certo?', body, '<button type="button" class="btn" data-cp="recConfVolta">‹ Voltar</button><span class="grow"></span><button type="button" class="btn y" data-cp="recConfOk">Confirmar conferência</button>', 'wide cprecp', true); }
    if (s.t === 'email') {
      const lista = S.cp.emails[s.grupo] || [], nome = { ger: 'E-mails da gerência', fin: 'E-mails do Financeiro', compras: 'E-mails de Compras', pcp: 'E-mails do PCP' }[s.grupo];
      return cpShell(s.sobre, esc(s.titulo), '<div class="fbody cpsubf">' + (lista.length ? fld('Para', '<input value="' + esc(lista.join(', ')) + '" readonly>') : '<div class="cpalert warn"><b>Nenhum e-mail cadastrado em “' + nome + '”</b><span>Cadastre em Configurações › Compras. O registro fica na linha do tempo mesmo assim.</span></div>') +
        fld('Assunto', '<input id="cpsAss" value="' + esc(s.assunto) + '">') + fld('Mensagem', '<textarea id="cpsCorpo" rows="7">' + esc(s.corpo) + '</textarea>') + fld('Observação', '<textarea id="cpsObs" rows="2" placeholder="Opcional. Vai no fim do e-mail."></textarea>') +
        '<p class="cphint">Ao enviar, o e-mail abre no seu programa de e-mail já preenchido, e o envio fica registrado na linha do tempo.</p></div>', '<span class="grow"></span><button type="button" class="btn y" data-cp="emailOk">Enviar e-mail</button>', '', true);
    }
    if (s.t === 'apr') { const rc = S.cp.sup.find((x) => x.id === s.id), v = rc && rc.cotacoes.find((c) => c.id === rc.vencedora), forns = S.cp.forn.map((f) => f.nome).sort();
      return cpShell('Realizar compra · ' + (rc ? rc.numero : ''), 'Registrar compra realizada', '<div class="fbody cpsubf">' + fld('Quem fez a compra *', '<select id="cpsQuem">' + S.usuarios.map((u) => '<option' + (u === S.user ? ' selected' : '') + '>' + esc(u) + '</option>').join('') + '</select>') + fld('Data da aprovação *', '<input type="date" id="cpsData" max="' + HOJE + '" value="' + HOJE + '">') +
        fld('Fornecedor *', v ? '<input id="cpsForn" value="' + esc(v.fornecedor) + '" readonly>' : '<input id="cpsForn" data-cbx="cpsFornL" data-novo="1" autocomplete="off" placeholder="Sem cotação: escolha o fornecedor"><datalist id="cpsFornL">' + forns.map((n) => '<option value="' + esc(n) + '">').join('') + '</datalist>') +
        fld('Valor total (R$)', '<input id="cpsValor" class="val" inputmode="decimal" value="' + (v ? num(v.valor) : '') + '" placeholder="Opcional">') + fld('Previsão de entrega', '<input type="date" id="cpsPrev" min="' + HOJE + '" value="' + (v && v.prazo ? iso(addDays(TODAY, +v.prazo)) : '') + '">') +
        fld('Anexo da aprovação', '<input type="file" id="cpsAnexo" accept="image/*,.pdf"><small class="cphint">Opcional. Ex.: o print da aprovação.</small>') + '</div>', '<span class="grow"></span><button type="button" class="btn y" data-cp="aprOk">Aprovar e emitir pedido</button>', '', true); }
    if (s.t === 'rep') return cpShell('Reprovar requisição', 'Motivo da reprovação', '<div class="fbody cpsubf">' + fld('Motivo *', '<textarea id="cpsObs" rows="3"></textarea>') + '<p class="cphint">Depois de reprovar, escolha se a compra vai ser refeita ou se desiste dela.</p></div>', '<span class="grow"></span><button type="button" class="btn del" data-cp="repOk">Reprovar</button>', '', true);
    if (s.t === 'srec') { const rc = S.cp.sup.find((x) => x.id === s.id); if (!rc) return '';
      const ja = (it) => rc.recebimentos.reduce((a, r) => a + (+r.itens[it.id] || 0), 0);
      return cpShell('Registrar recebimento · ' + rc.numero, 'O que chegou?', '<div class="fbody cpsubf">' + fld('Data do recebimento *', '<input type="date" id="cpsData" max="' + HOJE + '" value="' + HOJE + '">') + fld('Número da NF', '<input id="cpsNf" placeholder="Opcional">') +
        '<table class="cpt cpmini"><thead><tr><th>Item</th><th class="r">Pedido</th><th class="r">Já recebido</th><th class="r" style="width:120px">Recebido agora</th></tr></thead><tbody>' + rc.itens.map((it) => '<tr><td>' + esc(it.descricao) + '</td><td class="r num">' + cpN(it.qtd) + ' ' + esc(it.un) + '</td><td class="r num">' + cpN(ja(it)) + '</td><td class="r"><input class="cin r num" data-cpsri="' + it.id + '" value="' + (Math.max(0, it.qtd - ja(it)) ? cpN(Math.max(0, it.qtd - ja(it))) : '') + '" inputmode="decimal"></td></tr>').join('') + '</tbody></table>' +
        fld('Observação', '<textarea id="cpsObs" rows="2"></textarea>') + '</div>', '<span class="grow"></span><button type="button" class="btn y" data-cp="srecOk">Registrar recebimento</button>', '', true); }
    if (s.t === 'nf') return cpShell('Devolução ' + s.num, 'NF de devolução emitida', '<div class="fbody cpsubf">' + fld('Número da NF *', '<input id="cpsNf">') + fld('Data de emissão', '<input type="date" id="cpsData" max="' + HOJE + '">') + '</div>', '<span class="grow"></span><button type="button" class="btn y" data-cp="nfOk">Registrar NF</button>', '', true);
    if (s.t === 'devok') return cpShell('Devolução ' + s.num, 'Confirmar devolução à Veste', '<div class="fbody cpsubf">' + fld('Data da devolução *', '<input type="date" id="cpsData" max="' + HOJE + '" value="' + HOJE + '">') + fld('Observação', '<textarea id="cpsObs" rows="2"></textarea>') + '</div>', '<span class="grow"></span><button type="button" class="btn y" data-cp="devokOk">Confirmar devolução</button>', '', true);
    return '';
  }

  // ============================ SUPRIMENTOS ============================
  const cpRcAtraso = (rc) => !['recebido', 'cancelado'].includes(rc.etapa) && rc.necessidade && rc.necessidade < HOJE ? cpDias(rc.necessidade) : 0;
  function cpRenderS(){
    const app = document.getElementById('app'), F = view.cp.s, q = cpNorm(F.q).trim();
    const L = S.cp.sup.filter((r) => !q || cpNorm(r.numero + ' ' + (r.verup || '') + ' ' + r.titulo + ' ' + r.solicitante + ' ' + r.setor + ' ' + r.fornecedor + ' ' + r.itens.map((i) => i.descricao).join(' ') + ' ' + r.cotacoes.map((c) => c.fornecedor).join(' ')).includes(q));
    const abertas = S.cp.sup.filter((r) => !['recebido', 'cancelado'].includes(r.etapa)), nCanc = L.filter((r) => r.etapa === 'cancelado').length;
    let h = '<div class="today"><h1>Suprimentos</h1><span class="sub"><b>' + abertas.length + '</b> ' + (abertas.length === 1 ? 'compra em andamento' : 'compras em andamento') + ' · material de uso da fábrica, sem OS</span></div>';
    h += '<div class="cptool cptop"><span class="grow"></span>' + (nCanc || F.canc ? '<label class="cpchk"><input type="checkbox" data-cpcanc="s"' + (F.canc ? ' checked' : '') + '>Ver canceladas (' + nCanc + ')</label>' : '') + segVis('s', F.vis) + '</div>';
    if (F.vis === 'planilha') {
      const rows = L.filter((r) => F.canc || r.etapa !== 'cancelado').map((r) => ({ open: 'rc:' + r.id, late: !!cpRcAtraso(r), v: { rc: r.numero, tit: r.titulo, setor: r.setor, sol: r.solicitante, its: r.itens.length + (r.itens.length === 1 ? ' item' : ' itens'), nec: r.necessidade ? dm(r.necessidade) : '', prio: r.prioridade === 'urgente' ? 'Urgente' : 'Normal', forn: r.fornecedor, val: r.valor != null && r.valor !== '' ? money(+r.valor) : '', et: cpSupEtNome(r.etapa), pc: r.verup || '' },
        h: { prio: r.prioridade === 'urgente' ? '<span class="cpp p-ma">Urgente</span>' : 'Normal' } }));
      h += cpPlan('cps', [['rc', 'Requisição', 'num'], ['tit', 'Título', 'w'], ['setor', 'Setor'], ['sol', 'Solicitante'], ['its', 'Itens'], ['nec', 'Precisa até', 'num'], ['prio', 'Prioridade', '', ['Urgente', 'Normal']], ['forn', 'Fornecedor'], ['val', 'Valor', 'r num'], ['et', 'Etapa'], ['pc', 'Pedido VERUP', 'num']], rows, { vazio: 'Nenhuma requisição ainda.', nota: 'Linha vermelha: passou da data em que precisava e ainda não chegou.' });
    } else {
      const ets = CP_SUP_ET.concat(F.canc ? [['cancelado', 'Cancelado', 'Compras canceladas.']] : []);
      h += '<div class="cpboard' + (F.canc ? ' c5' : '') + '">' + ets.map(([k, n, vz], i) => { const cs = L.filter((r) => r.etapa === k && (k !== 'recebido' || (cpDias(r.etapaDesde) || 0) <= 30)).sort((a, b) => (b.prioridade === 'urgente') - (a.prioridade === 'urgente') || (a.necessidade || '9').localeCompare(b.necessidade || '9'));
        return col(n, cs.length, k === 'recebido' ? 'var(--ok-ink)' : k === 'cancelado' ? 'var(--ctrl)' : i === 0 ? 'var(--yellow)' : 'var(--navy)', q ? 'Nenhuma requisição atende à busca.' : vz, cs.map(cpCardRc).join(''), k === 'recebido' ? ' fim' : ''); }).join('') + '</div>';
    }
    app.innerHTML = h;
  }
  const cpSupEtNome = (k) => (CP_SUP_ET.find((x) => x[0] === k) || [k, k === 'cancelado' ? 'Cancelado' : k])[1];
  function cpCardRc(r){
    const venc = r.cotacoes.find((c) => c.id === r.vencedora), parc = r.etapa === 'pedido' && r.recebimentos.length, rep = (r.motivoReprova && r.etapa === 'requisicao') || r.reprDec;
    const nCot = r.cotacoes.filter((c) => !c.reprovada).length;
    const forn = r.etapa === 'requisicao' ? '' : venc ? venc.fornecedor + ' · ' + money(+venc.valor) : r.fornecedor ? r.fornecedor + (r.valor ? ' · ' + money(+r.valor) : '') : '';
    return '<article class="cpcard' + (r.prioridade === 'urgente' ? ' r-p-ma' : r.novo ? ' r-novo' : '') + (rep ? ' cob' : '') + '" data-cp="rc:' + r.id + '" tabindex="0">' +
      '<div class="cpc-top"><b class="cpc-id">' + esc(r.numero) + '</b>' + cpWaEmo(r) + (r.verup ? '<span class="cpc-sec">VERUP ' + esc(r.verup) + '</span>' : r.etapa === 'pedido' ? '<span class="cpc-sec cpc-falta">sem nº VERUP</span>' : '') + (r.novo ? '<span class="cpc-novo">Novo</span>' : '') + cpDiasTag(r.etapaDesde) + '</div>' +
      '<p class="cpc-peca"><b>' + esc(r.titulo) + '</b><span>' + [r.setor, r.solicitante ? 'Solic.: ' + r.solicitante : '', r.itens.length + (r.itens.length === 1 ? ' item' : ' itens')].filter(Boolean).map(esc).join(' · ') + '</span></p>' +
      '<ul class="cpc-meta">' + (r.etapa === 'aprovacao' && !r.reprDec ? cpWaMeta(cpWaInfo(r, 'rc')) : '') + (r.prioridade === 'urgente' ? '<li class="cpm-pr p-ma"><i aria-hidden="true"></i>Urgente</li>' : '') + (rep ? '<li class="cpm-cob">🔴 ' + (r.reprDec ? 'Reprovada · decidir: refazer ou desistir' : 'Reprovada · ' + esc(r.motivoReprova)) + '</li>' : '') + (r.semCont ? '<li class="cpm-cob">🔴 Compra reprovada e sem continuidade</li>' : '') +
        (forn ? '<li class="cpm-et">' + esc(forn) + '</li>' : r.etapa === 'requisicao' && nCot ? '<li class="cpm-et">' + nCot + (nCot === 1 ? ' cotação' : ' cotações') + '</li>' : '') + (parc ? '<li class="cpm-et">Recebido parcial</li>' : '') +
        (r.origem === 'forms' ? '<li class="cpm-src"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg>Via formulário · ' + quando(r.criadoEm) + '</li>' : '') + '</ul>' +
      '<footer><span>' + (r.semCont ? 'Sem continuidade · ' + dm(r.etapaDesde) : r.etapa === 'recebido' ? 'Recebido ' + dm(r.etapaDesde) : r.etapa === 'pedido' && r.previsao ? 'Previsão ' + dm(r.previsao) : r.necessidade ? 'Precisa até <b class="num">' + dm(r.necessidade) + '</b>' : 'Sem data') + '</span></footer></article>';
  }

  function cpRcNovo(){ return { id: null, numero: '', titulo: '', etapa: 'novo', origem: '', solicitante: '', setor: '', necessidade: '', prioridade: 'normal', itens: [{ id: 'i' + Date.now(), descricao: '', qtd: '', un: 'UN' }], cotacoes: [], vencedora: '', fornecedor: '', valor: null, pc: '', previsao: '', aprovacao: null, motivoReprova: '', recebimentos: [], log: [] }; }
  function cpRcAbrir(id){
    const rc = id ? S.cp.sup.find((x) => x.id === id) : null;
    view.cpr = JSON.parse(JSON.stringify(rc || cpRcNovo())); view.cpr.cotNova = null; view.cprDel = false;
    if (rc && rc.novo) { rc.novo = false; save(); }
    view.modal = 'cp:rc'; view.cpSub = null; render();
  }
  // Depois de criada, a requisição não é editável (venha do formulário ou não). Só a tela de criação aceita edição.
  const cpRcEdit = (r) => r.etapa === 'novo' && r.origem !== 'forms';
  function cpRcLer(){
    const r = view.cpr; if (!r) return;
    const v = (id) => { const e = document.getElementById(id); return e ? e.value : null; };
    if (cpRcEdit(r)) {
      ['titulo', 'solicitante', 'setor', 'necessidade', 'prioridade'].forEach((k) => { const x = v('cpr_' + k); if (x != null) r[k] = x; });
      r.itens.forEach((it) => { const d = v('cpri_d_' + it.id), q = v('cpri_q_' + it.id), u = v('cpri_u_' + it.id); if (d != null) it.descricao = d; if (q != null) it.qtd = q; if (u != null) it.un = u; });
    }
    if (r.cotNova) ['fornecedor', 'valor', 'prazo', 'pagamento'].forEach((k) => { const x = v('cprc_' + k); if (x != null) r.cotNova[k] = x; });
    { const vp = v('cpr_valorPed'); if (vp != null) r.valorPed = vp.trim(); }
    const o = v('cprObs'); if (o != null) r.obsDraft = o;
    const vu = v('cpr_verup'); if (vu != null) r.verupDraft = vu.trim();
  }
  function cpModalRc(){
    const r = view.cpr; if (!r) { view.modal = null; return ''; }
    const ed = cpRcEdit(r), novo = r.etapa === 'novo', cotEd = r.etapa === 'novo' || r.etapa === 'requisicao';
    const venc = r.cotacoes.find((c) => c.id === r.vencedora), cotV = r.cotacoes.filter((c) => !c.reprovada), menor = cotV.length ? Math.min(...cotV.map((c) => +c.valor || Infinity)) : null;
    let b = '';
    if (!novo) b += '<div class="cpinfo">' + [['Solicitação', r.numero], ['Nº pedido VERUP', r.verup], ['Etapa', cpSupEtNome(r.etapa)], ['Criada em', dm(r.criadoEm)], ['Fornecedor', venc ? venc.fornecedor : r.fornecedor], ['Valor', venc ? money(+venc.valor) : r.valor ? money(+r.valor) : r.valorPed ? money(parseVal(r.valorPed)) : '']].map(([k, v]) => '<div><span>' + k + '</span><b>' + esc(v || '—') + '</b></div>').join('') + '</div>';
    const fold = ['aprovacao', 'pedido', 'recebido', 'cancelado'].includes(r.etapa);
    let alForms = '';
    if (r.origem === 'forms') alForms = '<div class="cpalert lil"><b>Chegou pelo formulário de solicitação</b><span>em ' + quando(r.criadoEm) + ' · por ' + esc(r.solicitante) + (r.setor ? ' · setor ' + esc(r.setor) : '') + (r.emailSolicitante ? ' · ' + esc(r.emailSolicitante) : '') + '</span>' + (r.obsForm ? '<i>“' + esc(r.obsForm) + '”</i>' : '') + '</div>';
    if (!fold) b += alForms;
    const ro = (v) => '<div class="ffro">' + esc(v || '—') + '</div>';
    const inp = (k, ph, extra) => ed ? '<input id="cpr_' + k + '" value="' + esc(r[k] || '') + '"' + (ph ? ' placeholder="' + ph + '"' : '') + (extra || '') + '>' : ro(r[k]);
    // Depois da aprovação, o foco do modal é o pedido no VERUP: requisição e cotações ficam recolhidas atrás do "+".
    const cpFold = (tt, sub, html) => '<details class="cpfold"><summary><span class="cpfpl" aria-hidden="true"></span><b>' + tt + '</b><small>' + esc(sub) + '</small></summary>' + html + '</details>';
    if (r.etapa === 'pedido') b += '<section class="cpbox cpverup"><h3 class="cph3">Pedido no VERUP</h3><label class="ffv"><span>Nº pedido VERUP *</span><input id="cpr_verup" value="' + esc(r.verupDraft != null ? r.verupDraft : (r.verup || '')) + '" placeholder="Digite o número do pedido no VERUP" autocomplete="off" inputmode="numeric"' + (r.verup ? '' : ' class="cpreq"') + '></label><p class="cphint">Ao salvar, o número entra na linha do tempo com seu nome.</p></section>';
    const i0 = b.length;
    b += '<section class="cpbox"><h3 class="cph3">Requisição' + (r.origem === 'forms' ? ' <span class="cpet">🔒 só visualização · veio do formulário</span>' : ed ? '' : ' <span class="cpet">🔒 só visualização</span>') + '</h3><div class="cpform3">' +
      '<label class="ffv s2"><span>Título *</span>' + inp('titulo', 'Ex.: Óleo para as máquinas da costura') + '</label>' +
      '<label class="ffv"><span>Solicitante</span>' + inp('solicitante') + '</label><label class="ffv"><span>Setor</span>' + inp('setor', 'Ex.: Manutenção, Limpeza') + '</label>' +
      '<label class="ffv"><span>Precisa até</span>' + (ed ? '<input type="date" id="cpr_necessidade" min="' + HOJE + '" value="' + esc(r.necessidade || '') + '">' : ro(r.necessidade ? dmy(r.necessidade) : '')) + '</label>' +
      '<label class="ffv"><span>Prioridade</span>' + (ed ? '<select id="cpr_prioridade"><option value="normal">Normal</option><option value="urgente"' + (r.prioridade === 'urgente' ? ' selected' : '') + '>Urgente</option></select>' : ro(r.prioridade === 'urgente' ? 'Urgente' : 'Normal')) + '</label></div>' +
      '<table class="cpt cpmini"><thead><tr><th style="width:40px">#</th><th>Item</th><th class="r" style="width:110px">Qtd</th><th style="width:90px">Un</th>' + (ed ? '<th style="width:40px"></th>' : '') + '</tr></thead><tbody>' +
      r.itens.map((it, k) => '<tr><td><span class="cpnum">' + (k + 1) + '</span></td>' + (ed ? '<td><input class="cin" id="cpri_d_' + it.id + '" value="' + esc(it.descricao) + '" placeholder="Descrição do item"></td><td><input class="cin r num" id="cpri_q_' + it.id + '" value="' + esc(typeof it.qtd === 'number' ? cpN(it.qtd) : it.qtd) + '" inputmode="decimal"></td><td><input class="cin" id="cpri_u_' + it.id + '" value="' + esc(it.un) + '"></td><td>' + (r.itens.length > 1 ? '<button type="button" class="icon" data-cp="rcItRm:' + it.id + '" aria-label="Remover item">' + XSVG.replace(/16/g, '13') + '</button>' : '') + '</td>' : '<td>' + esc(it.descricao) + '</td><td class="r num">' + cpN(it.qtd) + '</td><td>' + esc(it.un) + '</td>') + '</tr>').join('') + '</tbody></table>' +
      (ed ? '<button type="button" class="lnk" data-cp="rcItAdd">+ Adicionar item</button>' : '') + '</section>';
    if (fold) b = b.slice(0, i0) + cpFold('Requisição', r.itens.length + (r.itens.length === 1 ? ' item' : ' itens') + (r.solicitante ? ' · ' + r.solicitante : '') + (r.setor ? ' · ' + r.setor : ''), alForms + b.slice(i0));
    if (cotEd || r.cotacoes.length) {
      const i1 = b.length;
      b += '<section class="cpbox"><div class="cpboxh"><h3 class="cph3">Cotações <span class="cpet">opcional</span></h3>' + (cotEd && !r.cotNova ? '<button type="button" class="btn sm" data-cp="cotAdd">+ Adicionar cotação</button>' : '') + '</div>';
      b += '<div class="cpvped"><label class="ffv"><span>Valor total do pedido (R$)</span>' + (cotEd ? '<input id="cpr_valorPed" class="r num" inputmode="decimal" value="' + esc(r.valorPed || '') + '" placeholder="Ex.: 1.250,00">' : '<div class="ffro">' + (r.valorPed ? money(parseVal(r.valorPed)) : '—') + '</div>') + '</label><p class="cphint">Valor do pedido inteiro. Com cotação escolhida, vale o valor da cotação.</p></div>';
      if (r.motivoReprova && r.etapa === 'requisicao' && !r.cotacoes.some((c) => c.reprovada)) b += '<p class="cprejn"><b>Reprovada sem cotação.</b> Motivo: ' + esc(r.motivoReprova) + '</p>';
      if (!r.cotacoes.length && !r.cotNova) b += '<p class="cpvazio">Opcional. Se quiser comparar preços, adicione as cotações aqui; senão, dá para enviar direto para aprovação.</p>';
      if (r.cotacoes.length || r.cotNova) {
        b += '<table class="cpt cpmini"><thead><tr><th>Fornecedor</th><th class="r">Valor total</th><th class="r">Prazo</th><th>Pagamento</th>' + (cotEd ? '<th style="width:40px"></th>' : '') + '</tr></thead><tbody>' +
          r.cotacoes.map((c) => '<tr' + (c.reprovada ? ' class="cprej"' : '') + '><td><b>' + esc(c.fornecedor) + '</b>' + (c.reprovada ? ' <span class="cpp p-ma sm">reprovada</span><small class="cprejm">Motivo: ' + esc(c.reprovada) + '</small>' : +c.valor === menor && cotV.length > 1 ? ' <span class="cpp p-b sm">menor preço</span>' : '') + '</td><td class="r num">' + money(+c.valor) + '</td><td class="r num">' + (c.prazo ? c.prazo + ' dias' : '—') + '</td><td>' + esc(c.pagamento || '—') + '</td>' + (cotEd ? '<td>' + (c.reprovada ? '' : '<button type="button" class="icon" data-cp="cotRm:' + c.id + '" aria-label="Remover cotação">' + XSVG.replace(/16/g, '13') + '</button>') + '</td>' : '') + '</tr>').join('') +
          (r.cotNova ? '<tr class="cpnew"><td><input class="cin" id="cprc_fornecedor" data-cbx="cprcFornL" data-novo="1" value="' + esc(r.cotNova.fornecedor || '') + '" placeholder="Fornecedor *" autocomplete="off"><datalist id="cprcFornL">' + S.cp.forn.map((f) => '<option value="' + esc(f.nome) + '">').join('') + '</datalist></td><td><input class="cin r num" id="cprc_valor" value="' + esc(r.cotNova.valor || '') + '" placeholder="R$ *" inputmode="decimal"></td><td><input class="cin r num" id="cprc_prazo" value="' + esc(r.cotNova.prazo || '') + '" placeholder="dias" inputmode="numeric"></td><td><input class="cin" id="cprc_pagamento" value="' + esc(r.cotNova.pagamento || '') + '" placeholder="Ex.: 30/60 dias"></td><td><button type="button" class="btn sm y" data-cp="cotOk">Adicionar</button></td></tr>' : '') + '</tbody></table>';
      }
      b += '</section>';
      if (fold) b = b.slice(0, i1) + cpFold('Cotações', r.cotacoes.length ? r.cotacoes.length + (r.cotacoes.length === 1 ? ' cotação' : ' cotações') : 'sem cotação', b.slice(i1));
    }
    const waR = r.etapa === 'aprovacao' && !r.reprDec ? cpWaInfo(r, 'rc') : null; b += r.etapa === 'aprovacao' && r.reprDec ? cpDecBox(r, 'rc') : cpWaBox(r, 'rc', waR);
    if (r.semCont) b = '<div class="cpalert red"><b>🔴 Compra reprovada e sem continuidade</b><span>Motivo: ' + esc(r.motivoReprova || '—') + '.</span></div>' + b;
    if (r.pc) b += '<section class="cpbox"><h3 class="cph3">Pedido de compra</h3><div class="cpinfo">' + [['Nº pedido VERUP', r.verup], ['Aprovado por', r.aprovacao ? r.aprovacao.quem + ' · ' + dm(r.aprovacao.data) : ''], ['Previsão de entrega', r.previsao ? dmy(r.previsao) : ''], ['Anexo da aprovação', r.aprovacao && r.aprovacao.anexo ? '📎 ' + r.aprovacao.anexo : '']].map(([k, v]) => '<div><span>' + k + '</span><b>' + esc(v || '—') + '</b></div>').join('') + '</div>' +
      (r.recebimentos.length ? '<table class="cpt cpmini"><thead><tr><th>Recebido em</th><th>NF</th><th>Itens</th><th>Por</th></tr></thead><tbody>' + r.recebimentos.map((x) => '<tr><td class="num">' + dmy(x.data) + '</td><td>' + esc(x.nf || '—') + '</td><td>' + r.itens.filter((it) => +x.itens[it.id]).map((it) => esc(it.descricao) + ': ' + cpN(x.itens[it.id]) + ' ' + esc(it.un)).join('<br>') + '</td><td>' + esc(x.por) + '</td></tr>').join('') + '</tbody></table>' : '') + '</section>';
    const ehAdm = cpxAdm();
    let acts = '';
    if (novo) acts = '<button type="button" class="btn y" data-cp="rcSalvar">Criar requisição</button>';
    else if (r.etapa === 'requisicao') acts = '<button type="button" class="btn" data-cp="rcSalvar">Salvar</button><button type="button" class="btn y" data-cp="rcEnviar">Enviar para aprovação</button>';
    else if (r.etapa === 'aprovacao' && r.reprDec) acts = '';
    else if (r.etapa === 'aprovacao') acts = '<button type="button" class="btn" data-cp="rcSalvar">Salvar</button><button type="button" class="btn del" data-cp="rcRep"' + (ehAdm ? '' : ' disabled title="Só o perfil ADM reprova"') + '>Reprovar</button><button type="button" class="btn y" data-cp="rcApr"' + (!ehAdm ? ' disabled title="Só o perfil ADM aprova compras"' : cpWaTrava(waR) ? ' disabled title="Falta o “aprovado” do diretor pelo WhatsApp"' : '') + '>Realizar compra</button>';
    else if (r.etapa === 'pedido') acts = '<button type="button" class="btn" data-cp="rcSalvar">Salvar</button><button type="button" class="btn y" data-cp="rcRec">Registrar recebimento</button>';
    else acts = '<button type="button" class="btn" data-cp="rcSalvar">Salvar</button>';
    const podeCanc = !novo && !['recebido', 'cancelado'].includes(r.etapa);
    const esq = podeCanc ? (view.cprDel ? '<span style="font-size:13px;color:var(--danger-ink)">Cancelar esta compra?</span><button type="button" class="btn del" data-cp="rcCancOk">Sim, cancelar</button><button type="button" class="btn" data-cp="rcCancNo">Não</button>' : '<button type="button" class="btn del ghost" data-cp="rcCanc">' + LIXO + 'Cancelar compra</button>') : '';
    const aviso = r.etapa === 'aprovacao' && !ehAdm ? '<p class="cphint">Só quem tem perfil Administrador aprova compras (Configurações › Acessos).</p>' : '';
    const tit = novo ? 'Nova requisição' : esc(r.numero) + ' · ' + esc(r.titulo || 'sem título');
    return cpShell(novo ? 'Suprimentos' : 'Suprimentos · ' + cpSupEtNome(r.etapa), tit, '<div class="egrid cpg2"><div>' + b + '</div><div class="cpdir">' + cpObs('cprObs') + aviso + (novo ? '' : cpTl(r.log)) + '</div></div>', esq + '<span class="grow"></span>' + acts, 'xwide') + cpSubHTML();
  }
  function cpRcValida(r){
    if (!String(r.titulo || '').trim()) return 'Dê um título para a requisição.';
    if (r.itens.some((i) => !String(i.descricao || '').trim())) return 'Informe a descrição de todos os itens.';
    if (r.itens.some((i) => !(cpParseQ(i.qtd) > 0))) return 'Informe a quantidade de todos os itens.';
    if (r.etapa === 'novo' && r.necessidade && r.necessidade < HOJE) return 'A data “Precisa até” não pode ser no passado.';
    return '';
  }
  // Suprimentos: Enviar para aprovação mostra antes a prévia do WhatsApp; só ao enviar vai para Aguardando aprovação.
  function cpRcEnviar(enviado){ cpRcLer(); const r = view.cpr; if (!r) return;
    { const vv = r.cotacoes.filter((c) => !c.reprovada); if (!vv.some((c) => c.id === r.vencedora)) r.vencedora = vv.length ? vv.slice().sort((a, b) => (+a.valor || Infinity) - (+b.valor || Infinity))[0].id : ''; }
    if (cpRcEdit(r)) { const e = cpRcValida(r); if (e) return cpErr(e); }
    if (String(r.valorPed || '').trim() && !(parseVal(r.valorPed) > 0)) return cpErr('Valor total do pedido inválido. Use só números, ex.: 1.250,00.');
    if (!enviado) { view.cpWaPrev = { tipo: 'rc', volta: 'cp:rc', o: Object.assign({}, r, { numero: r.numero || '(nova)', wa: null, itens: r.itens.map((i) => Object.assign({}, i, { qtd: cpParseQ(i.qtd) })) }) }; view.modal = 'cp:waprev'; render(); return; }
    view.modal = 'cp:rc';
    cpRcGravar((x) => { x.etapa = 'aprovacao'; x.motivoReprova = ''; cpLog(x, 'Enviada para aprovação' + (r.vencedora ? ' · cotação de ' + r.cotacoes.find((c) => c.id === r.vencedora).fornecedor : ' · sem cotação'));
      const inf = cpWaInfo(x, 'rc', { force: true }); if (inf) { x.wa = { valor: inf.valor, enviadoEm: agora(), por: S.user, forcado: !inf.obrig }; cpLog(x, 'Aprovação enviada ao diretor pelo WhatsApp' + (inf.valor ? ' · ' + money(inf.valor) : '')); } }, (r.numero || 'Solicitação') + ' enviada para aprovação pelo WhatsApp.'); }
  function cpRcGravar(muda, msg, extra){
    const r = view.cpr; cpRcLer();
    if (cpRcEdit(r)) { const e = cpRcValida(r); if (e) return cpErr(e); r.itens.forEach((i) => { i.qtd = cpParseQ(i.qtd); i.descricao = String(i.descricao).trim().toUpperCase(); }); }
    if (String(r.valorPed || '').trim() && !(parseVal(r.valorPed) > 0)) return cpErr('Valor total do pedido inválido. Use só números, ex.: 1.250,00.');
    const obs = (r.obsDraft || '').trim();
    act(msg || ((r.id ? r.numero : 'Requisição') + ' salva.'), () => {
      let alvo = r.id ? S.cp.sup.find((x) => x.id === r.id) : null;
      if (!alvo) { r.id = 'RC' + Date.now(); r.numero = cpNum('rc', 'PS'); r.etapa = 'requisicao'; r.criadoEm = agora(); r.etapaDesde = r.criadoEm; r.log = []; cpLog(r, 'Requisição criada'); alvo = r; S.cp.sup.push(r); }
      else if (cpRcEdit(alvo) || alvo.etapa === 'requisicao') { ['titulo', 'solicitante', 'setor', 'necessidade', 'prioridade', 'itens'].forEach((k) => { if (cpRcEdit(alvo)) alvo[k] = r[k]; });
        if (r.valorPed !== undefined && (alvo.valorPed || '') !== (r.valorPed || '')) { alvo.valorPed = r.valorPed; cpLog(alvo, r.valorPed ? 'Valor total do pedido: ' + money(parseVal(r.valorPed)) : 'Valor total do pedido removido'); } alvo.cotacoes = r.cotacoes; alvo.vencedora = r.vencedora; }
      if (r.verupDraft != null && r.verupDraft !== (alvo.verup || '')) { alvo.verup = r.verupDraft; cpLog(alvo, alvo.verup ? 'Nº pedido VERUP: ' + alvo.verup : 'Nº pedido VERUP removido'); }
      if (obs) cpLog(alvo, 'Obs: ' + obs);
      if (muda) { const ant = alvo.etapa; muda(alvo); if (alvo.etapa !== ant) alvo.etapaDesde = agora(); }
      delete alvo.cotNova; delete alvo.obsDraft; delete alvo.verupDraft;
      if (extra && extra.fechar === false) { view.cpr = JSON.parse(JSON.stringify(alvo)); view.cpr.cotNova = null; } else { view.modal = null; view.cpr = null; }
      view.cpSub = null;
    });
  }

  // ============================ DEVOLUÇÕES ============================
  function cpRenderD(){
    const app = document.getElementById('app'), F = view.cp.d, q = cpNorm(F.q).trim();
    const L = S.cp.dev.filter((d) => !q || cpNorm(d.numero + ' ' + d.os + ' ' + d.resp + ' ' + (d.nf ? d.nf.numero : '') + ' ' + d.itens.map((i) => i.tipo + ' ' + i.descricao).join(' ')).includes(q));
    const nCanc = L.filter((d) => d.etapa === 'cancelado').length, abertas = S.cp.dev.filter((d) => !['devolvida', 'cancelado'].includes(d.etapa)).length;
    let h = '<div class="today"><h1>Devoluções</h1><span class="sub"><b>' + abertas + '</b> ' + (abertas === 1 ? 'devolução em andamento' : 'devoluções em andamento') + ' · sobras que voltam para a Veste</span></div>';
    h += '<div class="cptool cptop"><span class="grow"></span>' + (nCanc || F.canc ? '<label class="cpchk"><input type="checkbox" data-cpcanc="d"' + (F.canc ? ' checked' : '') + '>Ver canceladas (' + nCanc + ')</label>' : '') + segVis('d', F.vis) + '</div>';
    if (F.vis === 'planilha') {
      const rows = L.filter((d) => F.canc || d.etapa !== 'cancelado').map((d) => ({ open: 'dv:' + d.id, v: { dv: d.numero, os: d.os, its: d.itens.map((i) => i.descricao + ' (' + cpN(i.qtd) + ' ' + i.un + ')').join('; '), resp: d.resp, et: cpDevEtNome(d.etapa), nf: d.nf ? d.nf.numero : '', cri: dm(d.criadoEm), dev: d.devolvidaEm ? dm(d.devolvidaEm) : '' } }));
      h += cpPlan('cpd', [['dv', 'Devolução', 'num'], ['os', 'OS', 'num'], ['its', 'Itens', 'w'], ['resp', 'Responsável'], ['et', 'Etapa'], ['nf', 'NF', 'num'], ['cri', 'Criada em', 'num'], ['dev', 'Devolvida em', 'num']], rows, { vazio: 'Nenhuma devolução ainda. Use + Nova devolução, no topo.' });
    } else {
      const ets = CP_DEV_ET.concat(F.canc ? [['cancelado', 'Cancelada', 'Devoluções canceladas.']] : []);
      h += '<div class="cpboard' + (F.canc ? ' c5' : '') + '">' + ets.map(([k, n, vz], i) => { const cs = L.filter((d) => d.etapa === k && (k !== 'devolvida' || (cpDias(d.etapaDesde) || 0) <= 30)).sort((a, b) => (a.etapaDesde || '').localeCompare(b.etapaDesde || ''));
        return col(n, cs.length, k === 'devolvida' ? 'var(--ok-ink)' : k === 'cancelado' ? 'var(--ctrl)' : i === 0 ? 'var(--yellow)' : 'var(--navy)', q ? 'Nenhuma devolução atende à busca.' : vz, cs.map(cpCardDv).join(''), k === 'devolvida' ? ' fim' : ''); }).join('') + '</div>';
    }
    app.innerHTML = h;
  }
  const cpDevEtNome = (k) => (CP_DEV_ET.find((x) => x[0] === k) || [k, k === 'cancelado' ? 'Cancelada' : k])[1];
  function cpCardDv(d){
    const tipos = [...new Set(d.itens.map((i) => i.tipo))];
    const resumo = d.itens.slice(0, 2).map((i) => i.descricao).filter(Boolean).join(', ') + (d.itens.length > 2 ? ' +' + (d.itens.length - 2) : '');
    return '<article class="cpcard" data-cp="dv:' + d.id + '" tabindex="0">' +
      '<div class="cpc-top"><b class="cpc-id">' + esc(d.numero) + '</b><span class="cpc-sec">' + esc(d.cliente === 'VESTE' || !d.cliente ? 'Veste' : d.cliente) + '</span>' + cpDiasTag(d.etapaDesde) + '</div>' +
      '<p class="cpc-peca"><b>' + esc(resumo || (d.itens.length + ' itens')) + '</b><span>' + (d.os ? 'OS ' + esc(d.os) + ' · ' : '') + d.itens.length + (d.itens.length === 1 ? ' item' : ' itens') + ' · ' + esc(tipos.join(', ')) + '</span></p>' +
      '<ul class="cpc-meta"><li class="cpm-et">Resp.: ' + esc(d.resp || '—') + '</li>' + (d.nf ? '<li class="cpm-src"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg>NF ' + esc(d.nf.numero) + (d.nf.data ? ' · ' + dm(d.nf.data) : '') + '</li>' : '') + '</ul>' +
      '<footer><span>' + (d.etapa === 'devolvida' ? 'Devolvida ' + dm(d.devolvidaEm) : d.etapa === 'aguardando_nf' ? 'Financeiro acionado ' + dm(d.etapaDesde) : d.etapa === 'nf' ? 'Pronta para devolver' : 'Recebida ' + dm(d.criadoEm)) + '</span></footer></article>';
  }

  function cpDvAbrir(id){
    const d = id ? S.cp.dev.find((x) => x.id === id) : null;
    view.cpd = JSON.parse(JSON.stringify(d || { id: null, numero: '', etapa: 'novo', cliente: 'VESTE', os: '', resp: '', itens: [{ id: 'd' + Date.now(), tipo: 'Tecido', descricao: '', qtd: '', un: 'MT' }], nf: null, log: [] }));
    view.cpdDel = false; view.modal = 'cp:dv'; view.cpSub = null; render();
  }
  const cpDvEdit = (d) => d.etapa === 'novo' || d.etapa === 'recebida';
  function cpDvLer(){
    const d = view.cpd; if (!d) return;
    const v = (id) => { const e = document.getElementById(id); return e ? e.value : null; };
    if (cpDvEdit(d)) { ['os', 'resp'].forEach((k) => { const x = v('cpd_' + k); if (x != null) d[k] = x; });
      d.itens.forEach((it) => { ['tipo', 'descricao', 'qtd', 'un'].forEach((k) => { const x = v('cpdi_' + k + '_' + it.id); if (x != null) it[k] = x; }); }); }
    const o = v('cpdObs'); if (o != null) d.obsDraft = o;
  }
  function cpModalDv(){
    const d = view.cpd; if (!d) { view.modal = null; return ''; }
    const ed = cpDvEdit(d), novo = d.etapa === 'novo';
    let b = novo ? '' : '<div class="cpinfo">' + [['Devolução', d.numero], ['Cliente', 'VESTE'], ['OS', d.os], ['Etapa', cpDevEtNome(d.etapa)], ['Criada em', dm(d.criadoEm)], ['NF', d.nf ? d.nf.numero + (d.nf.data ? ' · ' + dm(d.nf.data) : '') : '']].map(([k, v]) => '<div><span>' + k + '</span><b>' + esc(v || '—') + '</b></div>').join('') + '</div>';
    const osL = [...new Set(S.cp.faltas.filter((f) => !f.sup).map((f) => f.os))];
    b += '<section class="cpbox"><h3 class="cph3">Sobra para devolver</h3><div class="cpform3">' +
      '<label class="ffv"><span>Cliente</span><input value="VESTE" readonly></label>' +
      '<label class="ffv"><span>OS relacionada</span><input id="cpd_os" value="' + esc(d.os || '') + '" placeholder="Opcional" autocomplete="off"' + (ed ? ' data-cbx="cpdOsL"' : ' readonly') + '><datalist id="cpdOsL">' + osL.map((o) => '<option value="' + esc(o) + '">').join('') + '</datalist></label>' +
      '<label class="ffv"><span>Responsável em Compras *</span>' + (ed ? '<select id="cpd_resp"><option value="">Selecionar</option>' + S.cp.resps.map((r) => '<option' + (r === d.resp ? ' selected' : '') + '>' + esc(r) + '</option>').join('') + '</select>' : '<input value="' + esc(d.resp) + '" readonly>') + '</label></div>' +
      '<table class="cpt cpmini"><thead><tr><th style="width:40px">#</th><th style="width:150px">Tipo</th><th>Descrição</th><th class="r" style="width:110px">Qtd</th><th style="width:80px">Un</th>' + (ed ? '<th style="width:40px"></th>' : '') + '</tr></thead><tbody>' +
      d.itens.map((it, k) => '<tr><td><span class="cpnum">' + (k + 1) + '</span></td>' + (ed ? '<td><select class="cin" id="cpdi_tipo_' + it.id + '">' + CP_DEV_TIPOS.map((t) => '<option' + (t === it.tipo ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></td><td><input class="cin" id="cpdi_descricao_' + it.id + '" value="' + esc(it.descricao) + '" placeholder="Ex.: Sobra de tecido crepe preto"></td><td><input class="cin r num" id="cpdi_qtd_' + it.id + '" value="' + esc(typeof it.qtd === 'number' ? cpN(it.qtd) : it.qtd) + '" inputmode="decimal"></td><td><input class="cin" id="cpdi_un_' + it.id + '" value="' + esc(it.un) + '"></td><td>' + (d.itens.length > 1 ? '<button type="button" class="icon" data-cp="dvItRm:' + it.id + '" aria-label="Remover item">' + XSVG.replace(/16/g, '13') + '</button>' : '') + '</td>'
        : '<td>' + esc(it.tipo) + '</td><td>' + esc(it.descricao) + '</td><td class="r num">' + cpN(it.qtd) + '</td><td>' + esc(it.un) + '</td>') + '</tr>').join('') + '</tbody></table>' +
      (ed ? '<button type="button" class="lnk" data-cp="dvItAdd">+ Adicionar item</button>' : '') + '</section>';
    let acts = '';
    if (novo) acts = '<button type="button" class="btn y" data-cp="dvSalvar">Criar devolução</button>';
    else if (d.etapa === 'recebida') acts = '<button type="button" class="btn" data-cp="dvSalvar">Salvar</button><button type="button" class="btn y" data-cp="dvFin">Acionar Financeiro</button>';
    else if (d.etapa === 'aguardando_nf') acts = '<button type="button" class="btn" data-cp="dvSalvar">Salvar</button><button type="button" class="btn y" data-cp="dvNf">Registrar NF emitida</button>';
    else if (d.etapa === 'nf') acts = '<button type="button" class="btn" data-cp="dvSalvar">Salvar</button><button type="button" class="btn y" data-cp="dvOk">Confirmar devolução à Veste</button>';
    else acts = '<button type="button" class="btn" data-cp="dvSalvar">Salvar</button>';
    const podeCanc = !novo && !['devolvida', 'cancelado'].includes(d.etapa);
    const esq = podeCanc ? (view.cpdDel ? '<span style="font-size:13px;color:var(--danger-ink)">Cancelar esta devolução?</span><button type="button" class="btn del" data-cp="dvCancOk">Sim, cancelar</button><button type="button" class="btn" data-cp="dvCancNo">Não</button>' : '<button type="button" class="btn del ghost" data-cp="dvCanc">' + LIXO + 'Cancelar devolução</button>') : '';
    return cpShell(novo ? 'Devoluções' : 'Devoluções · ' + cpDevEtNome(d.etapa), novo ? 'Nova devolução de sobra' : 'Devolução ' + esc(d.numero) + (d.os ? ' · OS ' + esc(d.os) : ''), '<div class="egrid cpg2"><div>' + b + '</div><div class="cpdir">' + cpObs('cpdObs') + (novo ? '' : cpTl(d.log)) + '</div></div>', esq + '<span class="grow"></span>' + acts, 'xwide') + cpSubHTML();
  }
  function cpDvGravar(muda, msg, fechar){
    const d = view.cpd; cpDvLer();
    if (cpDvEdit(d)) {
      if (!d.resp) return cpErr('Escolha o responsável em Compras.');
      if (d.itens.some((i) => !String(i.descricao || '').trim())) return cpErr('Informe a descrição de todos os itens.');
      if (d.itens.some((i) => !(cpParseQ(i.qtd) > 0))) return cpErr('Informe a quantidade de todos os itens.');
      d.itens.forEach((i) => { i.qtd = cpParseQ(i.qtd); i.descricao = String(i.descricao).trim(); });
    }
    const obs = (d.obsDraft || '').trim();
    act(msg || ((d.id ? d.numero : 'Devolução') + ' salva.'), () => {
      let alvo = d.id ? S.cp.dev.find((x) => x.id === d.id) : null;
      if (!alvo) { d.id = 'DV' + Date.now(); d.numero = cpNum('dv', 'DV'); d.etapa = 'recebida'; d.criadoEm = agora(); d.etapaDesde = d.criadoEm; d.log = []; cpLog(d, 'Sobra recebida em Compras'); alvo = d; S.cp.dev.push(d); }
      else if (cpDvEdit(alvo)) { alvo.os = d.os; alvo.resp = d.resp; alvo.itens = d.itens; }
      if (obs) cpLog(alvo, 'Obs: ' + obs);
      if (muda) { const ant = alvo.etapa; muda(alvo); if (alvo.etapa !== ant) alvo.etapaDesde = agora(); }
      delete alvo.obsDraft;
      if (fechar === false) view.cpd = JSON.parse(JSON.stringify(alvo)); else { view.modal = null; view.cpd = null; }
      view.cpSub = null;
    });
  }

  // ============================ CONFIGURAÇÕES ============================
  const CP_CFG = [['form', 'Formulário de suprimentos', 'Link público para pedir material de uso da fábrica. Cada envio vira uma solicitação de suprimentos em Solicitações de Compras.'], ['setores', 'Setores do formulário', 'Lista de setores que aparece no formulário de suprimentos.'], ['wa', 'Aprovação do diretor (WhatsApp)', 'Pedidos e solicitações a partir do valor definido para o tipo de produto precisam do “aprovado” do diretor pelo WhatsApp antes do ADM aprovar. Deixe em branco o tipo que não precisa.'], ['compras', 'E-mails de Compras', 'Recebem a cobrança “Cobrar Compras” feita pelo PCP.'], ['ger', 'E-mails da gerência', 'Recebem o “Acionar gerência” dos pedidos de OS com prioridade alta ou muito alta.'], ['fin', 'E-mails do Financeiro', 'Recebem o pedido de NF de devolução das sobras (Compras › Devoluções).'], ['pcp', 'E-mails do PCP', 'Recebem os avisos de divergência na conferência de tecidos.'], ['resps', 'Responsáveis de Compras', 'Aparecem em Responsável e Quem recebeu.'], ['forn', 'Fornecedores', 'Fornecedores de aviamentos e suprimentos. Entram sozinhos quando um pedido usa um nome novo.']];
  const cpFormLink = () => new URL('solicitar.html', location.href.split('#')[0].split('?')[0]).href;
  // Cada envio do formulário público (aba CmpEntrada) vira uma solicitação de suprimentos, uma vez só: a entrada
  // ganha "imp" com o número SC criado (fica marcada mesmo se a solicitação for excluída depois).
  function cpFormImportar(){
    if (!S.cp || !S.cmp || !Array.isArray(S.cmpEnt)) return;
    const pend = S.cmpEnt.filter((e) => !e.imp && Array.isArray(e.itens) && e.itens.length); if (!pend.length) return;
    const em = agora(), nums = [];
    pend.sort((a, b) => String(a.criadoEm).localeCompare(String(b.criadoEm))).forEach((e) => {
      const num = cpNum('rc', 'SC'), key = num + '|SUP', t0 = String(e.itens[0].desc || '').trim(), tit = (t0.length > 60 ? t0.slice(0, 57) + '...' : t0) + (e.itens.length > 1 ? ' e mais ' + (e.itens.length - 1) + (e.itens.length === 2 ? ' item' : ' itens') : ''), quando = cpLocal(e.criadoEm);
      S.cp.caixas[key] = { sup: { titulo: tit, solicitante: e.nome || 'Formulário', setor: e.setor || '', necessidade: /^\d{4}-\d{2}-\d{2}$/.test(e.nec || '') ? e.nec : '', prioridade: 'normal', obs: [String(e.obs || '').trim(), 'Pelo formulário' + (quando ? ' em ' + dmy(quando.slice(0, 10)) + ' ' + quando.slice(11, 16) : '') + ' · protocolo ' + e.id].filter(Boolean).join(' · '), origem: 'forms', form: 'web:' + e.id, criadoEm: em, por: 'Formulário' } };
      e.itens.forEach((it, k) => S.cp.faltas.push({ id: 'fw' + e.id + '_' + k, sup: 1, os: num, sec: 'SUP', ciclo: 'SUP', ref: '', peca: tit.toUpperCase(), cli: 'Uso interno', item: String(it.desc || '').trim().toUpperCase(), cor: '', corCod: '', un: it.sigla || 'UN', nec: +it.qtd, falta: +it.qtd, faltaG: 0, lanc: quando || em, obs: 'Solicitação ' + num + ' · ' + (e.nome || 'Formulário') }));
      e.imp = num; e.impEm = em; nums.push(num); });
    save(); render(); toast(nums.length === 1 ? 'Nova solicitação pelo formulário: ' + nums[0] + '.' : nums.length + ' solicitações novas pelo formulário (' + nums.join(', ') + ').', false);
  }
  async function cpPlanXls(){
    const ex = view.cp.exp && view.cp.exp.plan; if (!ex || !ex.vis.length) return toast('Nada para exportar com esses filtros.', false);
    const btn = document.getElementById('cpXls'), lbl = btn ? btn.innerHTML : ''; if (btn) { btn.disabled = true; btn.textContent = 'Gerando Excel…'; }
    try {
      await loadJs('https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js');
      const wb = new window.ExcelJS.Workbook(); wb.creator = S.user || 'MRBL';
      const ws = wb.addWorksheet('Solicitações de compras', { views: [{ state: 'frozen', ySplit: 1 }] });
      const cols = ex.cols.filter((c) => c[0] !== 'dem');
      ws.columns = cols.map((c) => ({ header: c[1], width: Math.max(10, Math.round((CP_PF_W[c[0]] || 120) / 7)) }));
      ws.getRow(1).eachCell((c) => { c.font = { name: 'Arial', bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF102574' } }; });
      const dt = (s) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s || '')); return m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])) : null; };
      ex.vis.forEach((r) => { const row = ws.addRow(cols.map((c) => { const v = r.v[c[0]]; if (v == null) return ''; if (c[0] === 'val') { const n = parseVal(String(v).split(' (')[0]); return n > 0 ? n : String(v); } const d = dt(v); return d || String(v).replace(/\s*·\s*/g, ' · '); }));
        row.font = { name: 'Arial', size: 10 };
        cols.forEach((c, i) => { const cell = row.getCell(i + 1); if (cell.value instanceof Date) cell.numFmt = 'dd/mm/yyyy'; else if (c[0] === 'val' && typeof cell.value === 'number') cell.numFmt = '"R$" #,##0.00'; }); });
      ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
      const buf = await wb.xlsx.writeBuffer();
      const r = await baixar('MRBL_Solicitacoes_de_compras_' + HOJE + '.xlsx', new Blob([buf]));
      if (r === 'declined') return toast('Download cancelado.', false);
      if (r === 'busy') return toast('Já tem um download esperando confirmação.', false);
      toast('Excel gerado com ' + ex.vis.length + (ex.vis.length === ex.total ? ' linhas.' : ' linhas filtradas (de ' + ex.total + ').'), false);
    } catch (e) { console.error(e); toast('Não consegui gerar o Excel: ' + (e && e.message || e), false); }
    finally { const b2 = document.getElementById('cpXls'); if (b2) { b2.disabled = false; b2.innerHTML = lbl || 'Exportar Excel'; } }
  }
  function cfgCompras(){
    ensureCp();
    const k = view.cp.cfg || 'compras', def = CP_CFG.find((x) => x[0] === k) || CP_CFG[0];
    const cnt = (x) => x === 'form' ? (S.cmpEnt || []).length : x === 'setores' ? S.cp.setores.length : x === 'wa' ? Object.values(cpWaCfg().lim).filter((v) => +v > 0).length : x === 'resps' ? S.cp.resps.length : x === 'adms' ? S.cp.adms.length : x === 'forn' ? S.cp.forn.length : (S.cp.emails[x] || []).length;
    let h = '<div class="lgrid"><nav class="lcats" aria-label="Listas de Compras">' + CP_CFG.map(([id, n]) => '<button type="button" data-cp="cfg:' + id + '" aria-current="' + (id === k) + '"><span>' + esc(n) + '</span><b class="num">' + cnt(id) + '</b></button>').join('') + '</nav>';
    h += '<section class="panel lpane"><div class="lhead"><div><h2>' + esc(def[1]) + '</h2><small>' + esc(def[2]) + '</small></div></div>';
    if (k === 'form') { const ent = (S.cmpEnt || []).slice().sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm))).slice(0, 30);
      h += '<div class="cpformcfg"><label class="ffv"><span>Link do formulário (qualquer pessoa com o link pode enviar)</span><div class="cpformlnk"><input id="cpFormLink" readonly value="' + esc(cpFormLink()) + '"><button type="button" class="btn y" data-cp="formCopiar">Copiar link</button><a class="btn" href="' + esc(cpFormLink()) + '" target="_blank" rel="noopener">Abrir</a></div></label></div>' +
        '<table class="ltab"><thead><tr><th>Recebido em</th><th>Nome</th><th>Setor</th><th>Itens</th><th>Virou</th></tr></thead><tbody>' + (ent.length ? ent.map((e) => '<tr><td class="m">' + esc(cpLocal(e.criadoEm) ? dmy(cpLocal(e.criadoEm).slice(0, 10)) + ' ' + cpLocal(e.criadoEm).slice(11, 16) : '') + '</td><td>' + esc(e.nome || '') + '</td><td class="m">' + esc(e.setor || '') + '</td><td class="m">' + (e.itens || []).length + '</td><td>' + (e.imp ? '<b>' + esc(e.imp) + '</b>' : '<span class="m">aguardando</span>') + '</td></tr>').join('') : '<tr><td colspan="5" class="empty">Nenhum envio ainda.</td></tr>') + '</tbody></table>';
    } else if (k === 'wa') { const cfg = cpWaCfg();
      h += '<div class="cpwacfg"><label class="ffv"><span>Nome do diretor</span><input data-wacfg="diretor" value="' + esc(cfg.diretor || '') + '" placeholder="Ex.: Marcelo"></label><label class="ffv"><span>WhatsApp do diretor</span><input data-wacfg="fone" value="' + esc(cfg.fone || '') + '" placeholder="Ex.: 55 11 99999-9999" inputmode="tel"></label></div>' +
        '<table class="ltab"><thead><tr><th>Tipo de produto</th><th class="r" style="width:220px">Precisa do diretor a partir de</th></tr></thead><tbody>' + CP_WA_TIPOS().map(([kk, nn]) => '<tr><td>' + esc(nn) + '</td><td class="r"><input class="cpwalim" data-wacfg="lim:' + kk + '" value="' + (+cfg.lim[kk] > 0 ? num(+cfg.lim[kk]) : '') + '" placeholder="sem limite" inputmode="decimal"></td></tr>').join('') + '</tbody></table>' +
        '<div class="lfoot cpwafoot"><span>Se o pedido tiver itens de tipos diferentes, vale o menor limite entre eles. Pedido ao cliente não passa por aqui (não tem valor).</span><span class="grow"></span><span id="cpwaSt" class="cpwa-st"></span><button type="button" class="btn y" id="cpwaSalvar">Salvar</button></div>';
    } else if (k === 'forn') {
      h += '<table class="ltab"><thead><tr><th>Fornecedor</th><th>Endereço</th><th>Telefone</th><th>Contato</th><th></th></tr></thead><tbody><tr class="ladd"><td><input id="cpcfN" placeholder="Nome" autocomplete="off"></td><td><input id="cpcfE" placeholder="Endereço"></td><td><input id="cpcfT" placeholder="Telefone"></td><td><input id="cpcfC" placeholder="Contato"></td><td class="r"><button type="button" class="btn sm y" data-cp="cfgFornAdd">Adicionar</button></td></tr>' +
        (S.cp.forn.length ? S.cp.forn.slice().sort((a, b) => a.nome.localeCompare(b.nome)).map((f) => '<tr class="clk" data-cp="fornEd:' + f.id + '"><td><b>' + esc(f.nome) + '</b></td><td class="m">' + esc([f.endereco, f.cidade].filter(Boolean).join(' · ') || '—') + '</td><td class="m">' + esc(f.telefone || '—') + '</td><td class="m">' + esc(f.contato || '—') + '</td><td class="r"><button type="button" class="icon" data-cp="cfgDel:forn:' + f.id + '" aria-label="Remover ' + esc(f.nome) + '">' + XSVG.replace(/16/g, '13') + '</button></td></tr>').join('') : '<tr><td colspan="5" class="empty">Nenhum fornecedor ainda. Adicione na linha acima ou ao gerar um pedido.</td></tr>') + '</tbody></table>';
    } else if (k === 'adms') {
      h += '<table class="ltab"><tbody>' + S.usuarios.map((u) => '<tr><td>' + esc(u) + '</td><td class="r"><label class="cpchk"><input type="checkbox" data-cpadm="' + esc(u) + '"' + (S.cp.adms.includes(u) ? ' checked' : '') + '>aprova compras</label></td></tr>').join('') + '</tbody></table>';
    } else {
      const lista = k === 'resps' ? S.cp.resps : k === 'setores' ? S.cp.setores : S.cp.emails[k] || [];
      h += '<table class="ltab"><tbody><tr class="ladd"><td><input id="cpcfV" placeholder="' + (k === 'resps' ? 'Nome' : 'nome@mrbl.com.br') + '" autocomplete="off"></td><td class="r"><button type="button" class="btn sm y" data-cp="cfgAdd:' + k + '">Adicionar</button></td></tr>' +
        (lista.length ? lista.map((v, i) => '<tr><td>' + esc(v) + '</td><td class="r"><button type="button" class="icon" data-cp="cfgDel:' + k + ':' + i + '" aria-label="Remover ' + esc(v) + '">' + XSVG.replace(/16/g, '13') + '</button></td></tr>').join('') : '<tr><td colspan="2" class="empty">Nada cadastrado ainda.</td></tr>') + '</tbody></table>';
    }
    return h + '</section></div>';
  }
  function cpModalForn(){
    const f = S.cp.forn.find((x) => x.id === view.cpForn); if (!f) { view.modal = null; return ''; }
    const fld = (lab, id, v) => '<label class="ff"><span>' + lab + '</span><input id="' + id + '" value="' + esc(v || '') + '"></label>';
    return cpShell('Configurações › Compras', esc(f.nome), '<div class="fbody">' + fld('Fornecedor', 'cpfeN', f.nome) + fld('Endereço', 'cpfeE', f.endereco) + fld('Telefone', 'cpfeT', f.telefone) + fld('Contato', 'cpfeC', f.contato) + '</div>',
      (view.cpFornDel ? '<span style="font-size:13px;color:var(--danger-ink)">Excluir de vez?</span><button type="button" class="btn del" data-cp="fornDelOk">Sim, excluir</button><button type="button" class="btn" data-cp="fornDelNo">Não</button>' : '<button type="button" class="btn del ghost" data-cp="fornDel">' + LIXO + 'Excluir</button>') + '<span class="grow"></span><button type="button" class="btn y" data-cp="fornSalvar">Salvar</button>');
  }


  // ============ FALTAS · cotação e aprovação do pedido ao fornecedor ============
  // Pedido ao fornecedor passa por: cotações (opcional) → Aguardando aprovação (ADM) → Aguardando entrega.
  // Reprovado volta para Compras refazer a cotação; a cotação reprovada fica no histórico, em vermelho, sem poder apagar.
  const CPX_ET = { aprovacao: 'Aguardando aprovação', reprovado: 'Reprovado · refazer cotação' };
  // Quem aprova compras: usuários com perfil Administrador em Configurações › Acessos.
  const cpxAdm = () => !!(S.acesso && S.acesso.usuarios && S.acesso.usuarios[S.user] && S.acesso.usuarios[S.user].perfil === 'adm');
  // ---------- Aprovação do diretor por WhatsApp (valor a partir de X, por tipo de produto) ----------
  const CP_WA_TIPOS = () => CP_TIPOS.map((x) => [x[0], x[1]]).concat([['outros', 'Outros aviamentos'], ['suprimentos', 'Suprimentos (material da fábrica)']]);
  const cpWaCfg = () => S.cp.wa || (S.cp.wa = { diretor: '', fone: '', lim: {} });
  // obrig = valor passou do limite configurado; forcado = Compras enviou ao diretor mesmo sem precisar (aí também trava até o "aprovado").
  function cpWaInfo(o, tipo, opt){
    if (!o) return null;
    const cfg = cpWaCfg(), v = (o.cotacoes || []).find((c) => c.id === o.vencedora), valor = +(v ? v.valor : (o.valor || (o.valorPed ? parseVal(o.valorPed) : 0)));
    const tipos = tipo === 'ped' ? [...new Set((o.itens || []).map((i) => cpTipo(i.item)))] : ['suprimentos'];
    const lims = tipos.map((t) => +cfg.lim[t]).filter((x) => x > 0), lim = lims.length ? Math.min(...lims) : null;
    const todoPed = tipo === 'ped' || tipo === 'rc'; // todo pedido (Faltas) e toda solicitação de Suprimentos passa pelo diretor, qualquer valor
    const obrig = todoPed || !!(lim && valor > 0 && valor >= lim);
    const forcado = !!(o.wa && o.wa.forcado);
    if (!obrig && !forcado && !(opt && opt.force)) return null;
    const w = o.wa && (o.wa.forcado || +o.wa.valor === valor) ? o.wa : null;
    return { valor: valor > 0 ? valor : null, lim, obrig, todoPed, forcado, forn: v ? v.fornecedor : (o.solA === 'CLIENTE' ? 'Cliente ' + (o.para || '') : (o.fornecedor || '')), enviado: w ? w.enviadoEm : '', aprovado: w ? w.aprovadoEm : '', reprovado: o.wa && o.wa.reprovadoEm ? o.wa.reprovadoEm : '' };
  }
  function cpPagTxt(pg){ if (!pg) return ''; const fm = pg.forma === 'outro' ? (pg.outro || 'Outro') : { credito: 'Crédito', avista: 'À vista', parcelado: 'Parcelado' }[pg.forma] || ''; return [fm + (pg.forma === 'parcelado' && pg.parcelas ? ' em ' + pg.parcelas + 'x' : ''), Array.isArray(pg.datas) && pg.datas.length > 1 ? 'vencimentos ' + pg.datas.map((x, k) => dmy(x) + (Array.isArray(pg.valores) && pg.valores[k] > 0 ? ' (' + money(+pg.valores[k]) + ')' : '')).join(', ') : pg.data ? 'em ' + dmy(pg.data) : ''].filter(Boolean).join(' · '); }
  // histórico de reprovações do pedido (para a mensagem de nova cotação); pedidos antigos sem histRep usam a linha do tempo
  function cpRepHist(o){ if (Array.isArray(o.histRep) && o.histRep.length) return o.histRep;
    const out = []; let val = null, forn = '';
    (o.log || []).forEach((l) => { const t = l.txt || '', mv = /valor (R\$\s?[\d.]+,\d{2})/.exec(t), mc = /cotação de (.*?) · (R\$\s?[\d.]+,\d{2})/.exec(t);
      if (mv) val = parseVal(mv[1].replace(/R\$\s?/, '')); else if (mc) val = parseVal(mc[2].replace(/R\$\s?/, '')); if (mc) forn = mc[1];
      if (/^Compra reprovada · motivo: /.test(t) && /refazer/.test(t)) out.push({ em: l.em, motivo: (/motivo: (.*?) · decisão/.exec(t) || [])[1] || '', valor: val, forn }); });
    return out; }
  function cpWaMsg(o, tipo, inf){
    const nome = tipo === 'ped' ? 'PEDIDO VERUP: ' + (o.verup || '—') : 'Solicitação ' + o.numero + ' · ' + (o.titulo || '') + (o.verup ? '\nPEDIDO VERUP: ' + o.verup : '');
    const its = (o.itens || []).map((i) => '• ' + (i.item || i.descricao) + ((i.cor || i.corCod) ? ' · Cor: ' + cpCorTxt(i) : '') + ': ' + (tipo === 'ped' ? cpQL(i.item, i.un, +i.qtd || 0, cpGpc(cpFalta(i.fid))) : cpN(+i.qtd || 0) + ' ' + (i.un || ''))).join('\n');
    const expl = ''; // sem texto de explicação na mensagem (pedido do usuário)
    const hist = cpRepHist(o);
    return '*MRBL · Aprovação de compra*\n\n' + (expl ? expl + '\n\n' : '') + nome + '\n' + (tipo === 'ped' && o.solA === 'CLIENTE' ? 'Solicitado ao: ' : 'Fornecedor: ') + (inf.forn || 'a definir') + (inf.valor ? '\nValor: ' + money(inf.valor) : '') + (o.pagto ? '\nPagamento: ' + cpPagTxt(o.pagto) : '') + '\n\n' + its +
      (hist.length ? '\n\n*Histórico de cotações:*\n' + hist.map((h, k) => '• ' + (k + 1) + 'ª reprovação' + (h.em ? ' em ' + dm(String(h.em).slice(0, 10)) : '') + (h.forn ? ' · ' + h.forn : '') + ' · valor reprovado: ' + (h.valor ? money(h.valor) : 'não informado') + (h.motivo ? '\n   Motivo: ' + h.motivo : '')).join('\n') : '') +
      '\n\nResponda *APROVADO* ou *REPROVADO*.';
  }
  function cpWaBox(o, tipo, inf){
    if (!inf) return '';
    const cfg = cpWaCfg(), fone = String(cfg.fone || '').replace(/\D/g, ''), ref = tipo + ':' + (tipo === 'ped' ? o.id : o.id);
    const link = fone ? 'https://wa.me/' + fone + '?text=' + encodeURIComponent(cpWaMsg(o, tipo, inf)) : '';
    let h = '<section class="cpbox cpwa' + (inf.aprovado ? ' ok' : '') + '"><div class="cpboxh"><h3 class="cph3">' + (inf.aprovado ? '🟢 ' : '📱 ') + 'Aprovação do diretor por WhatsApp</h3></div>' +
      '<p class="cpwa-r">' + (inf.todoPed ? (tipo === 'ped' ? 'Todo pedido inserido, ao fornecedor ou ao cliente, precisa' : 'Toda solicitação de suprimentos precisa') : inf.obrig ? 'Valor ' + money(inf.valor) + ' · a partir de ' + money(inf.lim) + ' precisa' : 'Compras enviou para o diretor, então precisa') + ' do “aprovado” do diretor' + (cfg.diretor ? ' (' + esc(cfg.diretor) + ')' : '') + ' antes do ADM aprovar.</p>';
    if (inf.aprovado) h += '<p class="cpwa-ok">Diretor respondeu <b>“aprovado”</b> em ' + quando(inf.aprovado) + '. Compras pode seguir.</p>';
    else if (!fone) h += '<p class="cphint">Cadastre o WhatsApp do diretor em Configurações › Compras › Aprovação do diretor.</p>';
    else h += '<div class="cpwa-a">' + (inf.enviado ? '<span class="cpwa-wait">⏳ Pendente · enviado ao diretor ' + quando(inf.enviado) + ', aguardando a resposta do diretor</span><button type="button" class="btn sm cpwa-ap" data-wa="ok:' + ref + '" title="Registre aqui quando o diretor responder no WhatsApp">✅ Diretor aprovou</button><button type="button" class="btn sm cpwa-rp" data-wa="rep:' + ref + '" title="Registre aqui quando o diretor responder no WhatsApp">❌ Diretor reprovou</button>'
        : '<span class="cpwa-wait">⏳ Pendente · ainda não foi enviado ao diretor</span><button type="button" class="lnk" data-wa="abrir:' + ref + '">Enviar agora</button>') + '</div>';
    return h + '</section>';
  }
  // kanbans: todos os cards de um quadro com a mesma altura (a do maior), rodapé sempre embaixo
  function cpCardsIguais(){ document.querySelectorAll('#app .cpboard').forEach((bd) => { const hd = [...bd.querySelectorAll('.cpcol>header')]; hd.forEach((x) => { x.style.minHeight = ''; }); if (hd.length) { const hh = Math.max(...hd.map((x) => x.offsetHeight)); hd.forEach((x) => { x.style.minHeight = hh + 'px'; x.style.boxSizing = 'border-box'; }); } const vz = [...bd.querySelectorAll('.cpvazio')]; vz.forEach((x) => { x.style.minHeight = ''; }); if (vz.length > 1) { const hv = Math.max(...vz.map((x) => x.offsetHeight)); vz.forEach((x) => { x.style.minHeight = hv + 'px'; x.style.boxSizing = 'border-box'; }); } const cs = [...bd.querySelectorAll('.cpcard')]; if (!cs.length) return; cs.forEach((c) => { c.style.height = ''; }); const h = Math.max(...cs.map((c) => c.offsetHeight)); cs.forEach((c) => { c.style.height = h + 'px'; }); }); }
  (function(){ let t = 0; const go = () => { cancelAnimationFrame(t); t = requestAnimationFrame(cpCardsIguais); };
    const liga = () => { const a = document.getElementById('app'); if (!a) return setTimeout(liga, 200); new MutationObserver(go).observe(a, { childList: true, subtree: true }); go(); };
    liga(); window.addEventListener('resize', go); })();
  // bolinha no card: vermelha = reprovado (pelo diretor ou pelo ADM); verde = aprovado (diretor aprovou ou já foi aprovado e segue para entrega/pedido)
  const cpWaEmo = (o) => { if (!o) return ''; const w = o.wa || {}, ped = !!o.itens && o.solA !== undefined;
    const rep = o.semCont || (ped ? o.etapa === 'reprovado' : (!!o.reprDec || (o.etapa === 'requisicao' && !!o.motivoReprova)));
    const apr = !rep && (ped ? o.etapa === 'aguardando' : o.etapa === 'pedido');
    if (rep || (w.reprovadoEm && o.etapa !== 'aprovacao')) return '<span class="cpwa-emo" title="' + (w.reprovadoEm ? 'Diretor reprovou pelo WhatsApp' : 'Reprovado') + '">🔴</span>';
    if (apr || (w.aprovadoEm && !rep)) return '<span class="cpwa-emo" title="' + (apr ? 'Aprovado' : 'Diretor aprovou pelo WhatsApp') + '">🟢</span>';
    return ''; };
  const cpWaMeta = (inf) => !inf ? '' : inf.aprovado ? '<li class="cpm-waok">🟢 Diretor aprovou</li>' : '<li class="cpm-wait">📱 ' + (inf.enviado ? 'Aguardando aprovação do diretor' : 'Precisa do diretor (WhatsApp)') + '</li>';
  const cpWaTrava = (inf) => inf && !inf.aprovado;
  const cpWaObj = (tipo, id) => tipo === 'ped' ? S.cp.pedidos.find((x) => x.id === id) : S.cp.sup.find((x) => x.id === id);
  // Logo depois de salvar/enviar para aprovação: se o valor pede o diretor, abre o envio pelo WhatsApp.
  function cpWaPedir(tipo, id, forcar){ const inf = cpWaInfo(cpWaObj(tipo, id), tipo, { force: true }); if (!inf || inf.aprovado || (inf.enviado && !forcar)) return; view.cpWa = { tipo, id }; view.modal = 'cp:wa'; render(); }
  function cpModalWaPrev(){ const w = view.cpWaPrev; if (!w) { view.modal = null; return ''; }
    const o = w.o, inf = cpWaInfo(o, w.tipo, { force: true }) || { valor: null, forn: '' }, cfg = cpWaCfg(), fone = String(cfg.fone || '').replace(/\D/g, ''), msg = cpWaMsg(o, w.tipo, inf);
    const corpo = '<div class="cpwa ok0"><p class="cpwa-r">Antes de salvar, ' + (w.tipo === 'ped' ? 'o pedido' : 'a solicitação') + ' precisa ir para a aprovação do diretor' + (cfg.diretor ? ' (' + esc(cfg.diretor) + ')' : '') + '. Confira a mensagem que vai pelo WhatsApp. Ao clicar em <b>Enviar</b>, ' + (w.tipo === 'ped' ? 'o pedido é salvo' : 'a solicitação é salva') + ' e vai para <b>Aguardando aprovação</b>.</p>' +
      '<pre class="cpwa-msg">' + esc(msg) + '</pre>' + (fone ? '' : '<div class="cpalert warn"><b>Falta o WhatsApp do diretor</b><span>Cadastre em Configurações › Compras › Aprovação do diretor para poder enviar, ou registre a resposta do diretor nos botões abaixo.</span></div>') + '</div>';
    const foot = '<button type="button" class="btn" data-cp="waPrevVolta">‹ Voltar e corrigir</button><span class="grow"></span><button type="button" class="btn cpwa-rp" data-cp="waPrevDec:rep" title="O diretor já respondeu: salva e registra a reprovação">❌ Diretor reprovou</button><button type="button" class="btn cpwa-ap" data-cp="waPrevDec:ok" title="O diretor já respondeu: salva e registra a aprovação">✅ Diretor aprovou</button>' + (fone ? '<a class="btn y" href="https://wa.me/' + fone + '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener" data-cp="waPrevEnv">📱 Enviar para o diretor no WhatsApp</a>' : '<button type="button" class="btn y" disabled>📱 Enviar para o diretor no WhatsApp</button>');
    return cpShell('Aprovação do diretor', 'Prévia da mensagem do WhatsApp', corpo, foot, 'wide'); }
  function cpModalWa(){
    const w = view.cpWa || {}, o = cpWaObj(w.tipo, w.id), inf = cpWaInfo(o, w.tipo, { force: true }); if (!inf) { view.modal = null; return ''; }
    const cfg = cpWaCfg(), fone = String(cfg.fone || '').replace(/\D/g, ''), msg = cpWaMsg(o, w.tipo, inf), ref = w.tipo + ':' + w.id;
    const corpo = '<div class="cpwa ok0"><p class="cpwa-r">' + (w.tipo === 'ped' ? 'Pedido ' + esc(o.id) + ' salvo e enviado' : 'Solicitação ' + esc(o.numero) + ' salva e enviada') + ' para aprovação. ' + (inf.todoPed ? (w.tipo === 'ped' ? 'Todo pedido inserido, ao fornecedor ou ao cliente, ' : 'Toda solicitação de suprimentos ') + '<b>precisa</b> da aprovação do diretor' + (cfg.diretor ? ' (' + esc(cfg.diretor) + ')' : '') + ' pelo WhatsApp antes do ADM aprovar.' : inf.obrig ? 'O valor <b>' + money(inf.valor) + '</b> passa do limite de <b>' + money(inf.lim) + '</b>, então <b>precisa</b> do “aprovado” do diretor' + (cfg.diretor ? ' (' + esc(cfg.diretor) + ')' : '') + ' antes do ADM aprovar.' : 'Pela regra configurada, não é obrigatório passar pelo diretor' + (inf.lim ? ' (limite de ' + money(inf.lim) + ')' : '') + '. Se enviar, o ADM só aprova depois do “aprovado” dele.') + '</p>' +
      '<pre class="cpwa-msg">' + esc(msg) + '</pre>' + (fone ? '' : '<p class="cphint">Cadastre o WhatsApp do diretor em Configurações › Compras › Aprovação do diretor para enviar.</p>') + '</div>';
    const foot = '<button type="button" class="btn" data-cp="waNao">' + (inf.obrig ? 'Agora não' : 'Não precisa') + '</button><span class="grow"></span>' + (fone ? '<a class="btn y" href="https://wa.me/' + fone + '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener" data-wa="env:' + ref + '">📱 Enviar para o diretor no WhatsApp</a>' : '');
    return cpShell('Aprovação do diretor', 'Enviar para aprovação do diretor', corpo, foot, 'wide');
  }
  const cpxVenc = (p) => (p.cotacoes || []).find((c) => c.id === p.vencedora);
  const cpxMenor = (L) => { const v = L.filter((c) => !c.reprovada); return v.length ? v.slice().sort((a, b) => (+a.valor || Infinity) - (+b.valor || Infinity))[0] : null; };
  function cpxCotTab(L, nova, pre, podeRm){
    const vv = L.filter((c) => !c.reprovada), menor = vv.length > 1 ? Math.min(...vv.map((c) => +c.valor || Infinity)) : null;
    let h = '<table class="cpt cpmini"><thead><tr><th>Fornecedor</th><th class="r" style="width:130px">Valor total</th><th class="r" style="width:80px">Prazo</th><th style="width:150px">Pagamento</th><th style="width:44px"></th></tr></thead><tbody>';
    h += L.map((c) => '<tr' + (c.reprovada ? ' class="cprej"' : '') + '><td><b>' + esc(c.fornecedor) + '</b>' + (c.reprovada ? ' <span class="cpp p-ma sm">reprovada</span><small class="cprejm">Motivo: ' + esc(c.reprovada) + '</small>' : +c.valor === menor ? ' <span class="cpp p-b sm">menor preço</span>' : '') + '</td><td class="r num">' + money(+c.valor) + '</td><td class="r num">' + (c.prazo ? c.prazo + ' dias' : '—') + '</td><td>' + esc(c.pagamento || '—') + '</td><td>' + (podeRm && !c.reprovada ? '<button type="button" class="icon" data-cpx="' + pre + 'Rm:' + c.id + '" aria-label="Remover cotação">' + XSVG.replace(/16/g, '13') + '</button>' : '') + '</td></tr>').join('');
    if (nova) h += '<tr class="cpnew"><td><input class="cin" id="cpxc_forn" data-cbx="cpxcFornL" data-novo="1" value="' + esc(nova.fornecedor || '') + '" placeholder="Fornecedor *" autocomplete="off"><datalist id="cpxcFornL">' + S.cp.forn.map((f) => '<option value="' + esc(f.nome) + '">').join('') + '</datalist></td><td><input class="cin r num" id="cpxc_valor" value="' + esc(nova.valor || '') + '" placeholder="R$ *" inputmode="decimal"></td><td><input class="cin r num" id="cpxc_prazo" value="' + esc(nova.prazo || '') + '" placeholder="dias" inputmode="numeric"></td><td><input class="cin" id="cpxc_pag" value="' + esc(nova.pagamento || '') + '" placeholder="Ex.: 30/60 dias"></td><td><button type="button" class="btn sm y" data-cpx="' + pre + 'Ok">Adicionar</button></td></tr>';
    return h + '</tbody></table>';
  }
  function cpxCotLer(){ const v = (id) => { const e = document.getElementById(id); return e ? e.value : ''; }; return { fornecedor: v('cpxc_forn').trim(), valor: v('cpxc_valor'), prazo: v('cpxc_prazo'), pagamento: v('cpxc_pag').trim() }; }
  function cpxCotAdd(L, c){
    const v = parseVal(c.valor);
    if (!c.fornecedor) return 'Escolha o fornecedor da cotação.'; if (!(v > 0)) return 'Informe o valor total da cotação.';
    const dup = L.find((x) => cpNorm(x.fornecedor).trim() === cpNorm(c.fornecedor).trim() && +x.valor === v);
    if (dup) return dup.reprovada ? 'Essa cotação (mesmo fornecedor e valor) já foi reprovada.' : 'Essa cotação já está na lista (mesmo fornecedor e valor).';
    L.push({ id: 'q' + Date.now(), fornecedor: c.fornecedor, valor: v, prazo: String(c.prazo || '').replace(/\D/g, ''), pagamento: c.pagamento });
    if (!S.cp.forn.some((f) => cpNorm(f.nome) === cpNorm(c.fornecedor))) S.cp.forn.push({ id: 'cf' + Date.now(), nome: c.fornecedor, endereco: '', telefone: '', contato: '' });
    return '';
  }
  // passo 2 do Gerar pedido: bloco de cotação quando o pedido é ao fornecedor
  function cpxG2Cot(){
    const g = view.cpg; g.cot = g.cot || [];
    return '<section class="cpbox"><div class="cpboxh"><h3 class="cph3 up">Cotações</h3></div>' + cpxCotTab(g.cot, g.cotNova, 'gc', true) + '</section>';
  }
  function cpxCardAp(p){
    const os = [...new Set(p.itens.map((i) => i.os))], v = cpxVenc(p), rep = p.etapa === 'reprovado';
    return '<article class="cpcard' + (rep ? ' r-p-ma' : ' r-p-a') + cpDemCls(p.itens) + '" data-cp="ped:' + p.id + '" tabindex="0">' +
      '<div class="cpc-top"><b class="cpc-id">' + esc(p.id) + '</b>' + cpWaEmo(p) + '<span class="cpc-sec">' + (p.solA === 'CLIENTE' ? 'Cliente' : 'Fornecedor') + '</span>' + cpDiasTag(p.etapaDesde || p.criadoEm) + '</div>' +
      '<p class="cpc-peca"><b>' + esc(cpVer(p) || (p.solA === 'CLIENTE' ? 'Pedido ao cliente' : 'Pedido ao fornecedor')) + '</b><span>' + p.itens.length + (p.itens.length === 1 ? ' item' : ' itens') + ' · ' + esc(cpOsJ(os.slice(0, 3))) + (os.length > 3 ? ' +' + (os.length - 3) : '') + '</span></p>' +
      '<ul class="cpc-meta">' + (rep ? '<li class="cpm-cob">🔴 ' + (p.wa && p.wa.reprovadoEm ? 'Diretor reprovou · ' : '') + 'Reprovado · refazer cotação</li>' : (cpWaMeta(cpWaInfo(p, 'ped')) || '<li class="cpm-wait">Aguardando o ADM aprovar</li>')) + (p.solA === 'CLIENTE' ? (p.para ? '<li>' + esc(p.para) + '</li>' : '') : '<li>' + (v ? esc(v.fornecedor) + ' · ' + money(+v.valor) : (p.cotacoes || []).filter((c) => !c.reprovada).length ? (p.cotacoes || []).filter((c) => !c.reprovada).length + ' cotações' : 'Sem cotação') + '</li>') + '</ul>' +
      '<footer><span>Previsão ' + dm(p.prev) + '</span></footer></article>';
  }
  // compra reprovada: motivo obrigatório e decisão (refazer ou desistir)
  const cpDecBox = (o, tipo) => '<section class="cpbox cpdec"><h3 class="cph3">🔴 Compra reprovada' + (o.wa && o.wa.reprovadoEm ? ' pelo diretor' : o.reprov && o.reprov.quem ? ' por ' + esc(o.reprov.quem) : '') + '</h3>' +
    '<label class="ff cpobs"><span>Motivo da reprovação *</span><textarea id="cpDecMot" rows="2" placeholder="Obrigatório. Entra na linha do tempo.">' + esc(o.motivoReprova && !/^Reprovado pelo diretor pelo WhatsApp$/.test(o.motivoReprova) ? o.motivoReprova : '') + '</textarea></label>' +
    (tipo === 'ped' ? '<p class="cphint"><b>Refazer a cotação</b> volta para preencher valor e cotações de novo e enviar outra vez para aprovação.</p>' : '<p class="cphint">Escolha o que fazer: <b>Refazer a cotação</b> volta para preencher valor e cotações de novo e enviar outra vez para aprovação; <b>Desistir da compra</b> leva o card para Concluído como “Compra reprovada e sem continuidade”.</p>') +
    '<div class="fa-obsact">' + (tipo === 'ped' ? '' : '<button type="button" class="btn del" data-cp="decDesistir">Desistir da compra</button>') + '<button type="button" class="btn y" data-cp="decRefazer">↺ Refazer a cotação</button></div></section>';
  function cpxModalAp(p){
    const os = [...new Set(p.itens.map((i) => i.os))], rep = p.etapa === 'reprovado', v = cpxVenc(p), adm = cpxAdm(), ed = view.cpxEd && view.cpxEd.id === p.id ? view.cpxEd : (view.cpxEd = { id: p.id, nova: null });
    let b = '<div class="cpinfo cpinfo4">' + [['Pedido', p.id], ['Solicitado ao', p.solA === 'CLIENTE' ? 'Cliente' + (p.para ? ' · ' + p.para : '') : 'Fornecedor'], (p.solA === 'CLIENTE' ? ['Nº do chamado', p.chamado || (p.verup ? 'VERUP ' + p.verup : 'Pedido por e-mail')] : ['Nº pedido VERUP', p.verup]), ['Valor do pedido', p.valor ? money(p.valor) : '—'], ['Pagamento', cpPagTxt(p.pagto) || '—'], ['Previsão de entrega', dmy(p.prev)], ['Gerado por', p.resp], ['Etapa', CPX_ET[p.etapa]]].map(([k, x]) => '<div><span>' + k + '</span><b>' + esc(x || '—') + '</b></div>').join('') + '</div>' + ((p.cotArq || []).length ? '<p class="cpanxl">📎 Cotação anexada: ' + p.cotArq.map((x) => '<b>' + esc(x.nome) + '</b>').join(', ') + '</p>' : '');
    if (rep && !p.refazendo) b += cpDecBox(p, 'ped');
    if (rep && p.refazendo) b += '<div class="cpalert warn"><b>Refazendo a cotação</b><span>Reprovada antes: ' + esc(p.motivoReprova || '—') + '. Ajuste o valor, anexe a nova cotação e clique em “Salvar e enviar para aprovação”.</span></div><div class="cpvped cpvped2"><label class="ffv"><span>Novo valor do pedido (R$)</span><input id="cpPedValor" class="r num" inputmode="decimal" value="' + esc(ed.valDraft != null ? ed.valDraft : (p.valor ? num(p.valor) : '')) + '" placeholder="Ex.: 1.250,00"></label>' +
      '<div class="ffv"><span>Nova cotação (anexo, opcional)</span><label class="btn cpcotbtn cpanx"><input type="file" id="cpPedCotArq" accept="image/*,.pdf,.xls,.xlsx,.csv,.doc,.docx" multiple>' + ((ed.cotArq || []).length ? '📎 ' + esc(ed.cotArq.length === 1 ? ed.cotArq[0].nome : ed.cotArq.length + ' arquivos') : '📎 Anexar cotação') + '</label>' + ((ed.cotArq || []).length ? '<button type="button" class="lnk cpanxrm" data-cpx="pcArqRm">Remover anexo</button>' : '') + '</div></div>';
    if (false) b += '<div class="cpalert red"><b>Reprovado' + (p.reprov ? ' por ' + esc(p.reprov.quem) + ' em ' + quando(p.reprov.em) : '') + '</b><span>Motivo: ' + esc(p.motivoReprova) + '. Refaça a cotação e envie de novo, ou cancele o pedido para as faltas voltarem para a fila.</span></div>';
    if (p.solA !== 'CLIENTE' && !(rep && p.refazendo) && (p.cotacoes || []).length) b += '<section class="cpbox"><div class="cpboxh"><h3 class="cph3">Cotações</h3>' + (rep && p.refazendo && !ed.nova ? '<button type="button" class="btn sm" data-cpx="pcAdd">+ Adicionar cotação</button>' : '') + '</div>' +
      ((p.cotacoes || []).length || ed.nova ? cpxCotTab(p.cotacoes || [], ed.nova, 'pc', rep && p.refazendo) : '<p class="cpvazio">Sem cotação. Na aprovação, o ADM informa o fornecedor.</p>') +
      (!rep && v ? '<p class="cphint">Indicada para aprovação: <b>' + esc(v.fornecedor) + '</b> · ' + money(+v.valor) + (v.prazo ? ' · ' + v.prazo + ' dias' : '') + (v.pagamento ? ' · ' + esc(v.pagamento) : '') + '</p>' : '') + '</section>';
    const wa = !rep ? cpWaInfo(p, 'ped') : null; b += cpWaBox(p, 'ped', wa);
    b += '<div class="cpobsbx">' + cpObs('cpPedObs').replace('class="ff cpobs"', 'class="ff cpobs cpobsx"') + '<div class="fa-obsact"><button type="button" class="btn" data-cp="pedObs">Salvar observação</button></div></div>';
    b += '<h3 class="cph3">Itens do pedido</h3>' + cpItensTab(p, os);
    const dir = cpTl(p.log);
    const esq = view.cpxCanc ? '<span style="font-size:13px;color:var(--danger-ink)">Cancelar o pedido? As faltas voltam para a fila.</span><button type="button" class="btn del" data-cpx="cancOk">Sim, cancelar</button><button type="button" class="btn" data-cpx="cancNo">Não</button>' : '<button type="button" class="btn del ghost" data-cpx="canc">' + LIXO + 'Cancelar pedido</button>' + (adm ? '<button type="button" class="btn del ghost" data-cp="pedDel:' + esc(p.id) + '" title="Excluir o pedido (só Administrador)">' + LIXO + 'Excluir</button>' : '');
    const acts = rep ? (p.refazendo ? '<button type="button" class="btn y" data-cpx="reenv">Salvar e enviar para aprovação</button>' : '')
      : '<button type="button" class="btn del" data-cpx="rep">Reprovar</button><button type="button" class="btn y" data-cpx="apr"' + (cpWaTrava(wa) ? ' disabled title="Falta o “aprovado” do diretor pelo WhatsApp"' : '') + '>Realizar compra</button>';
    return cpShell('Faltas · ' + CPX_ET[p.etapa], 'Pedido ' + esc(p.id) + ' · ' + esc(cpVer(p) || (p.solA === 'CLIENTE' ? 'Cliente' : 'Fornecedor')), '<div class="egrid cpg2"><div>' + b + '</div><div class="cpdir">' + dir + '</div></div>', esq + '<button type="button" class="btn" data-cp="pdf:' + esc(p.id) + '">PDF do pedido</button><span class="grow"></span>' + acts, 'xwide') + cpSubHTML();
  }
  function cpxSub(s){
    const p = S.cp.pedidos.find((x) => x.id === s.id); if (!p) return '';
    const fld = (lab, ctl) => '<label class="ffv"><span>' + lab + '</span>' + ctl + '</label>';
    if (s.t === 'papr') { const vv = (p.cotacoes || []).filter((c) => !c.reprovada), v = cpxVenc(p), forns = S.cp.forn.map((f) => f.nome).sort();
      return cpShell('Realizar compra · ' + p.id, 'Registrar compra realizada', '<div class="fbody cpsubf">' + fld('Quem fez a compra *', '<select id="cpsQuem">' + S.usuarios.map((u) => '<option' + (u === S.user ? ' selected' : '') + '>' + esc(u) + '</option>').join('') + '</select>') + fld('Data da compra *', '<input type="date" id="cpsData" max="' + HOJE + '" value="' + HOJE + '">') +
        (p.solA === 'CLIENTE' ? '<p class="cphint">Pedido ao cliente' + (p.para ? ' ' + esc(p.para) : '') + ': depois de aprovado, vai para “Aguardando entrega do cliente”.</p>' : vv.length ? fld('Cotação aprovada *', '<select id="cpsCot">' + vv.map((c) => '<option value="' + c.id + '"' + (v && v.id === c.id ? ' selected' : '') + '>' + esc(c.fornecedor) + ' · ' + money(+c.valor) + (c.prazo ? ' · ' + c.prazo + ' dias' : '') + (c.pagamento ? ' · ' + esc(c.pagamento) : '') + '</option>').join('') + '</select>')
          : (p.fornecedor ? '' : fld('Fornecedor *', '<input id="cpsForn" data-cbx="cpsFornL" data-cbxcria="Criar novo fornecedor" autocomplete="off" value="' + esc(view.cpsFornPre || '') + '" placeholder="Sem cotação: escolha o fornecedor"><datalist id="cpsFornL">' + forns.map((n) => '<option value="' + esc(n) + '">').join('') + '</datalist>')) + (p.pagto ? '' : fld('Forma de pagamento', '<select id="cpsPagSel"><option value="">Selecionar (opcional)</option>' + CP_PAGS.map((x) => '<option>' + x + '</option>').join('') + '<option value="outro">Outro</option></select><input id="cpsPag" class="cppagout" placeholder="Escreva a forma de pagamento" hidden>'))) + (p.solA === 'CLIENTE' ? '' : '<p class="cphint">Ao salvar, a compra entra em Contas a pagar (no vencimento do pagamento) em destaque para o financeiro conferir.</p>') +
        '</div>', '<span class="grow"></span><button type="button" class="btn y" data-cpx="aprOk">Salvar compra</button>', '', true); }
    if (s.t === 'prep') return cpShell('Reprovar ' + p.id, 'Motivo da reprovação', '<div class="fbody cpsubf">' + fld('Motivo *', '<textarea id="cpsObs" rows="3"></textarea>') + '<p class="cphint">O pedido volta para Compras refazer a cotação. A cotação reprovada fica no histórico.</p></div>', '<span class="grow"></span><button type="button" class="btn del" data-cpx="repOk">Reprovar</button>', '', true);
    return '';
  }
  // Saídas com falta (PCP): visão Kanban/Planilha e filtros iguais aos de Compras › Faltas
  document.addEventListener('click', (e) => {
    if (view.tela !== 'axs' || !view.px || !view.px.axs) return;
    const F = view.px.axs, t = e.target;
    if (F.tipoOpen && !(t.closest && t.closest('.axsmulti'))) { F.tipoOpen = false; render(); }
    const row = t.closest && t.closest('tr[data-cp^="axcx:"]');
    if (row && !t.closest('input,button,select,label')) { e.stopPropagation(); const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.px = 'cx:' + row.dataset.cp.slice(5); document.getElementById('app').appendChild(b); b.click(); b.remove(); return; }
    const tp = t.closest && t.closest('label'), tin = tp && tp.querySelector('[data-axstipo]');
    if (tin && tp.closest('.axsmulti')) { e.preventDefault(); e.stopPropagation(); const k = tin.dataset.axstipo; F.tipos = F.tipos.includes(k) ? F.tipos.filter((x) => x !== k) : F.tipos.concat(k); render(); return; }
    const el = t.closest && t.closest('[data-axs]'); if (!el) return; e.stopPropagation();
    const [a, v] = el.dataset.axs.split(':');
    if (a === 'vis') { F.vis = v; F.tipoOpen = false; render(); return; }
    if (a === 'tipos') { F.tipoOpen = !F.tipoOpen; render(); return; }
    if (a === 'tiposLimpar') { F.tipos = []; render(); return; }
    if (a === 'limpar') { F.st = ''; F.cli = ''; F.tipos = []; F.tipoOpen = false; render(); return; }
  }, true);
  document.addEventListener('change', (e) => {
    if (view.tela !== 'axs' || !view.px || !view.px.axs) return;
    const F = view.px.axs, t = e.target;
    if (t.id === 'axsSt') { F.st = t.value; render(); return; }
    if (t.id === 'axsCli') { F.cli = t.value; render(); return; }
  });
  // ações da aprovação por WhatsApp (enviar / registrar o "aprovado")
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('[data-wa]'); if (!el) return;
    e.stopPropagation();
    const [a, tipo, id] = el.dataset.wa.split(':'), o = tipo === 'ped' ? S.cp.pedidos.find((x) => x.id === id) : S.cp.sup.find((x) => x.id === id);
    const inf = cpWaInfo(o, tipo, { force: true }); if (!inf) return;
    const sync = () => { if (tipo === 'rc' && view.cpr && view.cpr.id === o.id) ['wa', 'log', 'reprDec', 'reprov', 'motivoReprova', 'vencedora', 'fornecedor', 'valor', 'etapa', 'etapaDesde', 'cotacoes'].forEach((k) => { view.cpr[k] = JSON.parse(JSON.stringify(o[k] === undefined ? null : o[k])); }); };
    if (a === 'abrir') { e.preventDefault(); cpWaPedir(tipo, id, true); return; }
    if (a === 'env') { act('Aprovação enviada ao diretor pelo WhatsApp.', () => { o.wa = { valor: inf.valor, enviadoEm: agora(), por: S.user, forcado: !inf.obrig }; cpLog(o, 'Aprovação enviada ao diretor pelo WhatsApp' + (inf.valor ? ' · ' + money(inf.valor) : '')); sync(); if (view.modal === 'cp:wa') { view.modal = null; view.cpWa = null; } }); return; }
    if (a === 'rep') { e.preventDefault(); act((tipo === 'ped' ? 'Pedido ' + o.id : 'Solicitação ' + o.numero) + ' reprovado pelo diretor.', () => {
        const mo = 'Reprovado pelo diretor pelo WhatsApp';
        o.wa = Object.assign({ valor: inf.valor }, o.wa || {}, { reprovadoEm: agora(), aprovadoEm: '' });
        const v = (o.cotacoes || []).find((c) => c.id === o.vencedora); if (v) v.reprovada = mo; o.vencedora = ''; o.motivoReprova = mo; o.etapaDesde = agora();
        if (tipo === 'ped') { o.etapa = 'reprovado'; o.refazendo = 0; o.reprov = { quem: 'Diretor (WhatsApp)', em: agora() }; } else { o.reprDec = 1; o.reprov = { quem: 'Diretor (WhatsApp)', em: agora() }; o.fornecedor = ''; o.valor = null; }
        cpLog(o, '🔴 Diretor reprovou pelo WhatsApp' + (inf.valor ? ' · ' + money(inf.valor) : '') + (v ? ' · cotação de ' + v.fornecedor : '')); sync(); }); return; }
    if (a === 'ok') { e.preventDefault(); act('Diretor aprovou pelo WhatsApp.', () => { o.wa = Object.assign({ valor: inf.valor }, o.wa || {}, { aprovadoEm: agora(), reprovadoEm: '' }); cpLog(o, '🟢 Diretor aprovou pelo WhatsApp' + (inf.valor ? ' · ' + money(inf.valor) : '')); sync(); }); }
  }, true);
  // Configuração da aprovação: só grava ao clicar em Salvar (rodapé).
  document.addEventListener('input', (e) => { const t = e.target; if (!t.dataset || !t.dataset.wacfg) return; t.classList.add('pending'); const st = document.getElementById('cpwaSt'); if (st) st.textContent = 'Alterações não salvas'; });
  document.addEventListener('click', (e) => {
    if (!(e.target.closest && e.target.closest('#cpwaSalvar'))) return; e.stopPropagation();
    const ins = [...document.querySelectorAll('[data-wacfg]')], bad = ins.find((t) => t.dataset.wacfg.startsWith('lim:') && t.value.trim() && !(parseVal(t.value) > 0));
    if (bad) { bad.focus(); return toast('Valor inválido em um dos tipos. Use só números, ex.: 1.500,00.', false); }
    act('Aprovação do diretor (WhatsApp) salva.', () => { const cfg = cpWaCfg(); ins.forEach((t) => { const k = t.dataset.wacfg; if (k.startsWith('lim:')) { const v = parseVal(t.value); cfg.lim[k.slice(4)] = v > 0 ? v : null; } else cfg[k] = t.value.trim(); }); });
  }, true);
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('[data-cpx]'); if (!el) return;
    e.stopPropagation();
    const [a, ...r] = el.dataset.cpx.split(':'), arg = r.join(':'), g = view.cpg, p = S.cp.pedidos.find((x) => x.id === view.cpPed);
    const ler = () => { if (g && g.cotNova) Object.assign(g.cotNova, cpxCotLer()); if (view.cpxEd && view.cpxEd.nova) Object.assign(view.cpxEd.nova, cpxCotLer()); };
    if (a === 'gcAdd') { g.cotNova = { fornecedor: '', valor: '', prazo: '', pagamento: '' }; render(); const x = document.getElementById('cpxc_forn'); if (x) x.focus(); return; }
    if (a === 'gcRm') { g.cot = g.cot.filter((c) => c.id !== arg); render(); return; }
    if (a === 'gcOk') { ler(); const err = cpxCotAdd(g.cot, g.cotNova); if (err) return cpErr(err); g.cotNova = null; save(); render(); return; }
    if (!p) return;
    if (a === 'pcArqRm') { const ve = document.getElementById('cpPedValor'); if (ve) view.cpxEd.valDraft = ve.value; view.cpxEd.cotArq = []; render(); return; }
    if (a === 'pcAdd') { view.cpxEd.nova = { fornecedor: '', valor: '', prazo: '', pagamento: '' }; render(); const x = document.getElementById('cpxc_forn'); if (x) x.focus(); return; }
    if (a === 'pcRm') { act('Cotação removida do pedido ' + p.id + '.', () => { p.cotacoes = p.cotacoes.filter((c) => c.id !== arg || c.reprovada); }); return; }
    if (a === 'pcOk') { ler(); const L = (p.cotacoes || []).slice(), err = cpxCotAdd(L, view.cpxEd.nova); if (err) return cpErr(err); const c = L[L.length - 1];
      act('Cotação de ' + c.fornecedor + ' adicionada ao pedido ' + p.id + '.', () => { p.cotacoes = L; cpLog(p, 'Cotação adicionada · ' + c.fornecedor + ' · ' + money(+c.valor)); view.cpxEd.nova = null; }); return; }
    if (a === 'canc') { view.cpxCanc = true; render(); return; }
    if (a === 'cancNo') { view.cpxCanc = false; render(); return; }
    if (a === 'cancOk') { act('Pedido ' + p.id + ' cancelado. As faltas voltaram para a fila.', () => { p.etapa = 'cancelado'; p.etapaDesde = agora(); cpLog(p, 'Pedido cancelado · as faltas voltaram para “Solicitações de Compras”'); view.modal = null; view.cpxCanc = false; }); return; }
    if (a === 'reenv') { const m = cpxMenor(p.cotacoes || []), ve = document.getElementById('cpPedValor'), vt = ve ? ve.value.trim() : '', vv = vt ? parseVal(vt) : null;
      if (vt && !(vv > 0)) return cpErr('Valor do pedido inválido. Use só números, ex.: 1.250,00.');
      const arqN = ((view.cpxEd && view.cpxEd.id === p.id && view.cpxEd.cotArq) || []).slice();
      view.cpWaPrev = { tipo: 'ped', reenv: p.id, valor: vv, cotArq: arqN, volta: 'cp:ped', o: Object.assign({}, p, { wa: null, valor: vv, vencedora: m ? m.id : '' }) }; view.modal = 'cp:waprev'; render(); return; }
    if (a === 'apr') { if (cpWaTrava(cpWaInfo(p, 'ped'))) return toast('Falta o “aprovado” do diretor pelo WhatsApp.', false); view.cpSub = { t: 'papr', id: p.id }; view.cpsFornPre = null; render(); return; }
    if (a === 'rep') { view.cpSub = { t: 'prep', id: p.id }; render(); return; }
    if (a === 'aprOk') { const s = (id) => document.getElementById(id), quem = s('cpsQuem').value, d = s('cpsData').value;
      if (!d) return cpErr('Informe a data da aprovação.', 1); if (d > HOJE) return cpErr('A data da aprovação não pode ser no futuro.', 1);
      let forn, valor, pag, cot = null;
      if (p.solA === 'CLIENTE') { forn = p.para || 'Cliente'; valor = NaN; pag = ''; }
      else if (s('cpsCot')) { cot = p.cotacoes.find((c) => c.id === s('cpsCot').value); forn = cot.fornecedor; valor = +cot.valor; pag = cot.pagamento; }
      else { forn = s('cpsForn') ? String(s('cpsForn').value || '').trim() : String(p.fornecedor || '').trim(); valor = s('cpsValor') ? parseVal(s('cpsValor').value) : (p.valor != null && p.valor !== '' ? +p.valor : NaN); { const ps = s('cpsPagSel'); if (p.pagto) pag = cpPagTxt(p.pagto); else pag = ps && ps.value === 'outro' ? s('cpsPag').value.trim() : ps ? ps.value : ''; if (ps && ps.value === 'outro' && !pag) return cpErr('Escreva a forma de pagamento (Outro).', 1); } if (!forn) return cpErr('Sem cotação, o fornecedor é obrigatório.', 1); }
      act('Pedido ' + p.id + ' aprovado: ' + forn + '.', () => { p.etapa = 'aguardando'; p.etapaDesde = agora(); p.para = forn; p.valor = isNaN(valor) ? null : valor; p.pagamento = pag || ''; if (cot) p.vencedora = cot.id; p.aprov = { quem, data: d, em: agora() }; cpContasPagar(p, forn, d);
        if (p.solA !== 'CLIENTE' && !S.cp.forn.some((f) => cpNorm(f.nome) === cpNorm(forn))) S.cp.forn.push({ id: 'cf' + Date.now(), nome: forn, endereco: '', telefone: '', contato: '' });
        cpLog(p, 'Aprovado por ' + quem + ' em ' + dmy(d) + ' · ' + forn + (p.valor ? ' · ' + money(p.valor) : '') + (p.pagamento ? ' · ' + p.pagamento : '')); view.cpSub = null; view.modal = null; }); return; }
    if (a === 'repOk') { const mo = document.getElementById('cpsObs').value.trim(); if (!mo) return cpErr('Escreva o motivo da reprovação.', 1);
      act('Pedido ' + p.id + ' reprovado.', () => { const v = cpxVenc(p); if (v) v.reprovada = mo; p.vencedora = ''; p.etapa = 'reprovado'; p.refazendo = 0; p.etapaDesde = agora(); p.motivoReprova = mo; p.reprov = { quem: S.user, em: agora() };
        cpLog(p, 'Reprovado: ' + mo + (v ? ' · cotação de ' + v.fornecedor + ' · ' + money(+v.valor) : '')); view.cpSub = null; }); return; }
  }, true);


  let cpPgFitN = 0;
  function cpPgFit(){ cpPlanAltura(); return;
    const sec = document.querySelector('#app .cpplan[data-pgt]'); if (!sec || !view.cp) { cpPgFitN = 0; return; }
    const tela = sec.dataset.pgt, trs = [...sec.querySelectorAll('tbody tr[data-cp]')]; if (!trs.length) { cpPgFitN = 0; return; }
    const PPF = view.cp.ppFix || (view.cp.ppFix = {}), cur = trs.length, rowH = trs.reduce((a, r) => a + r.getBoundingClientRect().height, 0) / cur;
    const sobra = document.documentElement.scrollHeight > window.innerHeight ? window.innerHeight - document.documentElement.scrollHeight : Math.floor(window.innerHeight - sec.getBoundingClientRect().bottom - 16);
    let alvo = cur;
    if (sobra < 0) alvo = cur - Math.ceil(-sobra / rowH);
    else if (sobra > rowH && sec.querySelector('.cppg')) alvo = cur + Math.floor(sobra / rowH);
    alvo = Math.max(3, alvo);
    if (alvo !== cur && cpPgFitN < 4) { cpPgFitN++; const pg = (view.cp.pg || {})[tela] || 1, prim = (pg - 1) * (PPF[tela] || cur) ; PPF[tela] = alvo; (view.cp.pg || (view.cp.pg = {}))[tela] = Math.floor(prim / alvo) + 1; render(); }
    else cpPgFitN = 0;
  }
  window.addEventListener('resize', (() => { let t; return () => { clearTimeout(t); t = setTimeout(() => { if (view.cp && view.cp.ppFix && document.querySelector('#app .cpplan[data-pgt]')) { view.cp.ppFix = {}; render(); } }, 200); }; })());
  // a planilha ocupa até o fim da tela e rola por dentro (o cabeçalho fica fixo)
  function cpPlanAltura(){ const sc = document.querySelector('#app .cpplan .pscroll'); if (!sc) return; const ft = sc.parentElement.querySelector('.cpfoot');
    const h = Math.max(240, Math.floor(window.innerHeight - sc.getBoundingClientRect().top - (ft ? ft.getBoundingClientRect().height : 0) - 18)); sc.style.maxHeight = h + 'px'; const sobra = document.documentElement.scrollHeight - window.innerHeight; if (sobra > 0) sc.style.maxHeight = Math.max(240, h - sobra) + 'px'; }
  window.addEventListener('resize', () => { try { cpPlanAltura(); } catch (e) {} });

  async function cpPdfBaixar(btn){
    const doc = document.getElementById('cpPedDoc'); if (!doc) return; const lbl = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Gerando PDF…'; }
    try {
      await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
      await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      const host = document.getElementById('pdfHost'); host.innerHTML = '';
      const pg = document.createElement('div'); pg.className = 'cppdfpg'; pg.appendChild(doc.cloneNode(true)); pg.firstChild.removeAttribute('id'); host.appendChild(pg);
      const cv = await window.html2canvas(pg, { scale: 2, backgroundColor: '#ffffff', logging: false });
      host.innerHTML = '';
      const pdf = new window.jspdf.jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
      const pxPorPag = Math.floor(cv.width * 297 / 210); let y = 0, n = 0;
      while (cv.height - y > pxPorPag * 0.03) { const h = Math.min(pxPorPag, cv.height - y), c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = h; const x = c2.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c2.width, h); x.drawImage(cv, 0, y, cv.width, h, 0, 0, cv.width, h);
        if (n) pdf.addPage(); pdf.addImage(c2.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, h * 210 / cv.width, undefined, 'FAST'); y += h; n++; }
      const file = 'MRBL_Pedido_' + (view.cpPdf || 'compra') + '.pdf';
      const r = await baixar(file, pdf.output('blob'));
      if (r === 'declined') { toast('Download cancelado.', false); return; }
      if (r === 'busy') { toast('Já tem um download esperando confirmação.', false); return; }
      toast('PDF do pedido pronto: ' + file + '.', false);
    } catch (err) { console.error(err); toast('Não consegui gerar o PDF: ' + (err && err.message || err), false); }
    finally { if (btn && document.contains(btn)) { btn.disabled = false; btn.innerHTML = lbl; } }
  }
  // Faltas do almoxarifado: todos os modais do tamanho do Gerar pedido (passo 1); o que passar rola dentro do modal
  function cpModalHTML(){
    const h = cpModalHTML0();
    if (!(view.tela === 'cpf' && ['cp:cx', 'cp:ped', 'cp:g1', 'cp:g2', 'cp:g2mail', 'cp:pdf', 'cp:wa', 'cp:waprev', 'cp:sn'].includes(view.modal)) && !(view.tela === 'cps' && ['cp:rc', 'cp:wa', 'cp:waprev'].includes(view.modal))) return h;
    return h.replace(/class="modal cpm ([^"]*)"/, (x, c) => 'class="modal cpm ' + c.split(/\s+/).filter((k) => k && !['xwide', 'wide', 'cpw', 'cpfix'].includes(k)).concat(['wide', 'cpw', 'cpfix']).join(' ') + '"');
  }
  // nova solicitação de suprimentos: vira um card em "Solicitações de Compras" e segue o mesmo fluxo das faltas
  function cpSnLer(){ const n = view.cpSn; if (!n) return; const v = (id) => { const e = document.getElementById(id); return e ? e.value : null; };
    ['titulo', 'solicitante', 'setor', 'necessidade', 'prioridade', 'obs'].forEach((k) => { const x = v('csn_' + k); if (x != null) n[k] = x; });
    n.itens.forEach((it) => { const d = v('csni_d_' + it.id), q = v('csni_q_' + it.id), u = v('csni_u_' + it.id); if (d != null) it.descricao = d; if (q != null) it.qtd = q; if (u != null) it.un = u; }); }
  function cpModalSn(){
    const n = view.cpSn; if (!n) { view.modal = null; return ''; }
    const iv = (k, ph, x) => '<input id="csn_' + k + '" value="' + esc(n[k] || '') + '"' + (ph ? ' placeholder="' + ph + '"' : '') + (x || '') + '>';
    let b = '<section class="cpbox"><h3 class="cph3 up">Solicitação</h3><div class="cpform3"><label class="ffv s2"><span>Título *</span>' + iv('titulo', 'Ex.: Material de limpeza da fábrica', ' autocomplete="off"') + '</label>' +
      '<label class="ffv"><span>Solicitante *</span>' + iv('solicitante', 'Nome') + '</label><label class="ffv"><span>Setor</span>' + iv('setor', 'Ex.: Corte') + '</label>' +
      '<label class="ffv"><span>Precisa até</span><input type="date" id="csn_necessidade" min="' + HOJE + '" value="' + esc(n.necessidade || '') + '"></label>' +
      '<label class="ffv"><span>Prioridade</span><select id="csn_prioridade"><option value="normal"' + (n.prioridade !== 'urgente' ? ' selected' : '') + '>Normal</option><option value="urgente"' + (n.prioridade === 'urgente' ? ' selected' : '') + '>Urgente</option></select></label></div></section>';
    b += '<section class="cpbox"><div class="cpboxh"><h3 class="cph3 up">Itens <b class="num">' + n.itens.length + '</b></h3><button type="button" class="btn sm" data-cp="snAdd">+ Item</button></div><table class="cprpt cpw2"><thead><tr><th>Descrição *</th><th class="r" style="width:120px">Qtd. *</th><th style="width:100px">Unidade</th><th style="width:44px"></th></tr></thead><tbody>' +
      n.itens.map((it) => '<tr><td><input class="cin" id="csni_d_' + it.id + '" value="' + esc(it.descricao || '') + '" placeholder="Ex.: Fita crepe 48mm"></td><td><input class="cin r num" id="csni_q_' + it.id + '" value="' + esc(it.qtd || '') + '" inputmode="decimal"></td><td><input class="cin" id="csni_u_' + it.id + '" value="' + esc(it.un || 'UN') + '"></td><td>' + (n.itens.length > 1 ? '<button type="button" class="icon" data-cp="snRm:' + it.id + '" aria-label="Tirar item">' + XSVG.replace(/16/g, '13') + '</button>' : '') + '</td></tr>').join('') + '</tbody></table></section>' +
      '<label class="ff cpobs"><span>Observação</span><textarea id="csn_obs" rows="2" placeholder="Opcional.">' + esc(n.obs || '') + '</textarea></label>' +
      '<p class="cphint">Material de uso da fábrica, sem OS. Ao criar, a solicitação vira um card em <b>Solicitações de Compras</b> e segue o mesmo fluxo das faltas: Inserir pedido, aprovação, entrega e concluído.</p>';
    return cpShell('Nova solicitação de suprimentos', 'Compras · material de uso da fábrica', b, '<button type="button" class="btn" data-modal-close>Cancelar</button><span class="grow"></span><button type="button" class="btn y" data-cp="snSalvar">Criar solicitação</button>', 'wide');
  }
  function cpSnSalvar(){
    cpSnLer(); const n = view.cpSn; if (!n) return;
    const tit = String(n.titulo || '').trim(), sol = String(n.solicitante || '').trim();
    if (!tit) return cpErr('Informe o título da solicitação.'); if (!sol) return cpErr('Informe quem está solicitando.');
    const its = n.itens.filter((i) => String(i.descricao || '').trim() || String(i.qtd || '').trim());
    if (!its.length) return cpErr('Inclua pelo menos um item.');
    const bad = its.find((i) => !String(i.descricao || '').trim() || !(parseVal(i.qtd) > 0)); if (bad) return cpErr('Confira a descrição e a quantidade de todos os itens.');
    let num;
    act('Solicitação de suprimentos criada.', () => {
      num = cpNum('rc', 'SC'); const em = agora(), key = num + '|SUP';
      S.cp.caixas[key] = { sup: { titulo: tit, solicitante: sol, setor: String(n.setor || '').trim(), necessidade: n.necessidade || '', prioridade: n.prioridade || 'normal', obs: String(n.obs || '').trim(), origem: '', criadoEm: em, por: S.user } };
      if (n.prioridade === 'urgente') S.cp.prev[num] = Object.assign(S.cp.prev[num] || {}, { urg: 'MUITO_ALTA' });
      its.forEach((i, k) => S.cp.faltas.push({ id: 'fs' + Date.now().toString(36) + k + Math.random().toString(36).slice(2, 5), sup: 1, os: num, sec: 'SUP', ciclo: 'SUP', ref: '', peca: tit.toUpperCase(), cli: 'Uso interno', item: String(i.descricao).trim().toUpperCase(), cor: '', corCod: '', un: String(i.un || 'UN').trim() || 'UN', nec: parseVal(i.qtd), falta: parseVal(i.qtd), faltaG: 0, lanc: em, obs: 'Solicitação ' + num + ' · ' + sol }));
      view.cpSn = null; view.modal = null; });
  }
  function cpModalHTML0(){
    ensureCp();
    const m = view.modal;
    if (m === 'cp:cx') return cpModalCx();
    if (m === 'cp:ped') return cpModalPed();
    if (m === 'cp:g1') return cpModalG1();
    if (m === 'cp:g2') return cpModalG2();
    if (m === 'cp:g2mail') return cpModalG2Mail();
    if (m === 'cp:rc') return cpModalRc();
    if (m === 'cp:sn') return cpModalSn();
    if (m === 'cp:novo') return cpShell('Compras · Solicitações de compras', 'O que você quer criar?', '<div class="cpnovo">' +
      '<button type="button" class="cpnovo-op avi" data-cp="novoPed"><b>Pedido de faltas</b><span>Escolha as faltas de aviamento, tecido ou entretela das OS e insira o pedido ao fornecedor ou ao cliente.</span></button>' +
      '<button type="button" class="cpnovo-op sup" data-cp="snNova"><b>Requisição de suprimentos</b><span>Abrir uma requisição manual de solicitação de materiais de uso da fábrica.</span></button></div>',
      '<button type="button" class="btn" data-modal-close>Cancelar</button>', 'wide');
    if (m === 'cp:dv') return cpModalDv();
    if (m === 'cp:forn') return cpModalForn();
    if (m === 'cp:wa') return cpModalWa();
    if (m === 'cp:pdf') return cpModalPdf();
    if (m === 'cp:waprev') return cpModalWaPrev();
    return '';
  }

  // ============================ EVENTOS ============================
  const cpRerender = (id) => { const el = document.getElementById(id), pos = el ? el.selectionStart : null; render(); const n = document.getElementById(id); if (n) { n.focus(); if (pos != null) try { n.setSelectionRange(pos, pos); } catch (e) {} } };
  function cpWaPrevEnviar(w){ view.cpWaPrev = null;
        if (w.tipo === 'ped' && w.reenv) { const p = S.cp.pedidos.find((x) => x.id === w.reenv); if (!p) return; const m = cpxMenor(p.cotacoes || []);
          act('Pedido ' + p.id + ' reenviado para aprovação pelo WhatsApp.', () => { p.etapa = 'aprovacao'; p.etapaDesde = agora(); p.vencedora = m ? m.id : ''; p.valor = w.valor; p.refazendo = 0; p.reprov = null; if ((w.cotArq || []).length) { p.cotArq = (p.cotArq || []).concat(w.cotArq.map((x) => Object.assign({}, x, { nova: 1 }))); if (view.cpxEd && view.cpxEd.id === p.id) view.cpxEd.cotArq = []; }
            cpLog(p, 'Reenviado para aprovação' + (m ? ' · cotação de ' + m.fornecedor + ' · ' + money(+m.valor) : ' · sem cotação') + (w.valor ? ' · valor ' + money(w.valor) : '') + ((w.cotArq || []).length ? ' · nova cotação anexada: ' + w.cotArq.map((x) => x.nome).join(', ') : ''));
            const inf = cpWaInfo(p, 'ped', { force: true }); p.wa = { valor: inf ? inf.valor : null, enviadoEm: agora(), por: S.user, forcado: false }; cpLog(p, 'Aprovação enviada ao diretor pelo WhatsApp'); view.modal = null; }); return; }
        if (w.tipo === 'ped') { view.modal = 'cp:g2'; cpGerar(true); return; }
        cpRcEnviar(true); return;   }
  function cpEmail(o){ view.cpSub = Object.assign({ t: 'email' }, o); render(); }
  document.addEventListener('click', (e) => {
    if (!cpTela() && !/^cp:/.test(view.modal || '') && view.tela !== 'cfg') return;
    const t = e.target;
    if (t.id === 'btnNew' && cpTela()) { e.stopPropagation(); ensureCp();
      if (view.tela === 'cpf') { if (view.cp.f.vis === 'planilha' && view.cp.sel.length) cpGerAbrir(view.cp.sel, 2); else { view.modal = 'cp:novo'; render(); } }
      else if (view.tela === 'cps') cpRcAbrir(null); else cpDvAbrir(null);
      return; }
    if (view.cp && view.cp.tipoOpen && !t.closest('.cpmulti')) { view.cp.tipoOpen = false; render(); }
    if (view.cpg && view.cpg.tipoOpen && !t.closest('.cpgmulti')) { view.cpg.tipoOpen = false; render(); }
    if (view.cpg && view.cpg.fOpen && !t.closest('.cpg1filt') && !t.closest('#cmpAviso')) { view.cpg.fOpen = false; render(); }
    if (t.closest('input[type=checkbox], input[type=radio]')) return;
    // Clique em qualquer ponto da célula da caixinha marca/desmarca a linha (não abre o card).
    { const ck = t.closest('td.ck'); if (ck) { e.stopPropagation(); const cb = ck.querySelector('input[type=checkbox]'); if (cb) { cb.checked = !cb.checked; cb.dispatchEvent(new Event('change', { bubbles: true })); } return; } }
    const el = t.closest('[data-cp]'); if (!el) return;
    if (t.closest('button, a, input, select, textarea, label') && !t.closest('button[data-cp], a[data-cp]') && el.tagName !== 'BUTTON') return;
    e.stopPropagation();
    const [a, ...rest] = el.dataset.cp.split(':'), arg = rest.join(':');
    const ped = () => S.cp.pedidos.find((x) => x.id === view.cpPed);
    switch (a) {
      case 'vis': { const [k, v] = arg.split(':'); view.cp[k].vis = v; render(); return; }
      case 'tipos': view.cp.tipoOpen = !view.cp.tipoOpen; render(); return;
      case 'tiposLimpar': view.cp.f.tipos = []; render(); return;
      case 'limparF': view.cp.f = { q: '', st: '', tipos: [], cli: '', dem: [], vis: view.cp.f.vis }; const q = document.getElementById('cpQ'); if (q) q.value = ''; render(); return;
      case 'cx': view.cpCxSel = null; view.cxVolta = view.modal && view.modal !== 'cp:cx' ? view.modal : null; view.cpCx = arg; view.modal = 'cp:cx'; view.cpSub = null; render(); return;
      case 'ped': view.cpPed = arg; view.modal = 'cp:ped'; view.cpSub = null; render(); return;
      case 'rc': cpRcAbrir(arg); return;
      case 'dv': cpDvAbrir(arg); return;
      case 'pdf': view.cpPdf = arg; view.cpPdfVolta = 'ped'; view.modal = 'cp:pdf'; render(); return;
      case 'pdfVolta': { const vo = view.cpPdfVolta, id = view.cpPdf; view.cpPdfVolta = null; if (vo === 'ped') { view.cpPed = id; view.modal = 'cp:ped'; render(); } else { view.modal = null; render(); if (vo === 'wa') cpWaPedir('ped', id); } return; }
      case 'decRefazer': case 'decDesistir': { const mo = (document.getElementById('cpDecMot') || {}).value; const mot = String(mo || '').trim(); if (!mot) return cpErr('Escreva o motivo da reprovação.');
        if (view.modal === 'cp:ped') { const p = S.cp.pedidos.find((x) => x.id === view.cpPed); if (!p) return;
          if (a === 'decRefazer') act('Pedido ' + p.id + ': cotação vai ser refeita.', () => { const vv0 = cpxVenc(p); p.histRep = (p.histRep && p.histRep.length ? p.histRep : cpRepHist(p)).concat([{ em: agora(), motivo: mot, valor: p.valor || (vv0 ? +vv0.valor : null) || (p.wa && p.wa.valor) || (cpRepHist(Object.assign({}, p, { histRep: null, log: (p.log || []).concat([{ txt: 'Compra reprovada · motivo: x · decisão: refazer' }]) })).slice(-1)[0] || {}).valor || null, forn: vv0 ? vv0.fornecedor : (p.para || '') }]); p.motivoReprova = mot; p.refazendo = 1; cpLog(p, 'Compra reprovada · motivo: ' + mot + ' · decisão: refazer a cotação'); });
          else if (false) act('Pedido ' + p.id + ': compra reprovada e sem continuidade.', () => { p.motivoReprova = mot; p.semCont = 1; p.etapa = 'concluido'; p.etapaDesde = agora(); p.rec = { data: HOJE, local: '', quem: S.user, em: agora(), por: S.user }; cpLog(p, '🔴 Compra reprovada e sem continuidade · motivo: ' + mot + ' · as faltas voltam para a fila de reposição'); view.modal = null; });
          return; }
        if (view.modal === 'cp:rc' && view.cpr) { const r = view.cpr;
          if (a === 'decRefazer') cpRcGravar((x) => { x.reprDec = 0; x.etapa = 'requisicao'; x.motivoReprova = mot; x.vencedora = ''; x.fornecedor = ''; x.valor = null; x.wa = null; cpLog(x, 'Compra reprovada · motivo: ' + mot + ' · decisão: refazer a cotação'); }, r.numero + ': cotação vai ser refeita.', { fechar: false });
          else cpConfirma('Desistir da compra', 'Tem certeza que quer desistir desta compra? A solicitação ' + r.numero + ' vai para Concluído como “Compra reprovada e sem continuidade” e não volta para aprovação.', 'Sim, desistir da compra', () => cpRcGravar((x) => { x.reprDec = 0; x.semCont = 1; x.etapa = 'recebido'; x.motivoReprova = mot; cpLog(x, '🔴 Compra reprovada e sem continuidade · motivo: ' + mot); }, r.numero + ': compra reprovada e sem continuidade.'), 'del', 'Voltar', '!');
          return; } return; }
      case 'waPrevVolta': { const w = view.cpWaPrev || {}; view.modal = w.volta || null; view.cpWaPrev = null; render(); return; }
      case 'waPrevEnv': { const w = view.cpWaPrev || {}; if (!w.tipo) return; cpWaPrevEnviar(w); return; }
      case 'waPrevDec': { const w = view.cpWaPrev || {}; if (!w.tipo) return; const L = () => (w.tipo === 'ped' ? S.cp.pedidos : S.cp.sup), antes = new Set(L().map((x) => x.id));
        cpWaManual = 1; try { cpWaPrevEnviar(w); } finally { cpWaManual = 0; } const o = w.reenv ? L().find((x) => x.id === w.reenv) : L().find((x) => !antes.has(x.id)); if (!o) return;
        const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.wa = arg + ':' + w.tipo + ':' + o.id; document.body.appendChild(b); b.click(); b.remove(); return; }
      case 'pdfBaixar': cpPdfBaixar(e.target.closest('button')); return;
      case 'gerarCx': { const m = cpPedMap(), c = cpCaixas(m).find((x) => x.key === arg); if (!c) return; const sl = cpCxSel(c); if (!sl.size) return cpErr('Marque pelo menos uma falta para o pedido.'); cpGerAbrir(c.abertos.filter((f) => sl.has(f.id)).map((f) => f.id), 2); return; }
      case 'g1limpar': Object.assign(view.cpg, { q: '', fSit: [], fCli: [], fTipos: [], fDem: [], tipoOpen: false, fOs: [] }); render(); return;
      case 'g1filt': view.cpg.fOpen = !view.cpg.fOpen; render(); return;
      case 'g1pg': view.cpg.pg = +arg || 0; render(); { const eb = document.querySelector('.modal.cpw .ebody'); if (eb) eb.scrollTop = 0; } return;
      case 'pg': { const i = arg.lastIndexOf(':'); (view.cp.pg || (view.cp.pg = {}))[arg.slice(0, i)] = +arg.slice(i + 1) || 1; render(); return; }
      case 'pfclr': { const [tl, cl] = arg.split(':'), P = view.cp.pf[tl]; if (P) { P[cl] = Array.isArray(P[cl]) ? [] : ''; if (cl === 'item_g') P.item = []; } render(); return; }
      case 'g1tipos': view.cpg.tipoOpen = !view.cpg.tipoOpen; render(); return;
      case 'g1tiposLimpar': view.cpg.fTipos = []; render(); return;
      case 'g1tudo': { const ids = cpG1Lista().flatMap((c) => c.abertos.map((f) => f.id)), s = new Set(view.cpg.sel), all = ids.every((i) => s.has(i)); ids.forEach((i) => all ? s.delete(i) : s.add(i)); view.cpg.sel = [...s]; render(); return; }
      case 'waNao': view.modal = null; view.cpWa = null; render(); return;
      case 'g1ok': if (view.cpg.sel.length) { view.modal = 'cp:g2'; render(); } return;
      case 'g2voltar': view.modal = 'cp:g1'; render(); return;
      case 'g2rm': view.cpg.sel = view.cpg.sel.filter((x) => x !== arg); if (!view.cpg.sel.length) view.modal = 'cp:g1'; render(); return;
      case 'novoPed': view.modal = null; cpGerAbrir([], 1); return;
      case 'cotArqRm': if (view.cpg) { view.cpg.cotArq = []; render(); } return;
      case 'snNova': view.cpSn = { titulo: '', solicitante: S.user || '', setor: '', necessidade: '', prioridade: 'normal', obs: '', itens: [{ id: 'n' + Date.now(), descricao: '', qtd: '', un: 'UN' }] }; view.modal = 'cp:sn'; render(); { const x = document.getElementById('csn_titulo'); if (x) x.focus(); } return;
      case 'snAdd': cpSnLer(); view.cpSn.itens.push({ id: 'n' + Date.now(), descricao: '', qtd: '', un: 'UN' }); render(); return;
      case 'snRm': cpSnLer(); view.cpSn.itens = view.cpSn.itens.filter((i) => i.id !== arg); render(); return;
      case 'snSalvar': cpSnSalvar(); return;
      case 'g2mailCp': { const e = cpG2Email(); cpCopiarTxt(arg === 'ass' ? e.ass : e.corpo, arg === 'ass' ? 'Assunto copiado.' : 'Corpo do e-mail copiado. É só colar e enviar ao cliente.'); return; }
      case 'g2mailVoltar': view.modal = 'cp:g2'; render(); return;
      case 'g2mailOk': { const c = document.getElementById('cpMailOk'); if (!c || !c.checked) return cpErr('Marque que o e-mail foi enviado ao cliente.'); view.cpg.mailOk = 1; view.modal = 'cp:g2'; cpGerar(true); return; }
      case 'g2tudo': { const m = cpPedMap(); view.cpg.sel.forEach((id) => { const f = cpFalta(id); if (f && !String(view.cpg.qtd[id] || '').trim()) view.cpg.qtd[id] = cpN(cpAPedir(f, m)); view.cpg.prevIt[id] = view.cpg.prev; }); render(); return; }
      case 'g2ok': cpGerar(); return;
      case 'subx': view.cpSub = null; view.cpsFornPre = null; render(); return;
      case 'fornNovoX': view.cpFornNovo = null; render(); return;
      case 'fornNovoSalvar': { const g = (id) => (document.getElementById(id) || {}).value || '', nome = g('cpfnN').trim().toUpperCase(), fn = view.cpFornNovo; if (!fn) return;
        if (!nome) return cpErr('Informe o nome do fornecedor.');
        if (S.cp.forn.some((f) => cpNorm(f.nome).trim() === cpNorm(nome))) return cpErr(nome + ' já está na lista de fornecedores.');
        act('Fornecedor ' + nome + ' cadastrado em Compras.', () => { S.cp.forn.push({ id: 'cf' + Date.now(), nome, telefone: g('cpfnT').trim(), endereco: g('cpfnE').trim(), cidade: g('cpfnC').trim(), contato: '', criadoPor: S.user, criadoEm: agora() });
          if (fn.campo === 'cpgForn' && view.cpg) view.cpg.forn = nome; if (fn.campo === 'cpsForn') view.cpsFornPre = nome; view.cpFornNovo = null; }); return; }
      case 'concluir': { const p = ped(); if (cpProbN(p)) return cpErr('Há ' + (cpProbN(p) === 1 ? 'um item com problema ainda não resolvido' : cpProbN(p) + ' itens com problema ainda não resolvidos') + '. Clique em “Marcar como resolvido” no item antes de registrar um novo recebimento.'); view.cpSub = { t: 'rec', id: p.id, local: p.local, lo: p.local || '', d: HOJE, qm: '', modo: '', mk: {}, conf: null }; render(); return; }
      case 'recModo': { const p = ped(), s0 = view.cpSub; cpRecCab(); if (arg === 'tudo') { if (s0.modo !== 'tudo') s0.conf = null; s0.modo = 'tudo'; s0.mk = {}; render(); return; }
        view.cpSub = Object.assign(s0, { t: 'recParc', mk: s0.modo === 'tudo' ? Object.fromEntries(p.itens.map((x, k) => [k, true])) : s0.modo === 'parc' ? s0.mk || {} : {}, qc: s0.qc || {} }); render(); return; }
      case 'recVolta': { const s0 = view.cpSub; view.cpSub = Object.assign(s0, { t: 'rec' }); render(); return; }
      case 'recParcOk': { const s0 = view.cpSub, p = ped(); if (!Object.values(s0.mk || {}).some(Boolean)) return cpErr('Marque pelo menos um item que chegou.', 1);
        document.querySelectorAll('[data-cprq]').forEach((e) => { s0.qc[e.dataset.cprq] = e.value; });
        const ks = p.itens.map((x, k) => k).filter((k) => s0.mk[k]), bad = ks.find((k) => !(cpParseQ(s0.qc[k] != null ? s0.qc[k] : cpRecFalta(p, k)) > 0));
        if (bad != null) return cpErr('Informe a quantidade que chegou de ' + p.itens[bad].item + '.', 1);
        s0.modo = ks.length === p.itens.length ? 'tudo' : 'parc'; s0.conf = null; s0.cfTmp = null;
        const pb = {}; ks.forEach((k) => { const it = p.itens[k], q = cpRecFalta(p, k), c = cpParseQ(s0.qc[k] != null ? s0.qc[k] : q); if (c !== q) pb[k] = { tipo: 'qtd', desc: 'Pedido ' + cpN(q) + ' ' + it.un + ', chegou ' + cpN(c) + ' ' + it.un, auto: 1 }; });
        if (Object.keys(pb).length) s0.cfTmp = { ok: false, pb };
        s0.t = 'recConf'; render(); return; }
      case 'recConfAbrir': { const s0 = view.cpSub; cpRecCab(); s0.cfTmp = s0.conf ? JSON.parse(JSON.stringify(s0.conf)) : null; s0.t = 'recConf'; render(); return; }
      case 'recConfOp': { const s0 = view.cpSub; s0.cfTmp = s0.cfTmp || { ok: null, pb: {} }; s0.cfTmp.ok = arg === '1'; render(); return; }
      case 'recConfVolta': { const s0 = view.cpSub; s0.t = 'rec'; render(); return; }
      case 'recConfOk': { const s0 = view.cpSub, c = s0.cfTmp; if (!c || c.ok === null) return cpErr('Escolha se tudo estava correto ou se teve problemas.', 1);
        if (c.ok && cpRecDifN(s0)) return cpErr('Chegou quantidade diferente do pedido em ' + cpRecDifN(s0) + (cpRecDifN(s0) === 1 ? ' item' : ' itens') + '. Escolha “Teve problemas” e diga o que vai ser feito.', 1);
        if (!c.ok) { const pp = ped(); Object.keys(c.pb).forEach((k) => { const it = pp.itens[k], q = cpRecFalta(pp, +k), qq = s0.qc && s0.qc[k] != null ? cpParseQ(s0.qc[k]) : q; if (qq !== q && c.pb[k] && c.pb[k].tipo !== 'qtd') c.pb[k].desc = (c.pb[k].desc ? c.pb[k].desc + ' · ' : '') + 'pedido ' + cpN(q) + ', chegou ' + cpN(qq) + ' ' + it.un; }); }
        if (!c.ok) { const ks = Object.keys(c.pb); if (!ks.length) return cpErr('Marque o item que teve problema.', 1); if (ks.some((k) => !c.pb[k].tipo || !String(c.pb[k].desc || '').trim())) return cpErr('Escolha o tipo e descreva o problema de cada item marcado.', 1); if (ks.some((k) => !c.pb[k].acao)) return cpErr('Escolha o que vai ser feito com cada item com problema.', 1); }
        s0.conf = c.ok ? { ok: true, pb: {} } : c; s0.t = 'rec'; render(); return; }
      case 'recSalvar': { const p = ped(), s0 = view.cpSub; cpRecCab(); const { d, lo, qm } = s0;
        if (!d) return cpErr('Informe a data de recebimento.', 1); if (d > HOJE) return cpErr('A data de recebimento não pode ser no futuro.', 1); if (!lo) return cpErr('Informe onde chegou.', 1); if (!qm) return cpErr('Escolha quem recebeu.', 1);
        if (!s0.modo) return cpErr('Escolha se chegou tudo que falta ou se chegou parcial.', 1); if (!s0.conf) return cpErr('Faça a conferência do que veio antes de salvar.', 1);
        const arr = s0.modo === 'tudo' ? p.itens.map((x, k) => k) : Object.keys(s0.mk || {}).filter((k) => s0.mk[k]).map(Number), pb = s0.conf.ok ? {} : s0.conf.pb;
        const okK = arr.filter((k) => !pb[k] || pb[k].acao === 'aceitar'), pbK = arr.filter((k) => pb[k] && pb[k].acao !== 'aceitar'), aceK = arr.filter((k) => pb[k] && pb[k].acao === 'aceitar'), naoK = p.itens.map((x, k) => k).filter((k) => !arr.includes(k));
        const sidPrev = okK.length && okK.length < p.itens.length ? cpSubId(p) : '', L = (ks) => ks.map((k) => '   · ' + p.itens[k].item).join('\n');
        const msg = (okK.length === p.itens.length ? (okK.length === 1 ? 'O item que faltava chegou certo.' : 'Todos os ' + okK.length + ' itens chegaram certos.') + ' O pedido ' + p.id + ' vai para Concluído.'
          : (okK.length ? okK.length + (okK.length === 1 ? ' item chegou certo e vai' : ' itens chegaram certos e vão') + ' para o subcard ' + sidPrev + ', na etapa Concluído:\n' + L(okK) + '\n\n' : 'Nenhum item vai para Concluído agora.\n\n') +
            'Neste card (' + p.id + ') permanece' + (pbK.length + naoK.length === 1 ? '' : 'm') + ':\n' + (pbK.length ? L(pbK).replace(/^   · /gm, '   ⚠ ') + ' (com problema)\n' : '') + (naoK.length ? L(naoK) + (naoK.length ? '\n   (ainda não chegaram)' : '') : '')) +
          '\n\nRecebido em ' + dmy(d) + ' · ' + lo + ' · por ' + qm + '. Confirma?';
        cpConfirma('Confirmar recebimento', msg.replace(/\n{3,}/g, '\n\n'), 'OK, registrar', () => {
          act(p.id + ': recebimento salvo.', () => {
          arr.forEach((k) => { const it = p.itens[k], q = cpRecFalta(p, k), c = s0.qc && s0.qc[k] != null ? cpParseQ(s0.qc[k]) : q; it.chegou = r2((+it.chegou || 0) + c); });
          aceK.forEach((k) => { const it = p.itens[k]; it.prob = { tipo: pb[k].tipo, desc: String(pb[k].desc).trim(), data: d, em: agora(), por: S.user, acoes: [{ acao: 'aceitar', obs: String(pb[k].aobs || '').trim(), em: agora(), por: S.user }], resolvido: agora() }; });
          pbK.forEach((k) => { const it = p.itens[k]; it.prob = { tipo: pb[k].tipo, desc: String(pb[k].desc).trim(), data: d, em: agora(), por: S.user, acoes: [{ acao: pb[k].acao, obs: String(pb[k].aobs || '').trim(), em: agora(), por: S.user }] }; });
          const resumo = ' em ' + dmy(d) + ' · ' + lo + ' · recebido por ' + qm;
          const pbTxt = pbK.map((k) => p.itens[k].item + ' (' + cpProbNome(pb[k].tipo) + ': ' + String(pb[k].desc).trim() + ' → ' + cpAcaoNome(pb[k].acao) + (pb[k].aobs ? ', ' + String(pb[k].aobs).trim() : '') + ')').join('; ') + (aceK.length ? (pbK.length ? '; ' : '') + 'aceitos assim mesmo: ' + aceK.map((k) => p.itens[k].item + ' (' + cpProbNome(pb[k].tipo) + ': ' + String(pb[k].desc).trim() + ')').join('; ') : '');
          if (okK.length === p.itens.length) { okK.filter((k) => !aceK.includes(k)).forEach((k) => { delete p.itens[k].prob; }); cpRecConcluir(p, { d, lo, qm, cf: aceK.length ? 'div' : 'ok', ob: aceK.length ? pbTxt : '' }, s0.modo === 'tudo' ? 'Chegou tudo' : 'Chegou o que faltava'); }
          else { let sid = '';
            if (okK.length) { sid = cpSubId(p); const chegou = okK.map((k) => p.itens[k]); chegou.forEach((x) => { if (x.prob) { x.prob.resolvido = agora(); } });
              const q = JSON.parse(JSON.stringify(p)); Object.assign(q, { id: sid, paiId: p.id, itens: chegou, valor: null, ger: {}, recs: [], subs: [], log: (p.log || []).slice() });
              S.cp.pedidos.push(q); cpRecConcluir(q, { d, lo, qm, cf: 'ok', ob: '' }, 'Parte do ' + p.id + ' que chegou certa: ' + chegou.map((x) => x.item).join('; ')); p.subs = (p.subs || []).concat([sid]); }
            p.itens = p.itens.filter((x, k) => !okK.includes(k));
            cpLog(p, (s0.modo === 'tudo' ? 'Chegou tudo que faltava' : 'Chegou parcial') + resumo + (sid ? ' · ' + okK.length + (okK.length === 1 ? ' item certo foi' : ' itens certos foram') + ' para o subpedido ' + sid + ' (Concluído)' : '') + (pbK.length ? ' · ⚠ ' + pbK.length + (pbK.length === 1 ? ' item com problema: ' : ' itens com problema: ') + pbTxt : aceK.length ? ' · ' + pbTxt : '') + (naoK.length ? ' · ainda não chegaram ' + naoK.length + (naoK.length === 1 ? ' item' : ' itens') : '')); }
          view.cpSub = null; });
        }, 'y', 'Voltar', '?');
        return; }
      case 'probRes': { const p = ped(), k = +arg, it = p && p.itens[k]; if (!it || !it.prob) return;
        cpConfirma('Marcar como resolvido', 'O problema de ' + it.item + ' (' + cpProbNome(it.prob.tipo) + ') foi resolvido? Depois disso dá para registrar o recebimento desse item de novo.', 'Sim, foi resolvido', () => act(p.id + ': problema de ' + it.item + ' resolvido.', () => { it.prob.liberado = agora(); it.prob.libPor = S.user; cpLog(p, '✓ ' + it.item + ': problema resolvido (' + cpAcaoNome(((it.prob.acoes || []).slice(-1)[0] || {}).acao || '') + ') · item liberado para novo recebimento'); }), 'y', 'Voltar', '?');
        return; }
      case 'probAcao': { const p = ped(), k = +arg, it = p && p.itens[k]; if (!it || !it.prob) return; const ac = (document.getElementById('cpPbA' + k) || {}).value, ob = String((document.getElementById('cpPbO' + k) || {}).value || '').trim();
        if (!ac) return cpErr('Escolha o que vai ser feito com o item.'); 
        act(p.id + ': ação registrada para ' + it.item + '.', () => { it.prob.acoes = (it.prob.acoes || []).concat([{ acao: ac, obs: ob, em: agora(), por: S.user }]);
          cpLog(p, '⚠ ' + it.item + ': ' + cpAcaoNome(ac) + (ob ? ' · ' + ob : ''));
          if (ac === 'aceitar') { const sid = p.itens.length > 1 ? cpSubId(p) : ''; it.prob.resolvido = agora();
            if (!sid) cpRecConcluir(p, { d: it.prob.data || HOJE, lo: '', qm: S.user, cf: 'ok', ob: '' }, 'Item com problema aceito assim mesmo');
            else { const q = JSON.parse(JSON.stringify(p)); Object.assign(q, { id: sid, paiId: p.id, itens: [it], valor: null, ger: {}, recs: [], subs: [], log: (p.log || []).slice() }); S.cp.pedidos.push(q); cpRecConcluir(q, { d: it.prob.data || HOJE, lo: '', qm: S.user, cf: 'ok', ob: '' }, it.item + ' aceito assim mesmo (' + cpProbNome(it.prob.tipo) + ')'); p.subs = (p.subs || []).concat([sid]); p.itens = p.itens.filter((x) => x !== it); view.cpPed = p.id; }
          } });
        return; }
      case 'pedDel': { if (!cpxAdm()) return cpErr('Só o Administrador exclui pedidos.'); const p = S.cp.pedidos.find((x) => x.id === arg); if (!p) return;
        const subs = S.cp.pedidos.filter((x) => x.paiId === p.id), ct = (S.contas || []).filter((c) => c.cmpPed === p.id), ctAb = ct.filter((c) => !c.pago), ctPg = ct.filter((c) => c.pago);
        cpConfirma('Excluir ' + p.id, 'O pedido ' + p.id + (p.verup ? ' (VERUP ' + p.verup + ')' : '') + (subs.length ? ' e ' + (subs.length === 1 ? 'o subpedido ' : 'os subpedidos ') + subs.map((x) => x.id).join(', ') : '') + ' some de Compras e as faltas dele voltam para Solicitações de compras.' + (ctAb.length ? ' ' + (ctAb.length === 1 ? 'A conta em aberto' : 'As ' + ctAb.length + ' contas em aberto') + ' dele em Contas a pagar também ' + (ctAb.length === 1 ? 'é excluída' : 'são excluídas') + '.' : '') + (ctPg.length ? ' Conta já paga fica em Contas a pagar.' : ''), 'Sim, excluir', () => {
          act('Pedido ' + p.id + ' excluído.', () => { const ids = new Set([p.id].concat(subs.map((x) => x.id))); S.cp.pedidos = S.cp.pedidos.filter((x) => !ids.has(x.id)); if (ctAb.length) { const cs = new Set(ctAb.map((c) => c.id)); S.contas = S.contas.filter((c) => !cs.has(c.id)); } view.modal = null; view.cpPed = null; view.cpSub = null; }); }, 'del', 'Voltar', '!');
        return; }
      case 'supDel': { if (!cpxAdm()) return cpErr('Só o Administrador exclui solicitações.'); const key = arg, os = key.split('|')[0], fs = S.cp.faltas.filter((f) => f.os === os && (f.sup || f.sec === 'SUP')), fids = new Set(fs.map((f) => f.id));
        const ps = S.cp.pedidos.filter((p) => p.etapa !== 'cancelado' && (p.itens || []).some((i) => fids.has(i.fid)));
        if (ps.length) return cpErr('Essa solicitação tem pedido (' + ps.map((p) => p.id).join(', ') + '). Exclua o pedido antes.');
        cpConfirma('Excluir ' + cpOsL(os), 'A solicitação ' + os + ' e ' + (fs.length === 1 ? 'o item dela saem' : 'os ' + fs.length + ' itens dela saem') + ' de Solicitações de compras.', 'Sim, excluir', () => {
          act('Solicitação ' + os + ' excluída.', () => { S.cp.faltas = S.cp.faltas.filter((f) => !fids.has(f.id)); delete S.cp.caixas[key]; delete S.cp.cob[key]; if (S.cp.prev[os] && S.cp.prev[os].urg) delete S.cp.prev[os]; view.modal = null; view.cpCx = null; }); }, 'del', 'Voltar', '!');
        return; }
      case 'pedObs': { const p = ped(), o = (document.getElementById('cpPedObs').value || '').trim(); if (!o) return cpErr('Escreva a observação antes de salvar.'); act('Observação no ' + p.id + '.', () => cpLog(p, 'Obs: ' + o)); return; }
      case 'gerAcionar': { const p = ped(), pr = cpPrio(arg), its = p.itens.filter((i) => i.os === arg);
        cpEmail({ grupo: 'ger', sobre: 'Acionar gerência · OS ' + arg, titulo: 'Avisar a gerência', assunto: 'OS ' + arg + ' · prioridade ' + CP_PRION[pr.niv] + ' esperando material (' + p.id + ')', ref: { tipo: 'ped', id: p.id, os: arg },
          corpo: 'A OS ' + arg + ' (' + its[0].cli + ' · ' + (its[0].peca || '') + ') está com prioridade ' + CP_PRION[pr.niv] + (pr.pf ? (pr.src === 'fat' ? ', faturamento previsto para ' : ', lead time até ') + dmy(pr.pf) : '') + '.\n\nO material está no pedido ' + p.id + (p.verup ? ' (pedido VERUP ' + p.verup + ')' : '') + ', solicitado ao ' + (p.solA === 'CLIENTE' ? 'cliente' + (p.para ? ' ' + p.para : '') : 'fornecedor') + ', com entrega prevista para ' + dmy(p.prev) + (p.local ? ' em ' + p.local : '') + ':\n' + its.map((i) => '· ' + i.item + (i.cor ? ' ' + i.cor : '') + ': ' + cpN(i.qtd) + ' ' + i.un).join('\n') + '\n\nResponsável em Compras: ' + p.resp + '.' });
        return; }
      case 'emailOk': { const s = view.cpSub, para = S.cp.emails[s.grupo] || [], ass = document.getElementById('cpsAss').value, ob = document.getElementById('cpsObs').value.trim(), corpo = document.getElementById('cpsCorpo').value + (ob ? '\n\nObservação: ' + ob : '');
        { const a = document.createElement('a'); a.href = 'mailto:' + para.map(encodeURIComponent).join(',') + '?subject=' + encodeURIComponent(ass) + '&body=' + encodeURIComponent(corpo); a.click(); }
        act((s.ref.tipo === 'ped' ? 'Gerência acionada para a OS ' + s.ref.os + ' (' + s.ref.id + ')' : 'Financeiro acionado para a NF da ' + s.ref.num) + '.', () => {
          S.cp.fila.unshift({ em: agora(), por: S.user, tipo: s.grupo, para: para.join(', '), assunto: ass, corpo, ref: s.ref.id });
          if (s.ref.tipo === 'ped') { const p = S.cp.pedidos.find((x) => x.id === s.ref.id); p.ger = p.ger || {}; p.ger[s.ref.os] = agora(); cpLog(p, 'Gerência acionada (OS ' + s.ref.os + ') · e-mail para ' + (para.join(', ') || 'ninguém cadastrado')); }
          if (s.ref.tipo === 'dv') { const d = S.cp.dev.find((x) => x.id === s.ref.id), dr = view.cpd; if (dr && dr.id === d.id && cpDvEdit(d)) { d.os = dr.os; d.resp = dr.resp; d.itens = dr.itens; } d.etapa = 'aguardando_nf'; d.etapaDesde = agora(); cpLog(d, 'Financeiro acionado para emitir a NF de devolução · e-mail para ' + (para.join(', ') || 'ninguém cadastrado')); view.cpd = JSON.parse(JSON.stringify(d)); }
          view.cpSub = null;
        });
        return; }
      // suprimentos
      case 'rcItAdd': cpRcLer(); view.cpr.itens.push({ id: 'i' + Date.now(), descricao: '', qtd: '', un: 'UN' }); render(); { const n = view.cpr.itens[view.cpr.itens.length - 1]; const x = document.getElementById('cpri_d_' + n.id); if (x) x.focus(); } return;
      case 'rcItRm': cpRcLer(); view.cpr.itens = view.cpr.itens.filter((i) => i.id !== arg); render(); return;
      case 'cotAdd': cpRcLer(); view.cpr.cotNova = { fornecedor: '', valor: '', prazo: '', pagamento: '' }; render(); { const x = document.getElementById('cprc_fornecedor'); if (x) x.focus(); } return;
      case 'cotRm': cpRcLer(); view.cpr.cotacoes = view.cpr.cotacoes.filter((c) => c.id !== arg || c.reprovada); if (view.cpr.vencedora === arg) view.cpr.vencedora = ''; render(); return;
      case 'cotOk': { cpRcLer(); const c = view.cpr.cotNova, v = parseVal(c.valor);
        if (!String(c.fornecedor).trim()) return cpErr('Escolha o fornecedor da cotação.'); if (!(v > 0)) return cpErr('Informe o valor total da cotação.');
        { const dup = view.cpr.cotacoes.find((x) => cpNorm(x.fornecedor).trim() === cpNorm(c.fornecedor).trim() && +x.valor === v); if (dup) return cpErr(dup.reprovada ? 'Essa cotação (mesmo fornecedor e valor) já foi reprovada.' : 'Essa cotação já está na lista (mesmo fornecedor e valor).'); }
        view.cpr.cotacoes.push({ id: 'q' + Date.now(), fornecedor: String(c.fornecedor).trim(), valor: v, prazo: String(c.prazo || '').replace(/\D/g, ''), pagamento: c.pagamento || '' });
        if (!S.cp.forn.some((f) => cpNorm(f.nome) === cpNorm(c.fornecedor))) { S.cp.forn.push({ id: 'cf' + Date.now(), nome: String(c.fornecedor).trim(), endereco: '', telefone: '', contato: '' }); save(); }
        view.cpr.cotNova = null; render(); return; }
      case 'rcSalvar': cpRcGravar(null, null); return;
      case 'rcEnviar': cpRcEnviar(false); return;
      case 'rcApr': cpRcLer(); if (cpWaTrava(cpWaInfo(view.cpr, 'rc'))) return toast('Falta o “aprovado” do diretor pelo WhatsApp.', false); view.cpSub = { t: 'apr', id: view.cpr.id }; render(); return;
      case 'aprOk': { const r = view.cpr, s = (id) => document.getElementById(id), quem = s('cpsQuem').value, d = s('cpsData').value, forn = String(s('cpsForn').value || '').trim(), val = parseVal(s('cpsValor').value), prev = s('cpsPrev').value, fl = s('cpsAnexo').files && s('cpsAnexo').files[0];
        if (!d) return cpErr('Informe a data da aprovação.', 1); if (d > HOJE) return cpErr('A data da aprovação não pode ser no futuro.', 1); if (!forn) return cpErr('Sem cotação, o fornecedor é obrigatório.', 1);
        cpRcGravar((x) => { x.etapa = 'pedido'; x.pc = cpNum('pc', 'PC'); x.fornecedor = forn; x.valor = isNaN(val) ? null : val; x.previsao = prev; x.aprovacao = { quem, data: d, anexo: fl ? fl.name : '', em: agora() };
          if (!S.cp.forn.some((f) => cpNorm(f.nome) === cpNorm(forn))) S.cp.forn.push({ id: 'cf' + Date.now(), nome: forn, endereco: '', telefone: '', contato: '' });
          cpLog(x, 'Aprovada por ' + quem + ' em ' + dmy(d) + ' · pedido emitido para ' + forn + (x.valor ? ' · ' + money(x.valor) : '') + (fl ? ' · anexo ' + fl.name : '')); }, r.numero + ' aprovada: pedido de compra emitido para ' + forn + '.'); return; }
      case 'rcRep': cpRcLer(); view.cpSub = { t: 'rep', id: view.cpr.id }; render(); return;
      case 'repOk': { const mo = document.getElementById('cpsObs').value.trim(); if (!mo) return cpErr('Escreva o motivo da reprovação.', 1);
        cpRcGravar((x) => { const v = x.cotacoes.find((c) => c.id === x.vencedora); if (v) v.reprovada = mo; x.vencedora = ''; x.fornecedor = ''; x.valor = null; x.reprDec = 1; x.reprov = { quem: S.user, em: agora() }; x.motivoReprova = mo; cpLog(x, 'Reprovada: ' + mo + (v ? ' · cotação de ' + v.fornecedor + ' · ' + money(+v.valor) : '')); }, view.cpr.numero + ' reprovada.'); return; }
      case 'rcRec': cpRcLer(); view.cpSub = { t: 'srec', id: view.cpr.id }; render(); return;
      case 'srecOk': { const d = document.getElementById('cpsData').value, nf = document.getElementById('cpsNf').value.trim(), ob = document.getElementById('cpsObs').value.trim(), its = {};
        document.querySelectorAll('[data-cpsri]').forEach((i) => { const v = cpParseQ(i.value); if (v > 0) its[i.dataset.cpsri] = v; });
        if (!d) return cpErr('Informe a data do recebimento.', 1); if (d > HOJE) return cpErr('A data do recebimento não pode ser no futuro.', 1); if (!Object.keys(its).length) return cpErr('Informe ao menos uma quantidade recebida.', 1);
        cpRcGravar((x) => { x.recebimentos.push({ data: d, nf, itens: its, em: agora(), por: S.user });
          const tudo = x.itens.every((it) => x.recebimentos.reduce((a, r) => a + (+r.itens[it.id] || 0), 0) >= it.qtd);
          cpLog(x, (tudo ? 'Recebido' : 'Recebido parcial') + ' em ' + dmy(d) + (nf ? ' · NF ' + nf : '')); if (ob) cpLog(x, 'Obs: ' + ob);
          if (tudo) x.etapa = 'recebido'; }, view.cpr.numero + ': recebimento registrado.'); return; }
      case 'rcCanc': cpRcLer(); view.cprDel = true; render(); return;
      case 'rcCancNo': cpRcLer(); view.cprDel = false; render(); return;
      case 'rcCancOk': cpRcGravar((x) => { x.etapa = 'cancelado'; cpLog(x, 'Cancelada'); }, view.cpr.numero + ' cancelada.'); return;
      // devoluções
      case 'dvItAdd': cpDvLer(); view.cpd.itens.push({ id: 'd' + Date.now(), tipo: 'Aviamento', descricao: '', qtd: '', un: 'UN' }); render(); return;
      case 'dvItRm': cpDvLer(); view.cpd.itens = view.cpd.itens.filter((i) => i.id !== arg); render(); return;
      case 'dvSalvar': cpDvGravar(null, null); return;
      case 'dvFin': { cpDvLer(); const d = view.cpd; if (cpDvEdit(d) && !d.resp) return cpErr('Escolha o responsável em Compras.');
        if (d.itens.some((i) => !String(i.descricao || '').trim() || !(cpParseQ(i.qtd) > 0))) return cpErr('Informe descrição e quantidade de todos os itens.');
        d.itens.forEach((i) => { i.qtd = cpParseQ(i.qtd); i.descricao = String(i.descricao).trim(); });
        cpEmail({ grupo: 'fin', sobre: 'Acionar Financeiro · ' + d.numero, titulo: 'Pedir a NF de devolução', assunto: 'NF de devolução para a Veste · ' + d.numero + (d.os ? ' · OS ' + d.os : ''), ref: { tipo: 'dv', id: d.id, num: d.numero },
          corpo: 'Precisamos da NF de devolução para a Veste da ' + d.numero + (d.os ? ' (OS ' + d.os + ')' : '') + ':\n' + d.itens.map((i, k) => (k + 1) + '. ' + i.tipo + ' · ' + i.descricao + ': ' + cpN(i.qtd) + ' ' + i.un).join('\n') + '\n\nResponsável em Compras: ' + d.resp + '.' });
        return; }
      case 'dvNf': cpDvLer(); view.cpSub = { t: 'nf', num: view.cpd.numero }; render(); return;
      case 'nfOk': { const n = document.getElementById('cpsNf').value.trim(), d = document.getElementById('cpsData').value; if (!n) return cpErr('Informe o número da NF.', 1); if (d && d > HOJE) return cpErr('A data de emissão não pode ser no futuro.', 1);
        cpDvGravar((x) => { x.nf = { numero: n, data: d }; x.etapa = 'nf'; cpLog(x, 'NF ' + n + ' emitida' + (d ? ' em ' + dmy(d) : '') + ' · pronta para devolver'); }, view.cpd.numero + ': NF ' + n + ' registrada.', false); return; }
      case 'dvOk': cpDvLer(); view.cpSub = { t: 'devok', num: view.cpd.numero }; render(); return;
      case 'devokOk': { const d = document.getElementById('cpsData').value, ob = document.getElementById('cpsObs').value.trim(); if (!d) return cpErr('Informe a data da devolução.', 1); if (d > HOJE) return cpErr('A data não pode ser no futuro.', 1);
        cpDvGravar((x) => { x.etapa = 'devolvida'; x.devolvidaEm = d; cpLog(x, 'Devolvida à Veste em ' + dmy(d)); if (ob) cpLog(x, 'Obs: ' + ob); }, view.cpd.numero + ' devolvida à Veste.'); return; }
      case 'dvCanc': cpDvLer(); view.cpdDel = true; render(); return;
      case 'dvCancNo': cpDvLer(); view.cpdDel = false; render(); return;
      case 'dvCancOk': cpDvGravar((x) => { x.etapa = 'cancelado'; cpLog(x, 'Cancelada'); }, view.cpd.numero + ' cancelada.'); return;
      // configurações
      case 'cfg': view.cp.cfg = arg; render(); return;
      case 'planXls': cpPlanXls(); return;
      case 'formCopiar': cpCopiarTxt(cpFormLink(), 'Link do formulário copiado.'); return;
      case 'cfgAdd': { const v = document.getElementById('cpcfV').value.trim(); if (!v) return toast('Escreva antes de adicionar.', false);
        if (arg !== 'resps' && arg !== 'setores' && !cpEmailOk(v)) return toast('E-mail inválido: ' + v, false);
        const lista = arg === 'resps' ? S.cp.resps : arg === 'setores' ? S.cp.setores : (S.cp.emails[arg] = S.cp.emails[arg] || []);
        if (lista.some((x) => x.toLowerCase() === v.toLowerCase())) return toast(v + ' já está na lista.', false);
        act(v + ' adicionado em ' + CP_CFG.find((x) => x[0] === arg)[1] + '.', () => lista.push(arg === 'resps' || arg === 'setores' ? v : v.toLowerCase())); setTimeout(() => { const n = document.getElementById('cpcfV'); if (n) n.focus(); }, 0); return; }
      case 'cfgDel': { const [k, i] = arg.split(':');
        if (k === 'forn') { const f = S.cp.forn.find((x) => x.id === i); act(f.nome + ' removido dos fornecedores de Compras.', () => { S.cp.forn = S.cp.forn.filter((x) => x.id !== i); }); return; }
        const lista = k === 'resps' ? S.cp.resps : k === 'setores' ? S.cp.setores : S.cp.emails[k]; const v = lista[+i]; act(v + ' removido de ' + CP_CFG.find((x) => x[0] === k)[1] + '.', () => lista.splice(+i, 1)); return; }
      case 'cfgFornAdd': { const g = (id) => document.getElementById(id).value.trim(), n = g('cpcfN'); if (!n) return toast('Escreva o nome do fornecedor.', false);
        if (S.cp.forn.some((f) => cpNorm(f.nome) === cpNorm(n))) return toast(n + ' já está cadastrado.', false);
        act(n + ' cadastrado nos fornecedores de Compras.', () => S.cp.forn.push({ id: 'cf' + Date.now(), nome: n.toUpperCase(), endereco: g('cpcfE'), telefone: g('cpcfT'), contato: g('cpcfC') })); return; }
      case 'fornEd': view.cpForn = arg; view.cpFornDel = false; view.modal = 'cp:forn'; render(); return;
      case 'fornSalvar': { const f = S.cp.forn.find((x) => x.id === view.cpForn), g = (id) => document.getElementById(id).value.trim(); if (!g('cpfeN')) return cpErr('O nome não pode ficar vazio.');
        act(f.nome + ' atualizado.', () => { f.nome = g('cpfeN'); f.endereco = g('cpfeE'); f.telefone = g('cpfeT'); f.contato = g('cpfeC'); view.modal = null; }); return; }
      case 'fornDel': view.cpFornDel = true; render(); return;
      case 'fornDelNo': view.cpFornDel = false; render(); return;
      case 'fornDelOk': { const f = S.cp.forn.find((x) => x.id === view.cpForn); act(f.nome + ' excluído dos fornecedores de Compras.', () => { S.cp.forn = S.cp.forn.filter((x) => x.id !== f.id); view.modal = null; }); return; }
    }
  }, true);
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('article.cpcard[data-cp]')) { e.preventDefault(); e.target.click(); }
    if (e.key === 'Escape' && view.cpSub) { e.stopImmediatePropagation(); view.cpSub = null; render(); }
  }, true);
  // arrastar cabeçalho da planilha para reordenar colunas
  let cpDragCol = null;
  document.addEventListener('dragstart', (e) => { const th = e.target.closest && e.target.closest('th[data-pfcol]'); if (!th) return; cpDragCol = th.dataset.pfcol; th.classList.add('pfdragging'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', cpDragCol); } catch (x) {} });
  document.addEventListener('dragover', (e) => { const th = e.target.closest && e.target.closest('th[data-pfcol]'); if (!th || !cpDragCol || th.dataset.pfcol.split(':')[0] !== cpDragCol.split(':')[0]) return; e.preventDefault(); document.querySelectorAll('th.pfover').forEach((x) => x !== th && x.classList.remove('pfover')); th.classList.add('pfover'); });
  document.addEventListener('dragend', () => { cpDragCol = null; document.querySelectorAll('th.pfover,th.pfdragging').forEach((x) => x.classList.remove('pfover', 'pfdragging')); });
  document.addEventListener('drop', (e) => { const th = e.target.closest && e.target.closest('th[data-pfcol]'); if (!th || !cpDragCol) return; e.preventDefault();
    const [tela, de] = cpDragCol.split(':'), [tela2, para] = th.dataset.pfcol.split(':'); cpDragCol = null; if (tela !== tela2 || de === para) { render(); return; }
    const todos = [...th.parentNode.querySelectorAll('th[data-pfcol]')].map((x) => x.dataset.pfcol.split(':')[1]), dir = todos.indexOf(de) < todos.indexOf(para);
    const atual = todos.filter((k) => k !== de); atual.splice(atual.indexOf(para) + (dir ? 1 : 0), 0, de); cpColOrd[tela] = atual; cpColSave(); render(); });
  document.addEventListener('input', (e) => {
    const t = e.target; if (!view.cp) return;
    if (t.id === 'cpQ') { view.cp[view.tela.slice(2)].q = t.value; render(); return; }
    if (t.dataset && t.dataset.cppf) { const [tela, c] = t.dataset.cppf.split(':'); view.cp.pf[tela][c] = t.value; cpRerender(t.id); const n = document.getElementById(t.id); if (n && n.dataset.cbx) cbxOpen(n, false); return; }
    if (t.dataset && t.dataset.cprq != null && view.cpSub && view.cpSub.t === 'recParc') { const s0 = view.cpSub, p = S.cp.pedidos.find((x) => x.id === s0.id); (s0.qc = s0.qc || {})[t.dataset.cprq] = t.value; if (p) t.classList.toggle('dif', cpParseQ(t.value) !== cpRecFalta(p, +t.dataset.cprq)); return; }
    if (t.id === 'cpgQ') { view.cpg.q = t.value; cpRerender('cpgQ'); return; }
    if (t.id === 'cpgQi') { view.cpg.qIt = t.value; cpRerender('cpgQi'); return; }
    if (t.id === 'cpgForn') { const a = cpG2Cab(); view.cpg.forn = t.value; if (a !== cpG2Cab()) cpRerender('cpgForn'); else t.classList.toggle('cpreq', !t.value.trim()); return; }
    if (t.id === 'cpgCham') { const a = cpG2Cab(); view.cpg.chamado = t.value; if (a !== cpG2Cab()) cpRerender('cpgCham'); else t.classList.toggle('cpreq', !t.value.trim()); return; }
    if (t.dataset && t.dataset.cpgpv != null && view.cpg) { const a = cpG2Cab(); (view.cpg.parcVal = view.cpg.parcVal || [])[+t.dataset.cpgpv] = t.value; if (a !== cpG2Cab()) { cpRerender(t.id); return; } t.classList.toggle('cpreq', !(parseVal(t.value) > 0)); const st = document.getElementById('cpgParcSt'); if (st) st.innerHTML = cpG2ParcStatus(); return; }
    if (t.id === 'cpgParc') { const n0 = +view.cpg.parc || 0; view.cpg.parc = t.value.replace(/\D/g, '').slice(0, 2); if ((+view.cpg.parc || 0) !== n0) cpRerender('cpgParc'); return; }
    if (t.id === 'cpgValor') { const a = cpG2Cab(); view.cpg.valor = t.value; if (a !== cpG2Cab()) cpRerender('cpgValor'); else t.classList.toggle('cpreq', !(parseVal(t.value) > 0)); return; }
    if (t.id === 'cpgVerup') { const a = cpG2Cab(); view.cpg.verup = t.value; if (a !== cpG2Cab()) cpRerender('cpgVerup'); else t.classList.toggle('cpreq', !t.value.trim()); return; }
    if (t.dataset && t.dataset.cpgq) { view.cpg.qtd[t.dataset.cpgq] = t.value; cpG2Atualiza(); return; }
  });
  document.addEventListener('change', (e) => {
    const t = e.target; if (!view.cp) return;
    if (t.dataset && t.dataset.cppf) { const [tela, c] = t.dataset.cppf.split(':'); if ((view.cp.pf[tela][c] || '') !== t.value) { view.cp.pf[tela][c] = t.value; cpRerender(t.id); } return; }
    const F = view.cp.f;
    if (t.id === 'cpfSt') { F.st = t.value; render(); return; }
    if (t.id === 'cpfCli') { F.cli = t.value; render(); return; }
    if (t.dataset && t.dataset.cpgtipo) { const k = t.dataset.cpgtipo, g = view.cpg; g.fTipos = t.checked ? g.fTipos.concat(k) : g.fTipos.filter((x) => x !== k); render(); return; }
    if (t.id === 'cpsPagSel') { const i = document.getElementById('cpsPag'); if (i) { i.hidden = t.value !== 'outro'; if (!i.hidden) i.focus(); } return; }
   if (t.id === 'cpPedCotArq' && view.cpxEd) { const ve = document.getElementById('cpPedValor'); if (ve) view.cpxEd.valDraft = ve.value; view.cpxEd.cotArq = [...(t.files || [])].map((x) => ({ nome: x.name, tam: x.size })); render(); return; }
   if (t.dataset && t.dataset.cprpb && view.cpSub && view.cpSub.cfTmp) { const k = t.dataset.cprpb, c = view.cpSub.cfTmp; if (t.checked) c.pb[k] = c.pb[k] || { tipo: '', desc: '' }; else delete c.pb[k]; render(); return; }
   if (t.dataset && t.dataset.cprpt && view.cpSub && view.cpSub.cfTmp) { const c = view.cpSub.cfTmp.pb[t.dataset.cprpt]; if (c) c.tipo = t.value; return; }
   if (t.dataset && t.dataset.cprpa && view.cpSub && view.cpSub.cfTmp) { const c = view.cpSub.cfTmp.pb[t.dataset.cprpa]; if (c) c.acao = t.value; return; }
   if (t.dataset && t.dataset.cprpo && view.cpSub && view.cpSub.cfTmp) { const c = view.cpSub.cfTmp.pb[t.dataset.cprpo]; if (c) c.aobs = t.value; return; }
   if (t.dataset && t.dataset.cprpd && view.cpSub && view.cpSub.cfTmp) { const c = view.cpSub.cfTmp.pb[t.dataset.cprpd]; if (c) c.desc = t.value; return; }
   if (t.dataset && t.dataset.cprtudo && view.cpSub && view.cpSub.t === 'recParc') { const p = S.cp.pedidos.find((x) => x.id === view.cpSub.id); if (p) p.itens.forEach((x, k) => { view.cpSub.mk[k] = t.checked; }); render(); return; }
   if (t.dataset && t.dataset.cprpos && view.cpSub && view.cpSub.t === 'recParc') { const p = S.cp.pedidos.find((x) => x.id === view.cpSub.id); if (p) p.itens.forEach((x, k) => { if (String(x.os) === t.dataset.cprpos) view.cpSub.mk[k] = t.checked; }); render(); return; }
   if (t.dataset && t.dataset.cprp && view.cpSub && view.cpSub.t === 'recParc') { view.cpSub.mk[t.dataset.cprp] = t.checked; render(); return; }
   if (t.dataset && t.dataset.cprp && view.cpSub && view.cpSub.t === 'recParc') { view.cpSub.mk[t.dataset.cprp] = t.checked; const lb = t.closest('.cprpi'); if (lb) lb.classList.toggle('on', t.checked); const n = Object.values(view.cpSub.mk).filter(Boolean).length, e = document.getElementById('cprpN'), p = S.cp.pedidos.find((x) => x.id === view.cpSub.id); if (e && p) e.textContent = n + ' de ' + p.itens.length + ' marcados'; return; }
   if (t.dataset && t.dataset.cpdem) { const k = t.dataset.cpdem, D = F.dem || []; F.dem = t.checked ? D.concat(k) : D.filter((x) => x !== k); render(); return; }
   if (t.dataset && t.dataset.cptipo) { const k = t.dataset.cptipo; F.tipos = t.checked ? F.tipos.concat(k) : F.tipos.filter((x) => x !== k); render(); return; }
    if (t.dataset && t.dataset.cpsel) { const id = t.dataset.cpsel; view.cp.sel = t.checked ? view.cp.sel.concat(id) : view.cp.sel.filter((x) => x !== id); cpTopo(); const all = document.querySelector('[data-cpall]'); if (all) all.checked = [...document.querySelectorAll('[data-cpsel]')].every((x) => x.checked); return; }
    if (t.dataset && t.dataset.cpall) { const ids = view.cp.visSel || [...document.querySelectorAll('[data-cpsel]')].map((x) => x.dataset.cpsel), s = new Set(view.cp.sel); ids.forEach((i) => t.checked ? s.add(i) : s.delete(i)); view.cp.sel = [...s]; render(); return; }
    if (t.dataset && t.dataset.cpcanc) { view.cp[t.dataset.cpcanc].canc = t.checked; render(); return; }
    if (t.id === 'cpUrg') { const os = S.cp.caixas && view.cpCx ? view.cpCx.split('|')[0] : ''; if (!os) return; act('Prioridade da OS ' + os + ': ' + (t.value ? CP_PRION[t.value] : 'automática') + '.', () => { S.cp.prev[os] = Object.assign({}, S.cp.prev[os] || {}, { urg: t.value }); }); return; }
    if (t.dataset && t.dataset.cpadm) { const u = t.dataset.cpadm; act(u + (t.checked ? ' agora aprova compras.' : ' não aprova mais compras.'), () => { S.cp.adms = t.checked ? S.cp.adms.concat(u) : S.cp.adms.filter((x) => x !== u); }); return; }
    if (t.dataset && t.dataset.cpvenc) { cpRcLer(); view.cpr.vencedora = t.dataset.cpvenc; render(); return; }
    // gerar pedido
    if (view.cpg) {
      const g = view.cpg;
      if (t.id === 'cpgSit') { g.fSit = t.value; render(); return; }
      if (t.id === 'cpgCli') { g.fCli = t.value; render(); return; }
      if (t.id === 'cpgOs') { g.fOs = t.value; render(); return; }
      if (t.dataset.cpg1f) { const [k, v] = t.dataset.cpg1f.split('|'), A = g[k] || []; g[k] = t.checked ? A.concat(v) : A.filter((x) => x !== v); render(); return; }
      if (t.dataset.cpgit) { const s = new Set(g.sel); t.checked ? s.add(t.dataset.cpgit) : s.delete(t.dataset.cpgit); g.sel = [...s]; render(); return; }
      if (t.dataset.cpgcx) { const c = cpG1Lista().find((x) => x.key === t.dataset.cpgcx), s = new Set(g.sel); if (c) c.abertos.forEach((f) => t.checked ? s.add(f.id) : s.delete(f.id)); g.sel = [...s]; render(); return; }
      if (t.id === 'cpMailOk') { const bt = document.getElementById('cpMailSalvar'); if (bt) bt.disabled = !t.checked; return; }
      if (t.id === 'cpgSolA') { g.solA = t.value; g.para = ''; render(); return; }
      if (t.id === 'cpgForn') { const a = cpG2Cab(); g.forn = t.value.trim(); if (a !== cpG2Cab()) render(); else t.classList.toggle('cpreq', !g.forn); return; }
      if (t.id === 'cpgVerup') { g.verup = t.value.trim(); return; }
      if (t.id === 'cpgCham') { g.chamado = t.value.trim(); return; }
      if (t.id === 'cpgValor') { g.valor = t.value.trim(); return; }
      if (t.id === 'cpgPag') { g.pag = t.value; render(); if (t.value === 'outro') { const x = document.getElementById('cpgPagOut'); if (x) x.focus(); } return; }
      if (t.id === 'cpgPagOut') { g.pagOut = t.value.trim(); t.classList.toggle('cpreq', !g.pagOut); return; }
      if (t.id === 'cpgCotArq') { g.cotArq = [...(t.files || [])].map((x) => ({ nome: x.name, tam: x.size })); render(); return; }
      if (t.id === 'cpgParc') { g.parc = t.value.replace(/\D/g, ''); t.classList.toggle('cpreq', !(+g.parc > 1)); return; }
      if (t.id === 'cpgDtPag') { g.dtPag = t.value; return; }
      if (t.dataset && t.dataset.cpgpd != null) { const a = cpG2Cab(); (g.parcDt = g.parcDt || [])[+t.dataset.cpgpd] = t.value; if (a !== cpG2Cab()) render(); else t.classList.toggle('cpreq', !t.value); return; }
      if (t.id === 'cpgLocal') { g.local = t.value; render(); return; }
      if (t.id === 'cpgPrev') { if (t.value && t.value < HOJE) { toast('A previsão não pode ser no passado.', false); return; } g.prev = t.value; g.sel.forEach((id) => { g.prevIt[id] = t.value; }); render(); return; }
      if (t.id === 'cpgResp') { g.resp = t.value; render(); return; }
      if (t.dataset.cpgp) { g.prevIt[t.dataset.cpgp] = t.value; return; }
    }
  });

  // planilha em uma linha por registro: o texto cortado aparece inteiro ao parar o mouse na célula
  document.addEventListener('mouseover', (e) => { const td = e.target.closest && e.target.closest('.cpgrid tbody td'); if (!td || td.title) return; if (td.scrollWidth > td.clientWidth + 1) td.title = td.innerText.replace(/\s+/g, ' ').trim(); });
  // link direto (15/12/2026): pedido (PED-…) ou solicitação de suprimentos (pelo número ou id)
  function cpAbrirItem(tipo, ref){
    ensureCp(); const r = String(ref);
    if (tipo === 'pedido') { const p = S.cp.pedidos.find((x) => String(x.id) === r); if (!p) return false; view.cpPed = p.id; view.modal = 'cp:ped'; view.cpSub = null; render(); return true; }
    if (tipo === 'solicitacao') { const rc = S.cp.sup.find((x) => String(x.numero) === r || String(x.id) === r); if (!rc) return false; cpRcAbrir(rc.id); return true; }
    return false;
  }
  function cpItemAtual(){
    if (view.modal === 'cp:ped' && view.cpPed) return ['pedido', view.cpPed];
    if (view.modal === 'cp:rc' && view.cpr && view.cpr.id) return ['solicitacao', view.cpr.numero || view.cpr.id];
    return null;
  }
  return {
    abrirItem: cpAbrirItem, itemAtual: cpItemAtual,
    telas: CMP_TELAS, msfDef, cfg: () => cfgCompras(),
    ehModal: (m) => /^cp:/.test(m || ''),
    modal: () => cpModalHTML() + cpFornNovoHTML(),
    render(){ const s = ctx.getS(); if (!s.cmp) { document.getElementById('app').innerHTML = '<div class="today"><h1>Compras</h1></div><p>Sem acesso a Compras.</p>'; return; }
      if (!CMP_TELAS.includes(view.tela)) view.tela = 'cpf'; renderCp(); },
    badge(){ try { if (ctx.getS().cmp) { ensureCp(); cpBadges(); } } catch (e) {} },
    antesDeSalvar: () => cpParaAbas(),
    depois(){ try { cpPgFit(); } catch (e) {} }
  };
}

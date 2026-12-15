// Diretoria › Showroom (antigo HUB de Peças): o catálogo das peças já produzidas.
// Os dados vêm do servidor (ação showroom.carregar: aba Showroom da planilha, gravada pelo n8n a partir do Ploomes).
// Sem senha própria: o servidor só entrega o catálogo a quem tem o módulo Diretoria.
// Visual e peças de tela do sistema: filtros "Rótulo: valor" com a lista de busca da Diretoria (msfDef), cards de
// indicadores, painel, e a ficha da peça no modal do sistema (view.modal = 'show:peca').
// A lógica de filtro, "Tem na peça" e peças parecidas é a do site hub-pecas-catalogo, em ./hub/.
import './hub/config.js';
import './hub/filtros.js';
import './hub/tela.js';

export const SHOW_TELAS = ['dirh'];
export const SHOW_TITULO = { dirh: 'Showroom' };
export const SHOW_MODAL = 'show:peca';

const CHAVE_FOTO = 'hubPecasSoFoto';
function ls(k, v) {
  try {
    if (v === undefined) return localStorage.getItem(k);
    if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
  } catch (e) { /* aba privada: vale só para esta visita */ }
  return null;
}
ls('hubPecasSenha', null);   // senha do catálogo antigo: não é mais usada

// Filtros de lista, na ordem dos botões. Composição, tipo de tecido, marca do zíper, tipo de demanda, modelista e
// "será produzido por" saíram (pedido do Lucca, 15/12), junto com o botão "Mais filtros".
const FILTROS = [
  { k: 'cliente', lab: 'Cliente', tipo: 'texto' },
  { k: 'produto', lab: 'Produto', tipo: 'texto' },
  { k: 'colecao', lab: 'Coleção', tipo: 'texto' },
  { k: 'detalhes', lab: 'Tem na peça', tipo: 'detalhes' },
  { k: 'valor', lab: 'Valor por peça', tipo: 'valor' },
  { k: 'tecidos', lab: 'Tecido', tipo: 'lista' },
];
// Faixas de valor por peça (o filtro da lista é de escolha, não de digitar).
export const FAIXAS = [
  ['ate100', 'Até R$ 100', (v) => v < 100], ['100a200', 'R$ 100 a 200', (v) => v >= 100 && v < 200],
  ['200a300', 'R$ 200 a 300', (v) => v >= 200 && v < 300], ['300a500', 'R$ 300 a 500', (v) => v >= 300 && v < 500],
  ['500mais', 'R$ 500 ou mais', (v) => v >= 500], ['sem', 'Sem valor', null],
];
const ORDENS = [['nova', 'Mais novas'], ['maior', 'Maior valor'], ['menor', 'Menor valor'], ['az', 'A a Z']];

const SVG_CABIDE = '<svg viewBox="0 0 48 32" aria-hidden="true"><path d="M24 10.5V9c1.8-1 3-1.9 3-3.6a3 3 0 1 0-6 0M24 10.5 3.5 26.5h41z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>';
const SVG_X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const SVG_SAIR = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';

export function criarShowroom(ctx) {
  const { view, esc, api } = ctx;
  const reRender = () => (ctx.render ? ctx.render() : desenhar());
  let raiz = null;   // o que esta tela desenhou (os cliques da página só valem dentro dele)
  const H = { cat: null, erro: '', carregando: false, termo: '', sel: {}, qtd: {}, foto: ls(CHAVE_FOTO) === '0' ? 'todas' : 'so', ordem: 'nova', mais: false, ref: null, aba: '', anx: {}, prod: {}, ficha: null, fichas: {} };
  const ehTela = () => SHOW_TELAS.includes(view.tela);
  const $ = (id) => document.getElementById(id);
  const C = () => globalThis.HubConfig, F = () => globalThis.HubFiltros, T = () => globalThis.HubTela;
  const moeda = (v) => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const todas = () => (H.cat && H.cat.pecas) || [];

  function carregar() {
    H.carregando = true; H.erro = ''; desenhar();
    return api.chamar('showroom.carregar')
      .then((cat) => { H.cat = cat; conferir(); })
      .catch((e) => { if (e.codigo !== 'sessao_expirada') H.erro = e.message || 'Não consegui carregar o Showroom.'; })
      .then(() => { H.carregando = false; if (ehTela()) desenhar(); if (view.modal === SHOW_MODAL) reRender(); });
  }
  // Depois de mostrar o catálogo, confere no Ploomes (em segundo plano) se os cards das peças ainda existem; a peça
  // cujo card foi apagado ou perdido some da tela. Uma vez por abertura do sistema.
  let conferido = false;
  function conferir() {
    if (conferido || !api.chamar) return; conferido = true;
    Promise.resolve(api.chamar('showroom.conferir')).then((r) => {
      const fora = (r && r.removidas) || []; if (!fora.length || !H.cat) return;
      const pecas = H.cat.pecas.filter((p) => !fora.includes(p.ref_mrbl)); H.cat = Object.assign({}, H.cat, { pecas, total: pecas.length });
      if (H.ref && fora.includes(H.ref) && view.modal === SHOW_MODAL) { view.modal = null; H.ref = null; reRender(); }
      if (ehTela()) desenhar();
    }).catch(() => { conferido = false; });
  }

  // ---------- filtros ----------
  const famDe = () => C().DETALHES;
  // seleção no formato do HubFiltros (Set por filtro, detalhes com faixa de quantidade), menos o filtro "ignorar"
  function selHub(ignorar) {
    const s = {};
    FILTROS.forEach((f) => {
      const v = H.sel[f.k]; if (!v || !v.length || f.k === ignorar || f.tipo === 'valor') return;
      if (f.tipo === 'detalhes') { const fam = {}; v.forEach((k) => { fam[k] = H.qtd[k] || {}; }); s.detalhes = { familias: fam }; }
      else s[f.k] = new Set(v);
    });
    return s;
  }
  const filtrosHub = () => C().FILTROS.filter((f) => f.tipo !== 'faixa');
  function passaValor(p, ignorar) {
    const v = H.sel.valor; if (ignorar === 'valor' || !v || !v.length) return true;
    return v.some((id) => { const fx = FAIXAS.find((x) => x[0] === id); if (!fx) return false; return fx[2] ? typeof p.valor_peca === 'number' && fx[2](p.valor_peca) : typeof p.valor_peca !== 'number'; });
  }
  function base() {
    const L = H.foto === 'so' ? F().soComFoto(todas()) : todas();
    return F().buscar(L, H.termo);
  }
  function aplicar(ignorar) {
    return F().aplicar(base(), selHub(ignorar), filtrosHub()).filter((p) => passaValor(p, ignorar));
  }
  function opcoes(f) {
    const L = aplicar(f.k), cont = {};
    const soma = (v) => { cont[v] = (cont[v] || 0) + 1; };
    if (f.tipo === 'detalhes') L.forEach((p) => Object.keys(F().detalhesDaPeca(p, famDe())).forEach(soma));
    else if (f.tipo === 'valor') L.forEach((p) => { const fx = FAIXAS.find((x) => (x[2] ? typeof p.valor_peca === 'number' && x[2](p.valor_peca) : typeof p.valor_peca !== 'number')); if (fx) soma(fx[0]); });
    else L.forEach((p) => { const v = p[f.k]; (Array.isArray(v) ? [...new Set(v)] : (v ? [v] : [])).forEach(soma); });
    const sel = H.sel[f.k] || [];
    let ops;
    if (f.tipo === 'detalhes') ops = famDe().map((x) => [x.chave, x.rotulo]).filter((o) => cont[o[0]] || sel.includes(o[0]));
    else if (f.tipo === 'valor') ops = FAIXAS.map((x) => [x[0], x[1]]).filter((o) => cont[o[0]] || sel.includes(o[0]));
    else {
      ops = Object.keys(cont).map((v) => [v, v]);
      sel.forEach((v) => { if (!cont[v]) ops.push([v, v]); });
      ops.sort((a, b) => (cont[b[0]] || 0) - (cont[a[0]] || 0) || a[1].localeCompare(b[1], 'pt-BR'));
    }
    if (f.tipo === 'detalhes') ops.sort((a, b) => (cont[b[0]] || 0) - (cont[a[0]] || 0));
    return ops.map((o) => [o[0], o[1] + ' (' + (cont[o[0]] || 0) + ')']);
  }
  function msfDef(key) {
    if (!/^show:/.test(key)) return null;
    const f = FILTROS.find((x) => 'show:' + x.k === key); if (!f) return null;
    return { get: () => H.sel[f.k] || [], set: (a) => { H.sel[f.k] = a; if (f.k === 'detalhes') Object.keys(H.qtd).forEach((k) => { if (!a.includes(k)) delete H.qtd[k]; }); }, opts: () => opcoes(f) };
  }
  function txtBotao(f) {
    const s = H.sel[f.k] || []; if (!s.length) return 'Todos';
    if (s.length === 1) {
      if (f.tipo === 'detalhes') return (famDe().find((x) => x.chave === s[0]) || { rotulo: s[0] }).rotulo;
      if (f.tipo === 'valor') return (FAIXAS.find((x) => x[0] === s[0]) || [0, s[0]])[1];
      return s[0];
    }
    return s.length + ' escolhidos';
  }
  const botao = (f) => '<button type="button" class="cpmbtn msfb' + ((H.sel[f.k] || []).length ? ' on' : '') + '" id="shf-' + f.k + '" data-msf="show:' + f.k + '" aria-haspopup="dialog" aria-expanded="false"><span>' + esc(f.lab) + '</span><b>' + esc(txtBotao(f)) + '</b></button>';
  const nAtivos = () => FILTROS.filter((f) => (H.sel[f.k] || []).length).length;
  function limpar() { H.sel = {}; H.qtd = {}; H.termo = ''; const b = $('shBusca'); if (b) b.value = ''; desenhar(); }

  // ---------- montagem da tela ----------
  function render(app) {
    if (!H.cat && !H.carregando && !H.erro) carregar();
    // a tela já está montada: só atualiza (não perde o texto da busca nem a rolagem)
    if (raiz && app.firstElementChild === raiz) { desenhar(); return; }
    app.innerHTML = '<div class="dirw shw">' +
      '<div class="cptool dtool shtool">' +
        '<label class="shbusca"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
          '<input type="search" id="shBusca" placeholder="Referência, descrição ou ref. do cliente" autocomplete="off" aria-label="Buscar peça"></label>' +
        '<span class="grow"></span>' +
        '<div class="seg dseg" role="tablist" aria-label="Fotos" id="shFotoSeg"></div>' +
      '</div>' +
      '<div id="shFil" class="cptool dtool shtool shfil"></div>' +
      '<div id="shQtd" class="shqtd" hidden></div>' +
      '<div id="shAviso" class="shaviso" hidden></div>' +
      '<div id="shKpis" class="kpis dk4"></div>' +
      '<section class="panel dpan shpan"><div class="ph"><h2 id="shTit">Peças</h2><span class="dsub" id="shSub"></span><div class="seg dseg sm" role="tablist" aria-label="Ordenar" id="shOrdem"></div></div>' +
        '<div id="shEstado" class="shestado" hidden></div><ul class="shgrade" id="shGrade" aria-label="Peças"></ul></section>' +
      '</div>';
    raiz = app.firstElementChild;
    let espera = null;
    $('shBusca').value = H.termo;
    $('shBusca').addEventListener('input', (e) => { clearTimeout(espera); espera = setTimeout(() => { H.termo = e.target.value; desenhar(); }, 120); });
    $('shQtd').addEventListener('change', (e) => {
      const t = e.target; if (!t.dataset.shq) return; const [k, lado] = t.dataset.shq.split(':'), n = parseFloat(String(t.value).replace(',', '.'));
      const q = H.qtd[k] = H.qtd[k] || {}; if (isFinite(n)) q[lado] = n; else delete q[lado]; desenhar();
    });
    desenhar();
  }

  function card(p, mini) {
    const foto = p.foto_frente || p.foto_costas;
    return '<li><button type="button" class="shcard' + (mini ? ' mini' : '') + '" data-shref="' + esc(p.ref_mrbl) + '">' +
      '<span class="shfoto">' + (foto ? '<img data-shimg src="' + esc(foto) + '" alt="" loading="lazy" decoding="async">' : semFoto()) + '</span>' +
      '<span class="shet"><span class="shref num">' + esc(p.ref_mrbl) + '</span><span class="shdesc">' + esc(p.descricao || 'Sem descrição') + '</span>' +
      '<span class="shrod"><span class="shcli">' + esc(p.cliente || '') + '</span>' + (typeof p.valor_peca === 'number' ? '<b class="num">' + moeda(p.valor_peca) + '</b>' : '<i>sem valor</i>') + '</span></span></button></li>';
  }
  const semFoto = () => '<span class="shsem">' + SVG_CABIDE + '<small>Sem foto</small></span>';
  const kpi = (lab, val, small, cls) => '<div class="kpi' + (cls ? ' ' + cls : '') + '"><span>' + lab + '</span><b class="num">' + val + '</b><small>' + (small || '&nbsp;') + '</small></div>';

  function ordenar(L) {
    const v = (p) => (typeof p.valor_peca === 'number' ? p.valor_peca : null);
    const r = L.slice();
    if (H.ordem === 'maior') r.sort((a, b) => (v(b) ?? -1) - (v(a) ?? -1));
    else if (H.ordem === 'menor') r.sort((a, b) => (v(a) ?? Infinity) - (v(b) ?? Infinity));
    else if (H.ordem === 'az') r.sort((a, b) => String(a.descricao).localeCompare(String(b.descricao), 'pt-BR'));
    return r;   // 'nova': já vem do servidor com a referência maior primeiro
  }

  function desenhar() {
    if (!raiz || !raiz.isConnected) return;
    const tot = todas(), vis = ordenar(aplicar()), at = nAtivos();
    // filtros
    $('shFil').innerHTML = FILTROS.map(botao).join('') +
      (at || H.termo ? '<button type="button" class="lnk" data-sha="limpar">Limpar filtros</button>' : '');
    $('shFotoSeg').innerHTML = [['so', 'Só com foto'], ['todas', 'Todas']].map(([k, n]) => '<button type="button" role="tab" data-shfoto="' + k + '" aria-selected="' + (H.foto === k) + '">' + n + '</button>').join('');
    // quantidade em "Tem na peça"
    const fam = H.sel.detalhes || [];
    $('shQtd').hidden = !fam.length;
    $('shQtd').innerHTML = fam.length ? '<span class="shqlab">Quantidade na peça</span>' + fam.map((k) => {
      const r = (famDe().find((x) => x.chave === k) || { rotulo: k }).rotulo, q = H.qtd[k] || {};
      return '<span class="shqi"><b>' + esc(r) + '</b> de <input type="number" min="0" step="1" inputmode="numeric" data-shq="' + k + ':min" value="' + (q.min ?? '') + '" aria-label="Mínimo de ' + esc(r.toLowerCase()) + '"> a <input type="number" min="0" step="1" inputmode="numeric" data-shq="' + k + ':max" value="' + (q.max ?? '') + '" aria-label="Máximo de ' + esc(r.toLowerCase()) + '"></span>';
    }).join('') : '';
    // aviso
    const av = $('shAviso');
    if (H.erro) { av.hidden = false; av.innerHTML = '<span>' + esc(H.erro) + '</span><button type="button" class="lnk" data-sha="carregar">Tentar de novo</button>'; } else { av.hidden = true; av.innerHTML = ''; }
    // indicadores (do recorte)
    const semFiltroFoto = H.foto === 'so' ? F().aplicar(F().buscar(todas(), H.termo), selHub(), filtrosHub()).filter((p) => passaValor(p)) : vis;
    const comFoto = semFiltroFoto.filter((p) => p.foto_frente || p.foto_costas).length;
    const cli = {}; vis.forEach((p) => { if (p.cliente) cli[p.cliente] = (cli[p.cliente] || 0) + 1; });
    const topCli = Object.keys(cli).sort((a, b) => cli[b] - cli[a])[0];
    const vals = vis.map((p) => p.valor_peca).filter((v) => typeof v === 'number' && v > 0);
    const media = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    const q = H.cat ? T().quando(H.cat.atualizado_em).replace(/^Atualizado /, '') : '';
    $('shKpis').innerHTML = H.cat ? kpi('Peças', vis.length.toLocaleString('pt-BR'), at || H.termo || H.foto === 'so' ? 'de ' + tot.length.toLocaleString('pt-BR') + ' no Showroom' : 'no Showroom') +
      kpi('Clientes', String(Object.keys(cli).length), topCli ? 'mais peças: ' + esc(topCli) + ' · ' + cli[topCli] : '') +
      kpi('Valor médio por peça', media == null ? '—' : moeda(media), vals.length ? vals.length + ' peças com valor · ' + moeda(Math.min(...vals)) + ' a ' + moeda(Math.max(...vals)) : 'nenhuma peça com valor', 'g') +
      kpi('Com foto', semFiltroFoto.length ? Math.round((comFoto / semFiltroFoto.length) * 100) + '%' : '—', comFoto + ' de ' + semFiltroFoto.length + ' peças' + (H.foto === 'so' ? ' (sem contar o filtro de foto)' : '')) : '';
    // painel
    $('shTit').textContent = H.carregando && !H.cat ? 'Carregando o Showroom…' : 'Peças · ' + vis.length.toLocaleString('pt-BR');
    $('shSub').innerHTML = H.cat ? (q ? 'Ploomes atualizado ' + esc(q) + ' · ' : '') + '<button type="button" class="lnk" data-sha="carregar">' + (H.carregando ? 'Atualizando…' : 'Atualizar') + '</button>' : '';
    $('shOrdem').innerHTML = ORDENS.map(([k, n]) => '<button type="button" role="tab" data-shordem="' + k + '" aria-selected="' + (H.ordem === k) + '">' + n + '</button>').join('');
    $('shGrade').innerHTML = vis.map((p) => card(p)).join('');
    const es = $('shEstado'); es.hidden = true;
    if (H.cat && !tot.length) { es.hidden = false; es.innerHTML = '<b>Ainda não há peças no Showroom</b><span>Elas chegam do Ploomes toda hora, aos 10 minutos.</span>'; }
    else if (tot.length && !vis.length) {
      es.hidden = false;
      es.innerHTML = '<b>Nenhuma peça com esses filtros</b><span>' + (H.foto === 'so' ? 'Mostre também as peças sem foto ou tire algum filtro.' : 'Tire algum filtro ou mude a busca.') + '</span>' +
        (H.foto === 'so' ? '<button type="button" class="btn sm" data-shfoto="todas">Mostrar todas as peças</button>' : '<button type="button" class="btn sm" data-sha="limpar">Limpar filtros e busca</button>');
    }
  }

  // ---------- ficha da peça (modal do sistema) ----------
  const nomeLimpo = (n) => T().nomeLimpo(n);
  function modal() {
    const L = todas(), p = L.find((x) => x.ref_mrbl === H.ref);
    if (!p) { view.modal = null; return ''; }
    if (H.ficha === p.ref_mrbl) return modalFicha(p);
    const par = F().parecidas(p, L, famDe(), 8), cards = p.cards || [], prod = producao(p), A = H.anx[p.ref_mrbl];
    const nFotos = A && !A.carregando && !A.erro ? outrasFotos(p).length : null;
    // abas (pedido do Lucca, 15/12): Fotos da peça, Peças parecidas, Produção (as OS e quem produziu), No Ploomes
    const abas = [['fotos', 'Fotos da peça', nFotos == null ? '…' : nFotos, (p.cards || []).length], ['par', 'Peças parecidas', par.length, par.length],
      ['prod', 'Produção', prod.length, 1], ['plo', 'No Ploomes', cards.length, cards.length]].filter((a) => a[3]);
    if (!abas.some((a) => a[0] === H.aba)) H.aba = abas.length ? abas[0][0] : '';
    const sobre = ['Showroom', p.cliente, p.ref_mrbl].filter(Boolean).join(' · ');
    const fotos = [[p.foto_frente, 'Frente'], [p.foto_costas, 'Costas']].filter((f) => f[0]);
    const blocoFotos = '<div class="shfotos' + (fotos.length === 2 ? ' dupla' : '') + '">' + (fotos.length ? fotos.map(([u, l]) => '<figure><a href="' + esc(u) + '" target="_blank" rel="noopener" title="Abrir a foto em tamanho real"><span class="shfoto"><img data-shimg src="' + esc(u) + '" alt="' + esc((p.descricao || 'Peça') + ', ' + l.toLowerCase()) + '"></span></a><figcaption>' + l + '</figcaption></figure>').join('') : '<figure><span class="shfoto">' + semFoto(p) + '</span></figure>') + '</div>';
    // dados de cima: sem tecido, composição, tipo de demanda e "será produzido por"; o Gerar ficha fica aqui
    const info = [['Produto', p.produto], ['Coleção', p.colecao], ['Ref. do cliente', p.ref_cliente], ['Modelista', p.modelista]].filter((x) => x[1]);
    const ficha = cardFicha(p) ? '<div class="shfichab"><button type="button" class="btn y" data-shficha="abrir">Gerar ficha</button></div>' : '';
    const val = (lab, v, cls) => '<div class="' + (cls || '') + '"><span>' + lab + '</span><b class="num">' + (typeof v === 'number' ? moeda(v) : '—') + '</b></div>';
    let corpo = '';
    if (H.aba === 'fotos') corpo = maisFotos(p) || '<p class="shanxmsg">Nenhuma outra foto anexada aos cards desta peça no Ploomes.</p>';
    else if (H.aba === 'par') corpo = '<ul class="shgrade shpar">' + par.map((x) => card(x, true)).join('') + '</ul>';
    else if (H.aba === 'prod') corpo = abaProducao(p, prod);
    else if (H.aba === 'plo') corpo = '<table class="shplo"><thead><tr><th>Funil</th><th>Etapa</th><th>Criado em</th><th></th></tr></thead><tbody>' + cards.map((c) => '<tr><td>' + esc(c.funil || '') + '</td><td>' + esc(c.etapa || '') + '</td><td class="num">' + (c.criado_em ? new Date(c.criado_em).toLocaleDateString('pt-BR') : '') + '</td><td class="r"><a href="' + esc(c.link) + '" target="_blank" rel="noopener">Abrir no Ploomes ' + SVG_SAIR + '</a></td></tr>').join('') + '</tbody></table>';
    const principal = cards[0];
    return '<div class="modal-bg cpbg shbg" data-modal-bg><div class="modal cpm shm" role="dialog" aria-modal="true" aria-labelledby="shmt">' +
      '<div class="mh"><small class="cpsobre">' + esc(sobre) + '</small><h2 id="shmt">' + esc(p.descricao || 'Sem descrição') + '</h2><button type="button" class="mx" data-modal-close aria-label="Fechar">' + SVG_X + '</button></div>' +
      '<div class="ebody shcorpo"><div class="shcolfotos">' + blocoFotos + '</div><div class="shdados">' +
        '<div class="shtopo">' + (info.length ? '<div class="cpinfo">' + info.map(([k, v]) => '<div><span>' + k + '</span><b>' + esc(v) + '</b></div>').join('') + '</div>' : '<span></span>') + ficha + '</div>' +
        '<div class="shvals">' + val('Total por peça', p.valor_peca, 'tot') + val('Mão de obra', p.valor_mo) + val('Aviamentos da Stoffa', p.valor_aviamentos) + '</div>' +
        (abas.length ? '<div class="pxtabs" role="tablist">' + abas.map(([k, n, c]) => '<button type="button" role="tab" data-shaba="' + k + '" aria-selected="' + (H.aba === k) + '">' + n + ' <span class="num">' + c + '</span></button>').join('') + '</div><div class="shaba">' + corpo + '</div>' : '') +
      '</div></div>' +
      '<div class="efoot"><span class="shatu">' + (p.atualizado_em ? esc(T().quando(p.atualizado_em)) : '') + '</span><div class="fact">' +
        (principal ? '<a class="btn" href="' + esc(principal.link) + '" target="_blank" rel="noopener">Abrir no Ploomes ' + SVG_SAIR + '</a>' : '') + '</div></div>' +
      '</div></div>';
  }

  // Produção: faturamento por OS da peça (pedido do Lucca, 15/12). Uma linha por OS (card do funil Produção): quem
  // produziu, total de peças (corte real), valor total do corte (o faturado: "Valor Total - Corte Real" do card) e
  // previsão de faturamento. Os cards vêm do Ploomes, lidos na hora pela referência MRBL (showroom.producao); até
  // chegarem, valem a leitura de hora em hora do PCP e os pedidos do PCP. "Produzido por" é a assessoria de cada
  // parte do pedido no PCP; sem pedido, o "Será produzido por" do card.
  const SEM_OF = /^(ALOCAR|NONE|)$/i;
  const dmy0 = (d) => (d && /^\d{4}-\d\d-\d\d/.test(d) ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '');
  function cardsDaPeca(p) { return (p.cards || []).map((c) => c && c.id).filter(Boolean).map(String); }
  function producao(p) {
    const ped = (ctx.pedidosDaRef ? ctx.pedidosDaRef(p.ref_mrbl) : []) || [];
    const R = H.prod[p.ref_mrbl], porDeal = new Map();
    const card = (c) => { if (!c || !c.deal) return; porDeal.set(String(c.deal), Object.assign({}, porDeal.get(String(c.deal)) || {}, c)); };
    ((ctx.ploDaRef && ctx.ploDaRef(p.ref_mrbl)) || []).forEach(card);
    ped.forEach((x) => { if (x.deal && !porDeal.has(String(x.deal)) && ctx.ploDoDeal) card(ctx.ploDoDeal(x.deal)); });
    if (R && R.os) R.os.forEach(card);
    const G = new Map();
    const grupo = (k) => G.get(k) || (G.set(k, { os: '', deal: '', por: [], qtdPed: 0, card: null }), G.get(k));
    porDeal.forEach((c, k) => { if (+c.status === 3) return; const g = grupo('d' + k); g.card = c; g.deal = k; g.os = c.os || g.os; });
    ped.forEach((x) => { const g = grupo(x.deal ? 'd' + x.deal : 'o' + x.os); g.os = g.os || x.os; g.deal = g.deal || (x.deal ? String(x.deal) : '');
      g.qtdPed += +x.qtd || 0; const of = x.bg ? 'BRAGANÇA' : String(x.oficina || '').trim().toUpperCase(); if (!SEM_OF.test(of) && !g.por.includes(of)) g.por.push(of); });
    // cards do funil Produção que a planilha do Showroom conhece mas o Ploomes ainda não respondeu
    if (!R || R.lendo || R.erro) (p.cards || []).filter((c) => c && c.id && /^produ[cç][aã]o\b/i.test(String(c.funil || '').trim()) && !G.has('d' + c.id))
      .forEach((c) => { const g = grupo('d' + c.id); g.deal = String(c.id); g.card = { etapa: c.etapa || '' }; });
    return [...G.values()].map((g) => { const c = g.card || {}, of = String(c.oficina || '').trim().toUpperCase();
      return { os: g.os, deal: g.deal, etapa: String(c.etapa || '').replace(/^\d+\.\s*/, ''),
        por: g.por.length ? g.por.join(', ') : (!SEM_OF.test(of) ? of : (of === 'ALOCAR' ? 'A alocar' : '')),
        qtd: +c.qtd > 0 ? +c.qtd : (g.qtdPed || null), valor: typeof c.valor === 'number' && isFinite(c.valor) ? c.valor : (c.valor != null && c.valor !== '' && isFinite(+c.valor) ? +c.valor : null),
        prevFat: dmy0(c.prevFat), link: g.deal ? 'https://app10.ploomes.com/deal/' + g.deal : '' }; })
      .sort((a, b) => String(b.os).localeCompare(String(a.os), 'pt-BR', { numeric: true }));
  }
  function abaProducao(p, prod) {
    const R = H.prod[p.ref_mrbl] || {}, lendo = R.lendo;
    if (!prod.length) return '<p class="shanxmsg">' + (lendo ? 'Lendo as OS desta peça no Ploomes…' : R.erro ? esc(R.erro) + ' <button type="button" class="lnk" data-shprod="de-novo">Tentar de novo</button>' : 'Nenhuma OS desta peça no PCP nem no funil Produção do Ploomes.') + '</p>';
    const n = (v) => (v ? Number(v).toLocaleString('pt-BR') : '—');
    const tp = prod.reduce((a, o) => a + (+o.qtd || 0), 0), tv = prod.reduce((a, o) => a + (o.valor || 0), 0), semV = prod.some((o) => o.valor == null);
    return '<table class="shplo shprod"><thead><tr><th>OS</th><th>Produzido por</th><th class="r">Total de peças</th><th class="r">Valor total corte</th><th>Previsão de faturamento</th><th></th></tr></thead><tbody>' +
      prod.map((o) => '<tr><td class="num"><b>' + esc(o.os || '—') + '</b>' + (o.etapa ? '<small class="shetapa">' + esc(o.etapa) + '</small>' : '') + '</td><td>' + esc(o.por || '—') + '</td><td class="r num">' + n(o.qtd) + '</td>' +
        '<td class="r num">' + (o.valor != null ? moeda(o.valor) : lendo ? '…' : '—') + '</td><td class="num">' + (o.prevFat || (lendo ? '…' : '—')) + '</td><td class="r">' +
        (o.link ? '<a href="' + esc(o.link) + '" target="_blank" rel="noopener">Abrir no Ploomes ' + SVG_SAIR + '</a>' : '') + '</td></tr>').join('') + '</tbody>' +
      (prod.length > 1 ? '<tfoot><tr><td colspan="2">Total · ' + prod.length + ' OS</td><td class="r num">' + n(tp) + '</td><td class="r num">' + moeda(tv) + (semV ? '<small class="shetapa">sem o valor de alguma OS</small>' : '') + '</td><td colspan="2"></td></tr></tfoot>' : '') + '</table>' +
      (lendo ? '<p class="shanxmsg">Lendo o Ploomes…</p>' : R.erro ? '<p class="shanxmsg">' + esc(R.erro) + ' <button type="button" class="lnk" data-shprod="de-novo">Tentar de novo</button></p>' : R.parcial ? '<p class="shanxmsg">O Ploomes não respondeu a busca pela referência: aparecem só as OS que o PCP e a peça já conhecem.</p>' : '');
  }
  function lerProducao(p, forcar) {
    const ref = p.ref_mrbl; if (!ref || (H.prod[ref] && !H.prod[ref].erro && !forcar)) return;
    const pedDeals = ((ctx.pedidosDaRef ? ctx.pedidosDaRef(ref) : []) || []).map((x) => x.deal).filter(Boolean).map(String);
    const R = H.prod[ref] = { lendo: true };
    api.chamar('showroom.producao', { ref, cards: [...new Set(cardsDaPeca(p).concat(pedDeals))] })
      .then((r) => { R.os = (r && r.os) || []; R.parcial = !!(r && r.parcial); })
      .catch((e) => { if (e && e.codigo === 'sessao_expirada') { delete H.prod[ref]; return; } R.erro = 'Não consegui ler as OS no Ploomes.'; })
      .then(() => { R.lendo = false; if (view.modal === SHOW_MODAL && H.ref === ref && !H.ficha) reRender(); });
  }

  // ---------- Gerar ficha: a ficha técnica do PCP (proposta do Ploomes lida na hora), em PDF ----------
  // Card usado: o da Produção mais novo (traz a página de Acabamento da OS); sem ele, o card mais novo da peça.
  // cards da peça na ordem de preferência para a ficha: funil Produção (não "Desenvolvimento de Produto") mais novo
  // primeiro, que traz o Acabamento da OS; depois os outros, do mais novo. O servidor usa o primeiro com "IdCardProposta".
  function cardsFicha(p) {
    const cs = (p.cards || []).filter((c) => c && c.id).slice().sort((a, b) => b.id - a.id);
    const prod = (x) => /^produ[cç][aã]o\b/i.test(String(x.funil || '').trim());
    return cs.filter(prod).concat(cs.filter((x) => !prod(x))).map((c) => String(c.id));
  }
  function cardFicha(p) { return cardsFicha(p).join(','); }
  function lerFicha(p, forcar) {
    const k = cardFicha(p); if (!k || (H.fichas[k] && !H.fichas[k].erro && !forcar)) return;
    const F0 = H.fichas[k] = { lendo: true };
    api.chamar('showroom.ficha', { cards: cardsFicha(p) })
      .then((r) => { F0.dados = r; F0.html = ctx.fichaDoc ? ctx.fichaDoc(r, 'Ficha ' + p.ref_mrbl + (p.descricao ? ' ' + p.descricao : '')) : ''; if (!F0.html) F0.erro = 'Não consegui montar a ficha.'; })
      .catch((e) => { F0.erro = (e && e.message) || 'Não consegui ler a proposta no Ploomes.'; })
      .then(() => { F0.lendo = false; if (view.modal === SHOW_MODAL && H.ficha === p.ref_mrbl) reRender(); });
  }
  // todas as páginas da proposta: as da ficha do PCP, o Acabamento e as outras depois
  function paginasFicha(D) {
    const ps = D.paginas || [], nm = (x) => String(x.nome || '').toUpperCase();
    const L = ps.filter((x) => !x.extra).map(nm).concat(['ACABAMENTO'], ps.filter((x) => x.extra).map(nm));
    return L.length + ' páginas: ' + esc(L.join(', '));
  }
  function modalFicha(p) {
    const st = H.fichas[cardFicha(p)] || { lendo: true };
    const sobre = ['Showroom', 'Ficha', p.ref_mrbl].join(' · ');
    const corpo = st.erro ? '<div class="cpalert red"><b>Não consegui gerar a ficha</b><span>' + esc(st.erro) + '</span></div>'
      : st.lendo ? '<p class="shanxmsg" style="padding:40px 0;text-align:center">Lendo a proposta no Ploomes…</p>'
      : '<p class="shanxmsg" style="margin:0 0 8px">Proposta ' + esc(st.dados.proposta.numero || st.dados.proposta.id) + (st.dados.proposta.revisao ? ' · revisão ' + esc(st.dados.proposta.revisao) : '') + ' (card ' + esc(st.dados.proposta.card) + ') · ' + paginasFicha(st.dados) + '</p>' +
        '<iframe id="shFichaIf" title="Ficha técnica da peça" style="width:100%;height:68vh;border:1px solid var(--line);background:#e9ebf0"></iframe>';
    if (st.html) setTimeout(() => { const f = document.getElementById('shFichaIf'); if (f && !f.dataset.ok) { f.dataset.ok = '1'; f.srcdoc = st.html; } }, 0);
    return '<div class="modal-bg cpbg shbg" data-modal-bg><div class="modal cpm shm" role="dialog" aria-modal="true" aria-labelledby="shmt">' +
      '<div class="mh"><small class="cpsobre">' + esc(sobre) + '</small><h2 id="shmt">' + esc(p.descricao || 'Sem descrição') + '</h2><button type="button" class="mx" data-modal-close aria-label="Fechar">' + SVG_X + '</button></div>' +
      '<div class="ebody">' + corpo + '</div>' +
      '<div class="efoot"><button type="button" class="btn" data-shficha="voltar">‹ Voltar à peça</button><div class="fact">' +
        (st.html ? '<button type="button" class="btn y" data-shficha="pdf">Baixar PDF</button>' : st.erro ? '<button type="button" class="btn" data-shficha="de-novo">Tentar de novo</button>' : '') + '</div></div>' +
      '</div></div>';
  }

  // Outras fotos: os anexos de imagem dos cards da peça no Ploomes (aba Anexos), lidos quando a ficha abre;
  // ocupam a largura toda da ficha, embaixo das fotos e dos dados, lado a lado.
  // As de frente e costas já mostradas em cima não repetem.
  const semQuery = (u) => String(u || '').split('?')[0];
  function maisFotos(p) {
    const A = H.anx[p.ref_mrbl];
    if (!A || !(p.cards || []).length) return '';
    if (A.carregando) return '<div class="shanx"><small class="shanxmsg">Buscando os anexos no Ploomes…</small></div>';
    if (A.erro) return '<div class="shanx"><small class="shanxmsg">' + esc(A.erro) + ' <button type="button" class="lnk" data-shanx="de-novo">Tentar de novo</button></small></div>';
    const fs = outrasFotos(p);
    if (!fs.length) return '';
    return '<div class="shanx"><ul>' + fs.map((f) =>
      '<li><a href="' + esc(f.url) + '" target="_blank" rel="noopener" title="' + esc(f.nome || 'Abrir a foto') + '"><span class="shfoto"><img data-shimg loading="lazy" src="' + esc(f.url) + '" alt="' + esc((p.descricao || 'Peça') + ', foto anexada ' + (f.nome || '')) + '"></span></a></li>').join('') + '</ul></div>';
  }
  function outrasFotos(p) {
    const A = H.anx[p.ref_mrbl] || {}, ja = [p.foto_frente, p.foto_costas].filter(Boolean).map(semQuery);
    return (A.fotos || []).filter((f) => !ja.includes(semQuery(f.url)));
  }
  function lerAnexos(p, forcar) {
    const ids = (p.cards || []).map((c) => c && c.id).filter(Boolean);
    if (!ids.length || (H.anx[p.ref_mrbl] && !forcar)) return;
    const A = H.anx[p.ref_mrbl] = { carregando: true };
    api.chamar('showroom.anexos', { cards: ids })
      .then((r) => { A.fotos = (r && r.fotos) || []; })
      .catch((e) => { if (e.codigo !== 'sessao_expirada') A.erro = 'Não consegui ler os anexos do Ploomes.'; else delete H.anx[p.ref_mrbl]; })
      .then(() => { A.carregando = false; if (view.modal === SHOW_MODAL && H.ref === p.ref_mrbl) reRender(); });
  }

  // ---------- eventos ----------
  function abrir(ref) {
    H.ref = ref; H.aba = ''; H.ficha = null; view.modal = SHOW_MODAL;
    const p = todas().find((x) => x.ref_mrbl === ref); if (p) { lerAnexos(p); lerProducao(p); }
    reRender(); const m = document.querySelector('.shm'); if (m) m.scrollTop = 0;
  }
  document.addEventListener('click', (e) => {
    const t = e.target; if (!t.closest) return;
    const naTela = ehTela() && raiz && raiz.contains(t), noModal = view.modal === SHOW_MODAL && t.closest('.shm');
    if (!naTela && !noModal) return;
    const c = t.closest('[data-shref]'); if (c) { e.preventDefault(); abrir(c.dataset.shref); return; }
    const ab = t.closest('[data-shaba]'); if (ab && noModal) { H.aba = ab.dataset.shaba; reRender(); return; }
    const fi = t.closest('[data-shficha]');
    if (fi && noModal) {
      const p = todas().find((x) => x.ref_mrbl === H.ref), a = fi.dataset.shficha;
      if (!p) return;
      if (a === 'abrir' || a === 'de-novo') { H.ficha = p.ref_mrbl; lerFicha(p, a === 'de-novo'); reRender(); return; }
      if (a === 'voltar') { H.ficha = null; reRender(); return; }
      if (a === 'pdf') { const f = document.getElementById('shFichaIf'); if (f && f.contentWindow) { f.contentWindow.focus(); f.contentWindow.print(); } return; }
    }
    const pr = t.closest('[data-shprod]'); if (pr && noModal) { const p = todas().find((x) => x.ref_mrbl === H.ref); if (p) { lerProducao(p, true); reRender(); } return; }
    const ax = t.closest('[data-shanx]'); if (ax && noModal) { const p = todas().find((x) => x.ref_mrbl === H.ref); if (p) { lerAnexos(p, true); reRender(); } return; }
    const fo = t.closest('[data-shfoto]'); if (fo) { H.foto = fo.dataset.shfoto; ls(CHAVE_FOTO, H.foto === 'so' ? '1' : '0'); desenhar(); return; }
    const od = t.closest('[data-shordem]'); if (od) { H.ordem = od.dataset.shordem; desenhar(); return; }
    const a = t.closest('[data-sha]'); if (!a) return;
    if (a.dataset.sha === 'limpar') limpar();
    if (a.dataset.sha === 'carregar') carregar();
  });
  // foto que não abre (link do Ploomes expirado): troca pelo cabide
  document.addEventListener('error', (e) => {
    const i = e.target; if (!i || !i.matches || !i.matches('img[data-shimg]')) return;
    const s = document.createElement('span'); s.className = 'shsem'; s.innerHTML = SVG_CABIDE + '<small>Foto indisponível</small>'; i.replaceWith(s);
  }, true);

  return { telas: SHOW_TELAS, ehTela, render, modal, msfDef, estado: H, carregar };
}

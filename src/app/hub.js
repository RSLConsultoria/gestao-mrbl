// Diretoria › HUB de peças: o catálogo das peças já produzidas, dentro do sistema.
// A lógica (filtros, "Tem na peça", ficha, peças parecidas) é a do site hub-pecas-catalogo, copiada em ./hub/.
// Os dados vêm do webhook do n8n com a senha do catálogo no cabeçalho; o CORS do webhook libera
// https://rslconsultoria.github.io, que é o endereço deste sistema. Nenhum dado de peça fica neste repositório.
import './hub/config.js';
import './hub/filtros.js';
import './hub/tela.js';

export const HUB_TELAS = ['dirh'];
export const HUB_TITULO = { dirh: 'HUB de peças' };

const CHAVE_FOTO = 'hubPecasSoFoto';

function ls(k, v) {
  try {
    if (v === undefined) return localStorage.getItem(k);
    if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
  } catch (e) { /* aba privada: vale só para esta visita */ }
  return null;
}

// Busca o catálogo. Erro com .tipo = 'senha' | 'rede' | 'servidor'.
export async function buscarCatalogo(senha, fetcher) {
  const C = globalThis.HubConfig, cab = {};
  cab[C.CABECALHO_SENHA] = senha;
  let r;
  try { r = await (fetcher || fetch)(C.WEBHOOK_URL, { headers: cab, cache: 'no-store' }); }
  catch (e) { throw Object.assign(new Error('Sem conexão com o servidor do catálogo.'), { tipo: 'rede' }); }
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error('Senha incorreta.'), { tipo: 'senha' });
  if (!r.ok) throw Object.assign(new Error('O servidor do catálogo respondeu ' + r.status + '.'), { tipo: 'servidor' });
  try { return await r.json(); }
  catch (e) { throw Object.assign(new Error('Resposta inválida do servidor do catálogo.'), { tipo: 'servidor' }); }
}

export function criarHub(ctx) {
  const { view, esc, fetcher } = ctx;
  const H = { cat: null, erro: '', carregando: false, termo: '', sel: {}, soFoto: ls(CHAVE_FOTO) !== '0', ref: null, filAberto: false, pedeSenha: false,
    ui: { abertos: { cliente: true }, verTodos: {}, busca: {} } };
  const ehTela = () => HUB_TELAS.includes(view.tela);
  const $ = (id) => document.getElementById(id);

  function carregar(senha) {
    H.carregando = true; H.erro = ''; H.pedeSenha = false; desenhar();
    return buscarCatalogo(senha, fetcher)
      .then((cat) => { H.cat = cat; H.ref = null; ls(globalThis.HubConfig.CHAVE_SENHA_LOCAL, senha); })
      .catch((e) => {
        if (e.tipo === 'senha') { ls(globalThis.HubConfig.CHAVE_SENHA_LOCAL, null); H.pedeSenha = true; }
        H.erro = e.tipo === 'rede' ? e.message + ' Confira a internet e tente de novo.' : e.message;
      })
      .then(() => { H.carregando = false; if (ehTela()) desenhar(); });
  }

  function render(app) {
    if (!H.cat && !H.carregando && !H.pedeSenha && !H.erro) {
      const s = ls(globalThis.HubConfig.CHAVE_SENHA_LOCAL);
      if (s) carregar(s); else H.pedeSenha = true;
    }
    // a tela já está montada: só atualiza (não perde o texto da busca nem a rolagem)
    if (app.firstElementChild && app.firstElementChild.classList.contains('hubw')) { desenhar(); return; }
    app.innerHTML = '<div class="hubw">' +
      '<div class="cptool dtool hubtool">' +
        '<input type="search" id="hubBusca" class="hubbusca" placeholder="Buscar por referência, descrição ou ref. do cliente" autocomplete="off" aria-label="Buscar peça">' +
        '<button type="button" id="hubFoto" class="hubtog" aria-pressed="true">Só com foto</button>' +
        '<button type="button" id="hubFilBtn" class="hubtog hubfilbtn" aria-expanded="false">Filtros</button>' +
        '<span class="dper" id="hubCont"></span>' +
        '<span class="hubfonte" id="hubFonte"></span>' +
      '</div>' +
      '<div class="hubaviso" id="hubAviso" hidden></div>' +
      '<div class="hubcorpo">' +
        '<aside class="hubfil" id="hubFil" aria-label="Filtros"><div class="hubfilt"><b>Filtros</b><button type="button" class="hublink" id="hubLimpar" hidden>Limpar filtros</button></div><div id="hubFiltros"></div></aside>' +
        '<div class="hubcont"><div class="estado hubestado" id="hubEstado" hidden></div><ul class="grade" id="hubGrade" aria-label="Peças"></ul></div>' +
      '</div>' +
      '<div class="fundo-painel" id="hubFundo" hidden></div>' +
      '<article class="painel" id="hubPainel" aria-labelledby="painel-titulo" hidden tabindex="-1"></article>' +
      '</div>';
    let espera = null;
    $('hubBusca').value = H.termo;
    $('hubBusca').addEventListener('input', (e) => { clearTimeout(espera); espera = setTimeout(() => { H.termo = e.target.value; desenhar(); }, 120); });
    $('hubFoto').addEventListener('click', () => { H.soFoto = !H.soFoto; ls(CHAVE_FOTO, H.soFoto ? '1' : '0'); desenhar(); });
    $('hubFilBtn').addEventListener('click', () => { H.filAberto = !H.filAberto; desenhar(); });
    $('hubLimpar').addEventListener('click', limpar);
    $('hubFundo').addEventListener('click', () => { H.ref = null; desenhar(); });
    $('hubFonte').addEventListener('click', (e) => {
      const b = e.target.closest('[data-hubf]'); if (!b) return;
      if (b.dataset.hubf === 'atualizar') { const s = ls(globalThis.HubConfig.CHAVE_SENHA_LOCAL); if (s) carregar(s); else { H.pedeSenha = true; desenhar(); } }
      if (b.dataset.hubf === 'senha') { H.pedeSenha = true; desenhar(); const i = $('hubSenha'); if (i) i.focus(); }
    });
    $('hubAviso').addEventListener('submit', (e) => { e.preventDefault(); const s = ($('hubSenha') || {}).value; if (s && s.trim()) carregar(s.trim()); });
    $('hubAviso').addEventListener('click', (e) => { if (e.target.closest('[data-hubx]')) { H.erro = ''; if (H.cat) H.pedeSenha = false; desenhar(); } });
    desenhar();
  }

  function limpar() { H.sel = {}; H.termo = ''; const b = $('hubBusca'); if (b) b.value = ''; desenhar(); }
  const numero = (t) => { const n = parseFloat(String(t).replace(',', '.')); return isFinite(n) ? n : undefined; };
  const ativos = () => Object.keys(H.sel).reduce((n, k) => { const s = H.sel[k];
    if (s instanceof Set) return n + (s.size ? 1 : 0); if (s && s.familias) return n + Object.keys(s.familias).length;
    return n + (s && (typeof s.min === 'number' || typeof s.max === 'number') ? 1 : 0); }, 0);
  const familias = () => (H.sel.detalhes = H.sel.detalhes || { familias: {} }).familias;
  const acoes = {
    marcar: (k, v, on) => { const s = H.sel[k] || new Set(); if (on) s.add(v); else s.delete(v); H.sel[k] = s; desenhar(); },
    faixa: (k, a, b) => { H.sel[k] = { min: numero(a), max: numero(b) }; desenhar(); },
    detalhe: (k, on) => { const f = familias(); if (on) f[k] = f[k] || {}; else delete f[k]; desenhar(); },
    qtdDetalhe: (k, a, b) => { familias()[k] = { min: numero(a), max: numero(b) }; desenhar(); },
  };
  function abrir(ref) { H.ref = ref; desenhar(); const p = $('hubPainel'); if (p) { p.scrollTop = 0; p.focus(); } }

  function desenhar() {
    if (!$('hubGrade')) return;
    const C = globalThis.HubConfig, F = globalThis.HubFiltros, T = globalThis.HubTela;
    const todas = (H.cat && H.cat.pecas) || [];
    const base = F.buscar(H.soFoto ? F.soComFoto(todas) : todas, H.termo);
    const vis = F.aplicar(base, H.sel, C.FILTROS), at = ativos();
    $('hubCont').innerHTML = H.carregando ? 'Carregando o catálogo…' : H.cat ? '<b>' + vis.length + '</b> de ' + todas.length + ' peças' : '';
    $('hubFoto').setAttribute('aria-pressed', String(H.soFoto));
    $('hubFilBtn').textContent = at ? 'Filtros (' + at + ')' : 'Filtros';
    $('hubFilBtn').setAttribute('aria-expanded', String(H.filAberto));
    $('hubFil').classList.toggle('aberto', H.filAberto);
    $('hubLimpar').hidden = !at && !H.termo;
    const q = H.cat ? T.quando(H.cat.atualizado_em) : '';
    $('hubFonte').innerHTML = H.cat
      ? (q ? '<span>' + esc(q) + '</span> ' : '') + '<button type="button" class="hublink" data-hubf="atualizar">Atualizar</button> <button type="button" class="hublink" data-hubf="senha">Trocar senha</button>'
      : '';
    const av = $('hubAviso');
    if (H.pedeSenha) {
      av.innerHTML = '<form class="hubsenha"><label for="hubSenha">Senha do catálogo</label><input id="hubSenha" type="password" autocomplete="current-password"><button type="submit" class="btn pri sm">Carregar</button>' +
        (H.cat ? '<button type="button" class="hublink" data-hubx>Cancelar</button>' : '') +
        (H.erro ? '<b class="hubaviso-err">' + esc(H.erro) + '</b>' : '') +
        '<small>A mesma senha do site do HUB. Fica guardada neste navegador.</small></form>';
      av.className = 'hubaviso'; av.hidden = false;
    } else if (H.erro) {
      av.innerHTML = '<span>' + esc(H.erro) + '</span><button type="button" class="hublink" data-hubf-tentar>Tentar de novo</button><button type="button" class="hublink" data-hubx>Fechar</button>';
      av.className = 'hubaviso err'; av.hidden = false;
      av.querySelector('[data-hubf-tentar]').addEventListener('click', () => { const s = ls(globalThis.HubConfig.CHAVE_SENHA_LOCAL); if (s) carregar(s); else { H.erro = ''; H.pedeSenha = true; desenhar(); } });
    } else { av.hidden = true; av.innerHTML = ''; }
    T.filtros($('hubFiltros'), base, H.sel, C.FILTROS, H.ui, acoes);
    T.grade($('hubGrade'), vis, abrir);
    const es = $('hubEstado'); es.hidden = true;
    if (H.cat && !todas.length) T.estado(es, 'Ainda não há peças no catálogo', 'Assim que o sincronismo com o Ploomes rodar, elas aparecem aqui.');
    else if (todas.length && !vis.length) T.estado(es, 'Nenhuma peça com esses filtros',
      H.soFoto ? 'Desligue "Só com foto" ou tire algum filtro para ver mais peças.' : 'Tente outra busca ou tire algum filtro.',
      H.soFoto ? 'Mostrar todas as peças' : 'Limpar filtros e busca',
      H.soFoto ? () => { H.soFoto = false; ls(CHAVE_FOTO, '0'); desenhar(); } : limpar);
    const pn = $('hubPainel'), p = H.ref && todas.find((x) => x.ref_mrbl === H.ref);
    if (p) {
      T.painel(pn, p, () => { H.ref = null; desenhar(); }, { familias: C.DETALHES, detalhes: F.detalhesDaPeca(p, C.DETALHES), parecidas: F.parecidas(p, todas, C.DETALHES, 8), aoAbrir: abrir });
      pn.hidden = false; $('hubFundo').hidden = false;
    } else { H.ref = null; pn.hidden = true; $('hubFundo').hidden = true; }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !ehTela()) return;
    if (H.ref) { H.ref = null; desenhar(); e.stopPropagation(); } else if (H.filAberto) { H.filAberto = false; desenhar(); }
  }, true);

  return { telas: HUB_TELAS, ehTela, render, estado: H };
}

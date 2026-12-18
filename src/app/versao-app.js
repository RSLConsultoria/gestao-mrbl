// Versão nova do sistema (17/12/2026, pedido do Lucca: "atualizar sozinho no computador do pessoal").
// Cada publicação gera um arquivo do sistema com nome novo (assets/main-<código>.js). A página confere de tempos em
// tempos se o index.html publicado aponta para outro arquivo; se aponta, recarrega sozinha quando a pessoa não está no
// meio de algo: nada sendo salvo, nenhuma janela aberta, nenhum campo sendo digitado. Aba em segundo plano recarrega
// assim que estiver livre; aba na frente espera 1 minuto sem a pessoa mexer. Depois de recarregar, mostra um aviso.

const MARCA = 'mrbl-atualizou';

/** nome do arquivo do sistema que um index.html carrega (ex.: "main-Bg4V8QsQ.js"), ou '' */
export function arquivoDoSistema(html) {
  const m = String(html || '').match(/assets\/(main-[\w-]+\.js)/);
  return m ? m[1] : '';
}

/** pode recarregar agora sem atrapalhar? */
export function livreParaRecarregar({ salvando, modalAberto, digitando, oculta, parado }) {
  if (salvando || modalAberto || digitando) return false;
  return Boolean(oculta || parado);
}

export function iniciarVersaoApp({ salvando = () => false, avisar = () => {}, intervalo = 5 * 60000, parado = 60000 } = {}) {
  const atual = arquivoDoSistema(Array.from(document.scripts).map((s) => s.src).join(' '));
  // depois de recarregar por versão nova: avisa e tira o "?v=" do endereço
  try {
    if (sessionStorage.getItem(MARCA)) {
      sessionStorage.removeItem(MARCA);
      // espera a tela montar (até 20 s) para o aviso não aparecer sobre a tela ainda vazia
      let n = 0; const t = setInterval(() => { const ok = (document.getElementById('topTitle') || {}).textContent || document.getElementById('loginForm');
        if (ok || ++n > 40) { clearInterval(t); avisar('O sistema foi atualizado para a versão nova.'); } }, 500);
    }
  } catch (e) { /* navegador sem sessionStorage */ }
  if (/[?&]v=\d+/.test(location.search)) {
    try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) { /* ok */ }
  }
  if (!atual) return; // ambiente de desenvolvimento (sem assets): nada a fazer

  let nova = false, ultMexeu = Date.now(), ultConf = 0;
  ['pointerdown', 'keydown', 'wheel', 'input'].forEach((ev) => document.addEventListener(ev, () => { ultMexeu = Date.now(); }, { passive: true, capture: true }));

  async function conferir() {
    if (nova || Date.now() - ultConf < 60000) return;
    ultConf = Date.now();
    try {
      const r = await fetch(location.pathname + '?nv=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const arq = arquivoDoSistema(await r.text());
      if (arq && arq !== atual) { nova = true; tentar(); }
    } catch (e) { /* sem rede: confere de novo depois */ }
  }
  function tentar() {
    if (!nova) return;
    const host = document.getElementById('modalHost'), el = document.activeElement;
    const pw = document.getElementById('lgPw');
    const ok = livreParaRecarregar({
      salvando: salvando(),
      modalAberto: Boolean((host && host.children.length) || document.querySelector('#cpAviso:not([hidden]), dialog[open]')),
      digitando: Boolean((el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.value) || el && el.isContentEditable || (pw && pw.value)),
      oculta: document.hidden,
      parado: Date.now() - ultMexeu > parado,
    });
    if (!ok) return;
    try { sessionStorage.setItem(MARCA, '1'); } catch (e) { /* ok */ }
    location.replace(location.pathname + '?v=' + Date.now() + location.hash);
  }
  setInterval(conferir, intervalo);
  setInterval(tentar, 10000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) tentar(); else conferir(); });
  window.addEventListener('focus', conferir);
  setTimeout(conferir, 30000);
}

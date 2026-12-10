// Ordenar qualquer tabela do sistema clicando no título da coluna (pedido do Lucca, 10/12/2026).
// Vale para todas as tabelas das telas e dos modais, sem cada tela precisar implementar:
//  - 1º clique ordena crescente, 2º decrescente, 3º volta à ordem original da tela;
//  - reconhece número (R$, pç, %), data (dd/mm ou dd/mm/aaaa) e texto (com números em ordem natural);
//    célula vazia ou "—" vai sempre para o fim;
//  - linhas de agrupamento e de total (com colspan) ficam no lugar; as linhas entre elas são ordenadas;
//  - a ordem escolhida continua depois que a tela redesenha (vale até sair da tela).
// Ficam de fora as colunas que já têm controle próprio (botão de ordenar ou filtro no título),
// as tabelas com a classe "nosort" e as fichas para impressão.

const PULA = '.nosort, .fa-ficha, .ac-ficha, .fx-doc, .cal, .pr-dt';
const estado = new Map(); // assinatura da tabela -> { col, dir }
let aplicando = false;

const limpa = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const vazio = (s) => !s || /^[—–-]+$/.test(s);

function textoCelula(td){
  if (!td) return '';
  const c = td.querySelector('input:not([type=checkbox]):not([type=hidden]), select, textarea');
  if (c) {
    if (c.tagName === 'SELECT') { const o = c.options[c.selectedIndex]; return limpa(o && o.value !== '' ? o.text : ''); }
    return limpa(c.value);
  }
  return limpa(td.innerText || td.textContent);
}

function comoData(s){
  const m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (m) { let a = m[3] ? +m[3] : 0; if (a && a < 100) a += 2000; return (a || 9000) * 10000 + +m[2] * 100 + +m[1]; }
  const i = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return i ? +i[1] * 10000 + +i[2] * 100 + +i[3] : null;
}

function comoNumero(s){
  // "R$ 1.234,56", "-1.359 pç", "12,5%", "80", "1,2 mil"
  const m = s.replace(/ /g, ' ').match(/^[−-]?\s*(?:R\$\s*)?[−-]?\s*\d[\d.]*(?:,\d+)?\s*(?:%|pç|pçs|peças|mil|mi|d|dias)?$/i);
  if (!m) return null;
  const neg = /^[−-]|R\$\s*[−-]/.test(s);
  let n = parseFloat(s.replace(/[^\d,]/g, '').replace(',', '.'));
  if (isNaN(n)) return null;
  if (/mil$/i.test(s)) n *= 1e3; else if (/mi$/i.test(s)) n *= 1e6;
  return neg ? -n : n;
}

// colunas da tabela: posição real de cada th, considerando colspan/rowspan do cabeçalho
function mapaCabecalho(tabela){
  const linhas = [...(tabela.tHead ? tabela.tHead.rows : [])];
  const grade = [], mapa = new Map();
  linhas.forEach((tr, r) => {
    grade[r] = grade[r] || [];
    let c = 0;
    [...tr.cells].forEach((th) => {
      while (grade[r][c]) c++;
      const cs = th.colSpan || 1, rs = th.rowSpan || 1;
      for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) { grade[r + i] = grade[r + i] || []; grade[r + i][c + j] = th; }
      // só ordena pela coluna de baixo (th que chega na última linha do cabeçalho e ocupa uma coluna)
      if (cs === 1 && r + rs === linhas.length) mapa.set(th, c);
      c += cs;
    });
  });
  return mapa;
}

function colunaDaLinha(tr, col){
  let c = 0;
  for (const td of tr.cells) { const cs = td.colSpan || 1; if (col < c + cs) return cs === 1 ? td : null; c += cs; }
  return null;
}

function assinatura(tabela){
  const tela = (document.body.dataset.vtela || '') + '|' + (tabela.closest('#modalHost') ? 'm' : 'a');
  const ths = tabela.tHead ? [...tabela.tHead.querySelectorAll('th')].map((t) => limpa(t.textContent).replace(/[▲▼↕]/g, '')).join('¦') : '';
  return tela + '|' + ths;
}

function ordenar(tabela, col, dir){
  const corpo = tabela.tBodies[0]; if (!corpo) return;
  const linhas = [...corpo.rows];
  if (!tabela._ordemOriginal || tabela._ordemOriginal.some((r) => r.parentNode !== corpo) || tabela._ordemOriginal.length !== linhas.length) tabela._ordemOriginal = linhas.slice();
  let novas;
  if (!dir) novas = tabela._ordemOriginal.slice();
  else {
    // trechos de linhas "normais" entre linhas de grupo/total (as que não têm a célula da coluna)
    const vals = new Map(), tipos = { n: 0, d: 0, t: 0 };
    linhas.forEach((tr) => { const td = colunaDaLinha(tr, col); if (!td) return; const s = textoCelula(td); vals.set(tr, s);
      if (vazio(s)) return; if (comoData(s) != null) tipos.d++; else if (comoNumero(s) != null) tipos.n++; else tipos.t++; });
    const tipo = tipos.d >= tipos.n && tipos.d >= tipos.t && tipos.d ? 'd' : tipos.n >= tipos.t && tipos.n ? 'n' : 't';
    const chave = (s) => (vazio(s) ? null : tipo === 'd' ? comoData(s) : tipo === 'n' ? comoNumero(s) : s);
    const cmp = (a, b) => {
      const x = chave(vals.get(a)), y = chave(vals.get(b));
      if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
      const r = tipo === 't' ? String(x).localeCompare(String(y), 'pt-BR', { numeric: true, sensitivity: 'base' }) : x - y;
      return dir === 'asc' ? r : -r;
    };
    novas = []; let bloco = [];
    const fecha = () => { novas.push(...bloco.sort(cmp)); bloco = []; };
    linhas.forEach((tr) => { if (vals.has(tr) && !tr.classList.contains('tfix')) bloco.push(tr); else { fecha(); novas.push(tr); } });
    fecha();
  }
  if (novas.every((tr, i) => tr === linhas[i])) return;
  aplicando = true;
  const frag = document.createDocumentFragment(); novas.forEach((tr) => frag.appendChild(tr)); corpo.appendChild(frag);
  aplicando = false;
}

function prepara(raiz){
  raiz.querySelectorAll('table').forEach((tabela) => {
    if (tabela.closest(PULA) || !tabela.tHead || !tabela.tBodies[0]) return;
    if (tabela.querySelector('thead .dsort')) return; // a tela já ordena (Diretoria)
    const mapa = mapaCabecalho(tabela), est = estado.get(assinatura(tabela));
    mapa.forEach((col, th) => {
      if (th.querySelector('button, input, select, a') || !limpa(th.textContent)) return;
      th.classList.add('tsort'); th.tabIndex = 0; th.dataset.tcol = col;
      th.setAttribute('aria-sort', est && est.col === col && est.dir ? (est.dir === 'asc' ? 'ascending' : 'descending') : 'none');
    });
    if (est && est.dir) ordenar(tabela, est.col, est.dir);
  });
}

function clique(th){
  const tabela = th.closest('table'), col = +th.dataset.tcol, k = assinatura(tabela), est = estado.get(k) || {};
  const dir = est.col !== col ? 'asc' : est.dir === 'asc' ? 'desc' : est.dir === 'desc' ? '' : 'asc';
  estado.set(k, { col, dir });
  tabela.querySelectorAll('th.tsort').forEach((t) => t.setAttribute('aria-sort', +t.dataset.tcol === col && dir ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'));
  ordenar(tabela, col, dir);
}

export function iniciarOrdenacao(){
  document.addEventListener('click', (e) => {
    const th = e.target.closest && e.target.closest('th.tsort'); if (!th || e.defaultPrevented) return;
    clique(th);
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('th.tsort')) { e.preventDefault(); clique(e.target); }
  });
  let pend = false, telaAnt = '';
  const agenda = () => {
    if (aplicando || pend) return; pend = true;
    requestAnimationFrame(() => {
      pend = false;
      const t = document.body.dataset.vtela || '';
      if (t !== telaAnt) { telaAnt = t; [...estado.keys()].forEach((k) => { if (!k.startsWith(t + '|')) estado.delete(k); }); }
      ['app', 'modalHost'].forEach((id) => { const r = document.getElementById(id); if (r) prepara(r); });
    });
  };
  ['app', 'modalHost'].forEach((id) => { const r = document.getElementById(id); if (r) new MutationObserver(agenda).observe(r, { childList: true, subtree: true }); });
  agenda();
}

// para os testes
export const _int = { comoData, comoNumero, mapaCabecalho, ordenar, textoCelula };

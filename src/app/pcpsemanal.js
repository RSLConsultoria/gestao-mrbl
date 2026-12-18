// PCP › Faturamento › Semanal: espelho da planilha de faturamento do SharePoint (18/12/2026, pedido do Lucca:
// "um espelho do semanal… por hora nada será preenchido pelo sistema… a semana e o mês no sistema, sendo um espelho
// do SharePoint"). Só leitura: o servidor baixa a planilha (pcp.semanalPlanilha, cache de 10 min) e a tela mostra os
// meses e as semanas como estão lá. Quem altera é a planilha.
import { htmlFichas } from './fichasacab.js';
export const SEMSP_TELAS = ['semsp'];
export const SEMSP_TITULO = { semsp: 'Semanal' };

export function criarPcpSemanal({ view, esc, api, render, toast, money, num }) {
  let dados = null, lendo = false, erro = '';
  const F = () => view.semF || (view.semF = { ano: null, mes: null, q: '' });
  const int = (v) => (v == null || v === '' ? '' : Math.round(+v).toLocaleString('pt-BR'));
  const din = (v) => (v == null || v === '' ? '' : money(+v));
  const dm = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? s.slice(8, 10) + '/' + s.slice(5, 7) : esc(s || ''));
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) + '%' : '');
  const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function ler(forcar){
    if (lendo) return; lendo = true; erro = '';
    api.chamar('pcp.semanalPlanilha', { forcar: !!forcar }).then((r) => {
      dados = r; lendo = false; if (view.tela === 'semsp') render();
      // na leitura pedida pelo botão, avisa o resultado (antes não aparecia nada quando a planilha não tinha mudado)
      if (forcar) toast('Planilha lida às ' + String(r.lidoEm || '').slice(11, 16) + '. O que aparece aqui é a última versão salva no SharePoint.', false);
    }).catch((e) => {
      lendo = false; erro = (e && e.message) || String(e);
      if (dados) { toast('Não consegui ler a planilha de novo: ' + erro, false); erro = ''; }
      if (view.tela === 'semsp') render();
    });
  }

  function cab(sub){
    return '<section class="today"><h1>Semanal</h1><span class="sub">' + sub + '</span></section>';
  }

  function renderSem(app){
    if (!dados) {
      if (!lendo && !erro) ler(false);
      app.innerHTML = cab('Espelho da planilha de faturamento do SharePoint') + (erro
        ? '<section class="panel" style="padding:16px;margin-top:12px"><p><b>Não consegui ler a planilha do SharePoint.</b></p><p class="muted">' + esc(erro) + '</p><button type="button" class="btn" data-sem="ler">Tentar de novo</button></section>'
        : '<div class="carregando" role="status" aria-live="polite"><span class="carr-sp"></span>Lendo a planilha de faturamento no SharePoint…</div>');
      return;
    }
    const f = F(), anos = dados.anos || [];
    if (!anos.length) { app.innerHTML = cab('Espelho da planilha de faturamento do SharePoint') + '<section class="panel" style="padding:16px;margin-top:12px">A planilha não tem abas SEMANAL.</section>'; return; }
    const A = anos.find((a) => a.ano === f.ano) || anos[0]; f.ano = A.ano;
    const M = A.meses.find((m) => m.mes === f.mes && m.nome) || A.meses[0]; f.mes = M ? M.mes : null;
    const lido = dados.lidoEm ? dados.lidoEm.slice(8, 10) + '/' + dados.lidoEm.slice(5, 7) + ' ' + dados.lidoEm.slice(11, 16) : '';
    let h = cab('Espelho da planilha de faturamento do SharePoint · lida ' + esc(lido) + ' · só leitura: quem altera é a planilha');
    h += '<div class="sem-bar"><label>Ano <select data-sem="ano">' + anos.map((a) => '<option value="' + a.ano + '"' + (a.ano === A.ano ? ' selected' : '') + '>' + a.ano + '</option>').join('') + '</select></label>' +
      '<label>Mês <select data-sem="mes">' + A.meses.map((m) => '<option value="' + esc(m.mes) + '"' + (M && m.mes === M.mes ? ' selected' : '') + '>' + esc(m.nome.charAt(0) + m.nome.slice(1).toLowerCase()) + '</option>').join('') + '</select></label>' +
      '<input type="search" data-sem="q" placeholder="Buscar OS, cliente ou peça" value="' + esc(f.q) + '" autocomplete="off">' +
      '<span class="grow"></span><button type="button" class="btn" data-sem="ler"' + (lendo ? ' disabled' : '') + '>' + (lendo ? 'Lendo…' : 'Ler a planilha de novo') + '</button></div>';
    if (!M) { app.innerHTML = h; return; }
    // números do mês, como na linha do mês da planilha
    h += '<div class="kpis sem-kpis">' +
      '<div class="kpi"><span>Faturado no mês</span><b class="num">' + din(M.valor) + '</b><em>' + int(M.pecas) + ' peças</em></div>' +
      '<div class="kpi"><span>Meta do mês</span><b class="num">' + (M.metaValor ? din(M.metaValor) : '—') + '</b><em>' + (M.metaPecas ? int(M.metaPecas) + ' peças · ' : '') + (M.metaValor ? pct(M.valor, M.metaValor) + ' atingido' : '') + '</em></div>' +
      (M.faccoes || []).map((x) => '<div class="kpi"><span>' + esc(x.nome) + '</span><b class="num">' + din(x.valor) + '</b><em>' + int(x.pecas) + ' peças</em></div>').join('') + '</div>';
    const q = norm(f.q).trim();
    const sems = (M.semanas || []).map((w) => ({ w, its: q ? w.itens.filter((x) => norm([x.os, x.marca, x.desc, x.tipo, x.nf, x.oficina].join(' ')).includes(q)) : w.itens })).filter((x) => !q || x.its.length);
    if (!sems.length) h += '<section class="panel" style="padding:16px">' + (q ? 'Nada com essa busca neste mês.' : 'Nenhuma semana neste mês na planilha.') + '</section>';
    // colunas na ordem da planilha (B..P); a cor de cada célula vem da planilha (fonte e fundo)
    const COLS = [[2, 'BP'], [3, 'OS'], [4, 'Marca'], [5, 'Tipo'], [6, 'Descrição do produto'], [7, 'Corte real', 'r'], [8, 'Valor unitário', 'r'], [9, 'Fat. pedido', 'r'],
      [10, 'Qtd faturada', 'r'], [11, 'Faturado', 'r'], [12, 'Data fat.'], [13, 'NF'], [14, 'Data agend.'], [15, 'Data emb.'], [16, 'Oficina']];
    const val = (x, c) => (c === 2 ? esc(x.bp) : c === 3 ? esc(x.os) : c === 4 ? esc(x.marca) : c === 5 ? esc(x.tipo) : c === 6 ? esc(x.desc) : c === 7 ? int(x.corte)
      : c === 8 ? (x.vUnit != null ? din(x.vUnit) : '') : c === 9 ? din(x.pedido) : c === 10 ? int(x.qtd) : c === 11 ? (+x.valor ? din(x.valor) : '') : c === 12 ? dm(x.data)
      : c === 13 ? esc(x.nf) : c === 14 ? dm(x.agend) : c === 15 ? dm(x.emb) : esc(x.oficina));
    const cor = (cs, c) => { const k = cs && cs[c]; return k ? ' style="' + (k[0] ? 'color:#' + k[0] + ';' : '') + (k[1] ? 'background:#' + k[1] : '') + '"' : ''; };
    sems.forEach(({ w, its }) => {
      const t = w.tot || {}, fat = its.filter((x) => +x.qtd > 0).length;
      let corpo = '';
      its.forEach((x) => {
        // linha em branco da planilha = outro local de produção: repete o espaçamento (só sem busca)
        if (!q) for (let g = 0; g < (+x.gap || 0); g++) corpo += '<tr class="sep"><td colspan="' + COLS.length + '"></td></tr>';
        corpo += '<tr>' + COLS.map(([c, , r]) => '<td class="' + (r ? 'r num' : c === 6 || c === 4 || c === 5 || c === 16 ? '' : 'num') + (c === 6 ? ' d' : '') + '"' + cor(x.cores, c) + '>' + val(x, c) + '</td>').join('') + '</tr>';
      });
      h += '<section class="panel sem-w"><div class="sem-wh"><h2>Semana ' + esc(w.titulo || '') + '</h2><small>' + its.length + ' linhas · ' + fat + ' faturadas · pedido ' + din(t.pedido) + ' · faturado ' + din(t.valor) + ' (' + int(t.qtd) + ' pç)' + (t.pedido > 0 ? ' · ' + pct(t.valor, t.pedido) + ' do pedido' : '') + '</small>' +
        '<span class="grow"></span><button type="button" class="btn" data-sem="fichas" data-ano="' + A.ano + '" data-w="' + esc(w.titulo || '') + '">Fichas de acabamento (PDF)</button></div>' +
        '<div class="pscroll"><table class="sem-t"><thead><tr>' + COLS.map(([c, n, r]) => '<th' + (r ? ' class="r"' : '') + cor(w.cab, c) + '>' + n + '</th>').join('') + '</tr></thead><tbody>' + corpo +
        '</tbody><tfoot><tr><td colspan="5"><b>Total da semana</b></td><td class="r num">' + int(t.corte) + '</td><td></td><td class="r num">' + din(t.pedido) + '</td><td class="r num">' + int(t.qtd) + '</td><td class="r num">' + din(t.valor) + '</td><td colspan="5"></td></tr></tfoot></table></div></section>';
    });
    app.innerHTML = h;
  }

  document.addEventListener('change', (e) => {
    const k = e.target && e.target.dataset && e.target.dataset.sem; if (!k || view.tela !== 'semsp') return;
    if (k === 'ano') { F().ano = +e.target.value; F().mes = null; render(); }
    if (k === 'mes') { F().mes = e.target.value; render(); }
  });
  document.addEventListener('input', (e) => {
    if (!(e.target && e.target.dataset && e.target.dataset.sem === 'q') || view.tela !== 'semsp') return;
    F().q = e.target.value; const pos = e.target.selectionStart; render();
    const el = document.querySelector('[data-sem="q"]'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (er) { /* ok */ } }
  });
  // Fichas de acabamento (PDF): abre a janela já no clique (senão o navegador bloqueia), busca os dados no servidor e
  // monta as páginas lá; o botão "Salvar PDF" da janela abre o Imprimir (Destino: Salvar como PDF).
  let gerando = false;
  function fichas(ano, semana){
    if (gerando) return;
    const w = window.open('', '_blank');
    if (!w) { toast('O navegador bloqueou a janela das fichas. Libere as janelas deste site e clique de novo.', false); return; }
    w.document.write('<!DOCTYPE html><meta charset="utf-8"><title>Fichas de acabamento</title><body style="font:15px Arial,sans-serif;padding:24px;color:#102574">' +
      '<b>Fichas de acabamento — semana ' + esc(semana) + '</b><p>Buscando as OS no Ploomes e a previsão de entrega na planilha… pode levar até 1 minuto.</p></body>');
    gerando = true;
    api.chamar('pcp.fichasAcabamento', { ano, semana }).then((r) => {
      gerando = false;
      if (w.closed) return;
      if (!r.grupos || !r.grupos.length) {
        const pr = r.problemas || {};
        w.document.body.innerHTML = '<b>Nenhuma ficha gerada</b><p>Nenhuma OS da semana ' + esc(semana) + ' foi encontrada no funil Produção.</p><ul>' +
          [].concat(pr.naoAchadas || [], pr.erros || []).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>';
        return;
      }
      w.document.open(); w.document.write(htmlFichas(r)); w.document.close();
    }).catch((e) => {
      gerando = false;
      if (!w.closed) w.document.body.innerHTML = '<b>Não consegui gerar as fichas</b><p>' + esc((e && e.message) || String(e)) + '</p>';
    });
  }
  document.addEventListener('click', (e) => {
    const f = e.target.closest && e.target.closest('[data-sem="fichas"]');
    if (f && view.tela === 'semsp') { fichas(+f.dataset.ano, f.dataset.w); return; }
    const b = e.target.closest && e.target.closest('[data-sem="ler"]'); if (!b || view.tela !== 'semsp') return;
    if (lendo) return; ler(true); render();
  });

  return { telas: SEMSP_TELAS, render: renderSem };
}

// PCP › Faturamento › Semanal: espelho da planilha de faturamento do SharePoint (18/12/2026, pedido do Lucca:
// "um espelho do semanal… por hora nada será preenchido pelo sistema… a semana e o mês no sistema, sendo um espelho
// do SharePoint"). Só leitura: o servidor baixa a planilha (pcp.semanalPlanilha, cache de 10 min) e a tela mostra os
// meses e as semanas como estão lá. Quem altera é a planilha.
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
    api.chamar('pcp.semanalPlanilha', { forcar: !!forcar }).then((r) => { dados = r; lendo = false; if (view.tela === 'semsp') render(); })
      .catch((e) => { lendo = false; erro = (e && e.message) || String(e); if (view.tela === 'semsp') render(); });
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
    sems.forEach(({ w, its }) => {
      const t = w.tot || {}, fat = its.filter((x) => +x.qtd > 0).length;
      h += '<section class="panel sem-w"><div class="sem-wh"><h2>Semana ' + esc(w.titulo || '') + '</h2><small>' + its.length + ' linhas · ' + fat + ' faturadas · pedido ' + din(t.pedido) + ' · faturado ' + din(t.valor) + ' (' + int(t.qtd) + ' pç)' + (t.pedido > 0 ? ' · ' + pct(t.valor, t.pedido) + ' do pedido' : '') + '</small></div>' +
        '<div class="pscroll"><table class="sem-t"><thead><tr><th>OS</th><th>Marca</th><th>Tipo</th><th>Descrição</th><th class="r">Corte real</th><th class="r">Valor un.</th><th class="r">Fat. pedido</th><th class="r">Qtd faturada</th><th class="r">Faturado</th><th>Data fat.</th><th>NF</th><th>Agend.</th><th>Oficina</th></tr></thead><tbody>' +
        its.map((x) => '<tr class="' + (+x.qtd > 0 ? 'ok' : 'pend') + '"><td class="num">' + esc(x.os) + '</td><td>' + esc(x.marca) + '</td><td>' + esc(x.tipo) + '</td><td>' + esc(x.desc) + (+x.qtd > 0 ? '' : ' <span class="chip c-open">a faturar</span>') + '</td><td class="r num">' + int(x.corte) + '</td><td class="r num">' + (x.vUnit != null ? esc(num(x.vUnit)) : '') + '</td><td class="r num">' + din(x.pedido) + '</td><td class="r num">' + int(x.qtd) + '</td><td class="r num">' + (+x.valor ? din(x.valor) : '') + '</td><td class="num">' + dm(x.data) + '</td><td class="num">' + esc(x.nf) + '</td><td class="num">' + dm(x.agend) + '</td><td>' + esc(x.oficina) + '</td></tr>').join('') +
        '</tbody><tfoot><tr><td colspan="4"><b>Total da semana</b></td><td class="r num">' + int(t.corte) + '</td><td></td><td class="r num">' + din(t.pedido) + '</td><td class="r num">' + int(t.qtd) + '</td><td class="r num">' + din(t.valor) + '</td><td colspan="4"></td></tr></tfoot></table></div></section>';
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
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-sem="ler"]'); if (!b || view.tela !== 'semsp') return;
    ler(true); render(); toast('Lendo a planilha de faturamento no SharePoint…', false);
  });

  return { telas: SEMSP_TELAS, render: renderSem };
}

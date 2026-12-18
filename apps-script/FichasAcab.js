// PCP › Faturamento › Semanal › "Fichas de acabamento (PDF)" (pedido do Lucca, 18/12/2026).
// Porta do fluxo do n8n "Fichas de Acabamento - Semanal": junta a semana da planilha de faturamento (SharePoint),
// a previsão de entrega da aba "OFF - EM ACABAMENTO", os cards do funil Produção (pela OS) e a última proposta do card
// do campo IdCardProposta. O servidor só busca os dados (a chave do Ploomes fica aqui); o navegador monta as páginas e
// salva o PDF. Só leitura: nada é gravado no Ploomes nem na planilha.
var FICHAS_FUNIL = 60015827;
var FICHAS_CAMPO_OS = 'deal_C06992BA-FF1E-47A8-9330-5242026E691E';
var FICHAS_CAMPOS_DEAL = [
  'deal_BDA9B977-176D-48FD-9F4D-6E8869D8286D', 'deal_648417CD-C1D0-476A-A142-6CE141F9429F', 'deal_B53149A5-FDAB-49C4-85E6-46CC6FB3F0B7',
  'deal_4189FC23-0FDD-4A12-A086-05C5298BEE6A', 'deal_F96D034D-6AB6-4B07-B4B6-C4560BAD5066', 'deal_763F320A-7294-4E4E-A7C8-ABD2A0142A07',
  'deal_1D216763-D28F-4AF0-B53A-0572ED3B7651', 'deal_11634D98-8A42-44A5-BE95-727314BFCE4F', 'deal_61C23BF2-F4AD-47C0-B7B1-1521BE64E2DE',
  'deal_9BC5A42B-449E-4D79-ADA8-FA4FA3412CE8', 'deal_9990FF2B-430A-4A4A-9C82-02E953AE9BAD', 'deal_35D5CCD2-73C2-4FD0-B930-CB8E5BF67EED',
  'deal_6426BE38-F637-473D-A8D3-1300BBBB3D95', 'deal_271B884E-8F37-4B75-8155-4DE0B5F1BAFD', 'deal_2D33816C-0AEB-4E61-A927-DED967E7AE92',
  'deal_55252740-3019-48E7-9C9A-1F13D464E176', 'deal_89CD83A9-03BE-44FA-9F44-B61D49B8750A', 'deal_96474CFD-7B1F-4035-9253-70127756DF0A',
  'deal_64A80021-6CEA-47FD-A565-EB664E0F80B8'
];
var FICHAS_REF = 'deal_BDA9B977-176D-48FD-9F4D-6E8869D8286D';
var FICHAS_ID_PROPOSTA = 'deal_648417CD-C1D0-476A-A142-6CE141F9429F';
var FICHAS_REF_CLIENTE = 'quote_9863B089-6187-460A-8B60-288E9A5EBF7A';
var FICHAS_VALS = 'FieldKey,StringValue,BigStringValue,IntegerValue,DecimalValue,BoolValue,DateTimeValue,ObjectValueId,ObjectValueName';

var FichasAcab = {
  norm_: function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); },
  chaveOs_: function (v) { return String(v == null ? '' : v).replace(/\.0+$/, '').trim().toUpperCase().replace(/^C(?=\d)/, '').replace(/^0+(?=\d)/, ''); },

  // várias leituras no Ploomes, de 3 em 3 (o Ploomes limita as chamadas por minuto). Cada resposta: {value} ou {error}.
  varios_: function (caminhos, chave) {
    var out = [];
    for (var i = 0; i < caminhos.length; i += 3) {
      var lote = caminhos.slice(i, i + 3), reqs = lote.map(function (c) { return { url: PLOOMES_API + c, method: 'get', muteHttpExceptions: true, headers: { 'User-Key': chave } }; });
      var rs = UrlFetchApp.fetchAll(reqs);
      rs.forEach(function (r, k) {
        var cod = r.getResponseCode();
        if (cod === 429) { Utilities.sleep(2000); r = UrlFetchApp.fetch(reqs[k].url, reqs[k]); cod = r.getResponseCode(); }
        if (cod === 401 || cod === 403) throw Auth.erro('ploomes_chave', 'O Ploomes recusou a chave (HTTP ' + cod + '). Confira a PLOOMES_USER_KEY.');
        if (cod >= 300) { out.push({ error: 'HTTP ' + cod + ': ' + String(r.getContentText() || '').slice(0, 120) }); return; }
        try { var j = JSON.parse(r.getContentText() || '{}'); out.push({ value: Array.isArray(j.value) ? j.value : [] }); } catch (e) { out.push({ error: 'resposta inválida do Ploomes' }); }
      });
      if (i + 3 < caminhos.length) Utilities.sleep(500);
    }
    return out;
  },

  // linhas da semana escolhida (só as que têm OS de verdade), com o espaçamento da planilha
  linhasSemana_: function (sem) {
    var out = [], acc = 0;
    (sem.itens || []).forEach(function (x) {
      acc += +x.gap || 0;
      var os = String(x.os || '').replace(/\.0+$/, '').trim();
      if (!/^[A-Z]?\d{3,}$/i.test(os)) { acc += 1; return; }
      out.push({ os: os, bp: x.bp || '', marca: x.marca || '', tipo: x.tipo || '', desc: x.desc || '', corte: x.corte == null ? null : x.corte,
        valor: x.vUnit == null ? null : x.vUnit, fat: x.pedido == null ? null : x.pedido, gap: out.length ? acc : 0,
        pre: /PRE.?PRODU/.test(FichasAcab.norm_(x.tipo)), ordem: out.length });
      acc = 0;
    });
    return out;
  },

  // previsão de entrega da aba "OFF - EM ACABAMENTO": a tabela com mais OS em comum com a semana (empate: título igual ao período)
  previsao_: function (rows, periodo, linhas) {
    var N = FichasAcab.norm_, K = FichasAcab.chaveOs_;
    var titulo = function (row) { for (var i = 0; i < row.length; i++) { var c = N(row[i]); if (/^PREVISAO\s+\d/.test(c)) return c; } return null; };
    var alvo = N(periodo).replace(/\s+/g, ''), blocos = [], atual = null;
    rows.forEach(function (row) {
      row = row || [];
      var t = titulo(row);
      if (t) { atual = { igual: t.replace(/\s+/g, '') === alvo, cOs: -1, cPrev: -1, mapa: {} }; blocos.push(atual); return; }
      if (!atual) return;
      var rr = []; for (var i = 0; i < row.length; i++) rr[i] = N(row[i]);
      var iOs = rr.indexOf('OS'), iPrev = -1; for (var j = 0; j < rr.length; j++) if (/^PREVISAO\s+ENTREGA/.test(rr[j] || '')) { iPrev = j; break; }
      if (iOs >= 0 && iPrev >= 0) { atual.cOs = iOs; atual.cPrev = iPrev; return; }
      if (atual.cOs < 0) return;
      var k = K(row[atual.cOs]); if (!/^\d{3,}$/.test(k)) return;
      var v = row[atual.cPrev];
      if (typeof v === 'number' && v > 40000 && v < 80000) { var d = new Date(Math.round((v - 25569) * 86400000)); v = ('0' + d.getUTCDate()).slice(-2) + '/' + ('0' + (d.getUTCMonth() + 1)).slice(-2); }
      v = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
      if (!(k in atual.mapa) || v) atual.mapa[k] = v;
    });
    var daSemana = {}; linhas.forEach(function (l) { daSemana[K(l.os)] = 1; });
    var melhor = null, melhorN = 0;
    blocos.forEach(function (b) {
      var n = Object.keys(b.mapa).filter(function (k) { return daSemana[k]; }).length;
      if (n > melhorN || (n === melhorN && n > 0 && b.igual && !(melhor && melhor.igual))) { melhor = b; melhorN = n; }
    });
    if (!melhor) throw new Error('nenhuma tabela da aba tem as OS desta semana');
    var out = {}; Object.keys(melhor.mapa).forEach(function (k) { if (melhor.mapa[k]) out[k] = melhor.mapa[k]; });
    return out;
  },

  // a semana começa na semana atual ou na seguinte? (seg a dom; feriado que começa na terça vale)
  conferirSemana_: function (periodo, hojeIso) {
    var h = hojeIso.split('-').map(Number), hoje = Date.UTC(h[0], h[1] - 1, h[2]);
    var dow = (new Date(hoje).getUTCDay() + 6) % 7, segAtual = hoje - dow * 864e5, segProx = segAtual + 7 * 864e5;
    var m = FichasAcab.norm_(periodo).match(/(\d{1,2})(?:\/(\d{1,2}))?\s*A\s*(\d{1,2})\/(\d{1,2})/);
    var ok = false;
    if (m) {
      var mes = Number(m[2] || m[4]), ano = h[0];
      if (mes - h[1] > 6) ano -= 1; if (h[1] - mes > 6) ano += 1;
      var ini = Date.UTC(ano, mes - 1, Number(m[1]));
      ok = [segAtual, segProx].some(function (d) { return ini >= d && ini < d + 7 * 864e5; });
    }
    var dd = function (t) { var d = new Date(t); return ('0' + d.getUTCDate()).slice(-2) + '/' + ('0' + (d.getUTCMonth() + 1)).slice(-2); };
    return { semanaOk: ok, avisoSemana: ok ? null : 'A semana escolhida é "' + periodo + '", mas a semana atual começa em ' + dd(segAtual) + ' e a seguinte em ' + dd(segProx) + '.' };
  },

  // cards do funil Produção pela OS (com zeros e "C" à frente) -> grupos por referência MRBL
  agrupar_: function (linhas, resps) {
    var N = FichasAcab.norm_, prop = function (deal, k) { return (deal.OtherProperties || []).filter(function (p) { return p.FieldKey === k; })[0] || {}; };
    var problemas = { naoAchadas: [], variosCards: [], erros: [] }, grupos = {}, ordem = [];
    linhas.forEach(function (l, i) {
      var r = resps[i] || {};
      if (r.error) { problemas.erros.push('OS ' + l.os + ': ' + String(r.error).slice(0, 120)); return; }
      var deals = (r.value || []).slice();
      if (!deals.length) { problemas.naoAchadas.push('OS ' + l.os + ' · ' + l.desc); return; }
      deals.sort(function (a, b) { return ((a.StatusId === 1 ? 0 : 1) - (b.StatusId === 1 ? 0 : 1)) || (b.Id - a.Id); });
      if (deals.length > 1) problemas.variosCards.push('OS ' + l.os + ': ' + deals.length + ' cards no funil Produção (usei o ' + deals[0].Id + ')');
      var deal = deals[0], ref = String(prop(deal, FICHAS_REF).StringValue || '').trim(), chave = ref ? 'REF:' + N(ref) : 'OS:' + l.os;
      if (!grupos[chave]) { grupos[chave] = { ref: ref, linhas: [] }; ordem.push(chave); }
      var c = {}; for (var k in l) c[k] = l[k]; c.deal = deal;
      grupos[chave].linhas.push(c);
    });
    var saida = ordem.map(function (k) {
      var g = grupos[k], naoPre = g.linhas.filter(function (l) { return !l.pre; });
      var linhasFicha = naoPre.length ? naoPre : g.linhas, principal = linhasFicha[0], pc = prop(principal.deal, FICHAS_ID_PROPOSTA);
      var bruto = [pc.StringValue, pc.BigStringValue, pc.IntegerValue].filter(function (v) { return v != null && String(v).trim() !== ''; })[0];
      var mm = /\d{5,}/.exec(String(bruto == null ? '' : bruto));
      return { ref: g.ref, ordem: principal.ordem, principalOs: principal.os, linhas: linhasFicha,
        puladasPre: naoPre.length ? g.linhas.filter(function (l) { return l.pre; }).map(function (l) { return l.os; }) : [],
        campoIdCardProposta: bruto == null ? null : String(bruto).trim(), cardId: mm ? Number(mm[0]) : 0 };
    });
    saida.sort(function (a, b) { return a.ordem - b.ordem; });
    return { grupos: saida, problemas: problemas };
  },

  gerar: function (d, sess) {
    if (!Sync.podePcp(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso ao PCP gera as fichas de acabamento.');
    var ano = +(d && d.ano) || +Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy');
    var arq = PlanilhaFat.arquivos_();
    var abas = PlanilhaFat.lerXlsx_(arq, function (n) { var s = PlanilhaFat.semAcento_(n); return s === 'SEMANAL ' + ano || s === 'OFF - EM ACABAMENTO'; });
    var semanal = abas[Object.keys(abas).filter(function (n) { return /^SEMANAL/.test(PlanilhaFat.semAcento_(n)); })[0]];
    if (!semanal) throw Auth.erro('fichas_sem_aba', 'A planilha de faturamento não tem a aba SEMANAL ' + ano + '.');
    var meses = PlanilhaFat.semanalDe_(semanal, ano), sems = [];
    meses.forEach(function (m) { (m.semanas || []).forEach(function (w) { sems.push(w); }); });
    var alvo = FichasAcab.norm_(d && d.semana), sem = alvo ? sems.filter(function (w) { return FichasAcab.norm_(w.titulo) === alvo; })[0] : sems[0];
    if (!sem) throw Auth.erro('fichas_sem_semana', 'Não achei a semana "' + (d && d.semana) + '" na planilha.');
    var linhas = FichasAcab.linhasSemana_(sem);
    if (!linhas.length) throw Auth.erro('fichas_sem_os', 'A semana ' + sem.titulo + ' não tem nenhuma OS.');
    var periodo = 'PREVISÃO ' + sem.titulo, semana = sem.titulo;

    var previsao = {}, avisoOff = null;
    try {
      var off = abas[Object.keys(abas).filter(function (n) { return PlanilhaFat.semAcento_(n) === 'OFF - EM ACABAMENTO'; })[0]];
      if (!off) throw new Error('aba não encontrada');
      previsao = FichasAcab.previsao_(off, periodo, linhas);
    } catch (e) { avisoOff = 'Previsão de entrega indisponível: não consegui ler a aba "OFF - EM ACABAMENTO" (' + String((e && e.message) || e) + ').'; }

    var chave = Ploomes.chave_();
    var fo = FICHAS_CAMPOS_DEAL.map(function (k) { return "FieldKey eq '" + k + "'"; }).join(' or ');
    var exp = '&$select=Id,Title,ContactName,StatusId,StageId&$expand=' + encodeURIComponent('OtherProperties($filter=' + fo + ';$select=' + FICHAS_VALS + ')');
    var resps = FichasAcab.varios_(linhas.map(function (l) {
      var vs = /^\d+$/.test(l.os) ? [l.os, '0' + l.os, '00' + l.os, 'C' + l.os] : [l.os];
      var f = 'PipelineId eq ' + FICHAS_FUNIL + " and OtherProperties/any(o: o/FieldKey eq '" + FICHAS_CAMPO_OS + "' and (" + vs.map(function (v) { return "o/StringValue eq '" + v.replace(/'/g, "''") + "'"; }).join(' or ') + '))';
      return 'Deals?$filter=' + encodeURIComponent(f) + exp;
    }), chave);
    var ag = FichasAcab.agrupar_(linhas, resps);

    // card da proposta e a última proposta (uma leitura por card/proposta, mesmo que vários grupos repitam)
    var ids = []; ag.grupos.forEach(function (g) { if (g.cardId && ids.indexOf(g.cardId) < 0) ids.push(g.cardId); });
    var cards = {};
    FichasAcab.varios_(ids.map(function (id) { return 'Deals?$filter=Id eq ' + id + '&$select=Id,Title,LastQuoteId'; }), chave)
      .forEach(function (r, i) { cards[ids[i]] = r.error ? { error: r.error } : { card: (r.value || [])[0] || null }; });
    var qids = []; ids.forEach(function (id) { var c = cards[id].card; if (c && c.LastQuoteId && qids.indexOf(c.LastQuoteId) < 0) qids.push(c.LastQuoteId); });
    var quotes = {}, qexp = '&$select=Id,QuoteNumber,DealId&$expand=' + encodeURIComponent('OtherProperties($filter=FieldKey eq \'' + FICHAS_REF_CLIENTE + '\';$select=' + FICHAS_VALS +
      '),Sections($select=Id,Code;$expand=Products($select=Id,ProductName,Ordination;$expand=OtherProperties($select=' + FICHAS_VALS + ')))');
    FichasAcab.varios_(qids.map(function (q) { return 'Quotes?$filter=Id eq ' + q + qexp; }), chave)
      .forEach(function (r, i) { quotes[qids[i]] = r.error ? null : (r.value || [])[0] || null; });
    ag.grupos.forEach(function (g) {
      var c = g.cardId ? cards[g.cardId] : null;
      g.cardErro = !!(c && c.error); g.cardExiste = !!(c && c.card);
      g.quote = c && c.card && c.card.LastQuoteId ? quotes[c.card.LastQuoteId] || null : null;
      // só as seções da ficha de acabamento (aviamento, botão, caseado, embalagem)
      if (g.quote) g.quote.Sections = (g.quote.Sections || []).filter(function (s) { return [6, 7, 8, 9].indexOf(+s.Code) >= 0; });
    });
    var conf = FichasAcab.conferirSemana_(periodo, Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'));
    Logs.registrar(sess.usuario, 'semsp', 'Fichas de acabamento geradas: semana ' + semana + ' (' + ag.grupos.length + ' fichas, ' + linhas.length + ' OS)');
    return { periodo: periodo, semana: semana, semanaOk: conf.semanaOk, avisoSemana: conf.avisoSemana, linhas: linhas, previsao: previsao, avisoOff: avisoOff,
      grupos: ag.grupos, problemas: ag.problemas, totalOs: linhas.length };
  }
};
acao_('pcp.fichasAcabamento', function (d, s) { return FichasAcab.gerar(d, s); });

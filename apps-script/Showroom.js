// Diretoria › Showroom: o catálogo das peças já produzidas (antigo HUB de Peças).
// A aba Showroom é escrita pelos fluxos "HUB Pecas - Sync Completo" e "Sync Incremental" do n8n, a partir do
// Ploomes (uma linha por referência MRBL, colunas pelo nome no cabeçalho); a aba ShowroomLog guarda uma linha por
// rodada. O servidor só lê: nenhuma tela grava nessas abas, e elas não entram no dados.carregar (que fica igual).
// Só quem tem o módulo Diretoria (ou é administrador) recebe o catálogo.
var SHOWROOM_ABA = 'Showroom';
var SHOWROOM_UNIAO = ['tecidos', 'composicoes', 'tipos_tecido', 'marcas_ziper'];
var SHOWROOM_TEXTO = ['ref_mrbl', 'descricao', 'ref_cliente', 'ref_colecao_ano', 'cliente', 'colecao',
  'tipo_demanda', 'produto', 'modelista', 'produzido_por', 'foto_frente', 'foto_costas', 'atualizado_em'];

var Showroom = {
  pode: function (usuario) {
    if (Sync.admins().indexOf(usuario) >= 0) return true;
    var ac = Sync.config().acesso;
    return !!(ac && ac.usuarios && Array.isArray(ac.perfis) && Sync.modsDe_(ac, usuario).indexOf('dir') >= 0);
  },
  texto_: function (v) {
    if (v === null || v === undefined) return '';
    if (Object.prototype.toString.call(v) === '[object Date]') return v.toISOString();
    return String(v).trim();
  },
  numero_: function (v) {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var t = String(v).replace(/R\$|\s/g, ''), n = Number(t.indexOf(',') >= 0 ? t.replace(/\./g, '').replace(',', '.') : t);
    return isFinite(n) ? n : null;
  },
  lista_: function (v) {
    return Showroom.texto_(v).split(';').map(function (s) { return s.trim(); }).filter(function (s) { return s !== ''; });
  },
  json_: function (v) {
    try { var r = JSON.parse(v || '[]'); return Array.isArray(r) ? r : []; } catch (e) { return []; }
  },
  // Linhas da aba (objetos por nome de coluna) -> o catálogo no formato que a tela usa (o mesmo do site antigo).
  montar: function (linhas) {
    var pecas = [];
    (linhas || []).forEach(function (l) {
      if (!l || Showroom.texto_(l.ref_mrbl) === '') return;
      var p = {};
      SHOWROOM_TEXTO.forEach(function (c) { p[c] = Showroom.texto_(l[c]); });
      p.valor_peca = Showroom.numero_(l.valor_peca);
      p.valor_mo = Showroom.numero_(l.valor_mo);
      p.valor_aviamentos = Showroom.numero_(l.valor_aviamentos);
      SHOWROOM_UNIAO.forEach(function (c) { p[c] = Showroom.lista_(l[c]); });
      p.materiais = Showroom.json_(l.materiais_json);
      p.cards = Showroom.json_(l.cards_json);
      if (l._linha) p._linha = l._linha;
      pecas.push(p);
    });
    var todas = pecas;
    pecas = Showroom.semOrfas_(pecas);
    var antigas = todas.filter(function (p) { return pecas.indexOf(p) < 0; });
    // referência maior primeiro: começa pelo ano da coleção, então é "mais nova primeiro"
    pecas.sort(function (a, b) { return a.ref_mrbl < b.ref_mrbl ? 1 : a.ref_mrbl > b.ref_mrbl ? -1 : 0; });
    var maisRecente = pecas.reduce(function (m, p) { return p.atualizado_em > m ? p.atualizado_em : m; }, '');
    return { atualizado_em: maisRecente, total: pecas.length, pecas: pecas, antigas: antigas };
  },
  // Um card do Ploomes é de uma referência só. Quando a referência do card muda no Ploomes (ex.: a coleção passou de
  // 2027 VERÃO para 2027 INVERNO, e 226.21.02564X virou 127.21.02564X), o sync grava a linha nova e a antiga fica
  // na aba. Aqui cada card fica só com a peça atualizada por último; a peça que fica sem nenhum card sai da lista.
  // Empate de data (mesma rodada do sync) não tira nada.
  semOrfas_: function (pecas) {
    var quando = function (p) { var t = new Date(p.atualizado_em).getTime(); return isFinite(t) ? t : 0; };
    var dono = {};
    pecas.forEach(function (p) {
      (Array.isArray(p.cards) ? p.cards : []).forEach(function (c) {
        if (!c || c.id == null) return;
        var k = String(c.id), d = dono[k];
        if (!d || quando(p) > d.t) dono[k] = { p: p, t: quando(p) };
        else if (quando(p) === d.t && d.p !== p) d.empate = true;
      });
    });
    return pecas.filter(function (p) {
      if (!Array.isArray(p.cards) || !p.cards.length) return true;
      p.cards = p.cards.filter(function (c) {
        if (!c || c.id == null) return true;
        var d = dono[String(c.id)];
        return d.p === p || d.empate && quando(p) === d.t;
      });
      return p.cards.length > 0;
    });
  },
  vazio_: function () { var c = Showroom.montar([]); delete c.antigas; return c; },
  carregar: function (sess) {
    if (!Showroom.pode(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso à Diretoria vê o Showroom.');
    var sh = SpreadsheetApp.getActive().getSheetByName(SHOWROOM_ABA);
    if (!sh) return Showroom.vazio_();
    var n = sh.getLastRow(), nc = sh.getLastColumn();
    if (n < 2 || nc < 1) return Showroom.vazio_();
    var cat = Showroom.ler_(sh);
    Showroom.apagarAntigas_(sh, sh.getLastColumn(), cat.antigas);
    delete cat.antigas;
    cat.pecas.forEach(function (p) { delete p._linha; });
    return cat;
  },
  ler_: function (sh) {
    var n = sh.getLastRow(), nc = sh.getLastColumn();
    var vals = sh.getRange(1, 1, n, nc).getValues(), cab = vals.shift().map(function (c) { return String(c).trim(); });
    return Showroom.montar(vals.map(function (r, i) { var o = { _linha: i + 2 }; cab.forEach(function (c, j) { if (c) o[c] = r[j]; }); return o; }));
  },
  // Confere no Ploomes se os cards das peças ainda existem e não estão perdidos. Peça sem nenhum card que exista
  // (card apagado, como uma peça de teste, ou negócio perdido) sai da tela (a linha continua na aba).
  // Card conferido fica 6 horas no cache; lê no Ploomes de 40 em 40. Se faltar card demais (mais de 1 em 5), não
  // apaga nada: é mais provável o Ploomes ter respondido errado do que tanta peça ter sumido.
  conferir: function (sess) {
    if (!Showroom.pode(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso à Diretoria vê o Showroom.');
    var sh = SpreadsheetApp.getActive().getSheetByName(SHOWROOM_ABA);
    if (!sh || sh.getLastRow() < 2) return { removidas: [] };
    var cat = Showroom.ler_(sh), pecas = cat.pecas;
    var ids = [];
    pecas.forEach(function (p) { (Array.isArray(p.cards) ? p.cards : []).forEach(function (c) { var x = parseInt(c && c.id, 10); if (x > 0 && ids.indexOf(x) < 0) ids.push(x); }); });
    if (!ids.length) return { removidas: [] };
    var cache = CacheService.getScriptCache(), vivo = {}, em = cache.getAll(ids.map(function (x) { return 'shok:' + x; })) || {};
    ids.forEach(function (x) { if (em['shok:' + x]) vivo[x] = true; });
    var falta = ids.filter(function (x) { return !vivo[x]; }), chave = falta.length ? Ploomes.chave_() : null, novos = {};
    for (var i = 0; i < falta.length; i += 40) {
      var lote = falta.slice(i, i + 40), f = lote.map(function (x) { return 'Id eq ' + x; }).join(' or ');
      Ploomes.get_('Deals?$filter=' + encodeURIComponent('(' + f + ') and StatusId ne 3') + '&$select=Id&$top=100', chave)
        .forEach(function (d) { vivo[d.Id] = true; novos['shok:' + d.Id] = '1'; });
    }
    try { if (Object.keys(novos).length) cache.putAll(novos, 21600); } catch (e) { /* sem cache: confere de novo da próxima vez */ }
    var mortos = ids.filter(function (x) { return !vivo[x]; });
    if (mortos.length > ids.length / 5) {
      Logs.registrar('sistema', 'showroom', 'Showroom: a conferência no Ploomes não achou ' + mortos.length + ' de ' + ids.length + ' cards; nada foi apagado.');
      return { removidas: [], aviso: 'muitos' };
    }
    var sem = pecas.filter(function (p) {
      var cs = (Array.isArray(p.cards) ? p.cards : []).map(function (c) { return parseInt(c && c.id, 10); }).filter(function (x) { return x > 0; });
      return cs.length && cs.every(function (x) { return !vivo[x]; });
    });
    // por enquanto só esconde da tela: apagar da aba espera a confirmação do Lucca
    return { removidas: sem.map(function (p) { return p.ref_mrbl; }) };
  },
  // Linha antiga de uma referência que mudou no Ploomes (o card já está na linha da referência nova): o conteúdo é
  // apagado na aba, para não ficar dado duplicado. Só limpa a linha (não remove), para não deslocar as linhas
  // enquanto o sync do n8n grava; a linha em branco é ignorada. Fica registrado em Usuários e logs.
  apagarAntigas_: function (sh, nc, antigas) {
    if (!antigas || !antigas.length) return 0;
    var trava = LockService.getScriptLock();
    if (!trava.tryLock(5000)) return 0;
    try {
      antigas.forEach(function (p) { if (p._linha) sh.getRange(p._linha, 1, 1, nc).clearContent(); });
      Logs.registrar('sistema', 'showroom', 'Showroom: ' + antigas.length + (antigas.length === 1 ? ' linha antiga apagada' : ' linhas antigas apagadas') +
        ' (a referência mudou no Ploomes e o card já está na nova): ' + antigas.map(function (p) { return p.ref_mrbl; }).join(', '));
      return antigas.length;
    } finally { trava.releaseLock(); }
  },
  // Fotos anexadas aos cards da peça no Ploomes (aba Anexos do card). Lidas na hora em que a ficha abre, porque o
  // link de cada anexo vem assinado pelo Ploomes e pode expirar; guardadas 10 minutos para reabrir rápido.
  // Só imagens (pelo tipo do arquivo ou, sem tipo, pela extensão do nome).
  anexos: function (sess, d) {
    if (!Showroom.pode(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso à Diretoria vê o Showroom.');
    var ids = ((d && d.cards) || []).map(function (x) { return Math.floor(Number(x)); })
      .filter(function (x, i, a) { return x > 0 && isFinite(x) && a.indexOf(x) === i; }).slice(0, 20);
    if (!ids.length) return { fotos: [] };
    var cache = CacheService.getScriptCache(), ck = 'shanx:' + ids.slice().sort().join(','), em = cache.get(ck);
    if (em) { try { return JSON.parse(em); } catch (e) { /* cache estragado: lê de novo */ } }
    var filtro = ids.map(function (x) { return 'DealId eq ' + x; }).join(' or ');
    var lista = Ploomes.get_('Attachments?$filter=' + encodeURIComponent(filtro) + '&$select=Id,DealId,FileName,ContentType,ContentLength,Url&$orderby=Id%20desc&$top=300', Ploomes.chave_());
    var ehFoto = function (a) {
      var t = String(a.ContentType || '').toLowerCase();
      return t ? t.indexOf('image/') === 0 : /\.(jpe?g|png|webp|gif)$/i.test(String(a.FileName || ''));
    };
    var vistos = {}, fotos = [];
    lista.forEach(function (a) {
      if (!a || !a.Url || !ehFoto(a)) return;
      var chave = String(a.FileName || '') + '|' + (a.ContentLength || '');   // o mesmo arquivo anexado em dois cards entra uma vez
      if (vistos[chave]) return; vistos[chave] = true;
      fotos.push({ id: a.Id, card: a.DealId, nome: String(a.FileName || ''), url: String(a.Url) });
    });
    var r = { fotos: fotos };
    try { cache.put(ck, JSON.stringify(r), 600); } catch (e) { /* grande demais para o cache: só não guarda */ }
    return r;
  },
  // Faturamento por OS da peça (pedido do Lucca, 15/12): cards do funil Produção do Ploomes com a referência MRBL
  // da peça (e os cards que a peça e o PCP já conhecem), lidos na hora, com peças do corte real, "Valor Total - Corte
  // Real", previsão de faturamento, "Será produzido por" e etapa. Negócio perdido não entra. Guardado 10 minutos.
  producao: function (sess, d) {
    if (!Showroom.pode(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso à Diretoria vê o Showroom.');
    var ref = String((d && d.ref) || '').trim().slice(0, 60);
    var ids = ((d && d.cards) || []).map(function (x) { return Math.floor(Number(x)); })
      .filter(function (x, i, a) { return x > 0 && isFinite(x) && a.indexOf(x) === i; }).slice(0, 40);
    if (!ref && !ids.length) return { os: [] };
    var cache = CacheService.getScriptCache(), ck = 'shprod:' + ref + ':' + ids.slice().sort().join(','), em = cache.get(ck.slice(0, 240));
    if (em) { try { return JSON.parse(em); } catch (e) { /* lê de novo */ } }
    var C = PLOOMES_CAMPOS, chave = Ploomes.chave_(), V = Ploomes.valor_;
    var fo = ['os', 'qtd', 'valor', 'prevFat', 'oficina'].map(function (k) { return "FieldKey eq '" + C[k] + "'"; }).join(' or ');
    var resto = '&$select=Id,StatusId&$expand=' + encodeURIComponent('Stage($select=Name),OtherProperties($filter=' + fo + ')') + '&$orderby=Id%20desc&$top=100';
    var base = 'PipelineId eq ' + PLOOMES_FUNIL_PRODUCAO + ' and StatusId ne 3', porId = {}, parcial = false;
    var junta = function (L) { L.forEach(function (x) { if (x && x.Id) porId[x.Id] = x; }); };
    if (ref) {
      try { junta(Ploomes.get_('Deals?$filter=' + encodeURIComponent(base + " and OtherProperties/any(o: o/FieldKey eq '" + C.ref + "' and o/StringValue eq '" + ref.replace(/'/g, "''") + "')") + resto, chave)); }
      catch (e) { parcial = true; }
    }
    if (ids.length) junta(Ploomes.get_('Deals?$filter=' + encodeURIComponent('(' + ids.map(function (x) { return 'Id eq ' + x; }).join(' or ') + ') and ' + base) + resto, chave));
    var os = Object.keys(porId).map(function (k) {
      var x = porId[k];
      return { deal: String(x.Id), os: String(V(x, C.os) || '').trim(), qtd: Ploomes.num_(V(x, C.qtd)), valor: Ploomes.num_(V(x, C.valor)),
        prevFat: Ploomes.data_(V(x, C.prevFat)), oficina: String(V(x, C.oficina) || '').trim().toUpperCase(), etapa: String((x.Stage || {}).Name || '').trim(), status: x.StatusId == null ? null : +x.StatusId };
    });
    var r = { os: os, parcial: parcial };
    if (!parcial) { try { cache.put(ck.slice(0, 240), JSON.stringify(r), 600); } catch (e) { /* sem cache */ } }
    return r;
  }
};

acao_('showroom.carregar', function (d, s) { return Showroom.carregar(s); });
acao_('showroom.anexos', function (d, s) { return Showroom.anexos(s, d); });
acao_('showroom.conferir', function (d, s) { return Showroom.conferir(s); });
acao_('showroom.producao', function (d, s) { return Showroom.producao(s, d); });
// Ficha da peça: a mesma ficha técnica do PCP (páginas da proposta no Ploomes), lida na hora. A proposta vem SEMPRE do
// card do campo "IdCardProposta" (pedido do Lucca, 15/12): a tela manda os cards da peça na ordem de preferência
// (funil Produção mais novo primeiro, que traz o Acabamento da OS) e vale o primeiro que tem o campo preenchido.
// Vêm todas as páginas da proposta: as da ficha do PCP primeiro e, depois do Acabamento, as outras na ordem dela.
acao_('showroom.ficha', function (d, s) {
  if (!Showroom.pode(s.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso à Diretoria vê o Showroom.');
  var ids = ((d && d.cards) || [d && d.card]).map(function (x) { return parseInt(x, 10); })
    .filter(function (x, i, a) { return x > 0 && a.indexOf(x) === i; }).slice(0, 20);
  if (!ids.length) throw Auth.erro('ficha_deal', 'Esta peça não tem card do Ploomes.');
  var L = Ploomes.get_('Deals?$filter=' + encodeURIComponent(ids.map(function (x) { return 'Id eq ' + x; }).join(' or ')) + '&$select=Id&$expand=' +
    encodeURIComponent("OtherProperties($filter=FieldKey eq '" + PLOOMES_CAMPO_ID_PROPOSTA + "')") + '&$top=50', Ploomes.chave_());
  var tem = {};
  L.forEach(function (x) { if (/\d{5,}/.test(String(Ploomes.valor_(x, PLOOMES_CAMPO_ID_PROPOSTA) || ''))) tem[x.Id] = true; });
  var card = ids.filter(function (x) { return tem[x]; })[0];
  if (!card) throw Auth.erro('ficha_sem_proposta', 'Nenhum card desta peça no Ploomes tem o campo "IdCardProposta" preenchido (' + ids.length + (ids.length === 1 ? ' card' : ' cards') + ' conferidos).');
  var r = PloomesFicha.gerar_(card, { todas: true });
  r.cardUsado = card;
  return r;
});

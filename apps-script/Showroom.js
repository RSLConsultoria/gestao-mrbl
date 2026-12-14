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
    pecas.forEach(function (p) { delete p._linha; });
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
    var vals = sh.getRange(1, 1, n, nc).getValues(), cab = vals.shift().map(function (c) { return String(c).trim(); });
    var cat = Showroom.montar(vals.map(function (r, i) { var o = { _linha: i + 2 }; cab.forEach(function (c, j) { if (c) o[c] = r[j]; }); return o; }));
    Showroom.apagarAntigas_(sh, nc, cat.antigas);
    delete cat.antigas;
    return cat;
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
  }
};

acao_('showroom.carregar', function (d, s) { return Showroom.carregar(s); });
acao_('showroom.anexos', function (d, s) { return Showroom.anexos(s, d); });

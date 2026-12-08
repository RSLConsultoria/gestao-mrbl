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
      pecas.push(p);
    });
    // referência maior primeiro: começa pelo ano da coleção, então é "mais nova primeiro"
    pecas.sort(function (a, b) { return a.ref_mrbl < b.ref_mrbl ? 1 : a.ref_mrbl > b.ref_mrbl ? -1 : 0; });
    var maisRecente = pecas.reduce(function (m, p) { return p.atualizado_em > m ? p.atualizado_em : m; }, '');
    return { atualizado_em: maisRecente, total: pecas.length, pecas: pecas };
  },
  carregar: function (sess) {
    if (!Showroom.pode(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso à Diretoria vê o Showroom.');
    var sh = SpreadsheetApp.getActive().getSheetByName(SHOWROOM_ABA);
    if (!sh) return Showroom.montar([]);
    var n = sh.getLastRow(), nc = sh.getLastColumn();
    if (n < 2 || nc < 1) return Showroom.montar([]);
    var vals = sh.getRange(1, 1, n, nc).getValues(), cab = vals.shift().map(function (c) { return String(c).trim(); });
    return Showroom.montar(vals.map(function (r) { var o = {}; cab.forEach(function (c, i) { if (c) o[c] = r[i]; }); return o; }));
  }
};

acao_('showroom.carregar', function (d, s) { return Showroom.carregar(s); });

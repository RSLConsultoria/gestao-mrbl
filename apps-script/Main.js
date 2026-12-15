// Porta de entrada do Web App. O navegador manda POST text/plain com { acao, token, dados }.
var ACOES = {};
function acao_(nome, fn, publica) { ACOES[nome] = { fn: fn, publica: !!publica }; }

function doGet() { return json_({ ok: true, app: 'mrbl-financeiro' }); }

function doPost(e) {
  var res;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var a = ACOES[req.acao];
    if (!a) throw Auth.erro('acao_desconhecida', 'Ação desconhecida: ' + req.acao);
    var sess = null;
    if (!a.publica) {
      sess = Auth.sessao(req.token);
      if (!sess) throw Auth.erro('sessao_expirada', 'Sua sessão expirou. Entre de novo.');
    }
    res = { ok: true, dados: a.fn(req.dados || {}, sess) };
    if (ACOES_MUDAM.indexOf(req.acao) >= 0) { try { res.v = Versao.somar(req.cid, sess ? sess.usuario : '', req.acao); } catch (e) { /* nunca derruba a ação */ } }
  } catch (err) {
    res = { ok: false, codigo: err.codigo || 'erro', erro: err.codigo ? err.message : 'Erro no servidor: ' + err.message };
  }
  return json_(res);
}
// ---- versão dos dados (15/12/2026): cada ação que muda a planilha soma 1 e guarda quem fez (usuário e aba do
// navegador, "cid"). As telas abertas perguntam a versão de tempos em tempos (dados.versao) e recarregam sozinhas
// quando outra pessoa mudou algo, sem precisar de F5.
var ACOES_MUDAM = ['sync.aplicar', 'acao.desfazer', 'config.definir', 'carga.importar', 'depara.aplicar', 'faturamento.importar',
  'historico.importar', 'cmp.migrarHistorico', 'cmp.solicitar', 'pcp.ploomes', 'pcp.etapasPloomes', 'pcp.oficinaPloomes',
  'usuarios.adicionar', 'usuarios.redefinir'];
var Versao = {
  CHAVE: 'mrblVersao', MAX: 60,
  ler: function () {
    try { var v = JSON.parse(PropertiesService.getScriptProperties().getProperty(Versao.CHAVE) || 'null'); if (v && typeof v.n === 'number') return v; } catch (e) { /* vazio */ }
    return { n: 0, hist: [] };
  },
  somar: function (cid, por, acao) {
    var lock = LockService.getScriptLock(), tem = false;
    try { tem = lock.tryLock(3000); } catch (e) { tem = false; }
    try {
      var v = Versao.ler();
      v.n += 1; v.hist = (v.hist || []).concat([{ n: v.n, cid: String(cid || ''), por: String(por || ''), a: acao, em: Date.now() }]).slice(-Versao.MAX);
      PropertiesService.getScriptProperties().setProperty(Versao.CHAVE, JSON.stringify(v));
      return v.n;
    } finally { if (tem) lock.releaseLock(); }
  },
  // o que mudou depois de "desde" feito por outra aba (cid diferente); se "desde" é mais antigo que o histórico guardado, conta como mudou
  desde: function (desde, cid) {
    var v = Versao.ler(), d = Number(desde) || 0, h = v.hist || [];
    var outros = h.filter(function (x) { return x.n > d && x.cid !== String(cid || ''); });
    var perdeu = v.n > d && (!h.length || h[0].n > d + 1);
    var quem = []; outros.forEach(function (x) { if (x.por && quem.indexOf(x.por) < 0) quem.push(x.por); });
    return { n: v.n, outros: outros.length || (perdeu ? 1 : 0), quem: quem };
  }
};
acao_('dados.versao', function (d) { return Versao.desde(d.desde, d.cid); });
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---- ações públicas (sem sessão) ----
acao_('auth.usuarios', function () { return Auth.usuarios(); }, true);
acao_('auth.entrar', function (d) { return Auth.entrar(d); }, true);
acao_('auth.criarSenha', function (d) { return Auth.criarSenha(d); }, true);

// ---- ações com sessão ----
acao_('auth.sair', function (d, s) { Auth.sair(s.token); return true; });
// dados.carregar e as demais ações das telas ficam em Sync.js.

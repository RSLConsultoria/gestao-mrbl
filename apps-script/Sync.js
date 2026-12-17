// Sincronização das telas com a planilha.
// As telas carregam tudo ao entrar (dados.carregar) e, a cada ação, mandam só o que mudou (sync.aplicar).
var ABAS_APP = { Contas: 'contas', Despesas: 'saidas', Entradas: 'entradas', Previsoes: 'previsoes', Fornecedores: 'fornecedores', Clientes: 'clientes', Parcelamentos: 'parcelamentos', Cheques: 'cheques', SaldosBanco: 'saldosBanco', ContasSemData: 'semData', Colaboradores: 'colaboradores', PcpPedidos: 'facp', PcpFollowups: 'pcpFU', PcpSemanas: 'fatSem', PcpFatItens: 'fatItens', PcpOffItens: 'offItens', PcpOffPlo: 'ploOff', CmpPedidos: 'cmpPed', CmpFaltas: 'cmpFal', CmpChaves: 'cmpCh', CmpSuprimentos: 'cmpSup', CmpDevolucoes: 'cmpDev', CmpFornecedores: 'cmpForn', CmpEntrada: 'cmpEnt' };
// Abas e configurações do RH (salários): só vão para quem tem o módulo RH (ou é administrador), e só essas pessoas gravam.
var ABAS_RH = ['Colaboradores'];
var CONFIG_RH = ['rhCfg', 'rhOrgPos'];
// PCP SP (assessorias): só para quem tem o módulo PCP SP (ou é administrador).
var ABAS_PCP = ['PcpPedidos', 'PcpFollowups', 'PcpSemanas', 'PcpFatItens', 'PcpOffItens', 'PcpOffPlo'];
var CONFIG_PCP = ['pcpCap', 'pcpAval', 'pcpPloSync', 'pcpTipos', 'pcpFatMetas', 'pcpEtapaFalta'];
// Compras: só para quem tem o módulo Compras (ou é administrador).
var ABAS_CMP = ['CmpPedidos', 'CmpFaltas', 'CmpChaves', 'CmpSuprimentos', 'CmpDevolucoes', 'CmpFornecedores', 'CmpEntrada'];
var CONFIG_CMP = ['cmpCfg'];
// Carregamento por partes (15/12/2026): ao abrir, o sistema lê só a base (config, usuários, fornecedores, clientes) e
// cada módulo pede a sua parte quando é aberto. A versão guarda, por parte, a última gravação (Versao.pn), para a tela
// saber se a cópia guardada no navegador ainda vale.
var PARTES = ['fin', 'dir', 'rh', 'pcp', 'cmp', 'logs'];
var ABA_PARTE = { Contas: 'fin', Despesas: 'fin', Entradas: 'fin', Previsoes: 'fin', Parcelamentos: 'fin', Cheques: 'fin', SaldosBanco: 'fin',
  ContasSemData: 'fin', DreHistorico: 'fin', FatHistorico: 'dir', Colaboradores: 'rh', PcpPloomes: 'pcp', Logs: 'logs',
  Fornecedores: 'base', Clientes: 'base', Usuarios: 'base', Config: 'base' };
ABAS_PCP.forEach(function (a) { ABA_PARTE[a] = 'pcp'; });
ABAS_CMP.forEach(function (a) { ABA_PARTE[a] = 'cmp'; });
var CONFIG_EDITAVEL = ['cmpCfg', 'prazoOficinas', 'prevRevisao', 'oficinasFixas', 'relFoto', 'dirMetas', 'dirMetaFat', 'dirFatDre', 'dfcFat', 'acesso', 'rhCfg', 'rhOrgPos', 'pcpCap', 'pcpAval', 'pcpFatMetas'];
// Configurações que só administrador grava.
var CONFIG_ADMIN = ['acesso'];

var Sync = {
  // Objeto do app -> linha da aba. Campos sem coluna vão para "extra".
  paraLinha: function (aba, o) {
    var cols = SCHEMA[aba], r = {}, extra = {}, temExtra = false;
    Object.keys(o).forEach(function (k) {
      if (cols.indexOf(k) >= 0) r[k] = o[k];
      else if (o[k] !== undefined) { extra[k] = o[k]; temExtra = true; }
    });
    if (cols.indexOf('extra') >= 0) r.extra = temExtra ? extra : null;
    return r;
  },
  // Linha da aba -> objeto do app.
  doLinha: function (aba, r) {
    var o = {};
    Object.keys(r).forEach(function (k) { if (k !== 'extra' && k !== 'criadoEm' && k !== 'criadoPor' && k !== 'gravadoEm') o[k] = r[k]; });
    if (r.extra && typeof r.extra === 'object') Object.keys(r.extra).forEach(function (k) { o[k] = r.extra[k]; });
    return o;
  },
  config: function () {
    var c = {};
    Db.todos('Config').forEach(function (x) {
      var v = x.valor;
      if (typeof v === 'string' && /^[\[{]/.test(v)) { try { v = JSON.parse(v); } catch (e) { /* texto */ } }
      c[x.chave] = v;
    });
    return c;
  },
  // Administrador = quem tem o módulo Configurações (cfg) nos acessos. Antes de os acessos serem salvos, vale a lista
  // Config.admins (ou Lucca).
  admins: function () {
    var c = Sync.config(), ac = c.acesso;
    if (ac && ac.usuarios && Array.isArray(ac.perfis)) {
      var r = Object.keys(ac.usuarios).filter(function (u) { return Sync.modsDe_(ac, u).indexOf('cfg') >= 0; });
      if (r.length) return r;
    }
    var a = c.admins;
    return Array.isArray(a) && a.length ? a : ['Lucca'];
  },
  modsDe_: function (ac, u) {
    var x = ac.usuarios[u];
    if (!x) return [];
    if (Array.isArray(x.mods)) return x.mods;
    var p = ac.perfis.filter(function (q) { return q.id === x.perfil; })[0];
    return p && Array.isArray(p.mods) ? p.mods : [];
  },
  // Quem vê e grava o RH: administrador ou quem tem o módulo "rh" nos acessos.
  podeRh: function (usuario) {
    if (Sync.admins().indexOf(usuario) >= 0) return true;
    var ac = Sync.config().acesso;
    return !!(ac && ac.usuarios && Array.isArray(ac.perfis) && Sync.modsDe_(ac, usuario).indexOf('rh') >= 0);
  },
  // Quem vê e grava o PCP SP: administrador ou quem tem o módulo "pcpsp" nos acessos.
  podePcp: function (usuario) {
    if (Sync.admins().indexOf(usuario) >= 0) return true;
    var ac = Sync.config().acesso;
    return !!(ac && ac.usuarios && Array.isArray(ac.perfis) && Sync.modsDe_(ac, usuario).indexOf('pcpsp') >= 0);
  },
  // Quem vê e grava Compras: administrador ou quem tem o módulo "cmp" nos acessos.
  podeCmp: function (usuario) {
    if (Sync.admins().indexOf(usuario) >= 0) return true;
    var ac = Sync.config().acesso;
    return !!(ac && ac.usuarios && Array.isArray(ac.perfis) && Sync.modsDe_(ac, usuario).indexOf('cmp') >= 0);
  },
  // partes: lista do que ler além da base (ex.: ['fin', 'pcp']); sem a lista, lê tudo (telas antigas ainda abertas)
  carregar: function (sess, medir, partes) {
    Db.cacheAbas(true);
    try { return Sync.carregar_(sess, medir, Array.isArray(partes) ? partes : PARTES); } finally { Db.cacheAbas(false); }
  },
  carregar_: function (sess, medir, partes) {
    var quer = function (p) { return partes.indexOf(p) >= 0; };
    var t0 = Date.now(), T = [], marca = function (k) { if (medir) T.push([k, Date.now() - t0]); };
    // versão lida antes das abas: se alguém gravar durante a leitura, a tela vê a versão maior e lê de novo
    var V = Versao.ler(), out = { usuario: sess.usuario, hoje: hoje_(), versao: V.n, pn: V.pn || {}, config: Sync.config() };
    var rh = Sync.podeRh(sess.usuario), pcp = Sync.podePcp(sess.usuario), cmp = Sync.podeCmp(sess.usuario);
    marca('config');
    Object.keys(ABAS_APP).forEach(function (aba) {
      if (ABAS_RH.indexOf(aba) >= 0 && !rh) return;
      if (ABAS_PCP.indexOf(aba) >= 0 && !pcp) return;
      if (ABAS_CMP.indexOf(aba) >= 0 && !cmp) return;
      var pt = ABA_PARTE[aba] || 'base'; if (pt !== 'base' && !quer(pt)) return;
      out[ABAS_APP[aba]] = Db.todos(aba).map(function (r) { return Sync.doLinha(aba, r); });
    });
    marca('abas');
    if (!rh) CONFIG_RH.forEach(function (k) { delete out.config[k]; });
    out.rh = rh;
    if (!pcp) CONFIG_PCP.forEach(function (k) { delete out.config[k]; });
    out.pcp = pcp;
    if (pcp && quer('pcp')) out.pcpPlo = Db.todos('PcpPloomes');
    if (!cmp) CONFIG_CMP.forEach(function (k) { delete out.config[k]; });
    out.cmp = cmp;
    marca('pcp');
    if (cmp && quer('cmp')) {
      out.cmpPlo = Compras.plo();
      try { var cb = Compras.carregar(); out.cmpFaltasBase = cb.faltas; out.cmpCaixasBase = cb.caixas; out.cmpRespsBase = cb.resps; }
      catch (e) { out.cmpFaltasBase = []; out.cmpCaixasBase = {}; out.cmpOrigemErro = 'Não consegui ler a planilha do almoxarifado: ' + e.message; }
    }
    marca('compras');
    if (quer('fin')) out.dreHistorico = Db.todos('DreHistorico');
    if (quer('dir')) out.fatHistorico = Db.todos('FatHistorico');
    var admin = Sync.admins().indexOf(sess.usuario) >= 0;
    out.admin = admin;
    out.usuarios = Db.todos('Usuarios').filter(function (u) { return String(u.ativo).toUpperCase() !== 'FALSE'; }).map(function (u) {
      var x = { nome: u.nome, temSenha: !!u.hash };
      if (admin && !u.hash && u.convite) x.convite = String(u.convite);
      return x;
    });
    if (quer('logs')) out.logs = Db.ultimos('Logs', 1000).reverse(); // a aba só cresce: lê só as 1000 mais recentes
    out.partes = partes.filter(function (p) { return PARTES.indexOf(p) >= 0 && (p !== 'rh' || rh) && (p !== 'pcp' || pcp) && (p !== 'cmp' || cmp); });
    marca('fim');
    if (medir) out._tempos = T;
    return out;
  },
  // Pedido das assessorias: a linha do tempo (log) e as fichas de costura (fcost) só crescem. Quem grava com uma cópia
  // antiga do pedido (outra pessoa mexeu nele depois que a tela foi carregada) não apaga o que a outra pessoa registrou:
  // o que já estava gravado e não veio na gravação nova é mantido, na ordem da data. Perda de 15/12 (OS 1961704).
  // Para apagar linhas de propósito (limpeza autorizada), o registro vem com _semJuntar: 1.
  juntaHistorico_: function (velho, novo) {
    var o = JSON.parse(JSON.stringify(novo));
    if (o._semJuntar) { delete o._semJuntar; return o; }
    var lista = function (v) { if (Array.isArray(v)) return v; if (typeof v === 'string' && v.charAt(0) === '[') { try { return JSON.parse(v); } catch (e) { return []; } } return []; };
    [['log', function (x) { return [x.em, x.por, x.txt].join('|'); }], ['fcost', function (x) { return [x.em, x.quem].join('|'); }]].forEach(function (par) {
      var campo = par[0], chave = par[1], va = lista(velho[campo]), nv = lista(o[campo]);
      if (!va.length) return;
      var tem = {}; nv.forEach(function (x) { if (x) tem[chave(x)] = 1; });
      var falta = va.filter(function (x) { return x && typeof x === 'object' && !tem[chave(x)]; });
      if (!falta.length) return;
      o[campo] = nv.concat(falta).sort(function (a, b) { return String(a.em || '').localeCompare(String(b.em || '')); });
    });
    // aviso fixo da OS (17/12): fica o mais recente; uma cópia antiga (sem o aviso ou com aviso mais velho) não apaga
    if (String(velho.avisoEm || '') > String(o.avisoEm || '')) { o.aviso = velho.aviso; o.avisoPor = velho.avisoPor; o.avisoEm = velho.avisoEm; }
    return o;
  },
  // mud: { Contas: { up: [...], del: [ids] }, ..., Config: { prazoOficinas: 20 } }
  aplicar: function (d, sess) {
    var mud = d.mud || {};
    Object.keys(mud).forEach(function (aba) {
      if (aba !== 'Config' && !ABAS_APP[aba]) throw Auth.erro('aba_proibida', 'O app não pode gravar na aba ' + aba + '.');
    });
    // Trava (15/12/2026): uma tela com dados faltando nunca pode apagar metade de uma aba. Mais de 20 exclusões
    // de uma vez e mais de 20% da aba = recusa (a tela avisa e recarrega). Excluir de propósito em massa é pela planilha.
    Object.keys(mud).forEach(function (aba) {
      var del = aba !== 'Config' && mud[aba] && Array.isArray(mud[aba].del) ? mud[aba].del : [];
      if (del.length <= 20) return;
      var total = Db.todos(aba).length;
      if (del.length > total * 0.2) throw Auth.erro('apagar_muito', 'Gravação recusada por segurança: ia apagar ' + del.length + ' de ' + total + ' registros de ' + aba + '. Vou recarregar os dados.');
    });
    var mexeRh = ABAS_RH.some(function (a) { return !!mud[a]; }) || (mud.Config && CONFIG_RH.some(function (k) { return Object.prototype.hasOwnProperty.call(mud.Config, k); }));
    if (mexeRh && !Sync.podeRh(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso ao RH pode mexer nos colaboradores.');
    var mexePcp = ABAS_PCP.some(function (a) { return !!mud[a]; }) || (mud.Config && CONFIG_PCP.some(function (k) { return Object.prototype.hasOwnProperty.call(mud.Config, k); }));
    var mexeCmp = ABAS_CMP.some(function (a) { return !!mud[a]; }) || (mud.Config && CONFIG_CMP.some(function (k) { return Object.prototype.hasOwnProperty.call(mud.Config, k); }));
    if (mexeCmp && !Sync.podeCmp(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso a Compras pode mexer nos pedidos, faltas e devoluções.');
    // excluir pedido ou solicitação de Compras: só o Administrador (10/12/2026)
    if (['CmpPedidos', 'CmpFaltas'].some(function (x) { return mud[x] && (mud[x].del || []).length; }) && Sync.admins().indexOf(sess.usuario) < 0) throw Auth.erro('sem_permissao', 'Só o Administrador exclui pedidos e solicitações de Compras.');
    if (mexePcp && !Sync.podePcp(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso ao PCP pode mexer nos pedidos das assessorias e no faturamento.');
    return mutar_(sess, d.tela || '', function () {
      var agora = agora_(), novosClientes = {};
      Object.keys(ABAS_APP).forEach(function (aba) {
        var m = mud[aba];
        if (!m) return;
        var k = chaveDe_(aba);
        var atuais = {};
        if (SCHEMA[aba].indexOf('criadoEm') >= 0) Db.todos(aba).forEach(function (r) { atuais[String(r[k])] = r; });
        var ups = (m.up || []).map(function (o) {
          if (o[k] === undefined || o[k] === null || o[k] === '') throw Auth.erro('sem_chave', 'Registro sem ' + k + ' na aba ' + aba + '.');
          if (aba === 'PcpPedidos' && atuais[String(o[k])]) o = Sync.juntaHistorico_(Sync.doLinha(aba, atuais[String(o[k])]), o);
          var r = Sync.paraLinha(aba, o), antes = atuais[String(o[k])];
          if (aba === 'Despesas' || aba === 'Entradas') {
            // O responsável é sempre quem estava logado quando lançou; não muda depois.
            r.resp = antes ? antes.resp : sess.usuario;
            r.criadoEm = antes ? antes.criadoEm : agora;
            if (aba === 'Entradas' && r.cli) novosClientes[String(r.cli).trim()] = true;
          }
          if (aba === 'Parcelamentos' || aba === 'Cheques') r.criadoEm = antes ? antes.criadoEm : agora;
          if (aba === 'SaldosBanco') { r.em = agora; r.por = sess.usuario; }
          if (aba === 'ContasSemData') { r.criadoEm = antes ? antes.criadoEm : agora; r.criadoPor = antes ? antes.criadoPor : sess.usuario; }
          if (aba === 'Colaboradores' || ABAS_PCP.indexOf(aba) >= 0) r.criadoEm = antes ? antes.criadoEm : agora;
          if (ABAS_CMP.indexOf(aba) >= 0) r.gravadoEm = agora;
          if (aba === 'Contas') { r.criadoEm = antes ? antes.criadoEm : agora; r.criadoPor = antes ? antes.criadoPor : sess.usuario; }
          return r;
        });
        Db.gravarLote(aba, ups, m.del || []);
      });
      var cli = Object.keys(novosClientes).filter(function (n) { return n; });
      if (cli.length) {
        var ja = {};
        Db.todos('Clientes').forEach(function (c) { ja[String(c.nome).toUpperCase()] = true; });
        var faltam = cli.filter(function (n) { return !ja[n.toUpperCase()]; }).map(function (n) { return { nome: n }; });
        if (faltam.length) Db.gravarLote('Clientes', faltam, []);
      }
      if (mud.Config) {
        Object.keys(mud.Config).forEach(function (chave) {
          if (CONFIG_EDITAVEL.indexOf(chave) < 0) throw Auth.erro('config_proibida', 'Configuração não editável pelo app: ' + chave);
          if (CONFIG_ADMIN.indexOf(chave) >= 0) {
            Usuarios.exigirAdmin_(sess);
            var ac = mud.Config[chave];
            if (!ac || !ac.usuarios || !Array.isArray(ac.perfis)) throw Auth.erro('acesso_invalido', 'Acessos em formato inválido.');
            if (!Object.keys(ac.usuarios).some(function (u) { return Sync.modsDe_(ac, u).indexOf('cfg') >= 0; })) throw Auth.erro('acesso_sem_admin', 'Pelo menos um usuário precisa continuar com acesso a Configurações.');
          }
          var v = mud.Config[chave];
          if (v !== null && typeof v === 'object') v = JSON.stringify(v);
          Db.gravarLote('Config', [{ chave: chave, valor: v }], []);
        });
      }
      return { msg: String(d.msg || 'Alteração salva') };
    });
  }
};

// ---- usuários (só administradores) ----
var Usuarios = {
  exigirAdmin_: function (sess) {
    if (Sync.admins().indexOf(sess.usuario) < 0) throw Auth.erro('sem_permissao', 'Só o administrador pode mexer em usuários.');
  },
  convite_: function () {
    var letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    var u = Utilities.getUuid().replace(/-/g, '');
    for (var i = 0; i < 6; i++) s += letras.charAt(parseInt(u.substr(i * 2, 2), 16) % letras.length);
    return s;
  },
  encerrarSessoes_: function (nome) {
    var c = CacheService.getScriptCache();
    Db.todos('Sessoes').filter(function (s) { return s.usuario === nome; }).forEach(function (s) {
      c.remove('s:' + s.token);
      Db.remover('Sessoes', s.token);
    });
  },
  adicionar: function (d, sess) {
    Usuarios.exigirAdmin_(sess);
    var nome = String(d.nome || '').trim();
    if (!nome) throw Auth.erro('nome', 'Informe o nome.');
    if (Db.pegar('Usuarios', nome)) throw Auth.erro('existe', nome + ' já existe.');
    var convite = Usuarios.convite_();
    return mutar_(sess, 'cfg', function () {
      Db.inserir('Usuarios', { nome: nome, convite: convite, ativo: true, criadoEm: agora_() });
      return { msg: 'Usuário ' + nome + ' adicionado', convite: convite };
    });
  },
  redefinir: function (d, sess) {
    Usuarios.exigirAdmin_(sess);
    var nome = String(d.nome || '');
    if (!Db.pegar('Usuarios', nome)) throw Auth.erro('nome', 'Usuário não encontrado.');
    var convite = Usuarios.convite_();
    return mutar_(sess, 'cfg', function () {
      Db.atualizar('Usuarios', nome, { salt: null, hash: null, convite: convite });
      Usuarios.encerrarSessoes_(nome);
      return { msg: 'Senha de ' + nome + ' redefinida', convite: convite };
    });
  }
};

acao_('dados.carregar', function (d, s) { return Sync.carregar(s, !!d.medir && Sync.admins().indexOf(s.usuario) >= 0, d.partes); });
// diagnóstico (só administrador): linhas e tempo de leitura de cada aba
acao_('dados.tempos', function (d, s) {
  if (Sync.admins().indexOf(s.usuario) < 0) throw Auth.erro('sem_permissao', 'Só o administrador.');
  var out = [];
  Db.cacheAbas(true);
  try {
    Object.keys(SCHEMA).forEach(function (aba) {
      var t0 = Date.now(), n = 0, bytes = 0;
      try { var L = Db.todos(aba); n = L.length; bytes = JSON.stringify(L).length; } catch (e) { n = -1; }
      out.push({ aba: aba, linhas: n, kb: Math.round(bytes / 1024), ms: Date.now() - t0 });
    });
  } finally { Db.cacheAbas(false); }
  return out;
});
acao_('sync.aplicar', function (d, s) { return Sync.aplicar(d, s); });
acao_('logs.registrar', function (d, s) { Logs.registrar(s.usuario, String(d.tela || ''), String(d.txt || '').slice(0, 500)); return true; });
acao_('usuarios.adicionar', function (d, s) { return Usuarios.adicionar(d, s); });
acao_('usuarios.redefinir', function (d, s) { return Usuarios.redefinir(d, s); });

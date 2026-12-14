// Compras: faltas do almoxarifado e caixas que saíram com falta, lidas da planilha que o n8n alimenta
// ("MRBL - Acompanhamento falta almoxarifado", abas FALTANTES e CAIXAS GANHAS). Só leitura: o n8n continua
// gravando lá como sempre. O que Compras cria ou muda fica nas abas Cmp* desta planilha.
// O id da planilha de origem pode ser trocado pela propriedade do script CMP_ORIGEM_ID.
var CMP_ORIGEM_PADRAO = '1OauQaEaK3qMwb4gjFAqpTUblnAaAWeFfE-brZNFY2ww';

var Compras = {
  origem_: function () {
    var id = PropertiesService.getScriptProperties().getProperty('CMP_ORIGEM_ID') || CMP_ORIGEM_PADRAO;
    return SpreadsheetApp.openById(id);
  },
  // Aba -> lista de objetos pelo nome da coluna (linha 1). Datas viram texto.
  ler_: function (ss, nome) {
    var sh = ss.getSheetByName(nome);
    if (!sh || sh.getLastRow() < 2) return [];
    var v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), cab = v[0].map(function (c) { return String(c).trim(); });
    return v.slice(1).map(function (r) {
      var o = {};
      cab.forEach(function (c, i) {
        if (!c) return;
        var x = r[i];
        if (Object.prototype.toString.call(x) === '[object Date]') x = Utilities.formatDate(x, 'America/Sao_Paulo', 'yyyy-MM-dd HH:mm');
        o[c] = x;
      });
      return o;
    });
  },
  num_: function (v) {
    if (v === '' || v === null || v === undefined) return null;
    if (typeof v === 'number') return v;
    var n = parseFloat(String(v).replace(/\./g, '').replace(',', '.'));
    return isNaN(n) ? null : n;
  },
  // "2026-08-26 16:05" -> "2026-08-26T16:05"
  dataHora_: function (v) { var s = String(v || '').trim(); return s ? s.replace(' ', 'T').slice(0, 16) : ''; },
  // Seção do card do almoxarifado em três valores fixos (como o n8n grava em FALTANTES).
  secao_: function (s) {
    var n = String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    if (n.indexOf('ACABAMENTO') >= 0) return 'ACABAMENTO';
    if (n.indexOf('COSTURA') >= 0) return 'COSTURA';
    if (n.indexOf('PREPARA') >= 0) return 'PREPARACAO';
    return n;
  },
  // Linha de FALTANTES -> falta do app. Só entram as que ainda faltam (ABERTO ou PARCIAL, com quantidade).
  falta_: function (r) {
    var st = String(r.status || '').toUpperCase().trim();
    if (st !== 'ABERTO' && st !== 'PARCIAL') return null;
    var falta = Compras.num_(r.qtd_falta);
    if (!(falta > 0)) return null;
    var cod = String(r.cor == null ? '' : r.cor).trim(), nome = String(r.nome_cor == null ? '' : r.nome_cor).trim();
    var f = {
      id: String(r.id), os: String(r.os == null ? '' : r.os).trim(), sec: String(r.secao || '').trim() || 'COSTURA', ciclo: String(r.ciclo || '').trim(),
      ref: String(r.referencia || ''), peca: String(r.descricao_peca || ''), cli: String(r.cliente || ''), item: String(r.descricao_item || ''),
      cor: nome ? nome : cod, corCod: nome && /^\d+$/.test(cod) ? cod : '', un: String(r.unidade || '').trim() || 'UN',
      nec: Compras.num_(r.qtd_necessaria), falta: falta, faltaG: Compras.num_(r.qtd_falta_g) || 0,
      lanc: Compras.dataHora_(r.data_separacao || r.data_atualizacao), obs: String(r.obs_almoxarifado || ''), deal: String(r.deal_id || '')
    };
    if (nome && !f.corCod && cod) f.cor = cod + ' ' + nome;
    return f;
  },
  // dados para a carga das telas: faltas abertas e caixas que saíram com falta (chave "OS|SEÇÃO")
  carregar: function () {
    var ss = Compras.origem_();
    var faltas = Compras.ler_(ss, 'FALTANTES').map(Compras.falta_).filter(function (f) { return f && f.os; });
    var caixas = {};
    Compras.ler_(ss, 'CAIXAS GANHAS').forEach(function (r) {
      if (String(r.saiu_com_falta || '').toUpperCase().trim() !== 'SIM' || !r.os) return;
      caixas[String(r.os).trim() + '|' + Compras.secao_(r.caixa)] = { saiuEm: Compras.dataHora_(r.data_ganho) };
    });
    // responsáveis de Compras do software antigo (aba RESPONSAVEIS): valem até alguém mexer na lista em Configurações › Compras
    var resps = Compras.ler_(ss, 'RESPONSAVEIS').filter(function (r) { return r.nome && String(r.ativo || 'SIM').toUpperCase().trim() !== 'NÃO' && String(r.ativo || 'SIM').toUpperCase().trim() !== 'NAO'; }).map(function (r) { return String(r.nome).trim(); });
    return { faltas: faltas, caixas: caixas, resps: resps };
  },
  // Formulário público de suprimentos (solicitar.html, sem login): grava o pedido em CmpEntrada; a tela de Compras
  // transforma cada entrada em solicitação de suprimentos. Proteções: campo isca para robôs, limite de envios por
  // minuto e tamanhos máximos. Ninguém lê dados do sistema por aqui: só as opções do formulário (setores).
  SETORES_PADRAO: ['Corte', 'Costura', 'Acabamento', 'Almoxarifado', 'Expedição', 'Administrativo'],
  UNIDADES: { 'Unidade': 'UN', 'Peça': 'PC', 'Par': 'PAR', 'Caixa': 'CX', 'Pacote': 'PCT', 'Rolo': 'RL', 'Cone': 'cones', 'Metro': 'MT', 'Quilo': 'KG', 'Grama': 'g', 'Litro': 'LT' },
  formOpcoes: function () {
    var c = Sync.config().cmpCfg, st = c && Array.isArray(c.setores) && c.setores.length ? c.setores : Compras.SETORES_PADRAO;
    return { setores: st, unidades: Object.keys(Compras.UNIDADES) };
  },
  solicitar: function (d) {
    var erro = function (m) { return Auth.erro('invalido', m); };
    if (d && String(d.site || '').trim()) return { id: 'ok' };   // isca: robô preencheu o campo escondido
    var cache = CacheService.getScriptCache(), kmin = 'solic:' + Math.floor(Date.now() / 60000), n = Number(cache.get(kmin) || 0);
    if (n >= 15) throw Auth.erro('limite', 'Muitos envios agora. Espere um minuto e tente de novo.');
    var txt = function (v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); };
    var nome = txt(d.nome, 80), setor = txt(d.setor, 40), nec = txt(d.nec, 10), obs = String(d.obs == null ? '' : d.obs).trim().slice(0, 1000);
    if (nome.length < 2) throw erro('Informe seu nome.');
    if (!setor) throw erro('Escolha o setor.');
    if (nec && !/^\d{4}-\d{2}-\d{2}$/.test(nec)) throw erro('Data inválida.');
    var its = Array.isArray(d.itens) ? d.itens : [];
    if (!its.length) throw erro('Inclua pelo menos um item.');
    if (its.length > 40) throw erro('No máximo 40 itens por solicitação.');
    var itens = its.map(function (it, k) {
      var desc = txt(it && it.desc, 200), q = Compras.num_(it && it.qtd), un = txt(it && it.un, 20);
      if (!desc) throw erro('Descreva o item ' + (k + 1) + '.');
      if (!(q > 0) || q > 1000000) throw erro('Confira a quantidade do item ' + (k + 1) + '.');
      if (!Compras.UNIDADES[un]) throw erro('Escolha a unidade do item ' + (k + 1) + '.');
      return { desc: desc, qtd: q, un: un, sigla: Compras.UNIDADES[un] };
    });
    var id = 'W' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
    Db.inserir('CmpEntrada', Sync.paraLinha('CmpEntrada', { id: id, nome: nome, setor: setor, nec: nec, obs: obs, itens: itens, criadoEm: new Date().toISOString() }));
    cache.put(kmin, String(n + 1), 120);
    return { id: id };
  },
  // lead time e previsão de faturamento por OS, dos cards do funil Produção já lidos pelo PCP (aba PcpPloomes)
  plo: function () {
    return Db.todos('PcpPloomes').filter(function (r) { return r.os && (r.lead || r.prevFat); }).map(function (r) {
      return { os: String(r.os), lead: r.lead ? String(r.lead).slice(0, 10) : '', prevFat: r.prevFat ? String(r.prevFat).slice(0, 10) : '' };
    });
  },
  // Histórico do software antigo: PEDIDOS + PEDIDOS_ITENS viram pedidos em CmpPedidos (os que já existem não são mexidos).
  // Pode rodar mais de uma vez. Só administrador.
  migrarHistorico: function (d, sess) {
    if (Sync.admins().indexOf(sess.usuario) < 0) throw Auth.erro('sem_permissao', 'Só o administrador migra o histórico de Compras.');
    var ss = Compras.origem_();
    var ped = Compras.ler_(ss, 'PEDIDOS').filter(function (p) { return p.id && String(p.id) !== 'PED-0000'; });
    var its = Compras.ler_(ss, 'PEDIDOS_ITENS').filter(function (i) { return i.pedido_id && String(i.pedido_id) !== 'PED-0000'; });
    var fal = {};
    Compras.ler_(ss, 'FALTANTES').forEach(function (r) { fal[String(r.id)] = r; });
    var ja = {};
    Db.todos('CmpPedidos').forEach(function (r) { ja[String(r.id)] = true; });
    var ETAPA = { a_pedir: 'aguardando', pedido: 'aguardando', aguardando: 'aguardando', aguardando_entrega: 'aguardando', solicitado: 'aguardando', recebido: 'concluido', concluido: 'concluido', cancelado: 'cancelado' };
    var dt = function (v) { var s = String(v || '').trim(); var m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s); if (m) return m[3] + '-' + m[2] + '-' + m[1]; return s.slice(0, 10); };
    var novos = ped.filter(function (p) { return !ja[String(p.id)]; }).map(function (p) {
      var id = String(p.id), L = its.filter(function (i) { return String(i.pedido_id) === id; });
      var et = String(p.etapa || '').trim().toLowerCase(), etapa = p.concluido_em ? 'concluido' : (ETAPA[et] || 'aguardando');
      var forn = (L.filter(function (i) { return i.fornecedor; })[0] || {}).fornecedor || '';
      var prev = dt(p.previsao) || dt((L.filter(function (i) { return i.previsao; })[0] || {}).previsao);
      var cri = Compras.dataHora_(p.criado_em) || '';
      var o = {
        id: id, solA: String(p.origem || '').toUpperCase().indexOf('CLIENTE') >= 0 ? 'CLIENTE' : 'FORNECEDOR', para: String(p.quem || ''), verup: '', valor: null,
        local: String(p.local || ''), prev: prev, resp: String(p.responsavel || p.criado_por || ''), criadoEm: cri, criadoPor: String(p.criado_por || ''),
        etapa: etapa, etapaDesde: Compras.dataHora_(p.concluido_em || p.atualizado_em || p.criado_em), cotacoes: [], vencedora: '', ger: {}, migrado: 1,
        fornecedor: String(forn), paiId: p.pai ? String(p.pai) : undefined,
        itens: L.map(function (i) {
          var f = fal[String(i.item_id)] || {};
          return { fid: String(i.item_id || ''), os: String(i.os || f.os || ''), sec: String(f.secao || 'COSTURA'), cli: String(f.cliente || ''), peca: String(f.descricao_peca || ''),
            item: String(i.nome || f.descricao_item || ''), cor: String(f.nome_cor || f.cor || ''), corCod: f.nome_cor && /^\d+$/.test(String(f.cor || '')) ? String(f.cor) : '',
            un: String(i.un || f.unidade || 'UN'), qtd: Compras.num_(i.qtd) || 0, prev: dt(i.previsao) || prev, orig: String(f.ciclo || '') === 'PEDIDO' ? 'antes' : 'pos' };
        }),
        log: [{ em: cri || agora_(), por: String(p.criado_por || 'sistema'), txt: 'Pedido do software antigo de compras' + (p.etapa ? ' · etapa ' + p.etapa : '') + (forn ? ' · ' + forn : '') }]
      };
      if (etapa === 'concluido') o.rec = { data: dt(p.concluido_em || p.baixado_em), local: String(p.local || ''), quem: '', em: Compras.dataHora_(p.concluido_em), por: '' };
      return o;
    });
    if (!novos.length) return { msg: 'Nada novo para migrar', n: 0, lidos: ped.length };
    return mutar_(sess, 'cpf', function () {
      Db.gravarLote('CmpPedidos', novos.map(function (o) { var r = Sync.paraLinha('CmpPedidos', o); r.gravadoEm = agora_(); return r; }), []);
      return { msg: 'Compras: ' + novos.length + ' pedidos do software antigo migrados', n: novos.length, lidos: ped.length };
    });
  }
};

acao_('cmp.formOpcoes', function () { return Compras.formOpcoes(); }, true);
acao_('cmp.solicitar', function (d) { return Compras.solicitar(d); }, true);
acao_('cmp.migrarHistorico', function (d, s) { return Compras.migrarHistorico(d, s); });

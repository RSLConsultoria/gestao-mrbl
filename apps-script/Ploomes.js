// PCP SP: leitura do funil Produção do Ploomes (Corte até Faturados).
// A chave da API fica na propriedade do script PLOOMES_USER_KEY (o administrador coloca pelo editor do Apps Script;
// ela nunca vai para o código nem para a planilha). O servidor só lê do Ploomes: alocação, follow-ups e o resto do
// PCP SP ficam no sistema e não voltam para o Ploomes.
// Os cards lidos ficam na aba PcpPloomes (uma linha por card), que o app usa para criar e atualizar os pedidos das
// assessorias (aba PcpPedidos). A leitura acontece quando alguém abre o PCP SP e a última tem mais de 15 minutos,
// ou pelo botão "Atualizar do Ploomes".
var PLOOMES_API = 'https://public-api2.ploomes.com/';
var PLOOMES_FUNIL_PRODUCAO = 60015827;
// Campos do card (os mesmos do fluxo "PCP MRBL - Sincronizar Produção" do n8n).
var PLOOMES_CAMPOS = {
  oficina: 'deal_89DE05E0-467F-4012-9B82-F1E077F968E4',   // "Será produzido por" (usuário do Ploomes; ALOCAR = sem assessoria)
  acordada: 'deal_E53BDEC3-F829-413D-9421-91D5D7411349',  // data combinada com a assessoria
  os: 'deal_C06992BA-FF1E-47A8-9330-5242026E691E',
  inicio: 'deal_92FBE0E7-E136-41BF-AE47-1E427B178727',    // início da costura
  lead: 'deal_1B168E7F-E71D-4895-8A37-D7DB6FD3418D',
  qtd: 'deal_9990FF2B-430A-4A4A-9C82-02E953AE9BAD',       // peças do corte real
  desc: 'deal_B53149A5-FDAB-49C4-85E6-46CC6FB3F0B7',
  ref: 'deal_BDA9B977-176D-48FD-9F4D-6E8869D8286D',
  valor: 'deal_A974EF64-47C5-4E6A-B7BD-30B7B15A437C'      // "Valor Total - Corte Real"
};
var PLOOMES_ETAPAS = [14, 15, 16, 17, 18, 19];   // 14. Corte … 19. Faturados
var PLOOMES_DIAS_FECHADOS = 180;                 // cards ganhos/faturados: só os mexidos nos últimos 180 dias
var PLOOMES_INTERVALO_MIN = 15;

var Ploomes = {
  chave_: function () {
    var k = PropertiesService.getScriptProperties().getProperty('PLOOMES_USER_KEY');
    if (!k) throw Auth.erro('ploomes_sem_chave', 'Falta a chave do Ploomes no servidor. O administrador coloca em Apps Script › Configurações do projeto › Propriedades do script › PLOOMES_USER_KEY.');
    return k;
  },
  get_: function (caminho, chave) {
    var r = UrlFetchApp.fetch(PLOOMES_API + caminho, { method: 'get', muteHttpExceptions: true, headers: { 'User-Key': chave } });
    var cod = r.getResponseCode(), txt = r.getContentText();
    if (cod === 401 || cod === 403) throw Auth.erro('ploomes_chave', 'O Ploomes recusou a chave (HTTP ' + cod + '). Confira a PLOOMES_USER_KEY.');
    if (cod >= 300) throw Auth.erro('ploomes_http', 'O Ploomes respondeu ' + cod + ': ' + String(txt || '').slice(0, 200));
    var j = JSON.parse(txt || '{}');
    return Array.isArray(j.value) ? j.value : [];
  },
  // Valor de um campo personalizado do card, já como texto/número.
  valor_: function (deal, campo) {
    var ps = Array.isArray(deal.OtherProperties) ? deal.OtherProperties : [];
    var p = ps.filter(function (x) { return x && x.FieldKey === campo; })[0];
    if (!p) return '';
    var cs = [p.StringValue, p.BigStringValue, p.UserValueName, p.ObjectValueName, p.IntegerValue, p.DecimalValue, p.DateTimeValue];
    for (var i = 0; i < cs.length; i++) if (cs[i] !== null && cs[i] !== undefined && String(cs[i]).trim() !== '') return cs[i];
    return '';
  },
  data_: function (v) { var m = String(v || '').match(/^(\d{4}-\d{2}-\d{2})/); return m ? m[1] : ''; },
  num_: function (v) {
    if (v === '' || v === null || v === undefined) return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var t = String(v).replace(/R\$|\s/g, ''), x = parseFloat(t.indexOf(',') >= 0 ? t.replace(/\./g, '').replace(',', '.') : t);
    return isFinite(x) ? x : null;
  },
  // número da etapa pelo nome ("17. Costura" -> 17)
  etapaNum_: function (nome) { var m = String(nome || '').match(/^\s*(\d{1,2})\s*[.\-)]/); return m ? +m[1] : null; },
  // card do Ploomes -> linha da aba PcpPloomes
  linha: function (d) {
    var C = PLOOMES_CAMPOS, V = Ploomes.valor_, st = d.Stage || {};
    var of = String(V(d, C.oficina) || '').trim().toUpperCase();
    return {
      deal: String(d.Id), os: String(V(d, C.os) || '').trim(), cli: String(d.ContactName || '').trim().toUpperCase(),
      desc: String(V(d, C.desc) || d.Title || '').trim().toUpperCase(), ref: String(V(d, C.ref) || '').trim(),
      qtd: Ploomes.num_(V(d, C.qtd)), valor: Ploomes.num_(V(d, C.valor)),
      etapa: String(st.Name || '').trim(), etapaOrd: Ploomes.etapaNum_(st.Name),
      oficina: of, acordada: Ploomes.data_(V(d, C.acordada)), inicio: Ploomes.data_(V(d, C.inicio)), lead: String(V(d, C.lead) || ''),
      status: d.StatusId == null ? null : +d.StatusId, atualizado: String(d.LastUpdateDate || '').slice(0, 19)
    };
  },
  buscar_: function (chave) {
    var C = PLOOMES_CAMPOS, campos = Object.keys(C).map(function (k) { return "FieldKey eq '" + C[k] + "'"; }).join(' or ');
    var desde = Utilities.formatDate(new Date(Date.now() - PLOOMES_DIAS_FECHADOS * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd');
    var filtro = 'PipelineId eq ' + PLOOMES_FUNIL_PRODUCAO + ' and StatusId ne 3 and (StatusId eq 1 or LastUpdateDate ge ' + desde + 'T00:00:00-03:00)';
    var base = 'Deals?$filter=' + encodeURIComponent(filtro) + '&$expand=' + encodeURIComponent('OtherProperties($filter=' + campos + '),Stage($select=Id,Name)') +
      '&$select=Id,Title,ContactName,StageId,StatusId,LastUpdateDate&$orderby=Id&$top=300';
    var out = [], skip = 0;
    for (var pg = 0; pg < 40; pg++) {
      var L = Ploomes.get_(base + '&$skip=' + skip, chave);
      out = out.concat(L);
      if (L.length < 300) break;
      skip += 300;
      Utilities.sleep(400);
    }
    return out;
  },
  // Lê o funil e regrava a aba PcpPloomes. Devolve as linhas.
  sincronizar: function (sess) {
    var chave = Ploomes.chave_();
    var linhas = Ploomes.buscar_(chave).map(Ploomes.linha).filter(function (l) { return PLOOMES_ETAPAS.indexOf(l.etapaOrd) >= 0 && l.os; });
    var em = Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd'T'HH:mm");
    var trava = LockService.getScriptLock();
    trava.waitLock(20000);
    try {
      Db.substituir('PcpPloomes', linhas);
      Db.gravarLote('Config', [{ chave: 'pcpPloSync', valor: JSON.stringify({ em: em, n: linhas.length, por: sess ? sess.usuario : 'Sistema' }) }], []);
    } finally { trava.releaseLock(); }
    return { em: em, n: linhas.length };
  },
  ultima_: function () { var c = Sync.config().pcpPloSync; return c && typeof c === 'object' ? c : null; },
  // Lê de novo se a última leitura passou do intervalo (ou se pediram).
  atualizar: function (d, sess) {
    if (!Sync.podePcp(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso ao PCP SP pode ler o Ploomes.');
    var u = Ploomes.ultima_(), velha = !u || !u.em || (Date.now() - new Date(u.em + ':00-03:00').getTime()) > PLOOMES_INTERVALO_MIN * 60000;
    var lida = null;
    if (d && d.forcar || velha) lida = Ploomes.sincronizar(sess);
    return { lida: !!lida, sync: lida || u, plo: Db.todos('PcpPloomes') };
  }
};

acao_('pcp.ploomes', function (d, s) { return Ploomes.atualizar(d, s); });

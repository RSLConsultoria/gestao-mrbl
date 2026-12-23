// PCP SP: leitura do funil Produção do Ploomes (Corte até Faturados).
// A chave da API fica na propriedade do script PLOOMES_USER_KEY (o administrador coloca pelo editor do Apps Script;
// ela nunca vai para o código nem para a planilha).
// Os cards lidos ficam na aba PcpPloomes (uma linha por card), que o app usa para criar e atualizar os pedidos das
// assessorias (aba PcpPedidos). Do sistema voltam para o Ploomes a alocação ("Será produzido por", data combinada e valor pago por peça) e os
// comentários (como registro de interação no card). A leitura acontece quando alguém abre o PCP SP e a última tem mais de 1 hora,
// e de hora em hora enquanto o sistema está aberto.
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
  valor: 'deal_A974EF64-47C5-4E6A-B7BD-30B7B15A437C',     // "Valor Total - Corte Real"
  tipo: 'deal_AE5FF153-734F-4E32-984F-F75F984A8E87',      // "Produto" (produto do grupo Modelo Roupas: "02 - CALÇA")
  vpeca: 'deal_D27D3AFA-BB42-4AFC-9498-63CEA33C5A71',     // "Valor por peça" (base do intervalo da mão de obra: 15% a 25%)
  moPago: 'deal_F44D67AA-0E4F-4DF4-BF29-F253A2679818',    // "Valor pago por peça" (mão de obra da alocação; o sistema grava)
  tipoGrade: 'deal_9BC5A42B-449E-4D79-ADA8-FA4FA3412CE8', // tipo de grade (Numérica 34 a 48, Alfa PP a XG, 1 a 7)
  // datas das etapas (PCP › Produção, espelho do funil)
  corte: 'deal_7B24A588-6DCD-459A-9A34-1EB4942489E0',     // Data do corte
  prepIni: 'deal_EB30D399-E64C-42A0-8161-AEB9DA9DDAE1',   // Início Preparação 1
  prepFim: 'deal_F09C90F1-F7D6-4DDD-8B11-2BAC6C852088',   // Data de conclusão Preparação 1
  ppIni: 'deal_181CB9F8-4B3D-43BE-BD25-174D52A5A7BF',     // Início 1ª Peça
  ppFim: 'deal_BA20A9BF-01BA-4684-A3C5-95F6E3858D5B',     // Data de conclusão da 1ª peça
  costFim: 'deal_AB04E39F-D056-417B-9318-81225FBF04DC',   // Data de conclusão da costura (o início é "inicio")
  acabIni: 'deal_8D1C715A-1549-4C57-89F4-5DFDF1B746CD',   // Início do acabamento
  acabFim: 'deal_44666895-7582-46D4-BD83-97E2D08DE5F1',   // Data de conclusão do acabamento
  prevFat: 'deal_9AFB3264-06FB-4B77-80E2-F02B5A40F3FB',   // Previsão de faturamento
  canal: 'deal_61C23BF2-F4AD-47C0-B7B1-1521BE64E2DE'      // "Canais OS Principal" (Varejo, Atacado, Mostruário…; lido na 2ª consulta)
};
// grade do corte real: campos "Nro Peças NN | X | n Corte Real" (32 a 46), na ordem
var PLOOMES_GRADE = [
  'deal_00B5E98B-3107-4C99-9E18-FC790AA7BDA3', 'deal_6426BE38-F637-473D-A8D3-1300BBBB3D95', 'deal_271B884E-8F37-4B75-8155-4DE0B5F1BAFD',
  'deal_2D33816C-0AEB-4E61-A927-DED967E7AE92', 'deal_55252740-3019-48E7-9C9A-1F13D464E176', 'deal_89CD83A9-03BE-44FA-9F44-B61D49B8750A',
  'deal_96474CFD-7B1F-4035-9253-70127756DF0A', 'deal_64A80021-6CEA-47FD-A565-EB664E0F80B8'
];
// campos de data das etapas (lidos numa segunda consulta, ver buscar_)
var PLOOMES_CAMPOS_DATAS = ['corte', 'prepIni', 'prepFim', 'ppIni', 'ppFim', 'costFim', 'acabIni', 'acabFim', 'prevFat', 'fatData', 'entCli'];
// Campos achados pelo NOME no Ploomes (as chaves deal_… não estavam levantadas). Guardados nas propriedades do script por 1 dia.
// 18/12/2026, pedido do Lucca: "colocar a data de faturamento no software e ele ir para o Ploomes".
var PLOOMES_CAMPOS_POR_NOME = { fatData: 'Data do Faturamento', entCli: 'Data de entrega no cliente' };
var PLOOMES_GRUPO_TIPOS = 'Modelo Roupas';
// Datas de produção (do Corte em diante). Card aberto no funil PCP não pode ter nenhuma: a cópia de um card já produzido
// trazia as datas do original (OS 1988816, cópia de card faturado). Pedido do Lucca, 23/12: "Garanta que não tenha datas
// de produção em cards do PCP. Pode limpar o que estiver preenchido." Data do Faturamento e Entrega no cliente entram pelo nome.
var PLOOMES_DATAS_PRODUCAO = {
  'deal_7B24A588-6DCD-459A-9A34-1EB4942489E0': 'Data do corte', 'deal_074B7ADD-94B0-46E4-90A5-FC9C9E49B0ED': 'Entrada em Corte',
  'deal_00434FD7-07B5-46CB-8590-5890E60554A8': 'Início Etiquetagem/Colagem', 'deal_63455F7D-C1CD-4C5B-BB9A-84063FB4FDEF': 'Conclusão Etiquetagem/Colagem',
  'deal_0D7FBEBC-EFBA-48EF-80D2-2E1274C13330': 'Início Fila de Preparação', 'deal_F0F19583-7C1C-43D7-BCD4-CD46E7AD8DA8': 'Conclusão Fila de Preparação',
  'deal_EB30D399-E64C-42A0-8161-AEB9DA9DDAE1': 'Início Preparação 1', 'deal_F09C90F1-F7D6-4DDD-8B11-2BAC6C852088': 'Conclusão Preparação 1',
  'deal_7EE15907-D0B6-4188-96AC-41E6D9DC0C2F': 'Início Preparação 2', 'deal_58981F06-F344-49DA-91E6-02CA75B9FC77': 'Conclusão Preparação 2',
  'deal_181CB9F8-4B3D-43BE-BD25-174D52A5A7BF': 'Início 1ª Peça', 'deal_BA20A9BF-01BA-4684-A3C5-95F6E3858D5B': 'Conclusão 1ª peça',
  'deal_9D93473C-4D6F-4144-8834-BFEAC191CA4F': 'Início Alocação', 'deal_C96248FB-56DF-44B8-83F6-8D81F25333DB': 'Conclusão Alocação',
  'deal_92FBE0E7-E136-41BF-AE47-1E427B178727': 'Início Costura', 'deal_AB04E39F-D056-417B-9318-81225FBF04DC': 'Conclusão costura',
  'deal_E53BDEC3-F829-413D-9421-91D5D7411349': 'Previsão de entrega combinada da costura',
  'deal_5FA48F10-1381-4794-B51C-7D91DF720828': 'Início Fila Acabamento', 'deal_92B8A683-E00B-47FE-8CDD-3CE2811B0F27': 'Conclusão Fila Acabamento',
  'deal_8D1C715A-1549-4C57-89F4-5DFDF1B746CD': 'Início acabamento', 'deal_44666895-7582-46D4-BD83-97E2D08DE5F1': 'Conclusão acabamento',
  'deal_9AFB3264-06FB-4B77-80E2-F02B5A40F3FB': 'Previsão de faturamento'
};
var PLOOMES_ETAPA_MIN = 11, PLOOMES_ETAPA_MAX = 19;   // Fila Encaixe (funil PCP) … 19. Faturados
// fim do funil PCP entra no processo de produção do sistema, antes do Corte, com nome próprio (Lucca, 17/12).
// Só aparece em PCP › Produção: não vira pedido para alocar e o sistema não mexe nesses cards. Chave: StageId.
var PLOOMES_FUNIL_PCP = 60011710;
var PLOOMES_PCP_ETAPAS = { '60065677': [11, 'Fila Encaixe'], '60054173': [12, 'Em Encaixe'], '60054175': [13, 'Fila de corte'] };
// etapas sem número no nome (Lucca, 17/12) ganham uma posição entre as numeradas, para as regras por número
// (antes da costura, costura, acabamento…) continuarem valendo. Chave: nome sem acento, minúsculo.
var PLOOMES_ETAPAS_SEM_NUMERO = { 'etiquetagem/colagem': 14.3, 'fila de preparacao': 14.6, 'preparacao 2': 15.5, 'alocacao': 16.5, 'fila acabamento': 17.5 };
var PLOOMES_DIAS_FECHADOS = 180;                 // cards ganhos/faturados: só os mexidos nos últimos 180 dias
var PLOOMES_INTERVALO_MIN = 60;               // lido sozinho de hora em hora

var Ploomes = {
  // completa PLOOMES_CAMPOS com as chaves dos campos achados pelo nome (Fields do Negócio)
  camposPorNome_: function (chave) {
    var faltam = Object.keys(PLOOMES_CAMPOS_POR_NOME).filter(function (k) { return !PLOOMES_CAMPOS[k]; });
    if (!faltam.length) return;
    var pr = PropertiesService.getScriptProperties(), g = null;
    try { g = JSON.parse(pr.getProperty('PLOOMES_CAMPOS_NOME') || 'null'); } catch (e) { g = null; }
    if (!g || !(Date.now() - (g.em || 0) < 864e5) || faltam.some(function (k) { return !g[k]; })) {
      var norm = function (x) { return String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); };
      var todos = [];
      try { for (var pg = 0; pg < 10; pg++) { var L = Ploomes.get_('Fields?$filter=EntityId eq 2&$select=Key,Name&$orderby=Id&$top=300&$skip=' + pg * 300, chave); todos = todos.concat(L); if (L.length < 300) break; } }
      catch (e) { return; }
      g = { em: Date.now() };
      Object.keys(PLOOMES_CAMPOS_POR_NOME).forEach(function (k) { var f = todos.filter(function (x) { return norm(x.Name) === norm(PLOOMES_CAMPOS_POR_NOME[k]); })[0]; if (f && f.Key) g[k] = f.Key; });
      try { pr.setProperty('PLOOMES_CAMPOS_NOME', JSON.stringify(g)); } catch (e) { /* ok */ }
    }
    Object.keys(PLOOMES_CAMPOS_POR_NOME).forEach(function (k) { if (g[k]) PLOOMES_CAMPOS[k] = g[k]; });
  },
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
    var cs = [p.StringValue, p.BigStringValue, p.UserValueName, p.ObjectValueName, p.ProductValueName, p.IntegerValue, p.DecimalValue, p.DateTimeValue];
    for (var i = 0; i < cs.length; i++) if (cs[i] !== null && cs[i] !== undefined && String(cs[i]).trim() !== '') return cs[i];
    return '';
  },
  data_: function (v) { var m = String(v || '').match(/^(\d{4}-\d{2}-\d{2})/); return m ? m[1] : ''; },
  // "34=32;36=30;..." (sem ":" para a planilha não ler como hora) só com os tamanhos que têm peça; o rótulo segue o tipo de grade do card
  grade_: function (d) {
    var tipo = PloomesFicha.sem_(Ploomes.valor_(d, PLOOMES_CAMPOS.tipoGrade) || ''), num = ['32', '34', '36', '38', '40', '42', '44', '46'];
    var rot = /ALFA|PP/.test(tipo) ? ['', 'PP', 'P', 'M', 'G', 'GG', 'XG', ''] : /1 A 7/.test(tipo) ? ['', '1', '2', '3', '4', '5', '6', '7'] : num;
    return PLOOMES_GRADE.map(function (k, i) { var q = Ploomes.num_(Ploomes.valor_(d, k)); return q > 0 ? (rot[i] || num[i]) + '=' + Math.round(q) : ''; }).filter(Boolean).join(';');
  },
  num_: function (v) {
    if (v === '' || v === null || v === undefined) return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var t = String(v).replace(/R\$|\s/g, ''), x = parseFloat(t.indexOf(',') >= 0 ? t.replace(/\./g, '').replace(',', '.') : t);
    return isFinite(x) ? x : null;
  },
  // número da etapa pelo nome ("17. Costura" -> 17)
  etapaNum_: function (nome) {
    var m = String(nome || '').match(/^\s*(\d{1,2})\s*[.\-)]/); if (m) return +m[1] >= PLOOMES_ETAPA_CORTE ? +m[1] : null;   // antes do Corte só pelo funil PCP (PLOOMES_PCP_ETAPAS)
    var k = String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    return PLOOMES_ETAPAS_SEM_NUMERO.hasOwnProperty(k) ? PLOOMES_ETAPAS_SEM_NUMERO[k] : null;
  },
  // card do Ploomes -> linha da aba PcpPloomes
  linha: function (d) {
    var C = PLOOMES_CAMPOS, V = Ploomes.valor_, st = d.Stage || {}, pcp = PLOOMES_PCP_ETAPAS[String(d.StageId || st.Id || '')];
    var of = String(V(d, C.oficina) || '').trim().toUpperCase();
    return {
      deal: String(d.Id), os: String(V(d, C.os) || (String(d.Title || '').match(/OS:?\s*(\d+)/i) || [])[1] || '').trim(), cli: String(d.ContactName || '').trim().toUpperCase(),
      desc: String(V(d, C.desc) || d.Title || '').trim().toUpperCase(), ref: String(V(d, C.ref) || '').trim(),
      qtd: Ploomes.num_(V(d, C.qtd)), valor: Ploomes.num_(V(d, C.valor)),
      etapa: pcp ? pcp[1] : String(st.Name || '').trim(), etapaOrd: pcp ? pcp[0] : Ploomes.etapaNum_(st.Name),
      oficina: of, acordada: Ploomes.data_(V(d, C.acordada)), inicio: Ploomes.data_(V(d, C.inicio)), lead: String(V(d, C.lead) || ''),
      status: d.StatusId == null ? null : +d.StatusId, atualizado: String(d.LastUpdateDate || '').slice(0, 19),
      tipo: String(V(d, C.tipo) || '').trim(), contato: d.ContactId == null ? null : d.ContactId, vpeca: Ploomes.num_(V(d, C.vpeca)),
      grade: Ploomes.grade_(d),
      corte: Ploomes.data_(V(d, C.corte)), prepIni: Ploomes.data_(V(d, C.prepIni)), prepFim: Ploomes.data_(V(d, C.prepFim)), ppIni: Ploomes.data_(V(d, C.ppIni)), ppFim: Ploomes.data_(V(d, C.ppFim)),
      costFim: Ploomes.data_(V(d, C.costFim)), acabIni: Ploomes.data_(V(d, C.acabIni)), acabFim: Ploomes.data_(V(d, C.acabFim)), prevFat: Ploomes.data_(V(d, C.prevFat)),
      fatData: C.fatData ? Ploomes.data_(V(d, C.fatData)) : '', entCli: C.entCli ? Ploomes.data_(V(d, C.entCli)) : '',
      canal: String(V(d, C.canal) || '').replace(/\s*\.\s*$/, '').trim(),
      // desde quando o card está na etapa atual ("Dias na etapa" do Ploomes na hora da leitura)
      etapaDesde: d.DaysInStage == null || d.DaysInStage === '' ? '' : Utilities.formatDate(new Date(Date.now() - (+d.DaysInStage) * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd')
    };
  },
  // Lê o funil em duas consultas (campos principais + grade; datas das etapas) e junta pelo Id do card:
  // com os 30 campos numa consulta só, o endereço fica longo demais e o Ploomes responde 404.
  buscar_: function (chave) {
    Ploomes.camposPorNome_(chave);
    // 2ª consulta: datas das etapas e o canal (na 1ª o endereço passaria do limite do Ploomes)
    var C = PLOOMES_CAMPOS, seg = PLOOMES_CAMPOS_DATAS.concat(['canal']), datas = seg.map(function (k) { return C[k]; }).filter(Boolean);
    var principais = Object.keys(C).filter(function (k) { return seg.indexOf(k) < 0; }).map(function (k) { return C[k]; }).concat(PLOOMES_GRADE);
    var desde = Utilities.formatDate(new Date(Date.now() - PLOOMES_DIAS_FECHADOS * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd');
    var filtro = '(PipelineId eq ' + PLOOMES_FUNIL_PRODUCAO + ' and StatusId ne 3 and (StatusId eq 1 or LastUpdateDate ge ' + desde + 'T00:00:00-03:00))'
      + ' or (StatusId eq 1 and (' + Object.keys(PLOOMES_PCP_ETAPAS).map(function (id) { return 'StageId eq ' + id; }).join(' or ') + '))';
    var ler = function (campos, extra, sel) {
      var fo = campos.map(function (k) { return "FieldKey eq '" + k + "'"; }).join(' or ');
      var base = 'Deals?$filter=' + encodeURIComponent(filtro) + '&$expand=' + encodeURIComponent('OtherProperties($filter=' + fo + ')' + extra) + '&$select=' + sel + '&$orderby=Id&$top=300';
      var out = [], skip = 0;
      for (var pg = 0; pg < 40; pg++) {
        var L = Ploomes.get_(base + '&$skip=' + skip, chave);
        out = out.concat(L);
        if (L.length < 300) break;
        skip += 300;
        Utilities.sleep(400);
      }
      return out;
    };
    var cards = ler(principais, ',Stage($select=Id,Name)', 'Id,Title,ContactId,ContactName,StageId,StatusId,LastUpdateDate,DaysInStage');
    var porId = {};
    ler(datas, '', 'Id').forEach(function (d) { porId[String(d.Id)] = d.OtherProperties || []; });
    cards.forEach(function (d) { var x = porId[String(d.Id)]; if (x && x.length) d.OtherProperties = (d.OtherProperties || []).concat(x); });
    return cards;
  },
  // Lê o funil e regrava a aba PcpPloomes. Devolve as linhas.
  sincronizar: function (sess) {
    var chave = Ploomes.chave_();
    var linhas = Ploomes.buscar_(chave).map(Ploomes.linha).filter(function (l) { return l.etapaOrd >= PLOOMES_ETAPA_MIN && l.etapaOrd <= PLOOMES_ETAPA_MAX && l.os; });
    // OS que já tem card no funil Produção não aparece de novo pela etapa do funil PCP
    var naProducao = {}; linhas.forEach(function (l) { if (l.etapaOrd >= PLOOMES_ETAPA_CORTE) naProducao[String(l.os).replace(/^0+/, '')] = 1; });
    linhas = linhas.filter(function (l) { return l.etapaOrd >= PLOOMES_ETAPA_CORTE || !naProducao[String(l.os).replace(/^0+/, '')]; });
    try { Ploomes.limpaDatasPcp_(linhas, chave); } catch (e) { /* a leitura vale mesmo sem a limpeza */ }
    var em = Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd'T'HH:mm");
    // tipos de produto (lista da preferência das assessorias): produtos do grupo Modelo Roupas
    var tipos = null;
    try { tipos = Ploomes.get_('Products?$filter=' + encodeURIComponent("Group/Name eq '" + PLOOMES_GRUPO_TIPOS + "'") + '&$select=Id,Name&$orderby=Name&$top=300', chave).map(function (x) { return String(x.Name || '').trim(); }).filter(Boolean); } catch (e) { tipos = null; }
    var trava = LockService.getScriptLock();
    trava.waitLock(20000);
    try {
      Db.substituir('PcpPloomes', linhas);
      var cfg = [{ chave: 'pcpPloSync', valor: JSON.stringify({ em: em, n: linhas.length, por: sess ? sess.usuario : 'Sistema' }) }];
      if (tipos && tipos.length) cfg.push({ chave: 'pcpTipos', valor: JSON.stringify(tipos) });
      Db.gravarLote('Config', cfg, []);
    } finally { trava.releaseLock(); }
    var acertos = 0; try { acertos = Ploomes.acertaEtapas_(linhas, sess); } catch (e) { /* a leitura vale mesmo sem o acerto */ }
    // faturado = está na planilha de faturamento do SharePoint (Lucca, 18/12); no máximo a cada 30 min
    try { PlanilhaFat.conferir_(linhas, sess, false); } catch (e) {   // o erro entra no log no máximo a cada 6 h
      try { var cErr = CacheService.getScriptCache(); if (!cErr.get('fatplan:erro')) { cErr.put('fatplan:erro', '1', 21600); Logs.registrar('Ploomes', 'facp', 'Planilha de faturamento: não consegui conferir (' + (e && e.message || e) + ')'); } } catch (e2) { /* ok */ } }
    return { em: em, n: linhas.length, acertos: acertos };
  },
  // Card aberto com data de uma etapa mais à frente preenchida no Ploomes (ex.: "Início do acabamento" com o card em
  // 17. Costura) vai para a etapa dessa data; fim do acabamento ou faturamento até hoje → 19. Faturados e ganho.
  // Pedido do Lucca, 16/12 (OS 1968313). Só para frente; até 8 cards por leitura, os que estão mais atrasados primeiro.
  // Apaga no Ploomes as datas de produção de cards abertos do funil PCP (até 15 cards por leitura) e tira das linhas.
  limpaDatasPcp_: function (linhas, chave) {
    var K = Object.keys(PLOOMES_DATAS_PRODUCAO), nome = {}; K.forEach(function (k) { nome[k] = PLOOMES_DATAS_PRODUCAO[k]; });
    try { Ploomes.camposPorNome_(chave); } catch (e) { /* segue sem os campos achados pelo nome */ }
    [['fatData', 'Data do Faturamento'], ['entCli', 'Data de entrega no cliente']].forEach(function (x) { var k = PLOOMES_CAMPOS[x[0]]; if (k && !nome[k]) { K.push(k); nome[k] = x[1]; } });
    var exp = 'OtherProperties($filter=DateTimeValue ne null and (' + K.map(function (k) { return "FieldKey eq '" + k + "'"; }).join(' or ') + ');$select=FieldKey)';
    var f = 'StatusId eq 1 and (' + Object.keys(PLOOMES_PCP_ETAPAS).map(function (id) { return 'StageId eq ' + id; }).join(' or ') + ')';
    var cards = Ploomes.get_('Deals?$filter=' + encodeURIComponent(f) + '&$select=Id,Title,StageId,StatusId&$expand=' + encodeURIComponent(exp) + '&$orderby=Id&$top=300', chave)
      .filter(function (d) { return +d.StatusId === 1 && PLOOMES_PCP_ETAPAS[String(d.StageId)] && (d.OtherProperties || []).some(function (o) { return nome[o.FieldKey]; }); }).slice(0, 15);
    if (!cards.length) return 0;
    var feitos = [], erros = [], porDeal = {};
    linhas.forEach(function (l) { porDeal[String(l.deal)] = l; });
    cards.forEach(function (d) {
      var ks = d.OtherProperties.map(function (o) { return o.FieldKey; }).filter(function (k) { return nome[k]; });
      var r = UrlFetchApp.fetch(PLOOMES_API + 'Deals(' + d.Id + ')?webhooks=false', { method: 'patch', contentType: 'application/json', muteHttpExceptions: true, headers: { 'User-Key': chave },
        payload: JSON.stringify({ OtherProperties: ks.map(function (k) { return { FieldKey: k, DateTimeValue: null }; }) }) });
      var l = porDeal[String(d.Id)], os = l && l.os || String(d.Title || d.Id).replace(/^\D*OS:\s*/, '').split(/\s/)[0];
      if (r.getResponseCode() >= 300) { erros.push('OS ' + os + ' (HTTP ' + r.getResponseCode() + ')'); return; }
      feitos.push('OS ' + os + ' (' + ks.map(function (k) { return nome[k]; }).join(', ') + ')');
      if (l) PLOOMES_CAMPOS_DATAS.concat(['inicio']).forEach(function (c) { l[c] = ''; });
    });
    if (feitos.length) Logs.registrar('Ploomes', 'facp', 'Ploomes: datas de produção apagadas de card do PCP (cópia de outro card): ' + feitos.join('; '));
    if (erros.length) Logs.registrar('Ploomes', 'facp', 'Ploomes: não deu para apagar as datas de produção de card do PCP: ' + erros.join('; '));
    return feitos.length;
  },
  acertaEtapas_: function (linhas, sess) {
    var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'), itens = [], pendCorte = [];
    linhas.forEach(function (l) {
      if (+l.status !== 1 || !l.deal || +l.etapaOrd < PLOOMES_ETAPA_CORTE) return;   // funil PCP: o sistema não mexe
      var alvo = 0, k0 = null;
      Object.keys(PLOOMES_DATAS_ETAPA).forEach(function (k) { var v = String(l[k] || '').slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || (k === 'fatData' && v > hoje)) return;
        if (PLOOMES_DATAS_ETAPA[k] > alvo) { alvo = PLOOMES_DATAS_ETAPA[k]; k0 = k; } });
      var fatOk = /^\d{4}-\d{2}-\d{2}$/.test(String(l.fatData || '').slice(0, 10)) && String(l.fatData).slice(0, 10) <= hoje;
      if (!alvo || !(alvo > +l.etapaOrd || (alvo === PLOOMES_ETAPA_FATURADOS && fatOk))) return;
      // card em Corte nunca avança sozinho: só fica sinalizado no PCP para cobrar quem tem de mover (pedido do Lucca, 16/12)
      if ((+l.etapaOrd || 0) <= PLOOMES_ETAPA_CORTE) { pendCorte.push(String(l.deal)); return; }
      var datas = {}; datas[k0] = String(l[k0]).slice(0, 10); if (fatOk) datas.fatData = String(l.fatData).slice(0, 10);
      itens.push({ deal: String(l.deal), datas: datas, salto: alvo - (+l.etapaOrd || 0) });
    });
    // card que o Ploomes recusou (checklist pendente) espera 6 h antes de tentar de novo, para não travar a fila
    var cache = CacheService.getScriptCache(), chv = function (it) { return 'ploomes:acerto:' + it.deal + ':' + JSON.stringify(it.datas); };
    var esperando = itens.filter(function (it) { return !!cache.get(chv(it)); }).map(function (it) { return it.deal; });
    itens = itens.filter(function (it) { return !cache.get(chv(it)); });
    itens.sort(function (a, b) { return b.salto - a.salto; });
    var lote = itens.slice(0, 8), r = lote.length ? PloomesEtapas.gravar({ itens: lote }, sess, true) : { itens: [] }, pend = [], faltaNova = {};
    (r.itens || []).forEach(function (x) {
      if (!x.erroEtapa && !x.erroGanho) return;
      var it = lote.filter(function (y) { return y.deal === x.deal; })[0]; if (it) cache.put(chv(it), '1', 21600);
      if (x.faltaChecklist) faltaNova[x.deal] = x.faltaChecklist;
      var l = linhas.filter(function (y) { return String(y.deal) === x.deal; })[0] || {};
      pend.push('OS ' + (l.os || x.deal) + ' (' + (x.erroEtapa || x.erroGanho) + ')');
    });
    if (pend.length) Logs.registrar('Ploomes', 'facp', 'Ploomes: não deu para acertar a etapa pelas datas do card: ' + pend.join('; '));
    try { PloomesEtapas.guardaFalta_(pendCorte.concat(esperando, Object.keys(faltaNova)), faltaNova); } catch (e) { /* o alerta sai sem a lista do que falta */ }
    return (r.itens || []).filter(function (x) { return x.ok && ((x.etapaPedida && !x.erroEtapa) || (x.ganhoPedido && x.ganho)); }).length;
  },
  ultima_: function () { var c = Sync.config().pcpPloSync; return c && typeof c === 'object' ? c : null; },
  // Lê de novo se a última leitura passou do intervalo (ou se pediram).
  atualizar: function (d, sess) {
    if (!Sync.podePcp(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso ao PCP SP pode ler o Ploomes.');
    var u = Ploomes.ultima_(), velha = !u || !u.em || (Date.now() - new Date(u.em + ':00-03:00').getTime()) > PLOOMES_INTERVALO_MIN * 60000;
    var lida = null;
    if (d && d.forcar || velha) lida = Ploomes.sincronizar(sess);
    var cf = Sync.config();
    return { lida: !!lida, sync: lida || u, plo: Db.todos('PcpPloomes'), tipos: cf.pcpTipos || [], falta: cf.pcpEtapaFalta && typeof cf.pcpEtapaFalta === 'object' ? cf.pcpEtapaFalta : {} };
  }
};

// ---------- ficha técnica: páginas da proposta do card do campo IdCardProposta ----------
var PLOOMES_CAMPO_ID_PROPOSTA = 'deal_648417CD-C1D0-476A-A142-6CE141F9429F';
// campos do card da OS usados na página de Acabamento (os mesmos do fluxo "Fichas de Acabamento - Semanal")
var PLOOMES_CAMPOS_ACAB = [
  'deal_BDA9B977-176D-48FD-9F4D-6E8869D8286D', 'deal_B53149A5-FDAB-49C4-85E6-46CC6FB3F0B7', 'deal_4189FC23-0FDD-4A12-A086-05C5298BEE6A',
  'deal_F96D034D-6AB6-4B07-B4B6-C4560BAD5066', 'deal_763F320A-7294-4E4E-A7C8-ABD2A0142A07', 'deal_61C23BF2-F4AD-47C0-B7B1-1521BE64E2DE',
  'deal_9BC5A42B-449E-4D79-ADA8-FA4FA3412CE8', 'deal_9990FF2B-430A-4A4A-9C82-02E953AE9BAD', 'deal_35D5CCD2-73C2-4FD0-B930-CB8E5BF67EED',
  'deal_C06992BA-FF1E-47A8-9330-5242026E691E',
  'deal_00B5E98B-3107-4C99-9E18-FC790AA7BDA3',
  'deal_6426BE38-F637-473D-A8D3-1300BBBB3D95', 'deal_271B884E-8F37-4B75-8155-4DE0B5F1BAFD', 'deal_2D33816C-0AEB-4E61-A927-DED967E7AE92',
  'deal_55252740-3019-48E7-9C9A-1F13D464E176', 'deal_89CD83A9-03BE-44FA-9F44-B61D49B8750A', 'deal_96474CFD-7B1F-4035-9253-70127756DF0A',
  'deal_64A80021-6CEA-47FD-A565-EB664E0F80B8'
];
var PLOOMES_PAGINAS_FICHA = ['MATERIA PRIMA', 'PROD - CORTE', 'FICHA DE PRODUCAO'];
// páginas da proposta que não entram na ficha do Showroom (pedido do Lucca, 15/12: "Essa de revisão pode tirar fora")
var PLOOMES_PAGINAS_FORA_SHOWROOM = ['REVISAO'];
var PloomesFicha = {
  sem_: function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); },
  um_: function (caminho, chave) { return Ploomes.get_(caminho, chave)[0] || null; },
  // imagem de campo de anexo do negócio (foto da peça) -> data URI, para a ficha abrir sem login no Ploomes
  imagem_: function (anexoId, chave) {
    var a = PloomesFicha.um_('Attachments?$filter=Id eq ' + anexoId + '&$select=Id,Url,ContentType,ContentLength', chave);
    if (!a || !a.Url || (a.ContentLength && a.ContentLength > 4e6)) return null;
    var r = UrlFetchApp.fetch(a.Url, { muteHttpExceptions: true });
    if (r.getResponseCode() >= 300) r = UrlFetchApp.fetch('https://attachments.ploomes.com/attachments/' + anexoId, { muteHttpExceptions: true, headers: { 'User-Key': chave } });
    if (r.getResponseCode() >= 300) return null;
    return 'data:' + (a.ContentType || 'image/jpeg') + ';base64,' + Utilities.base64Encode(r.getContent());
  },
  // campo de imagem (ex.: "Foto da Piloto - Frente"): o valor é o endereço da imagem no armazenamento do Ploomes
  imagemUrl_: function (url) {
    if (!/^https:\/\//i.test(url || '')) return null;
    var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (r.getResponseCode() >= 300) return null;
    var b = r.getBlob(), bytes = r.getContent();
    if (bytes.length > 6e6) return null;
    return 'data:' + (b.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(bytes);
  },
  // valor de foto de um campo: imagem (endereço) ou anexo
  foto_: function (p, chave) {
    if (p.StringValue && /^https:\/\//i.test(p.StringValue)) return PloomesFicha.imagemUrl_(p.StringValue);
    if (p.AttachmentValueId) return PloomesFicha.imagem_(p.AttachmentValueId, chave);
    return null;
  },
  // As páginas da proposta que não são da ficha do PCP, na ordem da proposta. Lidas de 2 em 2 (a proposta inteira
  // de uma vez volta 500 no Ploomes); a que não vier sozinha sai com o aviso, sem derrubar a ficha.
  outras_: function (base, pgSel, ja, chave) {
    var lista = ((PloomesFicha.um_(base + encodeURIComponent('Pages($select=Id,Name,Ordination)'), chave) || {}).Pages || [])
      .filter(function (pg) { var n = PloomesFicha.sem_(pg.Name); return PLOOMES_PAGINAS_FICHA.indexOf(n) < 0 && PLOOMES_PAGINAS_FORA_SHOWROOM.indexOf(n) < 0; })
      .sort(function (a, b) { return (a.Ordination == null ? 1e9 : a.Ordination) - (b.Ordination == null ? 1e9 : b.Ordination) || a.Id - b.Id; }).slice(0, 30);
    var html = {};
    var ler = function (L) { return ((PloomesFicha.um_(base + encodeURIComponent(pgSel + L.map(function (pg) { return 'Id eq ' + pg.Id; }).join(' or ') + ')'), chave) || {}).Pages || []); };
    for (var i = 0; i < lista.length; i += 2) {
      var lote = lista.slice(i, i + 2), lidas = null;
      try { lidas = ler(lote); } catch (e) { lidas = null; }
      if (!lidas) lidas = [].concat.apply([], lote.map(function (pg) { try { return ler([pg]); } catch (e) { return []; } }));
      lidas.forEach(function (pg) { html[pg.Id] = pg.BodySourceCode || ''; });
    }
    return lista.map(function (pg) { var h = html[pg.Id]; return h === undefined ? { nome: pg.Name, html: '', extra: true, erro: 'O Ploomes não devolveu esta página.' } : { nome: pg.Name, html: h, extra: true }; })
      .filter(function (pg) { return pg.erro || String(pg.html).replace(/<[^>]*>|&nbsp;|\s/g, '') !== '' || /<img\b/i.test(pg.html); });
  },
  montar: function (d, sess) {
    if (!Sync.podePcp(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso ao PCP SP pode gerar a ficha.');
    return PloomesFicha.gerar_(d && d.deal);
  },
  // opc.todas (Showroom): além das páginas da ficha do PCP, as outras páginas da proposta, na ordem dela (marcadas extra)
  gerar_: function (idCard, opc) {
    var chave = Ploomes.chave_(), dealId = parseInt(idCard, 10);
    if (!dealId) throw Auth.erro('ficha_deal', 'Este pedido não tem card do Ploomes.');
    var deal = PloomesFicha.um_('Deals?$filter=Id eq ' + dealId + '&$select=Id,Title&$expand=' + encodeURIComponent("OtherProperties($filter=FieldKey eq '" + PLOOMES_CAMPO_ID_PROPOSTA + "')"), chave);
    if (!deal) throw Auth.erro('ficha_deal', 'O card ' + dealId + ' não foi encontrado no Ploomes.');
    var bruto = String(Ploomes.valor_(deal, PLOOMES_CAMPO_ID_PROPOSTA) || ''), m = bruto.match(/\d{5,}/);
    // a proposta vem sempre do card do campo "IdCardProposta" (pedido do Lucca, 15/12)
    if (!m) throw Auth.erro('ficha_sem_proposta', bruto ? 'O campo "IdCardProposta" do card tem um valor inválido (' + bruto + ').' : 'O campo "IdCardProposta" do card está vazio: não sei de qual card puxar a proposta.');
    var card = PloomesFicha.um_('Deals?$filter=Id eq ' + m[0] + '&$select=Id,LastQuoteId', chave);
    if (!card) throw Auth.erro('ficha_sem_proposta', 'O card ' + m[0] + ' (campo "IdCardProposta") não foi encontrado no Ploomes.');
    if (!card.LastQuoteId) throw Auth.erro('ficha_sem_proposta', 'O card ' + m[0] + ' (campo "IdCardProposta") não tem proposta.');
    var vals = 'FieldKey,StringValue,BigStringValue,IntegerValue,DecimalValue,DateTimeValue,BoolValue,ObjectValueId,ObjectValueName,UserValueName,AttachmentValueId';
    // em partes: a proposta inteira (todas as páginas + produtos) passa do tempo do Ploomes e volta 500
    var base = 'Quotes?$filter=Id eq ' + card.LastQuoteId + '&$select=Id,QuoteNumber,ReviewNumber,Date,DealId&$expand=';
    var pgSel = 'Pages($select=Id,Name,Ordination,BodySourceCode;$filter=';
    var q = PloomesFicha.um_(base + encodeURIComponent('OtherProperties($select=' + vals + '),' + pgSel + "Name eq 'Matéria prima' or Name eq 'PROD - CORTE' or Name eq 'Ficha de Produção')"), chave);
    if (q && !(q.Pages || []).length) {
      // nomes escritos de outro jeito no modelo: acha pelos nomes normalizados e busca só essas
      var nomes = (PloomesFicha.um_(base + encodeURIComponent('Pages($select=Id,Name)'), chave) || {}).Pages || [];
      var ids = nomes.filter(function (pg) { return PLOOMES_PAGINAS_FICHA.indexOf(PloomesFicha.sem_(pg.Name)) >= 0; }).map(function (pg) { return 'Id eq ' + pg.Id; });
      if (ids.length) q.Pages = (PloomesFicha.um_(base + encodeURIComponent(pgSel + ids.join(' or ') + ')'), chave) || {}).Pages || [];
    }
    if (q) q.Sections = (PloomesFicha.um_('Quotes?$filter=Id eq ' + card.LastQuoteId + '&$select=Id&$expand=' + encodeURIComponent(
      'Sections($select=Id,Code;$expand=Products($select=Id,ProductName,Ordination,Quantity;$expand=OtherProperties($select=' + vals + '),Product($select=Id;$expand=Lists($select=ListId;$expand=List($select=Name)))))'), chave) || {}).Sections || [];
    if (!q) throw Auth.erro('ficha_sem_proposta', 'Não achei a proposta ' + card.LastQuoteId + ' no Ploomes.');
    var paginas = (q.Pages || []).filter(function (pg) { return PLOOMES_PAGINAS_FICHA.indexOf(PloomesFicha.sem_(pg.Name)) >= 0; })
      .sort(function (a, b) { return PLOOMES_PAGINAS_FICHA.indexOf(PloomesFicha.sem_(a.Name)) - PLOOMES_PAGINAS_FICHA.indexOf(PloomesFicha.sem_(b.Name)); })
      .map(function (pg) { return { nome: pg.Name, html: pg.BodySourceCode || '' }; });
    if (opc && opc.todas) paginas = paginas.concat(PloomesFicha.outras_(base, pgSel, paginas, chave));
    if (!paginas.length) throw Auth.erro('ficha_sem_paginas', 'A proposta ' + (q.QuoteNumber || q.Id) + ' não tem as páginas Matéria prima, PROD - CORTE e Ficha de Produção.');
    // negócio da proposta (os campos do cabeçalho e as listas do negócio vêm dele) e as fotos
    var dq = PloomesFicha.um_('Deals?$filter=Id eq ' + q.DealId + '&$select=Id,Title,ContactName,OriginDealId&$expand=' + encodeURIComponent('Stage($select=Name),OtherProperties($select=' + vals + ')'), chave) || {};
    var chavesImg = {};
    paginas.forEach(function (pg) { (pg.html.match(/<img\b[^>]*\sfield-key="deal_[^"]+"/g) || []).forEach(function (x) { chavesImg[x.match(/field-key="(deal_[^"]+)"/)[1]] = 1; }); });
    var imgs = {};
    dq.OtherProperties = dq.OtherProperties || [];
    var pegaFotos = function (props, copiar) {
      (props || []).forEach(function (p) {
        if (!chavesImg[p.FieldKey] || imgs[p.FieldKey] || !(p.AttachmentValueId || /^https:\/\//i.test(p.StringValue || ''))) return;
        try { var u = PloomesFicha.foto_(p, chave); if (u) { imgs[p.FieldKey] = u; if (copiar) dq.OtherProperties.push({ FieldKey: p.FieldKey, StringValue: p.StringValue, AttachmentValueId: p.AttachmentValueId }); } } catch (e) { /* sem a foto, a ficha sai do mesmo jeito */ }
      });
    };
    pegaFotos(dq.OtherProperties, false);
    // foto que falta no card da proposta: procura no card da OS e no card de origem (desenvolvimento)
    var faltam = Object.keys(chavesImg).filter(function (k) { return !imgs[k]; });
    [dealId, dq.OriginDealId].forEach(function (outro) {
      if (!faltam.length || !outro || String(outro) === String(dq.Id)) return;
      var f = faltam.map(function (k) { return "FieldKey eq '" + k + "'"; }).join(' or ');
      var o = null; try { o = PloomesFicha.um_('Deals?$filter=Id eq ' + outro + '&$select=Id&$expand=' + encodeURIComponent('OtherProperties($filter=' + f + ';$select=FieldKey,StringValue,AttachmentValueId)'), chave); } catch (e) { o = null; }
      if (o) pegaFotos(o.OtherProperties, true);
      faltam = Object.keys(chavesImg).filter(function (k) { return !imgs[k]; });
    });
    delete q.Pages;
    // página de Acabamento: cabeçalho, grade do corte real e moldes vêm do card da OS (como no fluxo "Fichas de Acabamento" do n8n)
    var os = null;
    try {
      var fo = PLOOMES_CAMPOS_ACAB.map(function (k) { return "FieldKey eq '" + k + "'"; }).join(' or ');
      os = PloomesFicha.um_('Deals?$filter=Id eq ' + dealId + '&$select=Id,Title,ContactName&$expand=' + encodeURIComponent('OtherProperties($filter=' + fo + ';$select=' + vals + ')'), chave);
    } catch (e) { os = null; }
    return { os: os ? { Id: os.Id, Title: os.Title, ContactName: os.ContactName, OtherProperties: os.OtherProperties || [] } : null, proposta: { id: q.Id, numero: q.QuoteNumber, revisao: q.ReviewNumber, card: card.Id }, quote: q, deal: { Id: dq.Id, Title: dq.Title, ContactName: dq.ContactName, Stage: dq.Stage, OtherProperties: dq.OtherProperties || [] }, paginas: paginas, imgs: imgs };
  }
};
acao_('pcp.ficha', function (d, s) { return PloomesFicha.montar(d, s); });

// ---------- fotos da peça (frente e costas) para a alocação (pedido do Lucca, 17/12) ----------
// Mesmos campos da ficha técnica. Procura no card da OS, depois no card da proposta (IdCardProposta) e no de origem.
// Imagem com endereço público vai como endereço (o navegador baixa direto); anexo vai como imagem embutida.
var PLOOMES_FOTOS = { frente: 'deal_1D216763-D28F-4AF0-B53A-0572ED3B7651', costas: 'deal_11634D98-8A42-44A5-BE95-727314BFCE4F' };
var PloomesFotos = {
  buscar: function (d, sess) {
    if (!Sync.podePcp(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso ao PCP SP vê as fotos.');
    var chave = Ploomes.chave_(), dealId = parseInt(d && d.deal, 10), out = { frente: null, costas: null }, vistos = {};
    if (!dealId) return out;
    var ks = [PLOOMES_FOTOS.frente, PLOOMES_FOTOS.costas, PLOOMES_CAMPO_ID_PROPOSTA];
    var fo = ks.map(function (k) { return "FieldKey eq '" + k + "'"; }).join(' or ');
    var fila = [dealId];
    for (var i = 0; i < fila.length && i < 4 && (!out.frente || !out.costas); i++) {
      var id = fila[i]; if (!id || vistos[id]) continue; vistos[id] = 1;
      var c = null; try { c = PloomesFicha.um_('Deals?$filter=Id eq ' + id + '&$select=Id,OriginDealId&$expand=' + encodeURIComponent('OtherProperties($filter=' + fo + ';$select=FieldKey,StringValue,AttachmentValueId)'), chave); } catch (e) { c = null; }
      if (!c) continue;
      (c.OtherProperties || []).forEach(function (p) {
        var lado = p.FieldKey === PLOOMES_FOTOS.frente ? 'frente' : p.FieldKey === PLOOMES_FOTOS.costas ? 'costas' : null;
        if (!lado || out[lado]) return;
        if (/^https:\/\//i.test(p.StringValue || '')) out[lado] = p.StringValue;
        else if (p.AttachmentValueId) { try { out[lado] = PloomesFicha.imagem_(p.AttachmentValueId, chave); } catch (e) { /* sem a foto */ } }
      });
      var prop = String(Ploomes.valor_(c, PLOOMES_CAMPO_ID_PROPOSTA) || '').match(/\d{5,}/);
      if (prop) fila.push(parseInt(prop[0], 10));
      if (c.OriginDealId) fila.push(c.OriginDealId);
    }
    return out;
  }
};
acao_('pcp.fotos', function (d, s) { return PloomesFotos.buscar(d, s); });

// ---------- alocação no sistema -> card do Ploomes ("Será produzido por", data combinada, valor pago por peça) ----------
var PloomesOficina = {
  usuarios_: function (chave, forcar) {
    var c = CacheService.getScriptCache(), k = 'ploomes:usuarios';
    if (!forcar) { var x = c.get(k); if (x) return JSON.parse(x); }
    var L = Ploomes.get_('Users?$select=Id,Name&$top=1000&$orderby=Id', chave).map(function (u) { return { id: u.Id, nome: u.Name }; });
    c.put(k, JSON.stringify(L), 21600);
    return L;
  },
  idDe_: function (nome, chave) {
    var alvo = PloomesFicha.sem_(nome), ach = function (L) { return L.filter(function (u) { return PloomesFicha.sem_(u.nome) === alvo; })[0]; };
    return ach(PloomesOficina.usuarios_(chave)) || ach(PloomesOficina.usuarios_(chave, true)) || null;
  },
  // itens: [{ deal, oficina?, acordada? (aaaa-mm-dd), mo? (R$/peça) }]. Grava e confere lendo o card de novo.
  gravar: function (d, sess) {
    if (!Sync.podePcp(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso ao PCP SP pode alterar o Ploomes.');
    var chave = Ploomes.chave_(), out = [], C = PLOOMES_CAMPOS;
    (d.itens || []).slice(0, 50).forEach(function (it) {
      var dealId = parseInt(it.deal, 10), nome = String(it.oficina || '').trim(), acord = /^\d{4}-\d{2}-\d{2}$/.test(it.acordada || '') ? it.acordada : '', mo = +it.mo > 0 ? Math.round(+it.mo * 100) / 100 : null;
      if (!dealId || !(nome || acord || mo)) return;
      var props = [], u = null;
      if (nome) {
        u = PloomesOficina.idDe_(nome, chave);
        if (!u) { out.push({ deal: String(dealId), ok: false, erro: '"' + nome + '" não existe como usuário no Ploomes' }); return; }
        props.push({ FieldKey: C.oficina, IntegerValue: u.id });
      }
      if (acord) props.push({ FieldKey: C.acordada, DateTimeValue: acord + 'T00:00:00-03:00' });
      if (mo) props.push({ FieldKey: C.moPago, DecimalValue: mo });
      var r = UrlFetchApp.fetch(PLOOMES_API + 'Deals(' + dealId + ')', { method: 'patch', contentType: 'application/json', muteHttpExceptions: true, headers: { 'User-Key': chave },
        payload: JSON.stringify({ OtherProperties: props }) });
      if (r.getResponseCode() >= 300) { out.push({ deal: String(dealId), ok: false, erro: 'Ploomes respondeu ' + r.getResponseCode() + ': ' + String(r.getContentText() || '').slice(0, 160) }); return; }
      var v = Ploomes.get_('Deals?$filter=Id eq ' + dealId + '&$select=Id&$expand=' + encodeURIComponent("OtherProperties($filter=FieldKey eq '" + C.oficina + "' or FieldKey eq '" + C.acordada + "' or FieldKey eq '" + C.moPago + "')"), chave)[0] || {};
      var agora = String(Ploomes.valor_(v, C.oficina) || '').trim().toUpperCase(), dAg = Ploomes.data_(Ploomes.valor_(v, C.acordada)), mAg = Ploomes.num_(Ploomes.valor_(v, C.moPago));
      var erros = [];
      if (nome && PloomesFicha.sem_(agora) !== PloomesFicha.sem_(u.nome)) erros.push('assessoria ficou "' + agora + '"');
      if (acord && dAg !== acord) erros.push('data combinada ficou "' + (dAg || 'vazia') + '"');
      if (mo && (mAg == null || Math.abs(mAg - mo) > 0.005)) erros.push('valor pago por peça ficou "' + (mAg == null ? 'vazio' : mAg) + '"');
      var ok = !erros.length;
      if (ok) { try { var row = Db.pegar('PcpPloomes', String(dealId)); if (row) { if (nome) row.oficina = agora; if (acord) row.acordada = acord; Db.gravarLote('PcpPloomes', [row], []); } } catch (e) { /* a próxima leitura acerta */ } }
      out.push({ deal: String(dealId), ok: ok, oficina: nome ? agora : '', acordada: acord, mo: mo, erro: ok ? '' : 'o Ploomes não ficou igual: ' + erros.join(', ') });
      Utilities.sleep(300);
    });
    var feitos = out.filter(function (x) { return x.ok; });
    if (feitos.length) Logs.registrar(sess.usuario, 'facp', 'Ploomes: card atualizado pela alocação (' + feitos.map(function (x) { return x.deal + ': ' + [x.oficina && 'assessoria ' + x.oficina, x.acordada && 'data combinada ' + x.acordada, x.mo && 'R$/peça ' + x.mo].filter(Boolean).join(', '); }).join('; ') + ')');
    return { itens: out };
  }
};
acao_('pcp.oficinaPloomes', function (d, s) { return PloomesOficina.gravar(d, s); });

// ---------- datas das etapas registradas no card da OS -> card do Ploomes (11/12) ----------
// Grava as datas e leva o card para a etapa que elas indicam (só para frente): data do corte → 14. Corte;
// início da preparação → 15. Preparação 1; início da costura (chegada na assessoria) → 17. Costura;
// conclusão da costura → Fila Acabamento; início do acabamento → 18. Acabamento; conclusão do acabamento ou data de faturamento
// (até hoje) → 19. Faturados e o negócio é ganho (pedido do Lucca, 16/12). Conclusão da preparação e data de faturamento
// futura só gravam a data. A etapa muda antes das datas, para uma automação do Ploomes que
// preencha data ao mudar de etapa não passar por cima do que foi registrado aqui.
var PLOOMES_DATAS_ETAPA = { corte: 14, prepIni: 15, prepFim: 15, ppIni: 16, ppFim: 16, inicio: 17, costFim: 17.5, acabIni: 18, acabFim: 19, fatData: 19 };   // 18/12 13h36 (Lucca): fim do acabamento leva para a etapa de faturamento, mas só GANHA com a Data do Faturamento preenchida   // 18/12: a Data do Faturamento (até hoje) leva para Faturados; a Previsão não muda a etapa   // 17.5 = Fila Acabamento
var PLOOMES_ETAPA_FATURADOS = 19;
var PLOOMES_ETAPA_CORTE = 14;     // card nesta etapa (ou antes) nunca avança sozinho pelas datas, só é sinalizado
var PLOOMES_DATAS_EDITAVEIS = ['corte', 'prepIni', 'prepFim', 'ppIni', 'ppFim', 'inicio', 'costFim', 'acabIni', 'acabFim', 'prevFat', 'fatData', 'entCli'];
var PloomesEtapas = {
  etapas_: function (chave) {
    var c = CacheService.getScriptCache(), k = 'ploomes:etapas2:' + PLOOMES_FUNIL_PRODUCAO, x = c.get(k);
    if (x) return JSON.parse(x);
    var L = Ploomes.get_('DealsStages?$filter=PipelineId eq ' + PLOOMES_FUNIL_PRODUCAO + '&$select=Id,Name,Ordination', chave)
      .map(function (s) { return { id: s.Id, nome: String(s.Name || '').trim(), ord: Ploomes.etapaNum_(s.Name) }; });
    c.put(k, JSON.stringify(L), 21600);
    return L;
  },
  // checklist do funil pendente: nomes dos campos que faltam preencher no card (null se o Ploomes não disser)
  faltaChecklist_: function (dealId, chave) {
    try {
      var j = JSON.parse(UrlFetchApp.fetch(PLOOMES_API + 'Deals(' + dealId + ')/ValidateChecklist', { muteHttpExceptions: true, headers: { 'User-Key': chave } }).getContentText() || '{}');
      var nomes = [], vai = function (x) {
        if (!x || typeof x !== 'object') return;
        if (Array.isArray(x)) return x.forEach(vai);
        var filhos = x.Fields || x.Items || x.Pending || x.value;
        if (Array.isArray(filhos) && filhos.length) return filhos.forEach(vai);
        var n = String(x.Name || x.FieldName || (x.Field && x.Field.Name) || x.Description || x.FieldKey || '').trim();
        if (n && nomes.indexOf(n) < 0) nomes.push(n);
      };
      vai(j.value || j);
      return nomes;
    } catch (e) { return null; }
  },
  // o que falta no checklist de cada card com etapa atrasada (Config pcpEtapaFalta), para o alerta no PCP.
  // Pergunta ao Ploomes no máximo 8 cards por leitura e repete a pergunta do mesmo card a cada 6 h.
  guardaFalta_: function (deals, novos) {
    var velho = Sync.config().pcpEtapaFalta, M = {}, agora = Date.now(), chave = null, perguntas = 0;
    velho = velho && typeof velho === 'object' ? velho : {};
    deals.forEach(function (d) {
      if (M[d]) return;
      if (novos[d]) { M[d] = { falta: novos[d], em: agora }; return; }
      var v = velho[d];
      if (v && agora - (+v.em || 0) < 6 * 3600e3) { M[d] = v; return; }
      if (perguntas >= 8) { if (v) M[d] = v; return; }
      chave = chave || Ploomes.chave_(); perguntas++;
      var f = PloomesEtapas.faltaChecklist_(parseInt(d, 10), chave);
      M[d] = { falta: f || [], em: agora }; Utilities.sleep(250);
    });
    if (JSON.stringify(M) !== JSON.stringify(velho)) Db.gravarLote('Config', [{ chave: 'pcpEtapaFalta', valor: JSON.stringify(M) }], []);
  },
  // itens: [{ deal, datas: { corte|prepIni|prepFim|inicio|costFim|acabIni|acabFim|prevFat: 'aaaa-mm-dd' ou '' (apaga) } }]
  gravar: function (d, sess, auto) {
    if (!auto && !Sync.podePcp(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso ao PCP pode alterar o Ploomes.');
    var chave = Ploomes.chave_(), out = [], C = PLOOMES_CAMPOS;
    Ploomes.camposPorNome_(chave);
    (d.itens || []).slice(0, 20).forEach(function (it) {
      var dealId = parseInt(it.deal, 10), datas = {}, props = [], semCampo = [];
      PLOOMES_DATAS_EDITAVEIS.forEach(function (k) {
        if (!it.datas || !Object.prototype.hasOwnProperty.call(it.datas, k)) return;
        var v = String(it.datas[k] || '');
        if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
        if (!C[k]) { semCampo.push(PLOOMES_CAMPOS_POR_NOME[k] || k); return; }
        datas[k] = v; props.push({ FieldKey: C[k], DateTimeValue: v ? v + 'T00:00:00-03:00' : null });
      });
      // tentativa automática (tela aberta de alguém): a mesma tentativa para o mesmo card só volta depois de 6 h,
      // venha de qual computador vier (18/12: cada aba que recarregava tentava de novo e enchia o log)
      if (d.automatico && dealId) {
        var cacheAuto = CacheService.getScriptCache(), kAuto = 'ploomes:auto:' + dealId + ':' + JSON.stringify(it.datas || {});
        if (cacheAuto.get(kAuto)) { out.push({ deal: String(dealId), ok: true, pulado: true, datas: {}, erro: '' }); return; }
        cacheAuto.put(kAuto, '1', 21600);
      }
      if (dealId && !props.length && semCampo.length) { out.push({ deal: String(dealId), ok: false, datas: {}, erro: 'não achei no Ploomes o campo ' + semCampo.join(', ') }); return; }
      if (!dealId || !props.length) return;
      var res = { deal: String(dealId), ok: true, datas: datas, erro: semCampo.length ? 'não achei no Ploomes o campo ' + semCampo.join(', ') : '' };
      // etapa que as datas indicam (só para frente)
      var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
      var alvo = 0; Object.keys(datas).forEach(function (k) { if (datas[k] && !(k === 'fatData' && datas[k] > hoje) && PLOOMES_DATAS_ETAPA[k] > alvo) alvo = PLOOMES_DATAS_ETAPA[k]; });
      var atual = Ploomes.get_('Deals?$filter=Id eq ' + dealId + '&$select=Id,StageId,StatusId&$expand=Stage($select=Id,Name)', chave)[0] || {};
      var ordAtual = Ploomes.etapaNum_((atual.Stage || {}).Name) || 0;
      // card em Corte nunca sai da etapa pelo sistema: grava as datas e o PCP mostra o alerta para cobrar (Lucca, 16/12)
      if (alvo && alvo > ordAtual && ordAtual > 0 && ordAtual <= PLOOMES_ETAPA_CORTE) { res.ficaCorte = true; alvo = 0; }
      if (alvo && alvo > ordAtual) {
        var st = PloomesEtapas.etapas_(chave).filter(function (s) { return s.ord === alvo; })[0];
        if (!st) res.erroEtapa = 'não achei a etapa ' + alvo + ' no funil Produção';
        else {
          var muda = function (id) { return UrlFetchApp.fetch(PLOOMES_API + 'Deals(' + dealId + ')', { method: 'patch', contentType: 'application/json', muteHttpExceptions: true, headers: { 'User-Key': chave }, payload: JSON.stringify({ StageId: id }) }); };
          var rs = muda(st.id);
          if (rs.getResponseCode() >= 300) { // funil que exige passar por todas as etapas: vai uma a uma
            var passos = PloomesEtapas.etapas_(chave).filter(function (s) { return s.ord > ordAtual && s.ord <= alvo; }).sort(function (x, y) { return x.ord - y.ord; });
            for (var i = 0; i < passos.length; i++) { rs = muda(passos[i].id); Utilities.sleep(250); if (rs.getResponseCode() >= 300) break; }
          }
          if (rs.getResponseCode() >= 300) {
            res.erroEtapa = 'o Ploomes não deixou mudar para ' + st.nome + ' (' + rs.getResponseCode() + ': ' + String(rs.getContentText() || '').slice(0, 160) + ')';
            var fe = /checklist/i.test(rs.getContentText() || '') ? PloomesEtapas.faltaChecklist_(dealId, chave) : null;
            if (fe && fe.length) { res.faltaChecklist = fe; res.erroEtapa = 'para ir para ' + st.nome + ' falta preencher no card do Ploomes: ' + fe.join(', '); }
          }
          else res.etapaPedida = st.nome;
          Utilities.sleep(300);
        }
      }
      var r = UrlFetchApp.fetch(PLOOMES_API + 'Deals(' + dealId + ')', { method: 'patch', contentType: 'application/json', muteHttpExceptions: true, headers: { 'User-Key': chave }, payload: JSON.stringify({ OtherProperties: props }) });
      if (r.getResponseCode() >= 300) { res.ok = false; res.erro = 'Ploomes respondeu ' + r.getResponseCode() + ': ' + String(r.getContentText() || '').slice(0, 160); }
      // confere lendo o card de novo
      var filtro = Object.keys(datas).map(function (k) { return "FieldKey eq '" + C[k] + "'"; }).join(' or ');
      // faturado: depois da etapa e das datas, ganha o negócio (se ainda estiver aberto)
      if (alvo === PLOOMES_ETAPA_FATURADOS && datas.fatData && datas.fatData <= hoje && !res.erroEtapa && +atual.StatusId !== 2) {
        var rw = UrlFetchApp.fetch(PLOOMES_API + 'Deals(' + dealId + ')/Win', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'User-Key': chave }, payload: '{}' });
        if (rw.getResponseCode() >= 300) {
          res.erroGanho = 'o Ploomes não deixou ganhar o negócio (' + rw.getResponseCode() + ': ' + String(rw.getContentText() || '').slice(0, 160) + ')';
          // checklist do funil pendente: diz quais campos faltam preencher no card
          var fg = /checklist/i.test(rw.getContentText() || '') ? PloomesEtapas.faltaChecklist_(dealId, chave) : null;
          if (fg && fg.length) { res.faltaChecklist = fg; res.erroGanho = 'falta preencher no card do Ploomes: ' + fg.join(', '); }
        }
        else res.ganhoPedido = true;
        Utilities.sleep(300);
      }
      var v = Ploomes.get_('Deals?$filter=Id eq ' + dealId + '&$select=Id,StageId,StatusId&$expand=Stage($select=Id,Name),' + encodeURIComponent('OtherProperties($filter=' + filtro + ')'), chave)[0] || {};
      var difs = [];
      Object.keys(datas).forEach(function (k) { var ag = Ploomes.data_(Ploomes.valor_(v, C[k])); if (ag !== datas[k]) difs.push(k + ' ficou "' + (ag || 'vazia') + '"'); });
      if (res.ok && difs.length) { res.ok = false; res.erro = 'o Ploomes não ficou igual: ' + difs.join(', '); }
      res.etapa = String((v.Stage || {}).Name || '').trim(); res.etapaOrd = Ploomes.etapaNum_(res.etapa); res.status = +v.StatusId || 0; res.ganho = res.status === 2;
      if (res.ganhoPedido && !res.ganho) res.erroGanho = 'o negócio continuou aberto';
      if (res.etapaPedida && res.etapa !== res.etapaPedida) res.erroEtapa = 'o card continuou em ' + res.etapa;
      try { var row = Db.pegar('PcpPloomes', String(dealId)); if (row) { Object.keys(datas).forEach(function (k) { row[k] = Ploomes.data_(Ploomes.valor_(v, C[k])); }); if (res.etapa) { row.etapa = res.etapa; row.etapaOrd = res.etapaOrd; } if (res.status) row.status = res.status; Db.gravarLote('PcpPloomes', [row], []); } } catch (e) { /* a próxima leitura acerta */ }
      out.push(res);
      Utilities.sleep(300);
    });
    // no acerto automático só entra no log o card que mudou de etapa ou foi ganho (o que o Ploomes recusou volta em pendentes)
    var feitos = out.filter(function (x) { return x.ok && !x.pulado && (!auto || (x.etapaPedida && !x.erroEtapa) || (x.ganhoPedido && x.ganho)); });
    // automático (leitura do Ploomes ou acerto feito sozinho pela tela aberta de alguém): no log aparece como "Ploomes" (17/12)
    var sozinho = auto || !!d.automatico, quem = sozinho ? 'Ploomes' : (sess ? sess.usuario : 'Ploomes');
    if (feitos.length) Logs.registrar(quem, 'facp', (auto ? 'Ploomes: etapa acertada pelas datas do card (' : sozinho ? 'Ploomes: datas das etapas gravadas automaticamente (' : 'Ploomes: datas das etapas gravadas (') + feitos.map(function (x) { return x.deal + ': ' + Object.keys(x.datas).map(function (k) { return k + ' ' + (x.datas[k] || 'apagada'); }).join(', ') + (x.etapaPedida && !x.erroEtapa ? ' → ' + x.etapaPedida : '') + (x.ganhoPedido && x.ganho ? ', ganho' : ''); }).join('; ') + ')');
    return { itens: out };
  }
};
acao_('pcp.etapasPloomes', function (d, s) { return PloomesEtapas.gravar(d, s); });

// ---------- comentários do sistema -> registro de interação no card do Ploomes ----------
var PloomesInteracao = {
  // itens: [{ deal, texto, por }]
  registrar: function (d, sess) {
    if (!Sync.podePcp(sess.usuario)) throw Auth.erro('sem_permissao', 'Só quem tem acesso ao PCP SP pode registrar no Ploomes.');
    var chave = Ploomes.chave_(), out = [], contatos = {};
    try { Db.todos('PcpPloomes').forEach(function (r) { if (r.contato) contatos[String(r.deal)] = r.contato; }); } catch (e) { /* lê do card */ }
    (d.itens || []).slice(0, 50).forEach(function (it) {
      var dealId = parseInt(it.deal, 10), txt = String(it.texto || '').trim();
      if (!dealId || !txt) return;
      var por = String(it.por || sess.usuario || '').trim();
      var contato = contatos[String(dealId)];
      if (!contato) { try { var dl = Ploomes.get_('Deals?$filter=Id eq ' + dealId + '&$select=Id,ContactId', chave)[0]; contato = dl && dl.ContactId; } catch (e) { contato = null; } }
      var corpo = { DealId: dealId, Content: txt + '\n\n— ' + por + ', pelo sistema MRBL', Date: Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd'T'HH:mm:ssXXX") };
      if (contato) corpo.ContactId = +contato;
      var r = UrlFetchApp.fetch(PLOOMES_API + 'InteractionRecords', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'User-Key': chave }, payload: JSON.stringify(corpo) });
      var cod = r.getResponseCode(), id = null;
      if (cod < 300) { try { var j = JSON.parse(r.getContentText() || '{}'); id = j.Id || (j.value && j.value[0] && j.value[0].Id) || null; } catch (e) { id = null; } }
      out.push({ deal: String(dealId), ok: cod < 300, id: id, erro: cod < 300 ? '' : 'Ploomes respondeu ' + cod + ': ' + String(r.getContentText() || '').slice(0, 160) });
      Utilities.sleep(250);
    });
    var feitos = out.filter(function (x) { return x.ok; });
    if (feitos.length) Logs.registrar(sess.usuario, 'facp', 'Ploomes: ' + feitos.length + ' comentário(s) registrado(s) como interação (cards ' + feitos.map(function (x) { return x.deal; }).join(', ') + ')');
    return { itens: out };
  }
};
acao_('pcp.interacao', function (d, s) { return PloomesInteracao.registrar(d, s); });

acao_('pcp.ploomes', function (d, s) { return Ploomes.atualizar(d, s); });

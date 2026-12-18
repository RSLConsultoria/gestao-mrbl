// Planilha de faturamento do SharePoint (Cesar) como fonte do "faturado" (pedido do Lucca, 18/12/2026):
// "Pode ser que o card acabou acabamento mas não faturou ainda, aí você faz a conferência sempre lá no SharePoint".
//
// O link de download da planilha fica nas propriedades do script, em FATURAMENTO_PLANILHA_URL (o administrador coloca;
// nunca no código: o repositório é público). O servidor baixa o .xlsx, lê as abas SEMANAL (mesmas regras de limpeza
// da Diretoria: sem previsão, sem totais) e soma as peças faturadas por OS. OS com 95% ou mais do corte real faturado
// e card ainda aberto no Ploomes recebe a "Data do Faturamento" (a última data de NF da OS) → 19. Faturados + ganho.
// Faturamento parcial não mexe no card. Lida no máximo 1 vez a cada 30 min (junto com a leitura do Ploomes).

var FATPLAN_CONS = ['JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO', 'BRAG', 'SAO PAULO', 'EXTERNO', 'SEDA', 'REALIZADO', 'PREVISAO'];
var FATPLAN_TOLERANCIA = 0.95;
var FATPLAN_INTERVALO_MIN = 30;

var PlanilhaFat = {
  semAcento_: function (x) { return String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim(); },
  xml_: function (t) {
    return String(t).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); }).replace(/&#x([0-9a-f]+);/gi, function (m, n) { return String.fromCharCode(parseInt(n, 16)); })
      .replace(/&amp;/g, '&');
  },
  // arquivos: { 'xl/workbook.xml': texto, ... } -> { 'NOME DA ABA': [[A, B, C...], ...] } (só as abas pedidas)
  lerXlsx_: function (arquivos, quer) {
    var X = PlanilhaFat.xml_;
    var ss = [];
    String(arquivos['xl/sharedStrings.xml'] || '').replace(/<si>([\s\S]*?)<\/si>/g, function (m, si) {
      var t = ''; si.replace(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, function (m2, x) { t += X(x); return ''; }); ss.push(t); return '';
    });
    var rels = {};
    String(arquivos['xl/_rels/workbook.xml.rels'] || '').replace(/<Relationship\b([^>]*)\/?>/g, function (m, a) {
      var id = (a.match(/\bId="([^"]+)"/) || [])[1], tg = (a.match(/\bTarget="([^"]+)"/) || [])[1];
      if (id && tg) rels[id] = tg.replace(/^\/?xl\//, '').replace(/^\//, ''); return '';
    });
    var out = {};
    String(arquivos['xl/workbook.xml'] || '').replace(/<sheet\b([^>]*)\/?>/g, function (m, a) {
      var nome = X((a.match(/\bname="([^"]*)"/) || [])[1] || ''), rid = (a.match(/\br:id="([^"]+)"/) || [])[1];
      if (!quer(nome) || !rid || !rels[rid]) return '';
      var xml = arquivos['xl/' + rels[rid]]; if (!xml) return '';
      var linhas = [];
      xml.replace(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g, function (m2, corpo) {
        var lin = [];
        String(corpo || '').replace(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, function (m3, col, at, dentro) {
          var i = 0; for (var k = 0; k < col.length; k++) i = i * 26 + (col.charCodeAt(k) - 64); i--;
          var t = (at.match(/\bt="([^"]+)"/) || [])[1] || '', v = (String(dentro || '').match(/<v>([\s\S]*?)<\/v>/) || [])[1], val = null;
          if (t === 's') val = v == null ? null : ss[+v];
          else if (t === 'inlineStr') { var tt = ''; String(dentro || '').replace(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, function (a1, x) { tt += X(x); return ''; }); val = tt; }
          else if (t === 'str' || t === 'e') val = v == null ? null : X(v);
          else if (t === 'b') val = v === '1';
          else val = v == null || v === '' ? null : +v;
          lin[i] = val; return '';
        });
        linhas.push(lin); return '';
      });
      out[nome] = linhas; return '';
    });
    return out;
  },
  num_: function (v) {
    if (v == null || v === '') return null; if (typeof v === 'number') return v;
    var t = String(v).replace(/R\$|\s|\u00a0/g, ''); if (!t) return null;
    var x = parseFloat(t.indexOf(',') >= 0 ? t.replace(/\./g, '').replace(',', '.') : t); return isNaN(x) ? null : x;
  },
  // número de série do Excel ou "dd/mm/aaaa" -> "aaaa-mm-dd"
  data_: function (v) {
    if (typeof v === 'number' && v > 30000 && v < 80000) { var d = new Date(Math.round((v - 25569) * 864e5)); return d.toISOString().slice(0, 10); }
    var m = String(v == null ? '' : v).match(/^\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s*$/); if (!m) return '';
    var p = function (n) { return ('0' + n).slice(-2); };
    return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + p(+m[2]) + '-' + p(+m[1]);
  },
  // linhas de uma aba SEMANAL -> [{ os, qtd, valor, data, nf }] (sem previsão, totais e cabeçalho)
  linhasSemanal_: function (linhas) {
    var S = PlanilhaFat.semAcento_, out = [];
    linhas.forEach(function (r) {
      if (!r) return;
      var tx = function (i) { var v = r[i - 1]; return v == null ? '' : String(v).trim(); };
      var os = tx(3), cli = tx(4), prod = tx(6), c9 = S(tx(9));
      if ((!os && !prod) || (!os && !cli && !tx(13))) return;
      if (S(os) === 'OS' || /PREVIS/.test(S(os))) return;
      if (FATPLAN_CONS.some(function (x) { return c9.indexOf(x) >= 0; })) return;
      var qtd = PlanilhaFat.num_(r[9]) || 0, valor = PlanilhaFat.num_(r[10]) || 0;
      if (!qtd && !valor) return;
      out.push({ os: os.replace(/\.0$/, ''), qtd: qtd, valor: valor, data: PlanilhaFat.data_(r[11]), nf: tx(13) });
    });
    return out;
  },
  // abas SEMANAL -> { os (sem zeros à esquerda): { qtd, valor, data (a última), nfs } }
  porOs_: function (abas) {
    var m = {};
    Object.keys(abas).forEach(function (n) {
      PlanilhaFat.linhasSemanal_(abas[n]).forEach(function (x) {
        String(x.os).split(/\s*(?:[\/,;]|\se\s)\s*/).map(function (o) { return o.replace(/\D/g, '').replace(/^0+/, ''); }).filter(Boolean).slice(0, 1).forEach(function (o) {
          var a = m[o] || (m[o] = { qtd: 0, valor: 0, data: '', nfs: [] });
          a.qtd += x.qtd; a.valor += x.valor; if (x.data && x.data > a.data) a.data = x.data; if (x.nf && a.nfs.indexOf(x.nf) < 0) a.nfs.push(x.nf);
        });
      });
    });
    return m;
  },
  baixar_: function () {
    var url = PropertiesService.getScriptProperties().getProperty('FATURAMENTO_PLANILHA_URL');
    if (!url) throw Auth.erro('fatplan_sem_link', 'Falta o link da planilha de faturamento no servidor. O administrador coloca em Apps Script › Configurações do projeto › Propriedades do script › FATURAMENTO_PLANILHA_URL.');
    var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() >= 300) throw Auth.erro('fatplan_http', 'O SharePoint respondeu ' + r.getResponseCode() + ' ao baixar a planilha de faturamento.');
    var arquivos = {};
    Utilities.unzip(r.getBlob().setContentType('application/zip')).forEach(function (b) { var n = b.getName(); if (/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(n)) arquivos[n] = b.getDataAsString('UTF-8'); });
    var ano = +Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy');
    return PlanilhaFat.lerXlsx_(arquivos, function (nome) { var m = PlanilhaFat.semAcento_(nome).match(/^SEMANAL\s+(\d{4})$/); return !!m && +m[1] >= ano - 1; });
  },
  // cards abertos do Ploomes que a planilha mostra faturados (>= 95% do corte real) -> itens para gravar a Data do Faturamento
  faturados_: function (linhas, porOs) {
    var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'), itens = [], parciais = [];
    linhas.forEach(function (l) {
      if (+l.status !== 1 || !l.deal || +l.etapaOrd < PLOOMES_ETAPA_CORTE || l.fatData) return;
      var f = porOs[String(l.os || '').replace(/\D/g, '').replace(/^0+/, '')]; if (!f || !(f.qtd > 0)) return;
      var corte = +l.qtd || 0;
      if (corte > 0 && f.qtd < corte * FATPLAN_TOLERANCIA) { parciais.push({ os: l.os, deal: String(l.deal), qtd: f.qtd, corte: corte }); return; }
      var data = f.data && f.data <= hoje ? f.data : hoje;
      itens.push({ deal: String(l.deal), os: l.os, datas: { fatData: data }, qtd: f.qtd, nfs: f.nfs });
    });
    return { itens: itens, parciais: parciais };
  },
  // chamada depois de cada leitura do Ploomes; no máximo a cada 30 min. Devolve quantos cards foram faturados.
  conferir_: function (linhas, sess, forcar) {
    var pr = PropertiesService.getScriptProperties();
    if (!pr.getProperty('FATURAMENTO_PLANILHA_URL')) return { feito: false, motivo: 'sem link' };
    var ult = +(pr.getProperty('FATPLAN_ULTIMA') || 0);
    if (!forcar && Date.now() - ult < FATPLAN_INTERVALO_MIN * 60000) return { feito: false, motivo: 'lida há pouco' };
    pr.setProperty('FATPLAN_ULTIMA', String(Date.now()));
    var porOs = PlanilhaFat.porOs_(PlanilhaFat.baixar_()), r = PlanilhaFat.faturados_(linhas, porOs);
    var lote = r.itens.slice(0, 8), g = lote.length ? PloomesEtapas.gravar({ itens: lote.map(function (x) { return { deal: x.deal, datas: x.datas }; }), automatico: 1 }, sess, true) : { itens: [] };
    var ganhos = (g.itens || []).filter(function (x) { return x.ganho; });
    if (lote.length) Logs.registrar('Ploomes', 'facp', 'Planilha de faturamento: ' + lote.map(function (x) {
      var y = (g.itens || []).filter(function (z) { return z.deal === x.deal; })[0] || {};
      return 'OS ' + x.os + ' faturada (' + x.qtd + ' pç, NF ' + x.nfs.join('/') + ', ' + x.datas.fatData + ')' + (y.ganho ? ' → Faturados e ganho' : y.pulado ? ' (já tentado)' : ' → ' + (y.erroEtapa || y.erroGanho || y.erro || 'sem mudança'));
    }).join('; '));
    return { feito: true, oss: Object.keys(porOs).length, faturados: r.itens.length, ganhos: ganhos.length, parciais: r.parciais };
  }
};

// Conferência na hora (só administrador): baixa a planilha e diz o que acharia/mudaria.
acao_('pcp.conferirFaturamento', function (d, s) {
  if (Sync.admins().indexOf(s.usuario) < 0) throw Auth.erro('sem_permissao', 'Só administrador.');
  var linhas = Db.todos('PcpPloomes');
  return PlanilhaFat.conferir_(linhas, s, true);
});

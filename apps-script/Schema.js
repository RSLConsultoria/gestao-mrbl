// Abas da planilha "Financeiro MRBL" e suas colunas. A ordem aqui é a ordem das abas; Logs fica sempre por último.
// Colunas "extra" guardam, em JSON, campos do app que não têm coluna própria.
var SCHEMA = {
  Usuarios: ['nome', 'convite', 'salt', 'hash', 'ativo', 'criadoEm'],
  Sessoes: ['token', 'usuario', 'expira'],
  Contas: ['id', 'data', 'orig', 'forn', 'cat', 'sub', 'valor', 'estim', 'pago', 'pagoEm', 'dreId', 'dreSkip', 'entrega', 'recebidoEm', 'payManual', 'hist', 'histEnt', 'log', 'extra', 'criadoEm', 'criadoPor'],
  Despesas: ['id', 'data', 'cat', 'sub', 'emp', 'valor', 'forn', 'resp', 'obs', 'contaId', 'extra', 'criadoEm'],
  Entradas: ['id', 'data', 'cat', 'cli', 'nf', 'valor', 'resp', 'obs', 'extra', 'criadoEm'],
  DreHistorico: ['mes', 'tipo', 'cat', 'sub', 'valor'],
  Previsoes: ['id', 'mes', 'nome', 'cat', 'subs', 'valor'],
  Fornecedores: ['id', 'nome', 'cat', 'sub'],
  Parcelamentos: ['id', 'nome', 'emp', 'cat', 'sub', 'valorParcela', 'qtd', 'valorTotal', 'pagasAntes', 'log', 'extra', 'criadoEm'],
  Cheques: ['id', 'data', 'numero', 'desc', 'cat', 'sub', 'valor', 'aPagar', 'grupo', 'contaId', 'log', 'extra', 'criadoEm'],
  // saldo do extrato de cada banco no dia, digitado pelo financeiro na DRE mensal (id = data|banco)
  SaldosBanco: ['id', 'data', 'banco', 'valor', 'em', 'por'],
  // contas a pagar ainda sem data: ficam fora de semanas, meses, Relatório e previsões até ganharem data ou virarem parcelamento
  ContasSemData: ['id', 'forn', 'cat', 'sub', 'valor', 'obs', 'log', 'extra', 'criadoEm', 'criadoPor'],
  // base de faturamento da Diretoria (linhas de NF das abas SEMANAL da planilha de faturamento), importada por mês
  FatHistorico: ['data', 'os', 'cli', 'canal', 'prod', 'corte', 'vUnit', 'qtd', 'valor', 'nf'],
  // RH: uma linha por colaborador (planilha "Geral colaboradores" importada em Configurações › RH). Só quem tem o módulo RH lê e grava.
  Colaboradores: ['id', 'nome', 'apel', 'loc', 'adm', 'fn', 'setor', 'lid', 'sal', 'pr', 'vinc', 'pa', 'prov', 'sit', 'ate', 'nota', 'log', 'extra', 'criadoEm'],
  // PCP SP › Assessorias: pedidos (OS ou parte dela) com alocação, chegadas, notas e linha do tempo. Só quem tem o módulo PCP SP lê e grava.
  PcpPedidos: ['id', 'deal', 'os', 'oficina', 'log', 'extra', 'criadoEm'],
  // follow-ups e observações das assessorias (tipo fu ou obs)
  PcpFollowups: ['id', 'of', 'tipo', 'data', 'extra', 'criadoEm'],
  // PCP › Faturamento: semanas (segunda a sexta; id = 'w' + segunda), itens do Semanal e do Off acabamento, e o que o PCP mudou na lista do Ploomes do Off
  PcpSemanas: ['id', 'ini', 'fim', 'mes', 'label', 'criadoEm'],
  PcpFatItens: ['id', 'sem', 'os', 'desc', 'log', 'extra', 'criadoEm'],
  PcpOffItens: ['id', 'sem', 'os', 'desc', 'log', 'extra', 'criadoEm'],
  PcpOffPlo: ['id', 'extra', 'criadoEm'],
  // cards do funil Produção do Ploomes (Corte a Faturados), regravados pelo servidor a cada leitura (Ploomes.js)
  PcpPloomes: ['deal', 'os', 'cli', 'desc', 'ref', 'qtd', 'valor', 'etapa', 'etapaOrd', 'oficina', 'acordada', 'inicio', 'lead', 'status', 'atualizado', 'tipo', 'contato', 'vpeca', 'grade', 'corte', 'prepIni', 'prepFim', 'ppIni', 'ppFim', 'costFim', 'acabIni', 'acabFim', 'prevFat', 'canal', 'etapaDesde', 'fatData', 'entCli'],
  // Compras (Solicitações de compras e Devoluções). Só quem tem o módulo Compras lê e grava. As faltas e as caixas
  // que saíram com falta vêm da planilha do almoxarifado (Compras.js); aqui fica o que Compras cria ou muda.
  CmpPedidos: ['id', 'etapa', 'solA', 'verup', 'valor', 'resp', 'log', 'extra', 'gravadoEm'],
  // faltas criadas por Compras (restante de pedido, suprimentos) ou alteradas; apagada = a falta da origem foi tirada
  CmpFaltas: ['id', 'os', 'sec', 'item', 'falta', 'extra', 'gravadoEm'],
  // chaves soltas: cx:<OS|SEÇÃO> (caixa de suprimentos), pv:<OS> (prioridade manual), cb:<OS|SEÇÃO> (cobrança)
  CmpChaves: ['id', 'extra', 'gravadoEm'],
  CmpSuprimentos: ['id', 'numero', 'etapa', 'log', 'extra', 'gravadoEm'],
  CmpDevolucoes: ['id', 'numero', 'etapa', 'os', 'log', 'extra', 'gravadoEm'],
  CmpFornecedores: ['id', 'nome', 'extra', 'gravadoEm'],
  // pedidos de suprimentos que chegam pelo formulário público (solicitar.html); Compras importa e marca "imp"
  CmpEntrada: ['id', 'nome', 'extra', 'gravadoEm'],
  Clientes: ['nome'],
  Config: ['chave', 'valor'],
  Logs: ['em', 'por', 'tela', 'txt']
};

// Abas de versões anteriores do esquema. São apagadas pelo setupPlanilha só se estiverem vazias.
var ABAS_OBSOLETAS = ['ContasHist', 'PrevRevisao', 'Listas', 'Página1', 'Sheet1'];

// Coluna-chave de cada aba (null = aba sem chave, só leitura em bloco).
var CHAVES = { Usuarios: 'nome', Sessoes: 'token', Clientes: 'nome', Config: 'chave', PcpPloomes: 'deal', DreHistorico: null, FatHistorico: null, Logs: null };
function chaveDe_(aba) { return Object.prototype.hasOwnProperty.call(CHAVES, aba) ? CHAVES[aba] : 'id'; }

// Colunas guardadas como texto (datas aaaa-mm-dd e ids), para a planilha não converter.
var COLUNAS_TEXTO = ['verup', 'sec', 'item', 'gravadoEm', 'id', 'data', 'orig', 'pagoEm', 'dreId', 'entrega', 'recebidoEm', 'criadoEm', 'contaId', 'em', 'mes', 'token', 'nf', 'convite', 'forn', 'nome', 'cli', 'obs', 'chave', 'numero', 'banco', 'por', 'os', 'canal', 'prod', 'apel', 'loc', 'adm', 'fn', 'setor', 'lid', 'vinc', 'pa', 'sit', 'ate', 'nota', 'deal', 'oficina', 'of', 'tipo', 'desc', 'ref', 'etapa', 'acordada', 'inicio', 'lead', 'atualizado', 'grade', 'ini', 'fim', 'label', 'sem', 'prepIni', 'prepFim', 'ppIni', 'ppFim', 'costFim', 'acabIni', 'acabFim', 'prevFat', 'etapaDesde'];
// Colunas com listas ou objetos, guardadas como JSON.
var COLUNAS_JSON = ['hist', 'histEnt', 'log', 'subs', 'extra', 'prov'];

// Cria as abas que faltam com o cabeçalho, sem apagar dado nenhum. Rode pelo editor do Apps Script.
function setupPlanilha() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(SCHEMA).forEach(function (aba) {
    var cols = SCHEMA[aba];
    var sh = ss.getSheetByName(aba) || ss.insertSheet(aba);
    if (sh.getLastRow() === 0) sh.appendRow(cols);
    var largura = Math.max(cols.length, sh.getLastColumn());
    var atual = sh.getRange(1, 1, 1, largura).getValues()[0].filter(function (x) { return x !== ''; });
    if (atual.join('|') !== cols.join('|')) {
      // Sem dados ainda: troca o cabeçalho. Com dados: não mexe e avisa.
      if (sh.getLastRow() > 1) throw new Error('Cabeçalho diferente na aba ' + aba + ': ' + atual.join(', '));
      sh.getRange(1, 1, 1, largura).clearContent();
      sh.getRange(1, 1, 1, cols.length).setValues([cols]);
    }
    sh.getRange(1, 1, 1, cols.length).setFontWeight('bold');
    sh.setFrozenRows(1);
    cols.forEach(function (c, i) { if (COLUNAS_TEXTO.indexOf(c) >= 0 || COLUNAS_JSON.indexOf(c) >= 0) sh.getRange(1, i + 1, sh.getMaxRows(), 1).setNumberFormat('@'); });
  });
  ABAS_OBSOLETAS.forEach(function (n) {
    var sh = ss.getSheetByName(n);
    if (sh && sh.getLastRow() <= 1 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
  var logs = ss.getSheetByName('Logs');
  ss.setActiveSheet(logs);
  ss.moveActiveSheet(ss.getSheets().length);
  if (!Db.pegar('Config', 'prazoOficinas')) Db.inserir('Config', { chave: 'prazoOficinas', valor: 15 });
}

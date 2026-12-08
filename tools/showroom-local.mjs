// Servidor local com uma aba Showroom de peças inventadas (para ver a tela Diretoria › Showroom sem o Google).
// Uso: node tools/showroom-local.mjs [porta]   · usuário Lucca, senha "teste123"
import http from 'node:http';
import { carregarServidor, chamar } from '../test/gas/carregar.js';

const porta = Number(process.argv[2] || 8787);
const g = carregarServidor();
for (const n of ['Lucca', 'Viviane']) { g.Db.inserir('Usuarios', { nome: n, convite: 'T-' + n, ativo: true }); chamar(g, 'auth.criarSenha', { nome: n, convite: 'T-' + n, senha: 'teste123' }); }

const forma = { calca: 'M70 40h60l8 150h-30l-8-110-8 110H62z', camisa: 'M60 40l25-10h30l25 10 25 30-20 15-10-10v105H65V75l-10 10-20-15z',
  vestido: 'M80 35h40l5 30 30 125H45l30-125z', blazer: 'M58 42l27-12h30l27 12 22 40-18 10-8-14v112H62V78l-8 14-18-10z', saia: 'M70 50h60l25 130H45z' };
const foto = (f, fundo, cor) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 266"><rect width="200" height="266" fill="' + fundo + '"/><path d="' + forma[f] + '" transform="translate(0 30)" fill="' + cor + '"/></svg>');
const tipos = [['CALÇA', 'calca', '02 - CALÇA'], ['CAMISA', 'camisa', '03 - CAMISA'], ['VESTIDO', 'vestido', '05 - VESTIDO'], ['BLAZER', 'blazer', '01 - BLAZER'], ['SAIA', 'saia', '07 - SAIA']];
const nomes = ['PANTALONA', 'ALFAIATARIA', 'OVERSIZED', 'MIDI', 'CHEMISE', 'CROPPED', 'PREGAS', 'TRANSPASSADO'];
const clientes = ['MARCA ALFA', 'MARCA BETA', 'MARCA GAMA', 'MARCA DELTA', 'ATELIÊ ÔMEGA'];
const tecidos = [['LINHO RÚSTICO', '55% LINHO 45% VISCOSE'], ['TRICOLINE', '100% ALGODÃO'], ['CREPE', '100% POLIÉSTER'], ['LÃ FRIA', '70% LÃ 30% POLIÉSTER'], ['SARJA', '98% ALGODÃO 2% ELASTANO']];
const cores = [['#E9E4DA', '#B9A27D'], ['#E3E8EF', '#FFFFFF'], ['#DCDDE3', '#2B3350'], ['#EFE6E1', '#C98F7B'], ['#E6E7E1', '#6E7A5C'], ['#E4E2DA', '#7C6A45']];
const linha = (produto, campos) => ({ produto, quantidade: '', campos: Object.entries(campos).map(([nome, valor]) => ({ nome, valor })) });
const sh = g.SpreadsheetApp.getActive().insertSheet('Showroom');
sh.appendRow(['ref_mrbl', 'descricao', 'ref_cliente', 'ref_colecao_ano', 'cliente', 'colecao', 'tipo_demanda', 'modelista', 'produzido_por', 'valor_peca', 'tecidos', 'composicoes', 'tipos_tecido', 'marcas_ziper', 'foto_frente', 'foto_costas', 'materiais_json', 'cards_json', 'card_principal_id', 'quote_id', 'atualizado_em', 'produto', 'valor_mo', 'valor_aviamentos']);
for (let i = 0; i < 46; i++) {
  const t = tipos[i % 5], tc = tecidos[(i * 3) % 5], c = cores[(i * 7) % 6], cli = clientes[(i * 2) % 5], ano = i % 3 ? 227 : 226;
  const v = i % 6 === 5 ? '' : Math.round((90 + ((i * 37) % 420)) * 100) / 100, mo = v === '' ? '' : Math.round(v * 0.9 * 100) / 100, av = v === '' ? '' : Math.round((v - mo) * 100) / 100;
  const mats = [linha('A. TECIDO 1 PRINCIPAL', { Tecido: tc[0], 'Cor - Tecido': ['PRETO', 'OFF WHITE', 'MARINHO', 'CARAMELO'][i % 4], 'Largura - Tecido': '1,45', 'Tipo de tecido🟡': 'LISO' })];
  if (t[1] === 'calca' || t[1] === 'saia') mats.push(linha('ZÍPER METAL C.A.', { 'Local - Zíper🟡': 'BRAGUILHA', 'Quantidade - Zíper🟡': '1', 'Marca - Zíper🟡': 'YKK' }), linha('TRAVETE', { 'Quantidade - Aviamento Costura Detalhes🟡': String(8 + (i % 20)) }));
  if (t[1] !== 'vestido') mats.push(linha('BOTÃO DE MASSA 4F', { 'Qtd consumo - Botão e Fivela🟡': String(1 + (i % 9)), 'Local - Botão e Fivela🟡': 'FRENTE' }));
  if (t[1] === 'blazer') mats.push(linha('E. FORRO', { Tecido: 'FORRO ACETINADO', 'Cor - Tecido': 'PRETO' }), linha('OMBREIRA', { 'Material🟡': 'ESPUMA' }));
  sh.appendRow([ano + '.0' + (1 + (i % 4)) + '.0' + String(1000 + i * 13) + 'X', t[0] + ' ' + nomes[i % 8], 'C-' + (100 + i), ano, cli, ano === 227 ? '2027 VERÃO' : '2026 INVERNO',
    i % 4 ? 'Produção' : 'Desenvolvimento', ['Claudia', 'Renata', 'Joana'][i % 3], i % 5 ? '' : 'Oficina Exemplo', v, tc[0], tc[1], 'LISO', mats.some((m) => /ZÍPER/.test(m.produto)) ? 'YKK' : '',
    i % 7 === 3 ? '' : foto(t[1], c[0], c[1]), i % 4 === 0 ? foto(t[1], c[0], c[1]) : '', JSON.stringify(mats),
    JSON.stringify([{ id: 600000000 + i, funil: 'Produção', etapa: '15. Costura', criado_em: '2026-10-0' + (1 + (i % 9)) + 'T10:00:00-03:00', link: 'https://app10.ploomes.com/deal/' + (600000000 + i) }, { id: 500000000 + i, funil: 'Desenvolvimento de Produto', etapa: 'Aprovado', criado_em: '2026-08-12T10:00:00-03:00', link: 'https://app10.ploomes.com/deal/' + (500000000 + i) }]),
    600000000 + i, 700000000 + i, '2026-12-08T10:10:00.000Z', t[2], mo, av]);
}

http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'GET') { res.end(g.doGet().getContent()); return; }
  let corpo = '';
  req.on('data', (c) => { corpo += c; });
  req.on('end', () => { const out = g.doPost({ postData: { contents: corpo } }).getContent(); res.setHeader('Content-Type', 'application/json'); setTimeout(() => res.end(out), 150); });
}).listen(porta, () => console.log('servidor local em http://localhost:' + porta));

// Formulário público de suprimentos (sem login): a pessoa informa nome, setor, data e os itens; o envio vira
// uma solicitação de suprimentos em Compras. Só fala com duas ações públicas do servidor: cmp.formOpcoes e cmp.solicitar.
import './styles/solicitar.css';

const URL_API = import.meta.env.VITE_API_URL;
const raiz = document.getElementById('sl');
const SETORES = ['Corte', 'Costura', 'Acabamento', 'Almoxarifado', 'Expedição', 'Administrativo'];
const UNIDADES = ['Unidade', 'Peça', 'Par', 'Caixa', 'Pacote', 'Rolo', 'Cone', 'Metro', 'Quilo', 'Grama', 'Litro'];
const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let op = { setores: SETORES, unidades: UNIDADES };
let n = 0;
let f = novo();
function novo() { return { nome: '', setor: '', nec: '', obs: '', site: '', itens: [item()] }; }
function item() { n += 1; return { k: n, desc: '', qtd: '', un: '' }; }

async function chamar(acao, dados) {
  const r = await fetch(URL_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ acao, dados }), redirect: 'follow' });
  if (!r.ok) throw new Error('O servidor respondeu com erro ' + r.status + '.');
  const j = await r.json();
  if (!j.ok) throw new Error(j.erro || 'Não foi possível enviar.');
  return j.dados;
}

function tela() {
  const opc = (lista, v, ph) => '<option value="">' + ph + '</option>' + lista.map((x) => '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
  raiz.innerHTML = '<form class="sl-card" novalidate>' +
    '<h1>Solicitação de suprimentos</h1><p class="sl-sub">Peça aqui o material de uso da fábrica. A equipe de Compras recebe na hora.</p>' +
    '<div class="sl-grid"><label class="sl-f"><span>Seu nome *</span><input id="slNome" autocomplete="name" maxlength="80" value="' + esc(f.nome) + '"></label>' +
    '<label class="sl-f"><span>Setor *</span><select id="slSetor">' + opc(op.setores, f.setor, 'Selecione') + '</select></label>' +
    '<label class="sl-f"><span>Para quando precisa?</span><input id="slNec" type="date" min="' + hoje() + '" value="' + esc(f.nec) + '"><small>Deixe em branco se não tiver data.</small></label></div>' +
    '<h2>Itens <b>' + f.itens.length + '</b></h2><div class="sl-its">' +
    f.itens.map((it, i) => '<div class="sl-it" data-k="' + it.k + '"><span class="sl-n">' + (i + 1) + '</span>' +
      '<label class="sl-f sl-desc"><span>Descrição do item *</span><input data-c="desc" maxlength="200" placeholder="Ex.: Fita crepe 48mm" value="' + esc(it.desc) + '"></label>' +
      '<label class="sl-f sl-q"><span>Quantidade *</span><input data-c="qtd" inputmode="decimal" placeholder="Ex.: 10" value="' + esc(it.qtd) + '"></label>' +
      '<label class="sl-f sl-u"><span>Unidade *</span><select data-c="un">' + opc(op.unidades, it.un, 'Selecione') + '</select></label>' +
      (f.itens.length > 1 ? '<button type="button" class="sl-rm" data-rm="' + it.k + '" aria-label="Tirar o item ' + (i + 1) + '">×</button>' : '<span class="sl-rm0"></span>') + '</div>').join('') +
    '</div><button type="button" class="sl-btn sl-add" id="slAdd">+ Adicionar item</button>' +
    '<label class="sl-f sl-obs"><span>Observação</span><textarea id="slObs" rows="3" maxlength="1000" placeholder="Opcional.">' + esc(f.obs) + '</textarea></label>' +
    '<label class="sl-isca" aria-hidden="true">Site <input id="slSite" tabindex="-1" autocomplete="off"></label>' +
    '<p class="sl-err" id="slErr" role="alert" hidden></p>' +
    '<button type="submit" class="sl-btn sl-env" id="slEnv">Enviar solicitação</button></form>';
}
function ler() {
  const v = (id) => document.getElementById(id);
  f.nome = v('slNome').value; f.setor = v('slSetor').value; f.nec = v('slNec').value; f.obs = v('slObs').value; f.site = v('slSite').value;
  raiz.querySelectorAll('.sl-it').forEach((el) => { const it = f.itens.find((x) => x.k === +el.dataset.k); if (!it) return;
    el.querySelectorAll('[data-c]').forEach((c) => { it[c.dataset.c] = c.value; }); });
}
function erro(msg, foco) {
  const e = document.getElementById('slErr'); e.textContent = msg; e.hidden = !msg;
  if (foco) { foco.classList.add('bad'); foco.focus(); }
}
function validar() {
  raiz.querySelectorAll('.bad').forEach((x) => x.classList.remove('bad'));
  if (f.nome.trim().length < 2) return erro('Informe seu nome.', document.getElementById('slNome'));
  if (!f.setor) return erro('Escolha o setor.', document.getElementById('slSetor'));
  for (let i = 0; i < f.itens.length; i++) {
    const it = f.itens[i], el = raiz.querySelector('.sl-it[data-k="' + it.k + '"]'), q = parseFloat(String(it.qtd).replace(/\./g, '').replace(',', '.'));
    if (!it.desc.trim()) return erro('Descreva o item ' + (i + 1) + '.', el.querySelector('[data-c="desc"]'));
    if (!(q > 0)) return erro('Informe a quantidade do item ' + (i + 1) + '.', el.querySelector('[data-c="qtd"]'));
    if (!it.un) return erro('Escolha a unidade do item ' + (i + 1) + '.', el.querySelector('[data-c="un"]'));
  }
  return true;
}
async function enviar() {
  ler(); if (validar() !== true) return;
  const bt = document.getElementById('slEnv'); bt.disabled = true; bt.textContent = 'Enviando...'; erro('');
  try {
    const r = await chamar('cmp.solicitar', { nome: f.nome, setor: f.setor, nec: f.nec, obs: f.obs, site: f.site, itens: f.itens.map((it) => ({ desc: it.desc, qtd: it.qtd, un: it.un })) });
    const its = f.itens.length;
    raiz.innerHTML = '<div class="sl-card sl-ok"><div class="sl-okic">✓</div><h1>Solicitação enviada</h1><p>A equipe de Compras recebeu ' + its + (its === 1 ? ' item' : ' itens') + '.' + (r && r.id && r.id !== 'ok' ? '<br>Protocolo <b>' + esc(r.id) + '</b>' : '') + '</p>' +
      '<button type="button" class="sl-btn sl-env" id="slNovo">Fazer outra solicitação</button></div>';
    const nome = f.nome, setor = f.setor; f = novo(); f.nome = nome; f.setor = setor;
  } catch (e) {
    bt.disabled = false; bt.textContent = 'Enviar solicitação';
    erro(/fetch|network|Failed/i.test(e.message) ? 'Sem conexão. Confira a internet e tente de novo.' : e.message);
  }
}

raiz.addEventListener('click', (e) => {
  const t = e.target;
  if (t.id === 'slAdd') { ler(); f.itens.push(item()); tela(); const ul = raiz.querySelectorAll('.sl-it [data-c="desc"]'); ul[ul.length - 1].focus(); return; }
  if (t.dataset && t.dataset.rm) { ler(); f.itens = f.itens.filter((x) => x.k !== +t.dataset.rm); tela(); return; }
  if (t.id === 'slNovo') { tela(); return; }
});
raiz.addEventListener('submit', (e) => { e.preventDefault(); enviar(); });
raiz.addEventListener('input', (e) => { if (e.target.classList) e.target.classList.remove('bad'); });

if (!URL_API) raiz.innerHTML = '<p class="sl-card">Formulário indisponível (falta configurar o servidor).</p>';
else {
  tela();
  chamar('cmp.formOpcoes', {}).then((o) => { if (o && Array.isArray(o.setores) && o.setores.length) { ler(); op = { setores: o.setores, unidades: o.unidades || UNIDADES }; tela(); } }).catch(() => {});
}

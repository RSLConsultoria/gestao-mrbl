/* global __BUILD__ */
import { cacheLimpar } from './app/cache-local.js';
import './styles/app.css';
import './styles/extra.css';
import './styles/diretoria.css';
import './styles/menu.css';
import './styles/rh.css';
import './styles/pcpsp.css';
import './styles/pcpfat.css';
import './styles/compras.css';
import './styles/compras-ajustes.css';
import './styles/showroom.css';
import { criarApi } from './api/client.js';
import { montarLogin } from './ui/login.js';
import { iniciarTelas } from './app/telas.js';
import { criarSincronizador } from './app/sync.js';
import { iniciarVersaoApp } from './app/versao-app.js';
import { versaoApp } from './versao.js';

const URL_API = import.meta.env.VITE_API_URL;
const app = document.getElementById('app');
const raizLogin = document.getElementById('loginHost');
const logo = document.querySelector('.brand img')?.getAttribute('src') || '';

const api = criarApi({ url: URL_API, aoExpirar: (m) => login.abrir(m) });
const login = montarLogin(raizLogin, { api, logo, aoEntrar: iniciar });

function aviso(txt, erro) {
  const host = document.getElementById('toastHost');
  host.innerHTML = '<div class="toast" role="status"' + (erro ? ' style="background:var(--danger-ink,#9b1c1c)"' : '') + '><span></span></div>';
  host.querySelector('span').textContent = txt;
}

// Enquanto houver gravação pendente, avisa antes de fechar a aba.
let pendentes = 0;
window.addEventListener('beforeunload', (e) => { if (pendentes) { e.preventDefault(); e.returnValue = ''; } });

let iniciado = false;
async function iniciar() {
  if (iniciado) { location.reload(); return; }
  app.innerHTML = '<p class="lg-note" style="padding:40px">Carregando dados…</p>';
  try {
    // só a base (config, usuários, fornecedores, clientes): cada módulo carrega o que é dele ao ser aberto
    const dados = await api.chamar('dados.carregar', { partes: [] });
    const sync = criarSincronizador({
      api,
      aoMudarEstado: (n) => { pendentes = n; document.body.classList.toggle('salvando', n > 0); },
      aoErro: (err) => {
        if (err.codigo === 'sessao_expirada') return;
        aviso('Não consegui salvar: ' + err.message + ' Vou recarregar os dados da planilha.', true);
        setTimeout(() => location.reload(), 3500);
      },
    });
    iniciado = true;
    // A "Carga inicial" (importar a planilha vazia, usada uma vez em nov/2026) saiu da tela em 15/12/2026; o código fica em app/carga.js.
    iniciarTelas({ dados, api, sync, aoSair: async () => { await sync.esperar(); await cacheLimpar(); await api.sair(); location.reload(); } });
  } catch (err) {
    if (err.codigo !== 'sessao_expirada') app.innerHTML = '<p class="lg-err" style="padding:40px">' + err.message + '</p>';
  }
}

// Sessão vencida nesta aba e alguém entrou em outra aba (mesmo navegador): esta aba recarrega com a sessão nova.
window.addEventListener('storage', (e) => {
  if (e.key !== 'mrbl-sessao' || !e.newValue || !api.expirou()) return;
  if (api.sessao()) location.reload();
});

// Número da versão no rodapé do menu (src/versao.js)
{ const el = document.getElementById('versaoApp'), v = versaoApp(typeof __BUILD__ !== 'undefined' ? __BUILD__ : null); if (el) { el.textContent = v.texto; el.title = v.detalhe; } }

// Versão nova publicada: a página recarrega sozinha quando a pessoa não está no meio de algo (app/versao-app.js).
iniciarVersaoApp({ salvando: () => pendentes > 0, avisar: (t) => aviso(t) });

if (!URL_API) app.innerHTML = '<p class="lg-err" style="padding:40px">Falta configurar VITE_API_URL (URL do Web App do Apps Script).</p>';
else if (api.sessao()) iniciar();
else login.abrir();

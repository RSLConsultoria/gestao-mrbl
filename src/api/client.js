// Fala com o Web App do Apps Script. POST text/plain evita a checagem de CORS (preflight) que o Apps Script não responde.
const CHAVE_SESSAO = 'mrbl-sessao';

export class ErroApi extends Error {
  constructor(codigo, msg) { super(msg); this.codigo = codigo; }
}

// id desta aba do navegador: o servidor guarda quem gravou e a tela ignora as próprias gravações ao se atualizar
export const CID = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function criarApi({ url, fetchFn = (...a) => fetch(...a), storage = localStorage, aoExpirar = () => {} }) {
  const lerSessao = () => { try { return JSON.parse(storage.getItem(CHAVE_SESSAO) || 'null'); } catch { return null; } };
  const gravarSessao = (s) => { try { s ? storage.setItem(CHAVE_SESSAO, JSON.stringify(s)) : storage.removeItem(CHAVE_SESSAO); } catch { /* navegador sem storage */ } };

  // Sessão vencida (16/12/2026): a aba avisa uma vez só e para de chamar o servidor até alguém entrar de novo.
  // Antes, a conferência automática (dados.versao) continuava rodando e reabria o login a cada ~15 s,
  // apagando a senha que a pessoa estava digitando; e uma resposta atrasada com o token velho podia apagar
  // a sessão nova que outra aba tinha acabado de criar (o localStorage é o mesmo para todas as abas).
  let expirada = false;
  const PUBLICAS = ['auth.usuarios', 'auth.entrar', 'auth.criarSenha'];
  async function chamar(acao, dados = {}, _tentou) {
    const s = lerSessao();
    if (expirada && !PUBLICAS.includes(acao) && !(s && s.expira > Date.now())) throw new ErroApi('sessao_expirada', 'Sua sessão expirou. Entre de novo.');
    let resp;
    try {
      resp = await fetchFn(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ acao, dados, token: s ? s.token : undefined, cid: CID }),
        redirect: 'follow',
      });
    } catch {
      throw new ErroApi('rede', 'Sem conexão com o servidor. Confira a internet e tente de novo.');
    }
    if (!resp.ok) throw new ErroApi('http', 'O servidor respondeu com erro ' + resp.status + '.');
    const r = await resp.json();
    if (!r.ok) {
      if (r.codigo === 'sessao_expirada') {
        const agora = lerSessao(), usado = s ? s.token : undefined;
        // outra aba entrou enquanto esta chamada estava a caminho: usa a sessão nova em vez de apagá-la
        if (agora && agora.token && agora.token !== usado && agora.expira > Date.now()) {
          if (!_tentou) return chamar(acao, dados, true);
        } else {
          gravarSessao(null);
          if (!expirada) { expirada = true; aoExpirar(r.erro); }
        }
      }
      throw new ErroApi(r.codigo, r.erro);
    }
    return r.dados;
  }

  async function entrar(nome, senha) { const s = await chamar('auth.entrar', { nome, senha }); gravarSessao(s); expirada = false; return s; }
  async function criarSenha(nome, convite, senha) { const s = await chamar('auth.criarSenha', { nome, convite, senha }); gravarSessao(s); expirada = false; return s; }
  async function sair() { try { await chamar('auth.sair'); } finally { gravarSessao(null); } }
  const sessao = () => { const s = lerSessao(); return s && s.expira > Date.now() ? s : null; };

  return { chamar, entrar, criarSenha, sair, sessao, cid: CID, expirou: () => expirada };
}

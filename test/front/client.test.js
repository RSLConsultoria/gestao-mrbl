import { describe, it, expect, vi } from 'vitest';
import { criarApi } from '../../src/api/client.js';

function memoria() { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; }
const resposta = (corpo, status = 200) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(corpo) });

describe('cliente da API', () => {
  it('manda POST text/plain com ação, dados e token', async () => {
    const fetchFn = vi.fn(() => resposta({ ok: true, dados: { token: 't1', usuario: 'Lucca', expira: Date.now() + 1e6 } }));
    const api = criarApi({ url: 'https://x', fetchFn, storage: memoria() });
    await api.entrar('Lucca', 'segredo1');
    const [url, opts] = fetchFn.mock.calls[0];
    expect(url).toBe('https://x');
    expect(opts.headers['Content-Type']).toBe('text/plain;charset=utf-8');
    expect(JSON.parse(opts.body)).toMatchObject({ acao: 'auth.entrar', dados: { nome: 'Lucca', senha: 'segredo1' } });
    expect(typeof JSON.parse(opts.body).cid).toBe('string');
    fetchFn.mockImplementation(() => resposta({ ok: true, dados: [] }));
    await api.chamar('dados.carregar');
    expect(JSON.parse(fetchFn.mock.calls[1][1].body).token).toBe('t1');
    expect(api.sessao().usuario).toBe('Lucca');
  });
  it('erro do servidor vira exceção com código e mensagem', async () => {
    const api = criarApi({ url: 'u', fetchFn: () => resposta({ ok: false, codigo: 'login', erro: 'Usuário ou senha incorretos.' }), storage: memoria() });
    await expect(api.entrar('Lucca', 'x')).rejects.toMatchObject({ codigo: 'login', message: 'Usuário ou senha incorretos.' });
    expect(api.sessao()).toBeNull();
  });
  it('sessão expirada limpa a sessão e avisa', async () => {
    const st = memoria();
    st.setItem('mrbl-sessao', JSON.stringify({ token: 't', usuario: 'Cris', expira: Date.now() + 1e6 }));
    const aoExpirar = vi.fn();
    const api = criarApi({ url: 'u', fetchFn: () => resposta({ ok: false, codigo: 'sessao_expirada', erro: 'Sua sessão expirou. Entre de novo.' }), storage: st, aoExpirar });
    await expect(api.chamar('dados.carregar')).rejects.toMatchObject({ codigo: 'sessao_expirada' });
    expect(aoExpirar).toHaveBeenCalledWith('Sua sessão expirou. Entre de novo.');
    expect(api.sessao()).toBeNull();
  });
  it('falha de rede vira mensagem clara', async () => {
    const api = criarApi({ url: 'u', fetchFn: () => Promise.reject(new TypeError('Failed to fetch')), storage: memoria() });
    await expect(api.chamar('auth.usuarios')).rejects.toMatchObject({ codigo: 'rede' });
  });

  it('sessão vencida: avisa uma vez só e para de chamar o servidor até entrar de novo (16/12)', async () => {
    const st = memoria();
    st.setItem('mrbl-sessao', JSON.stringify({ token: 'velho', usuario: 'Lucca', expira: Date.now() + 1e6 }));
    const aoExpirar = vi.fn();
    const fetchFn = vi.fn(() => resposta({ ok: false, codigo: 'sessao_expirada', erro: 'Sua sessão expirou. Entre de novo.' }));
    const api = criarApi({ url: 'u', fetchFn, storage: st, aoExpirar });
    await expect(api.chamar('dados.versao')).rejects.toMatchObject({ codigo: 'sessao_expirada' });
    await expect(api.chamar('dados.versao')).rejects.toMatchObject({ codigo: 'sessao_expirada' });
    await expect(api.chamar('dados.versao')).rejects.toMatchObject({ codigo: 'sessao_expirada' });
    expect(aoExpirar).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(api.expirou()).toBe(true);
    fetchFn.mockImplementation(() => resposta({ ok: true, dados: [] }));
    await api.chamar('auth.usuarios');
    fetchFn.mockImplementation(() => resposta({ ok: true, dados: { token: 'novo', usuario: 'Lucca', expira: Date.now() + 1e6 } }));
    await api.entrar('Lucca', 'x');
    expect(api.expirou()).toBe(false);
  });
  it('resposta atrasada com o token velho não apaga a sessão nova de outra aba; repete com a nova', async () => {
    const st = memoria();
    st.setItem('mrbl-sessao', JSON.stringify({ token: 'velho', usuario: 'Lucca', expira: Date.now() + 1e6 }));
    const aoExpirar = vi.fn();
    let n = 0;
    const fetchFn = vi.fn((url, o) => {
      n++;
      if (n === 1) { st.setItem('mrbl-sessao', JSON.stringify({ token: 'novo', usuario: 'Lucca', expira: Date.now() + 1e6 })); return resposta({ ok: false, codigo: 'sessao_expirada', erro: 'x' }); }
      return resposta({ ok: true, dados: { token: JSON.parse(o.body).token } });
    });
    const api = criarApi({ url: 'u', fetchFn, storage: st, aoExpirar });
    expect(await api.chamar('dados.versao')).toEqual({ token: 'novo' });
    expect(aoExpirar).not.toHaveBeenCalled();
    expect(JSON.parse(st.getItem('mrbl-sessao')).token).toBe('novo');
  });
});

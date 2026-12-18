// Níveis de acesso: cada perfil libera módulos inteiros; um usuário pode ser personalizado (módulos só dele).
// Guardado na Config "acesso" = { perfis: [{ id, nome, mods }], usuarios: { nome: { perfil, mods|null } } }.
// "cfg" é o módulo de administração: quem tem cfg é administrador também no servidor (Sync.admins).
export const AC_MODS = [['dir', 'Diretoria'], ['fin', 'Financeiro'], ['pcpsp', 'PCP'], ['cmp', 'Compras'], ['rh', 'RH'], ['cfg', 'Configurações (admin)']];
export const AC_TELAS = { dir: ['dirr', 'dird', 'dirk', 'dirh', 'rel'], fin: ['pagar', 'of', 'parc', 'pr', 'rel', 'dre', 'drel'], pcpsp: ['facp', 'semsp'] /* Semanal e Off acabamento (fat, off) fora do menu desde 15/12/2026 */, cmp: ['cpf'], rh: ['rho', 'rhc', 'rhp'], cfg: ['cfg'] };
export const AC_ORDEM = ['dirr', 'dird', 'dirk', 'dirh', 'pagar', 'of', 'parc', 'pr', 'rel', 'dre', 'drel', 'facp', 'semsp', 'cpf', 'rho', 'rhc', 'rhp', 'cfg'];

export const acModNome = (k) => (AC_MODS.find((m) => m[0] === k) || [k, k])[1];

// Antes de alguém salvar os acessos: administradores com tudo, os demais com Financeiro (como era antes dos perfis).
export function acessoPadrao(usuarios, admins) {
  const A = {
    perfis: [
      { id: 'adm', nome: 'Administrador', mods: ['dir', 'fin', 'pcpsp', 'cmp', 'rh', 'cfg'] },
      { id: 'fin', nome: 'Financeiro', mods: ['fin'] },
      { id: 'dir', nome: 'Diretoria', mods: ['dir'] },
      { id: 'rh', nome: 'RH', mods: ['rh'] },
      { id: 'pcpsp', nome: 'PCP', mods: ['pcpsp'] },
      { id: 'cmp', nome: 'Compras', mods: ['cmp'] },
    ],
    usuarios: {},
  };
  (usuarios || []).forEach((u) => { A.usuarios[u] = { perfil: (admins || []).includes(u) ? 'adm' : 'fin', mods: null }; });
  return A;
}

export const acessoValido = (a) => !!(a && typeof a === 'object' && Array.isArray(a.perfis) && a.usuarios && typeof a.usuarios === 'object');

export function modsDe(A, u) {
  const a = A && A.usuarios && A.usuarios[u];
  if (!a) return [];
  if (Array.isArray(a.mods)) return a.mods;
  const p = (A.perfis || []).find((x) => x.id === a.perfil);
  return p ? p.mods : [];
}

// Configurações sempre aparece (Minha conta); as outras telas vêm dos módulos.
export function telasDe(A, u) {
  const m = modsDe(A, u);
  return AC_ORDEM.filter((t) => t === 'cfg' || m.some((k) => (AC_TELAS[k] || []).includes(t)));
}

// Telas dentro dos módulos (14/12/2026): por padrão a pessoa vê tudo do módulo; o perfil (ou o usuário personalizado)
// guarda em "ocultas" as telas do menu que ficam escondidas. Chave = grupo de cima do menu + tela (+ visão do PCP),
// ex.: "fin:pagar", "dir:rel", "pcpsp:facp.hist". Usuário com ocultas = null segue o perfil.
export function ocultasDe(A, u) {
  const a = A && A.usuarios && A.usuarios[u];
  if (!a) return [];
  if (Array.isArray(a.ocultas)) return a.ocultas;
  const p = (A.perfis || []).find((x) => x.id === a.perfil);
  return p && Array.isArray(p.ocultas) ? p.ocultas : [];
}
// itens = [{ key, mod, tela }] lidos do menu. Uma tela fica liberada se aparece em pelo menos um lugar do menu que a pessoa vê;
// tela que não está no menu segue só a regra do módulo.
export function telasVisiveis(A, u, itens) {
  const m = modsDe(A, u), oc = ocultasDe(A, u);
  return telasDe(A, u).filter((t) => {
    if (t === 'cfg') return true;
    const no = (itens || []).filter((it) => it.tela === t);
    return !no.length || no.some((it) => m.includes(it.mod) && !oc.includes(it.key));
  });
}

// quantos usuários continuam com Configurações (para ninguém trancar o sistema)
export const comCfg = (A, usuarios) => (usuarios || []).filter((u) => modsDe(A, u).includes('cfg')).length;

// Acessos salvos antes do módulo RH (26/11/2026): o perfil Administrador ganha o RH e passa a existir o perfil RH.
// Só muda a cópia em memória; fica gravado quando um administrador salvar os acessos.
export function comRh(A) {
  if (!acessoValido(A)) return A;
  const adm = A.perfis.find((p) => p.id === 'adm');
  if (adm && Array.isArray(adm.mods) && !adm.mods.includes('rh')) adm.mods.splice(Math.max(0, adm.mods.indexOf('cfg')), 0, 'rh');
  if (!A.perfis.some((p) => p.id === 'rh')) A.perfis.push({ id: 'rh', nome: 'RH', mods: ['rh'] });
  return A;
}

// Acessos salvos antes do PCP SP (03/12/2026): o perfil Administrador ganha o PCP SP e passa a existir o perfil PCP SP.
// Só muda a cópia em memória; fica gravado quando um administrador salvar os acessos.
export function comPcp(A) {
  if (!acessoValido(A)) return A;
  const adm = A.perfis.find((p) => p.id === 'adm');
  if (adm && Array.isArray(adm.mods) && !adm.mods.includes('pcpsp')) { const i = adm.mods.indexOf('fin'); adm.mods.splice(i < 0 ? 0 : i + 1, 0, 'pcpsp'); }
  if (!A.perfis.some((p) => p.id === 'pcpsp')) A.perfis.push({ id: 'pcpsp', nome: 'PCP', mods: ['pcpsp'] });
  // 09/12: a aba passou a se chamar PCP (o perfil criado com o nome antigo acompanha)
  A.perfis.forEach((p) => { if (p.id === 'pcpsp' && p.nome === 'PCP SP') p.nome = 'PCP'; });
  return A;
}

// Acessos salvos antes de Compras (10/12/2026): o perfil Administrador ganha Compras e passa a existir o perfil Compras.
// Só muda a cópia em memória; fica gravado quando um administrador salvar os acessos.
export function comCmp(A) {
  if (!acessoValido(A)) return A;
  const adm = A.perfis.find((p) => p.id === 'adm');
  if (adm && Array.isArray(adm.mods) && !adm.mods.includes('cmp')) { const i = adm.mods.indexOf('pcpsp'); adm.mods.splice(i < 0 ? 0 : i + 1, 0, 'cmp'); }
  if (!A.perfis.some((p) => p.id === 'cmp')) A.perfis.push({ id: 'cmp', nome: 'Compras', mods: ['cmp'] });
  return A;
}

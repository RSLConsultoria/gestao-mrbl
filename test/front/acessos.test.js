import { describe, it, expect } from 'vitest';
import { acessoPadrao, modsDe, telasDe, comCfg } from '../../src/app/acessos.js';

describe('níveis de acesso', () => {
  const A = acessoPadrao(['Lucca', 'Viviane', 'Cris'], ['Lucca']);
  it('antes de salvar: administrador com tudo, os demais com Financeiro', () => {
    expect(modsDe(A, 'Lucca')).toEqual(['dir', 'fin', 'pcpsp', 'cmp', 'rh', 'cfg']);
    expect(modsDe(A, 'Viviane')).toEqual(['fin']);
    expect(modsDe(A, 'Ninguém')).toEqual([]);
  });
  it('telas vêm dos módulos; Configurações (Minha conta) sempre aparece', () => {
    expect(telasDe(A, 'Viviane')).toEqual(['pagar', 'of', 'parc', 'pr', 'rel', 'dre', 'drel', 'cfg']);
    A.usuarios.Cris = { perfil: 'dir', mods: null };
    expect(telasDe(A, 'Cris')).toEqual(['dirr', 'dird', 'dirk', 'dirh', 'rel', 'cfg']);
    expect(telasDe(A, 'Ninguém')).toEqual(['cfg']);
  });
  it('usuário personalizado ignora o perfil; conta quem tem Configurações', () => {
    A.usuarios.Viviane = { perfil: 'fin', mods: ['fin', 'cfg'] };
    expect(modsDe(A, 'Viviane')).toEqual(['fin', 'cfg']);
    expect(comCfg(A, ['Lucca', 'Viviane', 'Cris'])).toBe(2);
  });
});

describe('módulo RH', () => {
  it('perfil RH vê Organograma, Custos e Colaboradores; acessos antigos ganham o RH no administrador', async () => {
    const { comRh } = await import('../../src/app/acessos.js');
    const A = acessoPadrao(['Lucca', 'Ana'], ['Lucca']);
    A.usuarios.Ana = { perfil: 'rh', mods: null };
    expect(telasDe(A, 'Ana')).toEqual(['rho', 'rhc', 'rhp', 'cfg']);
    const antigo = { perfis: [{ id: 'adm', nome: 'Administrador', mods: ['dir', 'fin', 'cfg'] }, { id: 'fin', nome: 'Financeiro', mods: ['fin'] }], usuarios: { Lucca: { perfil: 'adm', mods: null } } };
    comRh(antigo);
    expect(antigo.perfis[0].mods).toEqual(['dir', 'fin', 'rh', 'cfg']);
    expect(antigo.perfis.map((p) => p.id)).toEqual(['adm', 'fin', 'rh']);
    expect(telasDe(antigo, 'Lucca')).toContain('rhp');
  });
});

describe('módulo PCP', () => {
  it('perfil PCP vê as assessorias (Semanal e Off acabamento fora do menu desde 15/12); acessos antigos ganham o PCP no administrador', async () => {
    const { comPcp, comRh } = await import('../../src/app/acessos.js');
    const A = acessoPadrao(['Lucca', 'Bia'], ['Lucca']);
    A.usuarios.Bia = { perfil: 'pcpsp', mods: null };
    expect(telasDe(A, 'Bia')).toEqual(['facp', 'semsp', 'cfg']); // 18/12: Semanal (espelho do SharePoint) voltou ao menu
    expect(telasDe(A, 'Lucca')).toContain('facp');
    const antigo = { perfis: [{ id: 'adm', nome: 'Administrador', mods: ['dir', 'fin', 'rh', 'cfg'] }, { id: 'fin', nome: 'Financeiro', mods: ['fin'] }], usuarios: { Lucca: { perfil: 'adm', mods: null } } };
    comPcp(comRh(antigo));
    expect(antigo.perfis[0].mods).toEqual(['dir', 'fin', 'pcpsp', 'rh', 'cfg']);
    expect(antigo.perfis.map((p) => p.id)).toEqual(['adm', 'fin', 'rh', 'pcpsp']);
    comPcp(antigo);
    expect(antigo.perfis[0].mods.filter((m) => m === 'pcpsp')).toHaveLength(1);
  });
});

// Telas dentro dos módulos (14/12/2026)
import { ocultasDe, telasVisiveis } from '../../src/app/acessos.js';
describe('telas dentro dos módulos', () => {
  const itens = [
    { key: 'fin:pagar', mod: 'fin', tela: 'pagar' }, { key: 'fin:of', mod: 'fin', tela: 'of' }, { key: 'fin:rel', mod: 'fin', tela: 'rel' },
    { key: 'dir:rel', mod: 'dir', tela: 'rel' }, { key: 'pcpsp:fat', mod: 'pcpsp', tela: 'fat' }, { key: 'pcpsp:facp.prod', mod: 'pcpsp', tela: 'facp' }, { key: 'pcpsp:facp.hist', mod: 'pcpsp', tela: 'facp' },
  ];
  const A = () => ({
    perfis: [{ id: 'fin', nome: 'Financeiro', mods: ['fin'], ocultas: ['fin:of'] }, { id: 'pcp', nome: 'PCP', mods: ['pcpsp'] }, { id: 'dirfin', nome: 'D', mods: ['dir', 'fin'], ocultas: ['fin:rel'] }],
    usuarios: { ana: { perfil: 'fin', mods: null }, bia: { perfil: 'fin', mods: null, ocultas: [] }, caio: { perfil: 'pcp', mods: null, ocultas: ['pcpsp:fat', 'pcpsp:facp.hist'] }, dani: { perfil: 'dirfin', mods: null } },
  });
  it('por padrão vê tudo do módulo; o perfil esconde telas', () => {
    expect(ocultasDe(A(), 'ana')).toEqual(['fin:of']);
    expect(telasVisiveis(A(), 'ana', itens)).toEqual(['pagar', 'parc', 'pr', 'rel', 'dre', 'drel', 'cfg']); // tela fora da lista de itens segue o módulo
  });
  it('usuário personalizado com lista vazia vê tudo, mesmo o perfil escondendo', () => {
    expect(telasVisiveis(A(), 'bia', itens)).toEqual(['pagar', 'of', 'parc', 'pr', 'rel', 'dre', 'drel', 'cfg']);
  });
  it('esconder uma visão do PCP mantém a tela se outra visão continua', () => {
    expect(telasVisiveis(A(), 'caio', itens)).toEqual(['facp', 'semsp', 'cfg']);
  });
  it('tela em dois lugares do menu continua liberada se um deles aparece', () => {
    expect(telasVisiveis(A(), 'dani', itens)).toContain('rel');
  });
  it('sem itens do menu segue só os módulos', () => {
    expect(telasVisiveis(A(), 'ana', [])).toEqual(['pagar', 'of', 'parc', 'pr', 'rel', 'dre', 'drel', 'cfg']);
  });
});

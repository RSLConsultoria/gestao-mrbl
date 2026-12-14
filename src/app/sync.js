// Grava na planilha só o que mudou. Guarda uma "fotografia" do estado depois de cada gravação e,
// na próxima, compara registro a registro pelo id. As gravações saem em fila, na ordem em que foram feitas.
export const COLECOES = { contas: 'Contas', saidas: 'Despesas', entradas: 'Entradas', previsoes: 'Previsoes', fornecedores: 'Fornecedores', parcelamentos: 'Parcelamentos', cheques: 'Cheques', saldosBanco: 'SaldosBanco', semData: 'ContasSemData', colaboradores: 'Colaboradores', facp: 'PcpPedidos', pcpFU: 'PcpFollowups', fatSem: 'PcpSemanas', fatItens: 'PcpFatItens', offItens: 'PcpOffItens', ploOff: 'PcpOffPlo', cmpPed: 'CmpPedidos', cmpFal: 'CmpFaltas', cmpCh: 'CmpChaves', cmpSup: 'CmpSuprimentos', cmpDev: 'CmpDevolucoes', cmpForn: 'CmpFornecedores', cmpEnt: 'CmpEntrada' };

const configDe = (S) => ({ prazoOficinas: S.prazoOf, prevRevisao: JSON.stringify(S.prevReview || {}), oficinasFixas: JSON.stringify(S.ofFixas || []), relFoto: JSON.stringify(S.relFoto || null), dirMetas: JSON.stringify(S.dirMetas || null), dirMetaFat: S.dirMetaFat == null ? null : S.dirMetaFat, dirFatDre: JSON.stringify(S.dirFatDre || null), dfcFat: JSON.stringify(S.dfcFat || null), acesso: JSON.stringify(S.acesso || null), rhCfg: JSON.stringify(S.rhCfg || null), rhOrgPos: JSON.stringify(S.rhOrgPos || null), pcpCap: JSON.stringify(S.facCap || null), pcpAval: JSON.stringify(S.facAval || null), pcpFatMetas: JSON.stringify(S.fatMetas || null), cmpCfg: JSON.stringify(S.cmpCfg || null) });

export function fotografar(S) {
  const f = {};
  for (const k of Object.keys(COLECOES)) f[k] = new Map((S[k] || []).map((o) => [String(o.id), JSON.stringify(o)]));
  f.config = configDe(S);
  return f;
}

export function diferenca(antes, S) {
  const mud = {};
  let vazio = true;
  for (const [k, aba] of Object.entries(COLECOES)) {
    const ant = antes[k] || new Map(), up = [], vistos = new Set();
    for (const o of S[k] || []) {
      const id = String(o.id);
      vistos.add(id);
      const j = JSON.stringify(o);
      if (ant.get(id) !== j) up.push(JSON.parse(j));
    }
    const del = [...ant.keys()].filter((id) => !vistos.has(id));
    if (up.length || del.length) { mud[aba] = { up, del }; vazio = false; }
  }
  const cAnt = antes.config || {}, cNovo = configDe(S), cfg = {};
  if (cAnt.prazoOficinas !== cNovo.prazoOficinas) cfg.prazoOficinas = cNovo.prazoOficinas;
  if (cAnt.prevRevisao !== cNovo.prevRevisao) cfg.prevRevisao = JSON.parse(cNovo.prevRevisao);
  if (cAnt.oficinasFixas !== cNovo.oficinasFixas) cfg.oficinasFixas = JSON.parse(cNovo.oficinasFixas);
  if (cAnt.relFoto !== cNovo.relFoto && S.relFoto) cfg.relFoto = JSON.parse(cNovo.relFoto);
  if (cAnt.dirMetas !== cNovo.dirMetas && S.dirMetas) cfg.dirMetas = JSON.parse(cNovo.dirMetas);
  if (cAnt.dirMetaFat !== cNovo.dirMetaFat && S.dirMetaFat != null) cfg.dirMetaFat = cNovo.dirMetaFat;
  if (cAnt.dirFatDre !== cNovo.dirFatDre && S.dirFatDre) cfg.dirFatDre = JSON.parse(cNovo.dirFatDre);
  if (cAnt.dfcFat !== cNovo.dfcFat && S.dfcFat) cfg.dfcFat = JSON.parse(cNovo.dfcFat);
  if (cAnt.acesso !== cNovo.acesso && S.acesso) cfg.acesso = JSON.parse(cNovo.acesso);
  if (cAnt.rhCfg !== cNovo.rhCfg && S.rhCfg) cfg.rhCfg = JSON.parse(cNovo.rhCfg);
  if (cAnt.rhOrgPos !== cNovo.rhOrgPos && S.rhOrgPos) cfg.rhOrgPos = JSON.parse(cNovo.rhOrgPos);
  if (cAnt.pcpCap !== cNovo.pcpCap && S.facCap) cfg.pcpCap = JSON.parse(cNovo.pcpCap);
  if (cAnt.pcpAval !== cNovo.pcpAval && S.facAval) cfg.pcpAval = JSON.parse(cNovo.pcpAval);
  if (cAnt.pcpFatMetas !== cNovo.pcpFatMetas && S.fatMetas) cfg.pcpFatMetas = JSON.parse(cNovo.pcpFatMetas);
  if (cAnt.cmpCfg !== cNovo.cmpCfg && S.cmpCfg) cfg.cmpCfg = JSON.parse(cNovo.cmpCfg);
  if (Object.keys(cfg).length) { mud.Config = cfg; vazio = false; }
  return { mud, vazio };
}

export function criarSincronizador({ api, aoErro, aoMudarEstado = () => {} }) {
  let base = null, fila = Promise.resolve(), pendentes = 0;
  const avisar = () => aoMudarEstado(pendentes);
  return {
    base(S) { base = fotografar(S); },
    salvar(S, msg, tela) {
      const { mud, vazio } = diferenca(base, S);
      if (vazio) return fila;
      base = fotografar(S);
      pendentes++; avisar();
      fila = fila
        .then(() => api.chamar('sync.aplicar', { tela, msg: msg || 'Alteração salva', mud }))
        .catch((err) => aoErro(err, msg))
        .finally(() => { pendentes--; avisar(); });
      return fila;
    },
    get pendentes() { return pendentes; },
    esperar() { return fila; },
  };
}

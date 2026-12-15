// Cópia dos dados de cada módulo guardada no navegador (IndexedDB), para abrir na hora quando nada mudou.
// Cada parte (fin, pcp, cmp…) fica com a versão do servidor em que foi lida ({ n, campos }). Ao sair do sistema, tudo é apagado.
// Se o navegador não tiver IndexedDB (ou bloquear), as funções não fazem nada e o sistema lê do servidor como antes.
const BANCO = 'mrbl-dados', LOJA = 'partes';
let abrindo = null;

function abrir() {
  if (abrindo) return abrindo;
  abrindo = new Promise((ok) => {
    try {
      if (typeof indexedDB === 'undefined') return ok(null);
      const req = indexedDB.open(BANCO, 1);
      req.onupgradeneeded = () => { try { req.result.createObjectStore(LOJA); } catch (e) { /* já existe */ } };
      req.onsuccess = () => ok(req.result);
      req.onerror = () => ok(null);
      req.onblocked = () => ok(null);
    } catch (e) { ok(null); }
  });
  return abrindo;
}

function pedir(modo, fn) {
  return abrir().then((db) => new Promise((ok) => {
    if (!db) return ok(null);
    try {
      const tx = db.transaction(LOJA, modo), r = fn(tx.objectStore(LOJA));
      tx.oncomplete = () => ok(r && 'result' in r ? r.result : null);
      tx.onerror = () => ok(null); tx.onabort = () => ok(null);
    } catch (e) { ok(null); }
  }));
}

export const cacheLer = (chave) => pedir('readonly', (st) => st.get(chave)).catch(() => null);
export const cacheGravar = (chave, valor) => pedir('readwrite', (st) => st.put(valor, chave)).catch(() => null);
export function cacheLimpar() {
  return abrir().then((db) => {
    try { if (db) db.close(); } catch (e) { /* nada */ }
    abrindo = null;
    return new Promise((ok) => { try { const r = indexedDB.deleteDatabase(BANCO); r.onsuccess = r.onerror = r.onblocked = () => ok(); } catch (e) { ok(); } });
  }).catch(() => {});
}

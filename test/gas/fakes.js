// Imitação em memória dos serviços do Google Apps Script usados pelo servidor.
import crypto from 'node:crypto';

class FakeRange {
  constructor(sheet, r, c, nr, nc) { Object.assign(this, { sheet, r, c, nr, nc }); }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nr; i++) {
      const row = this.sheet.rows[this.r - 1 + i] || [];
      out.push(Array.from({ length: this.nc }, (_, j) => (row[this.c - 1 + j] ?? '')));
    }
    return out;
  }
  setValues(v) {
    v.forEach((row, i) => {
      const at = this.r - 1 + i;
      this.sheet.rows[at] = this.sheet.rows[at] || [];
      row.forEach((x, j) => { this.sheet.rows[at][this.c - 1 + j] = x; });
    });
    return this;
  }
  setNumberFormat(f) { this.sheet.formats.push([this.r, this.c, this.nr, this.nc, f]); return this; }
  setFontWeight() { return this; }
  setBackground() { return this; }
  setFontColor() { return this; }
  clearContent() { for (let i = 0; i < this.nr; i++) { const row = this.sheet.rows[this.r - 1 + i]; if (row) for (let j = 0; j < this.nc; j++) row[this.c - 1 + j] = ''; } return this; }
}

class FakeSheet {
  constructor(name) { this.name = name; this.rows = []; this.formats = []; this.frozen = 0; }
  getName() { return this.name; }
  getLastRow() { let n = this.rows.length; while (n && (this.rows[n - 1] || []).every((x) => x === '' || x == null)) n--; return n; }
  getLastColumn() { return Math.max(0, ...this.rows.map((r) => r.length)); }
  getRange(r, c, nr = 1, nc = 1) { return new FakeRange(this, r, c, nr, nc); }
  appendRow(row) { this.rows.push(row.slice()); return this; }
  deleteRow(r) { this.rows.splice(r - 1, 1); return this; }
  deleteRows(r, n) { this.rows.splice(r - 1, n); return this; }
  setFrozenRows(n) { this.frozen = n; return this; }
  setName(n) { this.name = n; return this; }
  clear() { this.rows = []; return this; }
  getMaxRows() { return Math.max(this.maxRows || 1000, this.rows.length); }
  insertRowsAfter(r, n) { this.maxRows = this.getMaxRows() + n; return this; }
}

class FakeSpreadsheet {
  constructor() { this.sheets = [new FakeSheet('Página1')]; this.active = null; }
  getSheetByName(n) { return this.sheets.find((s) => s.name === n) || null; }
  getSheets() { return this.sheets.slice(); }
  getId() { return this.id; }
  getUrl() { return 'https://docs.google.com/spreadsheets/d/' + this.id; }
  deleteSheet(s) { this.sheets.splice(this.sheets.indexOf(s), 1); }
  insertSheet(n) { const s = new FakeSheet(n); this.sheets.push(s); return s; }
  setActiveSheet(s) { this.active = s; return s; }
  moveActiveSheet(pos) { const i = this.sheets.indexOf(this.active); this.sheets.splice(i, 1); this.sheets.splice(pos - 1, 0, this.active); }
}

export function criarFakes({ agora = () => Date.now() } = {}) {
  const ss = new FakeSpreadsheet();
  const cache = new Map();
  const props = new Map([['PEPPER', 'pepper-de-teste']]);
  const fetches = { feitos: [], responder: () => ({ code: 404, body: '' }) };
  return {
    ss,
    cache,
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [agora()])); } static now() { return agora(); } },
    SpreadsheetApp: {
      getActive: () => ss,
      criadas: [],
      create(nome) { const n = new FakeSpreadsheet(); n.nome = nome; n.id = 'ss' + this.criadas.length; this.criadas.push(n); return n; },
      openById(id) { const n = this.criadas.find((x) => x.id === id); if (!n) throw new Error('não existe'); return n; },
    },
    CacheService: { getScriptCache: () => ({
      get: (k) => (cache.has(k) ? cache.get(k) : null),
      put: (k, v) => { cache.set(k, String(v)); },
      remove: (k) => { cache.delete(k); },
      getAll: (ks) => { const o = {}; ks.forEach((k) => { if (cache.has(k)) o[k] = cache.get(k); }); return o; },
      putAll: (o) => { Object.keys(o).forEach((k) => cache.set(k, String(o[k]))); },
    }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, tryLock: () => true, releaseLock: () => {} }) },
    props,
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty: (k, v) => props.set(k, v) }) },
    // UrlFetchApp e ScriptApp: os testes trocam fetches.responder para simular GitHub e Apps Script API.
    fetches,
    UrlFetchApp: { fetchAll(reqs) { return reqs.map((q) => this.fetch(q.url, q)); }, fetch(url, o) { const f = fetches; f.feitos.push({ url, o: o || {} }); const r = f.responder(url, o || {}); return { getResponseCode: () => r.code, getContentText: () => r.body, getContent: () => Array.from(Buffer.from(String(r.body || ''))), getBlob: () => ({ getContentType: () => r.type || 'image/jpeg' }) }; } },
    ScriptApp: { getScriptId: () => 'SCRIPT123', getOAuthToken: () => 'tok', requireScopes: () => {}, AuthMode: { FULL: 'FULL' } },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, txt) => Array.from(crypto.createHash(alg).update(txt, 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)),
      getUuid: () => crypto.randomUUID(),
      sleep: () => {},
      base64Encode: (bytes) => Buffer.from(bytes.map((b) => (b < 0 ? b + 256 : b))).toString('base64'),
      formatDate: (d, tz, fmt) => {
        const p = new Intl.DateTimeFormat('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
        return fmt === "yyyy-MM-dd'T'HH:mm" ? p.replace(' ', 'T') : p.slice(0, 10);
      },
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (txt) => ({ txt, setMimeType() { return this; }, getContent() { return this.txt; } }),
    },
  };
}

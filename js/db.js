/* IndexedDB：records（筆記文字）、files（圖片與附件原檔）、meta（設定） */
'use strict';
const DB_NAME = 'casevora-notes'; // 與同網域的其他 Casevora 網站分開，互不影響
const REC = new Map();            // 所有筆記（不含圖片原檔）的記憶體副本
const OLD_TERMS = '1m、5m、15m、1H、4H、天圖、月線、FVG 失衡區、OB 訂單塊、BPR、流動性、日開、週開、昨日高點、昨日低點、亞洲盤、倫敦高點、倫敦低點、紐約高點、紐約低點、掃蕩、跌破、站上、觀察、→', DEF_TERMS = '1m、5m、15m、1H、4H、天圖、月線、市場結構、FVG 失衡區、IFVG 反向價值缺口、OB 訂單塊、MB 緩解塊、RJB 拒絕塊、BPR 價格平衡區間、PDA、折價區、溢價區、流動性、日開、週開、昨日高點、昨日低點、亞洲盤、倫敦高點、倫敦低點、紐約高點、紐約低點、掃蕩、跌破、站上、觀察、→';
const isChatSite = u => { try { return /(^|\.)(chatgpt\.com|openai\.com|claude\.ai|claude\.com|anthropic\.com|gemini\.google\.com|copilot\.microsoft\.com|perplexity\.ai|grok\.com)$/i.test(new URL(u).hostname); } catch (e) { return false; } };
const DEF_SETUPS = ['CISD', '流動性獵取', '3m 結構改變', '看 4 分位'];
const DEF_SPEAKERS = [];
const CFG = { funds: [], hosts: [], speakers: [...DEF_SPEAKERS], setups: [...DEF_SETUPS], ticketPrefix: '', userName: '', compress: true, fontSize: 'm', cats: clone(DEFAULT_CATS), assets: 'BTC、ETH、黃金', terms: DEF_TERMS, aiUrl: '', aiToken: '', defLev: '500', lastBackup: 0, lastChange: 0 };
const DEVICE_ONLY = ['aiToken', 'lastBackup', 'lastChange']; // 不寫進備份檔
let dbp;
function openDB() {
  return dbp || (dbp = new Promise((ok, no) => {
    const q = indexedDB.open(DB_NAME, 1);
    q.onupgradeneeded = () => { const d = q.result; d.createObjectStore('records', { keyPath: 'id' }); d.createObjectStore('files', { keyPath: 'id' }); d.createObjectStore('meta', { keyPath: 'key' }); };
    q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ok(q.result); };
    q.onerror = () => no(q.error); q.onblocked = () => no(new Error('資料庫被其他分頁占用'));
  }));
}
/* 整筆交易成功才算完成；中途出錯會全部退回 */
async function tx(stores, mode, fn) {
  const d = await openDB();
  return new Promise((ok, no) => {
    const t = d.transaction(stores, mode); let out;
    t.oncomplete = () => ok(out && 'result' in out ? out.result : out && out.value);
    t.onerror = () => no(t.failure || t.error); t.onabort = () => no(t.failure || t.error || new Error('寫入中斷'));
    out = fn(t);
  });
}
const dbAll = s => tx([s], 'readonly', t => t.objectStore(s).getAll());
const dbGet = (s, k) => tx([s], 'readonly', t => t.objectStore(s).get(k));
const dbPut = (s, v) => tx([s], 'readwrite', t => t.objectStore(s).put(v));
const dbDel = (s, k) => tx([s], 'readwrite', t => { for (const x of [].concat(k)) t.objectStore(s).delete(x); });

const chan = 'BroadcastChannel' in window ? new BroadcastChannel('casevora-notes') : { postMessage() {} };

/* 儲存筆記。若另一個分頁已存過較新的版本，丟出 conflict，不直接蓋掉 */
async function saveRecord(rec, force = false) {
  const next = { ...clone(rec), rev: rec.rev + 1 };
  await tx(['records'], 'readwrite', t => {
    const s = t.objectStore('records'), g = s.get(rec.id);
    g.onsuccess = () => {
      const cur = g.result;
      if (cur && cur.rev !== rec.rev) {
        if (!force) { t.failure = Object.assign(new Error('conflict'), { conflict: true }); t.abort(); return; }
        next.rev = cur.rev + 1;
      }
      s.put(next);
    };
  });
  REC.set(next.id, next); touchChange(); chan.postMessage({ id: next.id });
  return next.rev;
}
function touchChange() { CFG.lastChange = Date.now(); saveCfg(); }
const saveCfg = () => dbPut('meta', { key: 'cfg', v: clone(CFG) }).catch(e => toast('設定沒有存到：' + e.message, 'bad'));
async function loadAll() {
  const [rs, m] = await Promise.all([dbAll('records'), dbGet('meta', 'cfg')]);
  if (m) Object.assign(CFG, m.v);
  if (CFG.terms === OLD_TERMS) CFG.terms = DEF_TERMS;
  CFG.terms = migrateTerms(CFG.terms);
  if (CFG.assets === 'EURUSD、GBPUSD、USDJPY、黃金' || CFG.assets === 'ETH、BTC、黃金') CFG.assets = 'BTC、ETH、黃金';
  if (CFG.aiUrl && isChatSite(CFG.aiUrl)) CFG.aiUrl = '';
  if (['CN', 'TR'].includes(CFG.ticketPrefix)) CFG.ticketPrefix = '';
  if (!Array.isArray(CFG.setups)) CFG.setups = [...DEF_SETUPS];
  if (!Array.isArray(CFG.funds)) CFG.funds = [];
  if (!Array.isArray(CFG.speakers)) CFG.speakers = [...DEF_SPEAKERS];
  if (!Array.isArray(CFG.hosts)) CFG.hosts = [];
  for (const k in DEFAULT_CATS) if ([OLD_CATS[k], PREV_CATS[k]].some(o => o && JSON.stringify(CFG.cats?.[k]) === JSON.stringify(o))) CFG.cats[k] = [...DEFAULT_CATS[k]];
  REC.clear(); rs.forEach(r => REC.set(r.id, migrateRec(r)));
}
const live = (type) => [...REC.values()].filter(r => !r.deletedAt && (!type || r.type === type));
const fidsIn = o => new Set(JSON.stringify(o).match(/f_[a-z0-9]{6,40}/g) || []);
async function purge(ids) {
  await dbDel('records', ids); ids.forEach(i => REC.delete(i)); touchChange(); chan.postMessage({ all: 1 });
}
/* 清掉一天以前、已經沒有任何筆記使用的圖片 */
async function cleanFiles() {
  const used = fidsIn([...REC.values()]), keys = await tx(['files'], 'readonly', t => t.objectStore('files').getAllKeys());
  const dead = [];
  for (const k of keys) if (!used.has(k)) { const f = await dbGet('files', k); if (f && Date.now() - f.createdAt > 864e5) dead.push(k); }
  if (dead.length) await dbDel('files', dead);
}

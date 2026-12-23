/* claude.ai 雲端版：把原本存在瀏覽器的 IndexedDB 換成 claude.ai 帳號裡的資料庫（db）和圖片空間（assets）。
   其他程式照舊呼叫 tx / dbGet / dbPut，這裡在記憶體裡模擬同樣的介面，再一筆一筆存到雲端。
   資料放在 data/users/<自己的 id>/ 底下，只有本人看得到（連網頁擁有者以外的人都看不到）。 */
'use strict';
const CSTORE = { ok: false, db: null, assets: null, base: '', pending: 0, failed: false, slow: false };
const MEM = { records: new Map(), files: new Map(), meta: new Map() };
const PARTS = new Map(); // 文件 id → 拆成幾份（一份文件最多 256 KB，長的逐字稿會拆開存）
const CHUNK = 60000;

const useCap = async n => {
  for (let i = 0; i < 30 && !window.claude?.use; i++) await new Promise(r => setTimeout(r, 100));
  if (!window.claude?.use) return null;
  return Promise.race([window.claude.use(n).catch(() => null), new Promise(r => setTimeout(() => r(null), 30000))]);
};
const col = n => CSTORE.db.collection(`${CSTORE.base}/${n}`);

async function cloudInit() {
  const [db, user, assets] = await Promise.all([useCap('db'), useCap('user'), useCap('assets')]);
  const id = user ? await user.id().catch(() => null) : null;
  if (!db || !id) return;
  Object.assign(CSTORE, { db, assets, base: `data/users/${id}/store` });
  const load = n => new Promise(ok => {
    let last = null, un = null, done = false;
    const end = s => { if (done) return; done = true; clearTimeout(t); try { un?.(); } catch (e) { /* 已結束 */ } ok(s); };
    const t = setTimeout(() => { CSTORE.slow = true; end(last); }, 15000);
    un = col(n).onSnapshot(s => { last = s; if (!s.metadata.fromCache) end(s); }, () => { CSTORE.slow = true; end(last); });
  });
  const [R, F, M] = await Promise.all(['records', 'files', 'meta'].map(load));
  const joinDocs = (snap, into) => {
    const main = new Map(), more = new Map();
    for (const d of snap?.docs || []) { const v = d.data(); if (d.id.includes('~')) more.set(d.id, v.s || ''); else main.set(d.id, v); }
    for (const [k, v] of main) {
      let s = v.s || ''; for (let i = 1; i < (v.n || 1); i++) s += more.get(`${k}~${i}`) ?? '';
      PARTS.set(k, v.n || 1);
      try { into.set(k, JSON.parse(s)); } catch (e) { console.warn('壞掉的紀錄', k); }
    }
  };
  joinDocs(R, MEM.records); joinDocs(M, MEM.meta);
  for (const d of F?.docs || []) { const v = { ...d.data() }; MEM.files.set(d.id, v); if (v.assetId) FILE_ASSET.set(d.id, v.assetId); }
  CSTORE.ok = true;
}

/* ---- 模擬 IndexedDB 的交易 ---- */
const keyOf = (s, v) => s === 'meta' ? v.key : v.id;
function fakeTx(stores) {
  const t = { oncomplete: null, onerror: null, onabort: null, failure: null, error: null };
  let q = 0, aborted = false, finished = false; const undo = [], dirty = [];
  const finish = () => {
    if (finished) return; finished = true;
    if (aborted) { for (const [m, k, v] of undo.reverse()) v === undefined ? m.delete(k) : m.set(k, v); t.onabort?.(); }
    else { const seen = new Set(); for (const [s, k] of dirty) { if (!seen.has(s + k)) { seen.add(s + k); persist(s, k); } } t.oncomplete?.(); }
  };
  const op = fn => {
    const req = { result: undefined, onsuccess: null, onerror: null }; q++;
    Promise.resolve().then(async () => {
      try { if (!aborted) req.result = await fn(); } catch (e) { t.error = e; aborted = true; }
      if (!aborted) req.onsuccess?.({ target: req });
      if (--q === 0) finish();
    });
    return req;
  };
  t.abort = () => { aborted = true; };
  t.objectStore = s => {
    const m = MEM[s];
    return {
      get: k => op(async () => { const v = m.get(k); if (!v) return undefined; if (s === 'files' && !v.blob) await fetchBlob(v); return structuredClone(v); }),
      getAll: () => op(async () => [...m.values()].map(v => structuredClone(v))),
      getAllKeys: () => op(async () => [...m.keys()]),
      put: v => op(async () => { const k = keyOf(s, v); undo.push([m, k, m.get(k)]); m.set(k, structuredClone(v)); dirty.push([s, k]); return k; }),
      delete: k => op(async () => { undo.push([m, k, m.get(k)]); m.delete(k); dirty.push([s, k]); })
    };
  };
  Promise.resolve().then(() => { if (q === 0) finish(); });
  return t;
}
const FAKE = { transaction: stores => fakeTx(stores), close() {} };
openDB = () => dbp || (dbp = cloudInit().catch(e => console.warn(e)).then(() => { cloudBadge(); return FAKE; }));

async function fetchBlob(v) {
  const u = v.assetId ? '/_blob/' + v.assetId : v.url; if (!u) return;
  try { const r = await fetch(u); if (r.ok) v.blob = await r.blob(); } catch (e) { /* 拿不到就顯示「找不到圖片」 */ }
}

/* ---- 存到雲端：同一筆一次只寫一個，連續修改只寫最後一次 ---- */
const WQ = new Map();
function persist(s, k) {
  if (!CSTORE.ok) { CSTORE.failed = true; cloudBadge(); return; }
  const key = s + '/' + k, e = WQ.get(key) || { busy: false, want: false }; WQ.set(key, e); e.want = true;
  if (!e.busy) runQ(s, k, e);
}
async function runQ(s, k, e) {
  e.busy = true; CSTORE.pending++; cloudBadge();
  while (e.want) {
    e.want = false;
    try { await writeOne(s, k); }
    catch (err) {
      await new Promise(r => setTimeout(r, 1500 + Math.random() * 1500));
      try { await writeOne(s, k); CSTORE.failed = false; }
      catch (err2) { CSTORE.failed = true; toast(err2?.code === 'quota_exceeded' ? 'claude.ai 的雲端空間滿了，這次修改沒有存上去。請先下載備份，再清理回收桶。' : '剛剛的修改沒有存到雲端，請檢查網路後再改一次。', 'bad'); }
    }
  }
  e.busy = false; CSTORE.pending--; cloudBadge();
}
async function writeOne(s, k) {
  if (s === 'files') {
    const v = MEM.files.get(k), ref = col('files').doc(k);
    if (!v) { const old = FILE_ASSET.get(k); await ref.delete(); if (old && CSTORE.assets) await CSTORE.assets.delete(old).catch(() => {}); FILE_ASSET.delete(k); return; }
    if (!v.assetId) {
      if (!CSTORE.assets) throw Object.assign(new Error('no assets'), { code: 'unavailable' });
      if (!v.blob) return;
      const a = await CSTORE.assets.upload(v.blob); v.assetId = a.id; v.url = a.url;
    }
    FILE_ASSET.set(k, v.assetId);
    await ref.set({ id: v.id, name: v.name || '', type: v.type || '', size: v.size || 0, createdAt: v.createdAt || Date.now(), assetId: v.assetId, url: v.url || '' });
    return;
  }
  const v = MEM[s].get(k), c = col(s), had = PARTS.get(k) || 0;
  if (!v) { await c.doc(k).delete(); for (let i = 1; i < had; i++) await c.doc(`${k}~${i}`).delete(); PARTS.delete(k); return; }
  const str = JSON.stringify(v), parts = []; for (let i = 0; i < str.length; i += CHUNK) parts.push(str.slice(i, i + CHUNK)); if (!parts.length) parts.push('');
  for (let i = 1; i < parts.length; i++) await c.doc(`${k}~${i}`).set({ s: parts[i] });
  await c.doc(k).set({ n: parts.length, s: parts[0], rev: v.rev ?? 0, updatedAt: v.updatedAt ?? Date.now() });
  for (let i = parts.length; i < had; i++) await c.doc(`${k}~${i}`).delete();
  PARTS.set(k, parts.length);
}
const FILE_ASSET = new Map();

/* ---- 畫面：右下角顯示雲端狀態 ---- */
function cloudBadge() {
  let b = document.getElementById('cloudState');
  if (!b) { if (!document.body) return; b = document.createElement('div'); b.id = 'cloudState'; b.setAttribute('role', 'status'); document.body.append(b); }
  const st = !CSTORE.ok ? ['off', '⚠️ 沒有連上 claude.ai，這次的修改不會保存'] : CSTORE.pending ? ['busy', '☁️ 正在存到 claude.ai…'] : CSTORE.failed ? ['off', '⚠️ 有修改沒存到雲端'] : CSTORE.slow ? ['busy', '☁️ 雲端資料可能還沒載完'] : ['ok', '☁️ 已存到 claude.ai 帳號'];
  b.className = st[0]; b.textContent = st[1];
}
addEventListener('beforeunload', e => { if (CSTORE.pending) { e.preventDefault(); e.returnValue = ''; } });

/* 雲端版不能自己清圖片（避免資料還沒載完就刪掉），也不註冊離線快取 */
cleanFiles = async () => {};
/* 下載改用 claude.ai 的下載功能 */
download = async (blob, name) => {
  const d = await useCap('downloads'); if (!d) return toast('這裡不能下載檔案，請用 claude.ai 網頁開啟', 'bad');
  try { await d.save({ filename: name, data: blob }); } catch (e) { if (e?.code !== 'declined') toast('檔案沒有下載：' + (e?.message || e?.code || e), 'bad'); }
};
/* claude.ai 裡不能叫出列印視窗 */
exportPDF = async () => toast('claude.ai 版本不能列印成 PDF。要列印請用 GitHub 網址的版本，或匯出成 Word。', 'bad');

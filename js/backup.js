/* JSON 完整備份與還原：文字、圖片、附件、設定都在同一個檔案 */
'use strict';
const FORMAT = 'casevora-notes-backup';
const toB64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
function fromB64(s, type) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Blob([u], { type }); }
/* 分段組成檔案，圖片很多時也不會一次塞爆記憶體 */
async function buildBackup(recs, withCfg = false) {
  const cfg = clone(CFG); DEVICE_ONLY.forEach(k => delete cfg[k]);
  const parts = [`{"format":"${FORMAT}","version":1,"exportedAt":"${new Date().toISOString()}",${withCfg ? `"settings":${JSON.stringify(cfg)},` : ''}"records":${JSON.stringify(recs)},"files":[`];
  let first = true, missing = 0;
  for (const id of fidsIn(recs)) {
    const f = await dbGet('files', id); if (!f) { missing++; continue; }
    const { blob, ...m } = f; parts.push(new Blob([(first ? '' : ',') + JSON.stringify({ ...m, data: await toB64(blob) })])); first = false;
  }
  parts.push(']}'); const out = new Blob(parts, { type: 'application/json' }); out.missing = missing; return out;
}
async function backupAll() {
  await flush(); toast('正在整理備份…');
  try {
    const b = await buildBackup([...REC.values()], true), d = new Date();
    download(b, `交易學習Notes_備份_${ymd(d)}_${p2(d.getHours())}${p2(d.getMinutes())}.json`);
    CFG.lastBackup = Date.now(); await saveCfg(); toast(`備份檔已下載（${showSize(b.size)}）`); return true;
  } catch (e) { toast('備份失敗：' + e.message, 'bad'); return false; }
}
/* 檢查並整理備份內容；不合格就停止，不動現有資料 */
function parseBackup(text) {
  let o; try { o = JSON.parse(text); } catch (e) { throw new Error('這個檔案不是完整的 JSON，可能下載到一半或被改過。'); }
  if (!o || o.format !== FORMAT || !Array.isArray(o.records) || !Array.isArray(o.files)) throw new Error('這不是 交易學習Notes 的備份檔。');
  if (o.version > 1) throw new Error('備份檔來自較新的版本，請先重新整理網頁再試。');
  const S = v => typeof v === 'string' ? v : '', N = v => Number.isFinite(v) ? v : Date.now(), A = v => Array.isArray(v) ? v : [], ID = v => { if (!/^[a-z]_[a-z0-9]{6,40}$/.test(v)) throw new Error('備份檔的資料編號不正確。'); return v; };
  const strs = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => /^\w+$/.test(k) && typeof v === 'string'));
  const file = x => ({ id: ID(x.id), name: S(x.name), type: S(x.type), size: +x.size || 0, caption: S(x.caption) });
  const records = o.records.map(r => {
    if (!isType(r.type)) throw new Error('備份檔裡有無法辨識的紀錄類型。');
    const rich = new Set(fieldsOf(r.type).filter(f => f.type === 'rich').map(f => f.k)), clean = f => { const x = strs(f); for (const k in x) if (rich.has(k)) x[k] = sanitize(x[k]); return x; };
    const n = { id: ID(r.id), type: r.type, rev: +r.rev || 1, createdAt: N(r.createdAt), updatedAt: N(r.updatedAt), f: clean(r.f), tags: A(r.tags).filter(t => typeof t === 'string'), files: {}, cols: {} };
    if (r.deletedAt) n.deletedAt = N(r.deletedAt);
    for (const f of fieldsOf(r.type)) if (f.type === 'files') { if (r.files?.[f.k]) n.files[f.k] = A(r.files[f.k]).map(file); if ([1, 2, 3, 4].includes(r.cols?.[f.k])) n.cols[f.k] = r.cols[f.k]; }
    if (r.type === 'live') {
      n.todos = A(r.todos).map(t => ({ id: ID(t.id), t: S(t.t), done: !!t.done }));
      n.trades = A(r.trades).map(t => { if ([1, 2, 3, 4].includes(r.cols?.[t.id])) n.cols[t.id] = r.cols[t.id]; return { id: ID(t.id), asset: S(t.asset), name: S(t.name), side: t.side === 'short' ? 'short' : 'long', entry: S(t.entry), stop: S(t.stop), targets: A(t.targets).map(S), fee: S(t.fee), loss: S(t.loss), files: A(t.files).map(file) }; });
    }
    if (r.type === 'class') { for (const k of CLASS_PICS) if (Array.isArray(r.files?.[k])) n.files[k] = A(r.files[k]).map(file); migrateRec(n); }
    if (r.type === 'class') n.chapters = A(r.chapters).map(c => { const f = strs(c.f); for (const k in f) f[k] = sanitize(f[k]); return { id: ID(c.id), title: S(c.title), f }; });
    if (r.type === 'ticket') {
      if (!STATUS.includes(n.f.status)) n.f.status = STATUS[0];
      n.auto = strs(r.auto);
      n.draft = { ...strs(r.draft), ...(r.draft?.files ? { files: A(r.draft.files).map(file) } : {}) };
      n.tracks = A(r.tracks).map(t => t.kind === 'status' ? { id: ID(t.id), kind: 'status', from: S(t.from), to: S(t.to), createdAt: N(t.createdAt) } : { id: ID(t.id), kind: 'note', date: S(t.date), stage: S(t.stage), by: S(t.by), text: S(t.text), createdAt: N(t.createdAt), files: A(t.files).map(file), versions: A(t.versions).map(v => ({ date: S(v.date), stage: S(v.stage), by: S(v.by), text: S(v.text), savedAt: N(v.savedAt) })), ...(t.void ? { void: { at: N(t.void.at), reason: S(t.void.reason) } } : {}) });
      const val = (k, v) => Array.isArray(v) ? v.map(x => typeof x === 'string' ? x : file(x)) : rich.has(k) ? sanitize(S(v)) : S(v);
      n.log = A(r.log).map(l => ({ id: ID(l.id), at: N(l.at), changes: A(l.changes).map(c => ({ k: S(c.k), label: S(c.label), from: val(c.k, c.from), to: val(c.k, c.to), ...(c.removed ? { removed: A(c.removed).map(file) } : {}) })) }));
      n.rounds = A(r.rounds).map(x => ({ n: +x.n || 1, at: N(x.at), f: clean(x.f) }));
    }
    return n;
  });
  const files = o.files.map(f => { ID(f.id); return { id: f.id, name: S(f.name), type: S(f.type), size: +f.size || 0, createdAt: N(f.createdAt), data: S(f.data) }; });
  const have = new Set(files.map(f => f.id)), missing = [...fidsIn(records)].filter(i => !have.has(i)).length;
  return { records, files, settings: o.settings, exportedAt: o.exportedAt, missing };
}
/* 從本網站匯出的 PDF 裡取出備份資料 */
async function pdfBackupText(f) {
  const u = new Uint8Array(await f.arrayBuffer()), dec = new TextDecoder('latin1');
  let s = ''; for (let i = 0; i < u.length; i += 1 << 20) s += dec.decode(u.subarray(i, i + (1 << 20)));
  const all = [...s.matchAll(/\/CasevoraBackup true \/Length (\d+) >>\nstream\n/g)], m = all[all.length - 1];
  if (!m) throw new Error('這個 PDF 裡沒有備份資料。可能是舊版匯出的 PDF，或被其他程式重新存檔、列印過。');
  const at = m.index + m[0].length; return new TextDecoder().decode(u.subarray(at, at + +m[1]));
}
/* mode：merge＝合併（同一筆保留較新的）；replace＝整個換成備份內容 */
async function applyBackup(b, mode) {
  const files = b.files.map(({ data, ...m }) => { const blob = fromB64(data, m.type); return { ...m, size: blob.size, blob }; });
  const recs = mode === 'replace' ? b.records : b.records.filter(r => { const c = REC.get(r.id); return !c || r.updatedAt > c.updatedAt; }).map(r => ({ ...r, rev: Math.max(r.rev, (REC.get(r.id)?.rev || 0) + 1) }));
  const need = mode === 'replace' ? null : fidsIn(recs);
  await tx(['records', 'files'], 'readwrite', t => {
    const R = t.objectStore('records'), Fs = t.objectStore('files');
    if (mode === 'replace') { R.clear(); Fs.clear(); }
    files.forEach(f => { if (!need || need.has(f.id)) Fs.put(f); }); recs.forEach(r => R.put(r));
  });
  if (b.settings && typeof b.settings === 'object') {
    const s = b.settings;
    if (Array.isArray(s.funds)) {
      const got = s.funds.filter(x => x && typeof x.id === 'string' && +x.amt > 0).map(x => ({ id: x.id, date: String(x.date || ''), out: !!x.out, amt: +x.amt, note: String(x.note || '') }));
      CFG.funds = [...new Map([...(mode === 'replace' ? [] : CFG.funds), ...got].map(x => [x.id, x])).values()];
    }
    for (const m in DEFAULT_CATS) if (Array.isArray(s.cats?.[m])) CFG.cats[m] = [...new Set([...(mode === 'replace' ? [] : CFG.cats[m]), ...s.cats[m].filter(x => typeof x === 'string')])];
    if (mode === 'replace') { for (const k of ['ticketPrefix', 'userName', 'aiUrl', 'assets', 'terms', 'sideColor', 'defLev']) if (typeof s[k] === 'string') CFG[k] = s[k]; if (typeof s.compress === 'boolean') CFG.compress = s.compress; if (Array.isArray(s.speakers)) CFG.speakers = s.speakers.filter(x => typeof x === 'string').slice(0, 60); if (Array.isArray(s.hosts)) CFG.hosts = s.hosts.filter(x => typeof x === 'string').slice(0, 60); if (Array.isArray(s.setups)) CFG.setups = s.setups.filter(x => typeof x === 'string').slice(0, 60); if (['s', 'm', 'l', 'xl'].includes(s.fontSize)) CFG.fontSize = s.fontSize; }
  }
  CFG.lastChange = Date.now(); await saveCfg(); await loadAll(); TXT.clear(); freeURLs(); chan.postMessage({ all: 1 });
  return recs.length;
}
async function restoreFlow() {
  const [f] = await pickFiles({ accept: '.json,.pdf,application/json,application/pdf', multiple: false }); if (!f) return;
  let b; try { b = parseBackup(/\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? await pdfBackupText(f) : await f.text()); } catch (e) { return void await dialog({ title: '無法還原', body: `<p>${esc(e.message)}</p><p>現有資料沒有變動。</p>`, buttons: [['ok', '知道了', 'pri']] }); }
  const cnt = t => b.records.filter(r => r.type === t && !r.deletedAt).length, mine = REC.size;
  const { v, data } = await dialog({ title: '還原備份', wide: true, body: `<p>${b.exportedAt ? `備份時間：${showDT(Date.parse(b.exportedAt))}<br>` : ''}內容：直播 ${cnt('live')} 筆、上課 ${cnt('class')} 筆、開單 ${cnt('ticket')} 筆、檔案 ${b.files.length} 個${b.missing ? `<br><b class="late">有 ${b.missing} 個檔案在備份時就已經遺失</b>` : ''}</p>
    <label class="opt"><input type="radio" name="m" value="merge" checked><span><b>合併到現有資料</b><br>同一筆紀錄保留修改時間較新的一份。</span></label><label class="opt"><input type="radio" name="m" value="replace"><span><b>完全換成備份內容</b><br>目前這台裝置的 ${mine} 筆資料會被清除。${mine ? '清除前會先自動下載一份現況備份。' : ''}</span></label>`, buttons: [['ok', '開始還原', 'pri']] });
  if (v !== 'ok') return;
  if (data.m === 'replace' && mine && (!await backupAll() || !await confirmDlg('確定清除並還原？', `現況備份已開始下載，請先確認檔案有存到。接著會清除目前的 ${mine} 筆資料，換成備份檔內容。`, '清除並還原'))) return;
  try { const n = await applyBackup(b, data.m); toast(n ? `還原完成，寫入 ${n} 筆紀錄` : '備份裡沒有比現有資料更新的紀錄'); applyLook(); route(); }
  catch (e) { toast('還原失敗，已退回原本的資料：' + e.message, 'bad'); }
}

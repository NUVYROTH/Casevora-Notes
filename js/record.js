/* 單筆紀錄：編輯、閱讀、自動保存、開單追蹤與修改歷史 */
'use strict';
let V = null; // 目前開啟的紀錄 {rec, base, dirty, richDirty, ...}
const DRAFT = 'casevoraNotes_draft', SESSION_MS = 10 * 60000;

/* ---- 路徑：'f.points' 或 'ch.<章節id>.teach' ---- */
function slot(path) { const p = path.split('.'); if (p[0] === 'ch') { const c = V.rec.chapters.find(c => c.id === p[1]); return [c.f, p[2]]; } return [V.rec.f, p[1]]; }
function groupRef(key) { // 'files.slides' 或 'draft'
  if (key === 'draft') return [V.rec.draft, 'files']; if (key.startsWith('tp.')) return [V.rec.trades.find(t => t.id === key.slice(3)), 'files']; return [V.rec.files, key.split('.')[1]];
}
const groupItems = key => { const [o, k] = groupRef(key); return o[k] || (o[k] = []); };

/* ---- 欄位畫面 ---- */
function richHTML(path, f, val) {
  const open = f.main || f.open || !isBlankHTML(val);
  const box = `<div class="richwrap"><div class="rich ${f.main ? 'main' : ''}" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${esc(f.label)}" data-path="${path}" data-ph="${esc(f.ph || '')}">${sanitize(val)}</div></div>`;
  return open ? `<div class="fld full">${MODULES[V.rec.type].sections.some(s => s.title === f.label) ? '' : `<span class="lab">${esc(f.label)}</span>`}${box}</div>` : `<div class="fld full"><button type="button" class="opener" data-act="openRich" data-path="${path}" data-label="${esc(f.label)}">＋ ${esc(f.label)}</button></div>`;
}
const suggestions = (m, k) => [...new Set(live(m).map(r => r.f[k]).filter(Boolean))].slice(0, 60);
function fieldHTML(f) {
  const r = V.rec, m = r.type, v = r.f[f.k] || (f.k === 'exitDate' ? ymd() : ''), nm = `data-path="f.${f.k}"`, wrap = i => `<label class="fld ${f.full ? 'full' : ''}"><span class="lab">${esc(f.label)}</span>${i}</label>`;
  if (f.lev) return `<div class="fld"><span class="lab">${esc(f.label)}</span>${levHTML(nm, v)}</div>`;
  if (f.type === 'date') return wrap(dateBox(nm, v));
  if (f.feePick) return `<div class="fld"><span class="lab">${esc(f.label)}</span>${feeHTML(`name="p_fee" ${nm}`, v, r.f.item)}</div>`;
  if (m === 'ticket' && (f.k === 'target' || f.k === 'stop')) return `<div class="fld"><div class="qpx"><label><span class="lab">${esc(f.label)}</span><input type="text" inputmode="decimal" ${nm} value="${esc(v)}"></label>${pctHTML(f.k, pctOf(r.f, f.k))}</div></div>`;
  switch (f.type) {
    case 'rich': return richHTML('f.' + f.k, f, v);
    case 'area': return f.chips ? `<div class="fld full"><span class="lab">${esc(f.label)}</span><div class="setchips" role="group" aria-label="常用${esc(f.label)}">${setupChips(v)}</div><textarea ${nm} rows="2" class="chipval" aria-label="${esc(f.label)}" tabindex="-1">${esc(v)}</textarea></div>` : wrap(`<textarea ${nm} rows="3">${esc(v)}</textarea>`);
    case 'cat': return wrap(`<select ${nm} data-cat>${['', ...new Set([...CFG.cats[m], ...(v ? [v] : [])])].map(c => `<option value="${esc(c)}" ${c === v ? 'selected' : ''}>${esc(c || '尚未分類')}</option>`).join('')}<option value="__new">＋ 新增分類…</option></select>`);
    case 'status': return wrap(`<select ${nm} class="${STATUS_CLS[v] || ''}">${STATUS.map(s => `<option ${s === v ? 'selected' : ''}>${s}</option>`).join('')}</select>`);
    case 'pick': return `<div class="fld"><span class="lab">${esc(f.label)}</span><div class="seg">${f.opts.map(o => `<label><input type="radio" name="p_${f.k}" ${nm} value="${o}" ${o === (v || f.def) ? 'checked' : ''}><span>${o}</span></label>`).join('')}</div></div>`;
    case 'files': return `<div class="fld full"><span class="lab">${esc(f.label)}</span>${groupHTML(r.files[f.k] || [], { key: 'files.' + f.k, cols: r.cols[f.k] || 3 })}</div>`;
    case 'todos': return `<div class="fld full" id="todos">${todosHTML()}</div>`;
    case 'trades': return `<div class="full" id="trades">${tradesHTML()}</div>`;
    case 'transcript': return `<div class="fld full"><p class="muted">網站無法自動取得 YouTube 逐字稿。請在 YouTube 影片說明欄按「顯示逐字稿」，複製後貼在這裡，或匯入文字檔。</p><label><span class="lab">${esc(f.label)}</span><textarea ${nm} rows="8" placeholder="貼上逐字稿">${esc(v)}</textarea></label>
      <div class="btns"><button type="button" class="btn" data-act="importText">匯入 TXT／SRT／VTT</button><button type="button" class="btn" data-act="cleanText">清除時間碼</button></div></div>`;
    case 'chapters': return `<div class="full" id="chapters">${r.chapters.map(chapterHTML).join('')}<button type="button" class="btn" data-act="chAdd">＋ 新增章節</button></div>`;
    case 'tracks': return `<div class="full" id="tracks">${tracksHTML()}</div>`;
    case 'log': return `<div class="full" id="log">${logHTML(r)}</div>`;
    case 'calc': return `<div class="fld"><span class="lab">${esc(f.label)}</span><output class="calc" data-calc="${f.k}">${calcText(r.f, f.k) || `<span class="muted">${calcHint(f.k)}</span>`}</output></div>`;
    default: {
      const dl = f.suggest ? `<datalist id="dl_${f.k}">${[...new Set([...(f.people ? CFG.speakers : []), ...suggestions(m, f.k)])].map(s => `<option value="${esc(s)}">`).join('')}</datalist>` : '';
      if (f.hosts) return `<div class="fld full"><span class="lab">${esc(f.label)}</span><div class="setchips" role="group" aria-label="常用${esc(f.label)}">${hostChips(v)}</div><input type="text" ${nm} value="${esc(v)}" class="chipval" aria-label="${esc(f.label)}" tabindex="-1"></div>`;
      if (f.people) return `<div class="fld full"><span class="lab">${esc(f.label)}</span><div class="setchips" role="group" aria-label="常用講者">${speakerChips(v)}</div><input type="text" ${nm} value="${esc(v)}" class="chipval" aria-label="${esc(f.label)}" tabindex="-1"></div>`;
      return wrap(`<input type="${f.type}" ${nm} value="${esc(v)}" placeholder="${esc(f.ph || '')}" ${dl ? `list="dl_${f.k}"` : ''} ${f.type === 'date' ? 'max="9999-12-31"' : ''}>${dl}`) + (f.k === 'url' ? `<div class="full" id="yt">${ytHTML(v)}</div>` : '');
    }
  }
}
const ytId = u => (String(u).match(/(?:youtu\.be\/|youtube\.com\/(?:live\/|shorts\/|embed\/|watch\?(?:.*&)?v=))([\w-]{11})/) || [])[1];
const webURL = u => /^https?:\/\//i.test(u || '') ? u : '';
function ytHTML(u) { const id = ytId(u), w = webURL(u); return `${w ? `<a class="btn" href="${esc(w)}" target="_blank" rel="noopener noreferrer">開啟直播網頁</a>` : ''}${id ? ` <button type="button" class="btn" data-act="ytPlay" data-id="${id}">在這裡播放</button>` : u ? '<span class="muted">這個網址不是 YouTube 影片連結，請確認。</span>' : ''}`; }
const todosHTML = () => `${V.rec.todos.map(t => `<div class="todo" data-id="${t.id}"><input type="checkbox" data-todo="done" ${t.done ? 'checked' : ''} aria-label="完成"><input data-todo="t" value="${esc(t.t)}" class="${t.done ? 'done' : ''}" aria-label="待執行事項"><button type="button" class="link" data-act="todoDel">刪除</button></div>`).join('')}<div class="todo"><input id="todoNew" placeholder="要做什麼？按 Enter 新增" aria-label="新增待執行事項"><button type="button" class="btn" data-act="todoAdd">新增</button></div>`;
const chapterHTML = (c, i) => `<section class="chap" data-ch="${c.id}" id="ch_${c.id}"><div class="chap-h"><span>第 ${i + 1} 章</span><input data-chtitle="${c.id}" value="${esc(c.title)}" placeholder="課程主題，例：訂單塊" aria-label="課程主題"><button type="button" class="link" data-act="chUp" ${i ? '' : 'disabled'}>上移</button><button type="button" class="link" data-act="chDel">刪除</button></div><div class="grid">${CH_FIELDS.map(f => richHTML(`ch.${c.id}.${f.k}`, f, c.f[f.k] || '')).join('')}</div></section>`;

/* ---- 開單追蹤：只能新增；修改會留下舊版，作廢也保留原文 ---- */
function trackItem(t, edit) {
  if (t.kind === 'status') return `<li class="tl st"><time>${showDT(t.createdAt)}</time><p>狀態由「${esc(t.from)}」改為「${esc(t.to)}」</p></li>`;
  return `<li class="tl ${t.void ? 'void' : ''}" data-id="${t.id}"><time>${showDate(t.date)}</time><p class="tl-h"><b>${esc(t.stage)}</b>${t.by ? `　${esc(t.by)}` : ''}${t.void ? `　<em>已作廢：${esc(t.void.reason || '未填原因')}（${showDT(t.void.at)}）</em>` : ''}</p><p class="tl-t">${nl2br(t.text)}</p>
  ${t.files?.length ? groupHTML(t.files, { key: 'tr.' + t.id, cols: 4, edit: false }) : ''}
  ${t.versions?.length ? `<details><summary>修改前的內容（${t.versions.length} 版）</summary>${t.versions.map(v => `<div class="old"><span class="muted">${showDT(v.savedAt)} 以前：${showDate(v.date)}　${esc(v.stage)}　${esc(v.by)}</span><br>${nl2br(v.text)}</div>`).join('')}</details>` : ''}
  ${edit && !t.void ? `<div class="tl-b"><button type="button" class="link" data-act="trEdit">修改</button><button type="button" class="link" data-act="trVoid">作廢</button></div>` : ''}</li>`;
}
const sortTracks = r => [...r.tracks].sort((a, b) => (a.kind === 'status' ? ymd(new Date(a.createdAt)) : a.date) < (b.kind === 'status' ? ymd(new Date(b.createdAt)) : b.date) ? 1 : (a.kind === 'status' ? ymd(new Date(a.createdAt)) : a.date) > (b.kind === 'status' ? ymd(new Date(b.createdAt)) : b.date) ? -1 : b.createdAt - a.createdAt);
function trackForm(d, files) {
  return `<div class="grid"><label class="fld"><span class="lab">日期</span><input type="date" name="date" data-draft="date" value="${esc(d.date || ymd())}"></label><label class="fld"><span class="lab">動作</span><select name="stage" data-draft="stage">${TRACK_STAGES.map(s => `<option ${s === d.stage ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
  <label class="fld full"><span class="lab">內容</span><textarea name="text" data-draft="text" rows="3" placeholder="例：價格回到 FVG，停損移到進場價">${esc(d.text || '')}</textarea></label>${files || ''}</div>`;
}
function tracksHTML() {
  const r = V.rec, d = r.draft || (r.draft = {});
  return `<div class="trnew">${trackForm(d, `<div class="full">${groupHTML(d.files || [], { key: 'draft', cols: 4 })}</div>`)}<button type="button" class="btn pri" data-act="trAdd">加入追蹤紀錄</button></div>
  ${r.tracks.length ? `<ol class="timeline">${sortTracks(r).map(t => trackItem(t, true)).join('')}</ol>` : '<p class="muted">還沒有追蹤紀錄。加碼、減碼、移動停損或出場時加一筆，就會依時間排好。</p>'}`;
}
/* 效果無效時，把本輪 B、C、D 原樣封存再開新的一輪 */
const roundFields = () => MODULES.ticket.sections.filter(s => s.round).flatMap(s => s.fields.map(f => ({ ...f, sec: s.title })));
const roundHTML = o => `<details class="round"><summary>第 ${o.n} 輪改善紀錄（${showDT(o.at)} 封存）</summary>${roundFields().filter(f => o.f[f.k]).map(f => `<h4>${esc(f.label)}</h4>${f.type === 'rich' ? `<div class="reader">${sanitize(o.f[f.k])}</div>` : `<p>${esc(f.type === 'date' ? showDate(o.f[f.k]) : o.f[f.k])}</p>`}`).join('')}</details>`;
const roundBox = r => `${r.rounds.map(roundHTML).join('')}<div class="roundbar"><span>目前是第 ${r.rounds.length + 1} 輪改善。${r.f.effective === '無效' || r.f.redo === '需要' ? '效果未達成，可以封存這一輪再重新改善。' : ''}</span><button type="button" class="btn" data-act="newRound">封存本輪，開始第 ${r.rounds.length + 2} 輪</button></div>`;
/* 修改歷史 */
const showVal = (k, v) => { const f = fieldsOf('ticket').find(x => x.k === k); if (Array.isArray(v)) return v.map(x => x.name || x).join('、'); return f?.type === 'rich' ? textOf(v) + (/<img/.test(v || '') ? '（含圖片）' : '') : f?.type === 'date' ? showDate(v) : v || ''; };
function logHTML(r) {
  if (!r.log.length) return `<p class="muted">建立於 ${showDT(r.createdAt)}，之後還沒有修改。</p>`;
  return `<ol class="logs">${[...r.log].reverse().map(l => `<li><time>${showDT(l.at)}</time><ul>${l.changes.map(c => `<li><b>${esc(c.label)}</b><div class="diff"><del>${nl2br(showVal(c.k, c.from)) || '（空白）'}</del><ins>${nl2br(showVal(c.k, c.to)) || '（空白）'}</ins></div>${c.removed?.length ? `<div class="fgroup">${c.removed.map(x => `<button type="button" class="link" data-act="getOld" data-id="${x.id}">📎 下載被移除的 ${esc(x.name)}</button>`).join('　')}</div>` : ''}</li>`).join('')}</ul></li>`).join('')}<li><time>${showDT(r.createdAt)}</time><p>建立這張交易單</p></li></ol>`;
}
function diffTicket(a, b) {
  const out = [];
  for (const f of fieldsOf('ticket')) {
    if (['tracks', 'log', 'status'].includes(f.type)) continue;
    if (f.type === 'files') {
      const x = a.files[f.k] || [], y = b.files[f.k] || [], sig = l => JSON.stringify(l.map(i => [i.id, i.caption]));
      if (sig(x) !== sig(y)) out.push({ k: f.k, label: f.label, from: x, to: y, removed: x.filter(i => !y.some(j => j.id === i.id)) });
    } else if ((a.f[f.k] || '') !== (b.f[f.k] || '')) out.push({ k: f.k, label: f.label, from: a.f[f.k] || '', to: b.f[f.k] || '' });
  }
  if (a.tags.join() !== b.tags.join()) out.push({ k: 'tags', label: '標籤', from: [...a.tags], to: [...b.tags] });
  return clone(out);
}
function updateLog() {
  const r = V.rec; if (r.type !== 'ticket') return;
  if (Date.now() - V.sessAt > SESSION_MS && !V.isNew) { V.base = V.lastSaved; V.sessAt = Date.now(); V.logId = null; }
  if (!V.base) return; // 剛建立的開單，第一次填寫不算修改
  const ch = diffTicket(V.base, r); let e = r.log.find(l => l.id === V.logId);
  if (!ch.length) { if (e) r.log = r.log.filter(l => l !== e); V.logId = null; return; }
  if (!e) { e = { id: uid('l'), changes: [] }; r.log.push(e); V.logId = e.id; }
  e.at = Date.now(); e.changes = ch;
}

/* ---- 自動保存 ---- */
let saving = null;
function collect() { for (const el of V.richDirty) if (el.isConnected) { const [o, k] = slot(el.dataset.path); o[k] = readRich(el); } V.richDirty.clear(); }
function dirty() { if (!V) return; V.dirty = true; V.edits++; saveState('編輯中…'); clearTimeout(V.timer); V.timer = setTimeout(flush, 700); }
const saveState = (t, bad) => { const e = $('#saveState'); if (e) { e.textContent = t; e.classList.toggle('bad', !!bad); } };
async function flush() {
  while (saving) await saving;
  if (!V || !V.dirty || V.conflict) return;
  const v = V; clearTimeout(v.timer); saving = (async () => {
    collect(); v.dirty = false; v.rec.updatedAt = Date.now(); updateLog(); saveState('儲存中…');
    const snap = clone(v.rec), edits = v.edits;
    try {
      const rev = await saveRecord(snap); v.rec.rev = rev; v.lastSaved = snap; v.failed = false; try { localStorage.removeItem(DRAFT); } catch (e) { /* 無痕模式 */ }
      if (v.isNew) { v.isNew = false; history.replaceState(null, '', `#/${v.rec.type}/${v.rec.id}`); }
      if (V === v && v.edits === edits) { saveState('已自動保存 ' + showDT(Date.now()).slice(11)); drawAside(); const l = $('#log'); if (l) l.innerHTML = logHTML(v.rec); }
    } catch (e) {
      v.dirty = true; v.failed = true;
      if (e.conflict) { v.conflict = true; showConflict(); }
      else { saveState('沒有存到', true); toast('保存失敗：' + (e.name === 'QuotaExceededError' ? '瀏覽器空間不足，請先備份再清理回收桶。' : e.message), 'bad'); keepDraft(); }
    }
  })(); await saving; saving = null;
  if (V === v && v.dirty && !v.failed && !v.conflict) return flush();
}
/* 網頁突然關閉時，同步留一份草稿，下次開啟自動補回 */
function keepDraft() { if (!V || !V.dirty || V.conflict) return; collect(); V.rec.updatedAt = Date.now(); updateLog(); try { localStorage.setItem(DRAFT, JSON.stringify(V.rec)); } catch (e) { /* 空間不足時仍會嘗試一般儲存 */ } }
async function recoverDraft() {
  let d; try { d = JSON.parse(localStorage.getItem(DRAFT)); } catch (e) { d = null; }
  if (d && isType(d.type)) { const cur = REC.get(d.id); if (!cur || cur.rev === d.rev) { await saveRecord(d, true); toast('已補回上次來不及保存的內容'); } }
  try { localStorage.removeItem(DRAFT); } catch (e) { /* 無痕模式 */ }
}
function showConflict() {
  saveState('需要你決定', true);
  $('#conflict').innerHTML = `<div class="alert"><p><b>這筆紀錄在另一個分頁改過了。</b>為了不蓋掉任何一邊，先暫停保存。</p><button type="button" class="btn" data-act="cfLoad">載入另一邊的版本</button><button type="button" class="btn" data-act="cfCopy">把我這邊另存一筆</button></div>`;
}

/* ---- 頁面 ---- */
function openRecord(type, id, mode) {
  const isNew = id === 'new', src = isNew ? newRecord(type) : REC.get(id);
  if (!src || src.deletedAt || src.type !== type) { $('#main').innerHTML = `<h1>找不到這筆紀錄</h1><p>它可能已被刪除，請到<a href="#/trash">回收桶</a>看看。</p>`; return; }
  V = { rec: clone(src), base: isNew ? null : clone(src), lastSaved: clone(src), isNew, dirty: false, edits: 0, richDirty: new Set(), sessAt: Date.now(), mode: mode || 'edit' };
  drawRecord();
}
function drawRecord() {
  const r = V.rec, m = MODULES[r.type], ed = V.mode === 'edit'; selectFig(null); CUR = RNG = null;
  if (ed && !V.isNew && !V.base) { V.base = clone(V.lastSaved); }
  $('#main').innerHTML = `<div class="rec m-${r.type}"><div class="recbar"><div class="recbar1"><a class="btn" href="#/${r.type}">‹ ${m.name}</a><span id="saveState" class="muted" role="status">${V.isNew ? '輸入後會自動保存' : '已保存'}</span><div class="seg"><label><input type="radio" name="mode" data-mode="edit" ${ed ? 'checked' : ''}><span>編輯</span></label><label><input type="radio" name="mode" data-mode="read" ${ed ? '' : 'checked'}><span>閱讀</span></label></div><span class="zoombox" role="group" aria-label="整個畫面縮小或放大"><button type="button" class="btn" data-act="zoomOut" aria-label="畫面縮小" title="畫面縮小">－</button><button type="button" class="btn zv" data-act="zoomReset" title="回到 100%">${zoomNow()}%</button><button type="button" class="btn" data-act="zoomIn" aria-label="畫面放大" title="畫面放大">＋</button></span><button type="button" class="btn only-n" data-act="toc">目錄</button><button type="button" class="btn pri" data-act="saveNow">💾 儲存</button><button type="button" class="btn" data-act="more">匯出／更多</button></div>${ed ? toolbarHTML() + (r.type === 'live' ? termsHTML() : '') : ''}</div><div id="conflict"></div>
  <div class="recgrid"><div class="sheet">${ed ? m.sections.map(s => s.id === 'log' || s.id === 'tracks' ? `<section class="sec" id="sec_${s.id}"><details><summary style="display:flex;align-items:baseline;gap:.6em;flex-wrap:wrap;cursor:pointer;list-style:none"><h2 style="margin:0">▸ ${esc(s.title)}</h2><span class="muted small">${s.id === 'log' ? r.log.length + ' 次修改' : (r.tracks || []).length + ' 筆紀錄'}・點一下展開或收合</span></summary><div class="grid">${s.fields.map(fieldHTML).join('')}</div></details></section>` : `<section class="sec" id="sec_${s.id}"><h2>${esc(s.title)}</h2>${s.id === 'points' ? '<div class="btns secbtn"><button type="button" class="btn" data-act="market">📈 套用行情範本</button></div>' : ''}<div class="grid">${s.fields.map(fieldHTML).join('')}</div>${s.id === 'd' ? `<div id="rounds">${roundBox(r)}</div>` : ''}</section>`).join('') : docHTML(r)}</div><aside id="info" aria-label="目錄與相關資訊"></aside></div>${guideBox('rec_' + r.type)}</div>`;
  mountRich($('#main')); hydrate($('#main')); drawAside(); window.scrollTo(0, 0);
}
const drawCalc = () => $$('[data-calc]').forEach(o => { o.innerHTML = calcText(V.rec.f, o.dataset.calc) || `<span class="muted">${calcHint(o.dataset.calc)}</span>`; });
function redraw(id, html) { const e = $('#' + id); if (e) { e.innerHTML = html; mountRich(e); hydrate(e); } }
function drawAside() {
  const el = $('#info'); if (!el || !V) return; const r = V.rec;
  const toc = V.mode === 'edit' ? MODULES[r.type].sections.map(s => { const box = $('#sec_' + s.id); return `<li><a data-act="jump" data-to="sec_${s.id}">${esc(s.title)}</a>${subToc(box)}</li>`; }).join('') : $$('.reader-doc>h2', $('#main')).map((h, i) => { h.id = 'rd_' + i; return `<li><a data-act="jump" data-to="rd_${i}">${esc(h.textContent)}</a></li>`; }).join('');
  const rel = r.tags.length ? live().filter(x => x.id !== r.id && x.tags.some(t => r.tags.includes(t))).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5) : [];
  const ae = document.activeElement?.id === 'tagIn' ? $('#tagIn').value : null;
  el.innerHTML = `<div class="ibox"><h3>目錄</h3><ul class="toc">${toc}</ul></div>
  <div class="ibox"><h3>標籤</h3><div class="tags">${r.tags.map(t => `<span class="tag">${esc(t)}<button type="button" data-act="tagDel" data-t="${esc(t)}" aria-label="移除標籤 ${esc(t)}">×</button></span>`).join('')}</div><input id="tagIn" list="dlTags" placeholder="輸入標籤後按 Enter" aria-label="新增標籤" enterkeyhint="done"><datalist id="dlTags">${allTags().map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
  <div class="ibox"><h3>相關資訊</h3><dl><dt>建立</dt><dd>${showDT(r.createdAt)}</dd><dt>修改</dt><dd>${V.isNew ? '尚未保存' : showDT(r.updatedAt)}</dd>${r.type === 'ticket' && dueOf(r) ? `<dt>期限</dt><dd class="${isOverdue(r) ? 'late' : ''}">${showDate(dueOf(r))}${isOverdue(r) ? '　已逾期' : ''}</dd>` : ''}</dl></div>
  ${rel.length ? `<div class="ibox"><h3>相同標籤的紀錄</h3><ul class="rel">${rel.map(x => `<li><a href="#/${x.type}/${x.id}">${MODULES[x.type].icon} ${esc(titleOf(x))}</a></li>`).join('')}</ul></div>` : ''}<button type="button" class="btn only-n" data-act="toc">關閉目錄</button>`;
  if (ae !== null) { const i = $('#tagIn'); i.value = ae; i.focus(); }
}
function subToc(box) { const hs = box ? $$('.rich h2,.rich h3', box).filter(h => h.textContent.trim()) : []; return hs.length ? `<ul>${hs.map((h, i) => { const id = box.id + '_h' + i; return `<li class="${h.tagName.toLowerCase()}"><a data-act="jump" data-to="${id}" data-hsec="${box.id}" data-hi="${i}">${esc(h.textContent)}</a></li>`; }).join('')}</ul>` : ''; }
const allTags = () => [...new Set(live().flatMap(r => r.tags))].sort((a, b) => a.localeCompare(b, 'zh-Hant'));
function addTag(v) { for (const t of v.split(/[,，、#]+/).map(s => s.trim()).filter(Boolean)) if (!V.rec.tags.includes(t)) V.rec.tags.push(t.slice(0, 40)); dirty(); drawAside(); }
async function addToGroup(key, files) {
  const v = V, add = await storeFiles(files); if (!add.length || V !== v) return;
  groupItems(key).push(...add); drawGroup(key); dirty(); toast(`已加入 ${add.length} 個檔案`);
}
function drawGroup(key) {
  const old = $(`.fgroup[data-group="${key}"]`); if (!old) return; const k = key.split('.')[1];
  const t = document.createElement('div'); t.innerHTML = groupHTML(groupItems(key), { key, cols: key === 'draft' ? 4 : V.rec.cols[k] || 3 }); const n = t.firstElementChild; old.replaceWith(n); hydrate(n);
}
function setStatus(to) {
  const r = V.rec, from = r.f.status; if (from === to) return;
  r.f.status = to; r.tracks.push({ id: uid('t'), kind: 'status', from, to, createdAt: Date.now() });
  if (to === ST_DONE) {
    if (!r.f.exitDate) { r.f.exitDate = ymd(); const i = $('[data-path="f.exitDate"]'); if (i) { i.value = slashYmd(r.f.exitDate); const pk = i.parentElement.querySelector('.datepick input'); if (pk) pk.value = r.f.exitDate; } }
    if (!r.f.result) toast('已改為出場。提醒：出場結果還沒有填。');
  }
  const s = $('[data-path="f.status"]'); if (s) { s.value = to; s.className = STATUS_CLS[to]; }
  redraw('tracks', tracksHTML());
}

/* 出場日期沒填時畫面先顯示今天；真的填了出場價或結果才存進去 */
/* 自動帶入：選止盈／止損／保本時的出場價、打到停損會賠多少、損益金額。自己改過的就不再蓋掉；清空會恢復自動 */
const AUTO_KEYS = ['exit', 'risk', 'pnl'];
function autoVal(f, k) {
  if (f.kind === '理財') {
    if (k !== 'pnl') return '';
    // 理財收益 = 本金 × 年化 × 天數 ÷ 365；填了贖回（出場）日期才算
    const days = f.date && f.exitDate ? Math.round((Date.parse(f.exitDate) - Date.parse(f.date)) / 864e5) : -1, x = num(f.margin) * num(f.apy) / 100 * days / 365;
    return days >= 0 && x > 0 ? `+${plNum(x)} U` : '';
  }
  if (k === 'exit') { const p = { 止盈: f.target, 止損: f.stop, 保本: f.entry }[f.result]; return p ? String(p).trim() : ''; }
  const p = num(f.margin) > 0 && plOf(f, k === 'risk' ? f.stop : f.exit);
  if (!p || p.u === null) return '';
  return k === 'risk' ? `${plNum(p.u)} U` : `${p.u >= 0 ? '+' : '-'}${plNum(p.u)} U`;
}
function autoFill(r) {
  if (r.type !== 'ticket') return;
  const A = r.auto || (r.auto = {});
  for (const k of AUTO_KEYS) {
    const i = $(`[data-path="f.${k}"]`); if (i && document.activeElement === i) continue;
    const cur = String(r.f[k] ?? '').trim(); if (cur && cur !== A[k]) continue;
    const v = autoVal(r.f, k); A[k] = v; if (v === cur) continue;
    r.f[k] = v; if (i) i.value = v;
  }
}
/* 交易編號跟著進場日期：還是自動編的格式才改，自己改過的不動 */
function renoTicket(r) {
  if (r.type !== 'ticket' || !r.f.date) return;
  const pre = CFG.ticketPrefix ? CFG.ticketPrefix + '-' : '', no = String(r.f.no || ''), d = r.f.date.replace(/-/g, '');
  if (no && !(no.startsWith(pre) && /^\d{8}-\d{3}$/.test(no.slice(pre.length)))) return;
  if (no.slice(pre.length, pre.length + 8) === d) return;
  r.f.no = nextTicketNo(r.f.date, r.id); const i = $('[data-path="f.no"]'); if (i) i.value = r.f.no;
}
function keepExitDate() { const i = $('[data-path="f.exitDate"]'); if (V.rec.type === 'ticket' && !V.rec.f.exitDate && i?.value) V.rec.f.exitDate = parseYmd(i.value) || ymd(); }

/* 槓桿倍數：左右滑 1～1000 倍（低倍數那段比較細），也可以自己打 */
const LEV_QUICK = [20, 50, 100, 150, 200, 250, 500, 1000];
const LEV_SNAP = [1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 600, 750, 1000]; // 滑桿只停在這些倍數
const defLev = () => String(num(CFG.defLev) >= 1 && num(CFG.defLev) <= 1000 ? CFG.defLev : '500'); // 自己設的預設倍數
const levOdd = v => { const n = num(v); return String(v ?? '').trim() && n > 0 && !LEV_SNAP.includes(n) ? `${plNum(n)} 倍不是常用倍數，確認一下有沒有填錯` : ''; }; // 滑桿以前沒有停在常用倍數，舊的單可能存到 652 這種數字
const levOn = (box, v) => box.querySelectorAll('[data-lev]').forEach(b => b.classList.toggle('on', b.dataset.lev === String(num(v))));
const levPos = v => num(v) >= 1 ? Math.round(Math.log(Math.min(1000, num(v))) / Math.log(1000) * 1000) : 0;
const levHTML = (attr, v) => `<div class="levbox"><span class="levnum"><input ${attr} type="text" inputmode="decimal" autocomplete="off" value="${esc(v)}" placeholder="選填" aria-label="槓桿倍數"> 倍<button type="button" class="btn levdef" title="新的交易單和快速開單都用這個倍數">設為預設</button></span><small class="levnow muted">目前預設 ${esc(defLev())} 倍</small><small class="levodd"${levOdd(v) ? '' : ' hidden'}>${esc(levOdd(v))}</small><input type="range" class="levrange" min="0" max="1000" value="${levPos(v)}" aria-label="左右滑選槓桿倍數"><div class="levq" role="group" aria-label="快速選倍數">${LEV_QUICK.map(n => `<button type="button" data-lev="${n}"${String(n) === String(num(v)) ? ' class="on"' : ''}>${n}</button>`).join('')}</div></div>`;
document.addEventListener('click', async e => {
  const d = e.target.closest?.('.levdef');
  if (d) {
    const v = d.closest('.levbox').querySelector('.levnum input').value.trim(), n = num(v);
    if (!(n >= 1 && n <= 1000)) return toast('先在上面填 1～1000 的倍數，再按「設為預設」', 'bad');
    CFG.defLev = String(n); await saveCfg(); $$('.levnow').forEach(s => { s.textContent = `目前預設 ${CFG.defLev} 倍`; });
    return toast(`之後新的交易單預設 ${CFG.defLev} 倍`);
  }
  const b = e.target.closest?.('[data-lev]'); if (!b) return; const n = b.closest('.levbox').querySelector('.levnum input');
  n.value = b.dataset.lev; n.dispatchEvent(new Event('input', { bubbles: true }));
});
/* 止盈、停損也可以填 %（跟 BingX 一樣：本金報酬率＝價格變動 % × 倍數，未扣手續費），和價格互相換算 */
const pctSign = (side, k) => (side === '做空') === (k === 'target') ? -1 : 1;
function pctOf(f, k) {
  const spot = f.kind === '現貨', e = num(f.entry), x = num(f[k]), lev = !spot && num(f.lev) > 0 ? num(f.lev) : 1; if (!(e > 0 && x > 0)) return '';
  const side = spot ? '做多' : f.side || (num(f.stop) > e ? '做空' : '做多');
  return String(Math.round((x - e) / e * lev * pctSign(side, k) * 10000) / 100);
}
const pctHTML = (k, v) => `<span class="pctin"><input data-pct="${k}" type="text" inputmode="decimal" autocomplete="off" value="${esc(v)}" placeholder="或填 %" aria-label="${k === 'target' ? '獲利' : '虧損'} %"><b>%</b></span>`;
function pctBox(el) {
  const root = el.closest('.qk, .sheet'); if (!root) return null;
  const q = n => root.querySelector(`[name="${n}"], [data-path="f.${n}"]`);
  const side = () => root.querySelector('[name="side"]:checked, [data-path="f.side"]:checked')?.value || (q('side')?.tagName === 'SELECT' ? q('side').value : '');
  const spot = root.querySelector('[name="kind"]:checked, [data-path="f.kind"]:checked')?.value === '現貨';
  return { root, q, side: spot ? () => '做多' : side, spot };
}
/* 由 % 算出價格，填進價格欄（會照常觸發儲存和試算） */
function pctToPrice(i, warn) {
  const B = pctBox(i), k = i.dataset.pct, e = num(B.q('entry').value), v = num(i.value), lev = !B.spot && num(B.q('lev').value) > 0 ? num(B.q('lev').value) : 1, side = B.side();
  if (!i.value.trim()) return;
  if (!(e > 0)) { if (warn) toast('先填進場價，才能用 % 換算價格', 'bad'); return; }
  if (!side) { if (warn) toast('先選方向（做多／做空），才能用 % 換算價格', 'bad'); return; }
  if (!(v > 0)) return;
  const x = e * (1 + pctSign(side, k) * v / 100 / lev); if (!(x > 0)) return;
  const d = Math.min(8, Math.max(2, (String(B.q('entry').value).split('.')[1] || '').trim().length + 2)), out = String(+x.toFixed(d));
  const p = B.q(k); if (p.value === out) return;
  p.value = out; p.dataset.byPct = '1'; p.dispatchEvent(new Event('input', { bubbles: true })); delete p.dataset.byPct;
}
function pctSync(e) {
  const t = e.target; if (!t.closest) return;
  if (t.dataset.pct) { t.dataset.own = '1'; return pctToPrice(t, e.type === 'change'); }
  const n = t.name || (t.dataset.path || '').replace('f.', ''), inLev = t.closest('.levbox');
  if (!['entry', 'target', 'stop', 'lev', 'side', 'kind'].includes(n) && !inLev) return;
  const B = pctBox(t); if (!B) return;
  $$('[data-pct]', B.root).forEach(i => {
    const k = i.dataset.pct;
    if (n === k && !t.dataset.byPct) delete i.dataset.own;          // 自己打價格：% 改成跟著價格走
    if (i.dataset.own) { if (n !== k) pctToPrice(i); return; }     // 填過 %：進場價、倍數、方向改了，價格跟著 % 走
    const side = B.side();
    i.value = pctOf({ entry: B.q('entry').value, [k]: B.q(k).value, stop: B.q('stop').value, lev: B.q('lev').value, side, kind: B.spot ? '現貨' : '' }, k);
  });
}
document.addEventListener('input', pctSync); document.addEventListener('change', pctSync);
/* 手續費：用選的。市價 0.05%（預設）、限價 0.02%（BingX 合約一般會員） */
const feeHTML = (attr, v, item = '') => {
  const x = String(v || '').trim() ? num(v) : noFeeItem(item) ? 0 : .05, L = [['0.05', '市價 0.05%'], ['0.02', '限價 0.02%'], ['0', '免手續費']];
  if (x !== .05 && x !== .02 && x !== 0) L.push([String(v), `自訂 ${v}%`]);
  return `<div class="seg feeseg">${L.map(([k, t]) => `<label><input type="radio" ${attr} value="${esc(k)}" ${num(k) === x ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
};
document.addEventListener('input', e => {
  const box = e.target.closest?.('.levbox'); if (!box) return; const r = box.querySelector('.levrange'), n = box.querySelector('.levnum input');
  if (e.target === r) { const raw = 1000 ** (r.value / 1000), v = LEV_SNAP.reduce((a, b) => Math.abs(Math.log(b / raw)) < Math.abs(Math.log(a / raw)) ? b : a); if (n.value !== String(v)) { n.value = String(v); n.dispatchEvent(new Event('input', { bubbles: true })); } } else r.value = levPos(n.value);
  const o = box.querySelector('.levodd'), w = levOdd(n.value); if (o) { o.textContent = w; o.hidden = !w; } levOn(box, n.value);
});

/* 交易單改商品時，沒自己選過手續費就跟著商品走 */
document.addEventListener('input', e => {
  if (e.target.dataset?.path !== 'f.item' || !V || String(V.rec.f.fee || '').trim()) return;
  const i = $(`[data-path="f.fee"][value="${noFeeItem(e.target.value) ? '0' : '0.05'}"]`); if (i) i.checked = true;
  setTimeout(() => { if (V) { autoFill(V.rec); drawCalc(); } });
});

/* ---- 輸入事件 ---- */
document.addEventListener('input', e => {
  if (!V || !e.target.closest('.rec')) return; const t = e.target, d = t.dataset;
  const ed = t.closest('.rich'); if (ed) { V.richDirty.add(ed); return dirty(); }
  if (d.date !== undefined && d.path) { const iso = parseYmd(t.value); if (iso === null) return; const [o, k] = slot(d.path); o[k] = iso; const pk = t.parentElement.querySelector('.datepick input'); if (pk) pk.value = iso; if (d.path === 'f.exitDate') keepExitDate(); if (d.path === 'f.date') renoTicket(V.rec); autoFill(V.rec); return dirty(); }
  if (t.closest('.datepick')) { const box = t.closest('.datebox').querySelector('[data-date]'); if (t.value && box) { box.value = slashYmd(t.value); box.dispatchEvent(new Event('input', { bubbles: true })); } return; }
  if (d.path && t.type !== 'radio' && t.tagName !== 'SELECT') { const [o, k] = slot(d.path); o[k] = t.value; if (d.path === 'f.exit' && t.value.trim()) keepExitDate(); if (d.path === 'f.url') $('#yt').innerHTML = ytHTML(t.value); autoFill(V.rec); drawCalc(); return dirty(); }
  if (d.cap) { const it = groupItems(t.closest('.fgroup').dataset.group).find(x => x.id === d.cap); if (it) { it.caption = t.value; dirty(); } return; }
  if (d.chtitle) { V.rec.chapters.find(c => c.id === d.chtitle).title = t.value; return dirty(); }
  if (d.draft) { V.rec.draft[d.draft] = t.value; return dirty(); }
  if (d.todo === 't') { V.rec.todos.find(x => x.id === t.parentElement.dataset.id).t = t.value; return dirty(); }
});
document.addEventListener('change', async e => {
  if (!V || !e.target.closest('.rec')) return; const t = e.target, d = t.dataset;
  if (d.mode) { await flush(); if (V.conflict) return; V.mode = d.mode; return drawRecord(); }
  if (d.date !== undefined && d.path) { const iso = parseYmd(t.value), [o, k] = slot(d.path); if (iso === null) { toast('日期看不懂，請打像 2026/12/24 這樣', 'bad'); t.value = slashYmd(o[k]); } else t.value = slashYmd(iso); return; }
  if (d.cat !== undefined) {
    if (t.value === '__new') { const c = await newCategory(V.rec.type); if (c) V.rec.f.cat = c; const n = document.createElement('div'); n.innerHTML = fieldHTML(fieldsOf(V.rec.type).find(f => f.type === 'cat')); t.closest('.fld').replaceWith(n.firstElementChild); if (c) dirty(); return; }
    V.rec.f.cat = t.value; return dirty();
  }
  if (d.path === 'f.status') { setStatus(t.value); return dirty(); }
  if (d.path === 'f.no') { const same = live('ticket').find(x => x.id !== V.rec.id && x.f.no === t.value.trim()); if (same) toast(`編號 ${t.value} 已經用在「${titleOf(same)}」`, 'bad'); }
  if (t.type === 'radio' && d.path) { slot(d.path)[0][slot(d.path)[1]] = t.value; if (d.path === 'f.result') { keepExitDate(); setStatus(ST_DONE); } redraw('rounds', roundBox(V.rec)); autoFill(V.rec); drawCalc(); return dirty(); }
  if (d.cols) { V.rec.cols[d.cols.split('.')[1]] = +t.value; drawGroup(d.cols); return dirty(); }
  if (d.todo === 'done') { V.rec.todos.find(x => x.id === t.parentElement.dataset.id).done = t.checked; redraw('todos', todosHTML()); return dirty(); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
  if (e.target.id === 'tagIn') { e.preventDefault(); const v = e.target.value; e.target.value = ''; addTag(v); $('#tagIn').focus(); }
  if (e.target.id === 'todoNew') { e.preventDefault(); ACT.todoAdd(); }
});
document.addEventListener('focusout', e => { if (e.target.id === 'tagIn' && V && e.target.value.trim()) { const v = e.target.value; e.target.value = ''; addTag(v); } });
async function newCategory(m) {
  const { v, data } = await dialog({ title: '新增分類', body: `<label>分類名稱<input name="c" maxlength="30" autofocus></label>`, buttons: [['ok', '新增分類', 'pri']] });
  const c = data.c.trim(); if (v !== 'ok' || !c) return ''; if (!CFG.cats[m].includes(c)) { CFG.cats[m].push(c); await saveCfg(); } return c;
}

/* ---- 按鈕 ---- */
const ACT = {
  async saveNow() { if (!V) return; collect(); V.dirty = true; await flush(); if (V.conflict) return; toast(V.failed ? '沒有存到，請再按一次' : '已儲存（平常停下來一秒也會自動儲存）', V.failed ? 'bad' : ''); },
  openRich(b) { const path = b.dataset.path, f = { label: b.dataset.label, main: 1 }, d = document.createElement('div'); d.innerHTML = richHTML(path, f, ''); const n = d.firstElementChild; $('.rich', n).classList.remove('main'); b.closest('.fld').replaceWith(n); mountRich(n); $('.rich', n).focus(); },
  jump(b) { let el = $('#' + b.dataset.to); if (b.dataset.hsec) el = $$('#' + b.dataset.hsec + ' .rich h2,#' + b.dataset.hsec + ' .rich h3').filter(h => h.textContent.trim())[+b.dataset.hi]; $('#info').classList.remove('open'); el?.scrollIntoView({ block: 'start' }); },
  toc() { $('#info').classList.toggle('open'); },
  tagDel(b) { V.rec.tags = V.rec.tags.filter(t => t !== b.dataset.t); dirty(); drawAside(); },
  ytPlay(b) { b.parentElement.innerHTML = `<iframe class="yt" src="https://www.youtube-nocookie.com/embed/${b.dataset.id}" title="YouTube 直播" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`; },
  todoAdd() { const i = $('#todoNew'), v = i.value.trim(); if (!v) return i.focus(); V.rec.todos.push({ id: uid('d'), t: v, done: false }); redraw('todos', todosHTML()); $('#todoNew').focus(); dirty(); },
  todoDel(b) { V.rec.todos = V.rec.todos.filter(t => t.id !== b.parentElement.dataset.id); redraw('todos', todosHTML()); dirty(); },
  chAdd() { collect(); const c = { id: uid('c'), title: '', f: {} }; V.rec.chapters.push(c); $('[data-act="chAdd"]').insertAdjacentHTML('beforebegin', chapterHTML(c, V.rec.chapters.length - 1)); mountRich($('#ch_' + c.id)); $('#ch_' + c.id + ' input').focus(); dirty(); },
  async chDel(b) { const id = b.closest('.chap').dataset.ch; collect(); const c = V.rec.chapters.find(x => x.id === id); if ((c.title || Object.values(c.f).some(Boolean)) && !await confirmDlg('刪除這個章節？', `「${c.title || '未命名章節'}」的內容會從這堂課移除。`, '刪除章節')) return; V.rec.chapters = V.rec.chapters.filter(x => x.id !== id); drawChapters(); dirty(); },
  chUp(b) { collect(); const a = V.rec.chapters, i = a.findIndex(x => x.id === b.closest('.chap').dataset.ch); if (i > 0) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; drawChapters(); dirty(); } },
  async importText() { const [f] = await pickFiles({ accept: '.txt,.srt,.vtt,.md,text/plain', multiple: false }); if (!f) return; const buf = await f.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder(new Uint8Array(buf)[0] === 0xff ? 'utf-16le' : 'big5').decode(buf); } const a = $('[data-path="f.transcript"]'); setText(a, (a.value ? a.value + '\n' : '') + t.replace(/^\uFEFF/, '').replace(/\r/g, '')); toast(`已匯入「${f.name}」`); },
  cleanText() { const a = $('[data-path="f.transcript"]'); setText(a, cleanTranscript(a.value)); },
  async gAdd(b) { const k = b.closest('.fgroup').dataset.group; const fs = await pickFiles(); if (fs.length) addToGroup(k, fs); },
  async gSwap(b) { const k = b.closest('.fgroup').dataset.group, id = b.closest('[data-id]').dataset.id, wasImg = !!b.closest('.gpic'); const [x] = await storeFiles((wasImg ? await pickImages(false) : await pickFiles({ multiple: false })).slice(0, 1), wasImg); if (!x) return; const a = groupItems(k), i = a.findIndex(y => y.id === id); x.caption = a[i].caption; a[i] = x; drawGroup(k); dirty(); toast('已替換'); },
  gDel(b) { const k = b.closest('.fgroup').dataset.group, id = b.closest('[data-id]').dataset.id, [o, p] = groupRef(k); o[p] = o[p].filter(x => x.id !== id); drawGroup(k); dirty(); toast('已刪除'); },
  gMove(b) { const k = b.closest('.fgroup').dataset.group, a = groupItems(k), pics = a.filter(isImg), i = pics.findIndex(x => x.id === b.closest('[data-id]').dataset.id), j = i + +b.dataset.n; if (j < 0 || j >= pics.length) return; const x = a.indexOf(pics[i]), y = a.indexOf(pics[j]); [a[x], a[y]] = [a[y], a[x]]; drawGroup(k); dirty(); },
  gGet(b) { saveFileAs(b.closest('[data-id]').dataset.id); }, getOld(b) { saveFileAs(b.dataset.id); },
  zoomGroup(b) { const g = b.closest('.fgroup'), all = $$('.gpic', g); lightbox(all.map(p => ({ id: p.dataset.id, caption: $('.cap', p)?.value || $('figcaption', p)?.textContent || '' })), all.indexOf(b.closest('.gpic'))); },
  trAdd() {
    const r = V.rec, d = r.draft, text = (d.text || '').trim(); if (!text && !d.files?.length) { toast('請先寫下處理內容，或附上照片', 'bad'); return $('[data-draft="text"]').focus(); }
    r.tracks.push({ id: uid('t'), kind: 'note', date: d.date || ymd(), stage: d.stage || TRACK_STAGES[0], by: d.by ?? CFG.userName, text, files: d.files || [], versions: [], createdAt: Date.now() });
    r.draft = { by: d.by }; if (r.f.status === STATUS[0]) { setStatus(STATUS[1]); toast(`已加入追蹤紀錄，狀態改為「${STATUS[1]}」`); } else toast('已加入追蹤紀錄');
    redraw('tracks', tracksHTML()); dirty();
  },
  async trEdit(b) {
    const t = V.rec.tracks.find(x => x.id === b.closest('.tl').dataset.id); const { v, data } = await dialog({ title: '修改追蹤紀錄', body: trackForm(t) + '<p class="muted">修改前的內容會保留在這筆紀錄下方。</p>', buttons: [['ok', '儲存修改', 'pri']], wide: true });
    if (v !== 'ok' || ['date', 'stage', 'by', 'text'].every(k => (t[k] || '') === data[k])) return;
    t.versions.push({ date: t.date, stage: t.stage, by: t.by, text: t.text, savedAt: Date.now() }); Object.assign(t, { date: data.date || t.date, stage: data.stage, by: data.by, text: data.text }); redraw('tracks', tracksHTML()); dirty();
  },
  async trVoid(b) { const t = V.rec.tracks.find(x => x.id === b.closest('.tl').dataset.id); const { v, data } = await dialog({ title: '作廢這筆追蹤紀錄？', body: '<p>原文會保留並標示作廢，不會消失。</p><label>作廢原因<input name="r" autofocus></label>', buttons: [['ok', '作廢', 'danger']] }); if (v !== 'ok') return; t.void = { at: Date.now(), reason: data.r }; redraw('tracks', tracksHTML()); dirty(); },
  async newRound() {
    collect(); const r = V.rec, f = {}; roundFields().forEach(x => { if (r.f[x.k]) f[x.k] = r.f[x.k]; });
    if (!Object.keys(f).length) return toast('B、C、D 還沒有內容，不需要封存', 'bad');
    if (!await confirmDlg(`開始第 ${r.rounds.length + 2} 輪改善？`, '目前的矯正措施、預防措施與效果確認會原樣封存，隨時可以查看；欄位會清空，讓你填寫新的一輪。', '封存並重新改善', 'pri')) return;
    r.rounds.push({ n: r.rounds.length + 1, at: Date.now(), f }); roundFields().forEach(x => delete r.f[x.k]);
    setStatus(STATUS[3]); dirty(); await flush(); V.base = clone(V.rec); V.logId = null; drawRecord(); $('#sec_b').scrollIntoView();
  },
  async more() {
    const r = V.rec; await flush(); if (V.isNew) return toast('這筆還是空白的，先輸入內容再匯出', 'bad');
    const { v } = await dialog({ title: titleOf(r), body: '<p>PDF 會直接下載。JSON 可以在另一台裝置匯入。</p>', buttons: [['del', '移到回收桶', 'danger'], ['json', '匯出 JSON'], ['pdf', '匯出 PDF', 'pri']] });
    if (v === 'pdf') exportPDF(V.rec); if (v === 'json') exportOne(V.rec); if (v === 'del') trashRecord(r.id);
  },
  async cfLoad() { V.dirty = false; const { type, id } = V.rec; REC.set(id, migrateRec(await dbGet('records', id))); openRecord(type, id); },
  async cfCopy() { collect(); const c = clone(V.rec); c.id = uid('r'); c.rev = 0; const k = MODULES[c.type].titleKey; c.f[k] = (c.f[k] || '') + '（另存）'; await saveRecord(c); V.dirty = false; REC.set(V.rec.id, await dbGet('records', V.rec.id)); location.hash = `#/${c.type}/${c.id}`; }
};
function drawChapters() { redraw('chapters', V.rec.chapters.map(chapterHTML).join('') + '<button type="button" class="btn" data-act="chAdd">＋ 新增章節</button>'); }
function setText(a, v) { a.value = v; a.dispatchEvent(new Event('input', { bubbles: true })); }
function cleanTranscript(t) {
  const T = '\\[?\\(?(?:\\d{1,2}:)?\\d{1,2}:\\d{2}(?:[.,]\\d{1,3})?\\)?\\]?', out = [];
  for (let l of t.replace(/\r/g, '').split('\n')) {
    l = l.trim(); if (!l || l === 'WEBVTT' || /^(NOTE|Kind:|Language:)/.test(l) || new RegExp(`^${T}\\s*-->`).test(l)) continue;
    l = l.replace(new RegExp(`^${T}\\s*`), '').replace(/<[^>]+>/g, '').trim();
    if (l && l !== out[out.length - 1]) out.push(l);
  }
  // SRT 的流水號：只有原文含有 --> 時才移除，避免誤刪內容裡的數字
  return (/-->/.test(t) ? out.filter(l => !/^\d+$/.test(l)) : out).join('\n');
}
async function trashRecord(id) {
  const r = REC.get(id); if (!r || !await confirmDlg('移到回收桶？', `「${titleOf(r)}」會移到回收桶，之後可以還原。`, '移到回收桶')) return;
  if (V?.rec.id === id) V = null;
  await saveRecord({ ...r, deletedAt: Date.now() }); toast('已移到回收桶'); if (location.hash === '#/' + r.type) route(); else location.hash = '#/' + r.type;
}

/* 進場依據：常用選項點一下就加進去，再點一次拿掉 */
const setupList = v => splitList(v);
const setupChips = v => { const on = setupList(v); return [...CFG.setups, ...on.filter(s => !CFG.setups.includes(s))].map(s => `<button type="button" class="chip ${on.includes(s) ? 'on' : ''}" data-act="setupChip" data-v="${esc(s)}" aria-pressed="${on.includes(s)}">${esc(s)}</button>`).join('') + '<button type="button" class="chip add" data-act="setupNew">＋ 新增常用</button>'; };
Object.assign(ACT, {
  setupChip(b) {
    const ta = b.closest('.fld').querySelector('textarea'), s = b.dataset.v, L = setupList(ta.value);
    ta.value = (L.includes(s) ? L.filter(x => x !== s) : [...L, s]).join('、');
    ta.dispatchEvent(new Event('input', { bubbles: true })); b.closest('.setchips').innerHTML = setupChips(ta.value);
  },
  async setupNew(b) {
    const { v, data } = await dialog({ title: '新增常用進場依據', body: '<label>名稱<input name="t" maxlength="30" placeholder="例：OTE 回撤" autofocus></label>', buttons: [['ok', '新增並加入', 'pri']] });
    const t = (data.t || '').replace(/[,，、\n]/g, ' ').trim(); if (v !== 'ok' || !t) return;
    if (!CFG.setups.includes(t)) { CFG.setups.push(t); await saveCfg(); }
    const box = b.closest('.setchips'); if (!box) return; const ta = box.closest('.fld').querySelector('textarea');
    if (!setupList(ta.value).includes(t)) { ta.value = [...setupList(ta.value), t].join('、'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
    box.innerHTML = setupChips(ta.value);
  }
});
/* 7. 日期欄是空的，點進去就先帶今天 */
document.addEventListener('focusin', e => { const t = e.target; if (t.type === 'date' && !t.value && !t.readOnly && !t.disabled) { t.value = ymd(); t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); } });
/* 4. 圖片欄也能 Ctrl+V：先點一下要放的圖片欄，再貼上；沒點過就放到第一個圖片欄 */
let PASTE_G = '';
document.addEventListener('pointerdown', e => { const g = e.target.closest?.('.fgroup'); $$('.fgroup.pastehere').forEach(x => x.classList.remove('pastehere')); if (g && $('.gadd', g)) { PASTE_G = g.dataset.group; g.classList.add('pastehere'); } else if (!e.target.closest?.('dialog')) PASTE_G = ''; });
document.addEventListener('paste', e => {
  if (!V || e.target.closest?.('.rich,dialog')) return;
  const d = e.clipboardData; let imgs = [...d.files].filter(isImg); if (!imgs.length) imgs = [...d.items].filter(i => i.kind === 'file').map(i => i.getAsFile()).filter(f => f && isImg(f));
  if (!imgs.length) return;
  const typing = e.target.matches?.('input:not([type=file]),textarea'); if (typing && d.getData('text/plain').trim()) return;
  const g = (PASTE_G && $(`.fgroup[data-group="${CSS.escape(PASTE_G)}"]`)) || $$('.fgroup').find(x => $('.gadd', x)); if (!g) return;
  e.preventDefault(); addToGroup(g.dataset.group, imgs); toast(`已貼上 ${imgs.length} 張圖片`);
});

/* 講者：常用名單點一下就填入，再點一次清掉 */
const speakerChips = v => [...CFG.speakers, ...(v && !CFG.speakers.includes(v) ? [v] : [])].map(s => `<button type="button" class="chip ${s === v ? 'on' : ''}" data-act="speakerChip" data-v="${esc(s)}" aria-pressed="${s === v}">${esc(s)}</button>`).join('') + '<button type="button" class="chip add" data-act="speakerNew">＋ 新增常用</button>';
Object.assign(ACT, {
  speakerChip(b) { const inp = b.closest('.fld').querySelector('input'); inp.value = inp.value === b.dataset.v ? '' : b.dataset.v; inp.dispatchEvent(new Event('input', { bubbles: true })); b.closest('.setchips').innerHTML = speakerChips(inp.value); },
  async speakerNew(b) {
    const box = b.closest('.setchips'), inp = box.closest('.fld').querySelector('input');
    const { v, data } = await dialog({ title: '新增常用講者', body: `<label>講者名稱<input name="t" maxlength="30" autofocus></label>`, buttons: [['ok', '新增並填入', 'pri']] });
    const t = (data.t || '').replace(/[,，、\n]/g, ' ').trim(); if (v !== 'ok' || !t) return;
    if (!CFG.speakers.includes(t)) { CFG.speakers.push(t); await saveCfg(); }
    inp.value = t; inp.dispatchEvent(new Event('input', { bubbles: true })); box.innerHTML = speakerChips(t);
  }
});

/* 頻道或社群：跟講者一樣，常用的點一下就填入 */
const hostChips = v => [...CFG.hosts, ...(v && !CFG.hosts.includes(v) ? [v] : [])].map(s => `<button type="button" class="chip ${s === v ? 'on' : ''}" data-act="hostChip" data-v="${esc(s)}" aria-pressed="${s === v}">${esc(s)}</button>`).join('') + '<button type="button" class="chip add" data-act="hostNew">＋ 新增常用</button>';
Object.assign(ACT, {
  hostChip(b) { const inp = b.closest('.fld').querySelector('input'); inp.value = inp.value === b.dataset.v ? '' : b.dataset.v; inp.dispatchEvent(new Event('input', { bubbles: true })); b.closest('.setchips').innerHTML = hostChips(inp.value); },
  async hostNew(b) {
    const box = b.closest('.setchips'), inp = box.closest('.fld').querySelector('input'), cur = CFG.hosts.includes(inp.value) ? '' : inp.value;
    const { v, data } = await dialog({ title: '新增常用頻道或社群', body: `<label>名稱<input name="t" maxlength="30" value="${esc(cur)}" placeholder="例：韭菜方舟" autofocus></label>`, buttons: [['ok', '新增並填入', 'pri']] });
    const t = (data.t || '').replace(/\n/g, ' ').trim(); if (v !== 'ok' || !t) return;
    if (!CFG.hosts.includes(t)) { CFG.hosts.push(t); await saveCfg(); }
    inp.value = t; inp.dispatchEvent(new Event('input', { bubbles: true })); box.innerHTML = hostChips(t);
  }
});

/* Ctrl+S（Mac 是 ⌘+S）：存這篇筆記，不會跳出瀏覽器的「另存網頁」 */
document.addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 's') return; e.preventDefault(); if (V && $('#saveState')) ACT.saveNow(); else toast('這一頁沒有要存的東西'); });

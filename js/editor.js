/* 筆記編輯器：一條共用工具列，操作目前游標所在的編輯區 */
'use strict';
let CUR = null, RNG = null, FIG = null;
const INK = [['#c0392b', '紅'], ['#1f7a6d', '綠'], ['#1d5fa8', '藍'], ['#c25a00', '橘']];
const MARK = [['#fff200', '黃'], ['#7df3f7', '水藍'], ['#ffd9d4', '粉']];
const toolbarHTML = () => `<div id="tools" role="toolbar" aria-label="文字格式">
  <button data-ed="block" data-v="h2">標題</button><button data-ed="block" data-v="h3">副標題</button><button data-ed="block" data-v="p">內文</button><i></i>
  <button data-ed="bold" aria-label="粗體"><b>粗</b></button><button data-ed="fs" data-v="1" aria-label="字放大" title="選取的字放大">A＋</button><button data-ed="fs" data-v="-1" aria-label="字縮小" title="選取的字縮小">A－</button>
  ${INK.map(c => `<button data-ed="color" data-v="${c[0]}" aria-label="${c[1]}色文字" title="${c[1]}色文字"><span style="color:${c[0]}">A</span></button>`).join('')}
  ${MARK.map(c => `<button data-ed="mark" data-v="${c[0]}" aria-label="${c[1]}色標記" title="${c[1]}色標記"><span class="mk" style="background:${c[0]}">A</span></button>`).join('')}
  <button data-ed="clear">清除格式</button><i></i>
  <button data-ed="ul">• 清單</button><button data-ed="ol">1. 編號</button><i></i>
  <button data-ed="image">🖼️ 圖片</button><button data-ed="link">🔗 連結</button><button data-ed="table">▦ 表格</button><button data-ed="note">💬 補充說明</button><i></i>
  <button data-ed="undo">復原</button><button data-ed="redo">重做</button>
  ${V?.rec.type === 'live' ? '<button type="button" data-act="terms">🏷️ 術語</button>' : ''}
  <span id="tblTools" hidden><i></i><button data-ed="row+">加一列</button><button data-ed="col+">加一欄</button><button data-ed="row-">刪這列</button><button data-ed="col-">刪這欄</button><button data-ed="tbl-">刪表格</button></span></div>`;
const figHTML = x => `<figure data-fid="${x.id}" data-w="100" data-align="center"><img data-fid="${x.id}"><figcaption></figcaption></figure>`;

function mountRich(root) { $$('.rich', root).forEach(el => { cleanEmptyLists(el); prepFigs(el); hydrate(el); }); }
/* 打開筆記時，把空的清單項目（只剩一個點點或編號）拿掉 */
const liEmpty = li => !li.textContent.trim() && !$('img,figure,table', li);
function figGone(li) { if (!li || !li.isConnected || !liEmpty(li) || $('ol,ul', li)) return; const L = li.parentElement; li.remove(); if (L && !L.children.length) L.remove(); }
function cleanEmptyLists(ed) { $$('li', ed).forEach(li => { if (liEmpty(li) && !$('ol,ul', li)) li.remove(); }); $$('ol,ul', ed).forEach(l => { if (!l.children.length) l.remove(); }); }
/* 清單裡的圖片：圖片放在那一項裡面，編號才會連續（1. 文字＋圖片，下一項是 2.） */
function mergeSplitLists(ed) {
  for (const L1 of [...ed.children]) {
    if (!L1.isConnected || !/^(OL|UL)$/.test(L1.tagName) || !L1.lastElementChild) continue;
    let n = L1.nextElementSibling; const figs = [];
    while (n && n.tagName === 'FIGURE') { figs.push(n); n = n.nextElementSibling; }
    if (!figs.length || !n || n.tagName !== L1.tagName) continue;
    if (L1.tagName === 'OL' && (n.start || 1) !== (L1.start || 1) + $$(':scope>li', L1).length) continue;
    L1.lastElementChild.append(...figs); while (n.firstChild) L1.append(n.firstChild); n.remove();
  }
}
/* 圖片被包在段落或標題裡會讓游標亂跑：移到外面（清單項目裡的段落就移到那一項底下） */
function liftFigs(ed) {
  $$('figure', ed).forEach(f => {
    const h = f.parentElement; if (!h || h === ed || !/^(P|H[1-6]|SPAN|B|STRONG|I|EM|U|FONT|A)$/.test(h.tagName) || h.closest('td,th,aside,figcaption')) return;
    let top = h; while (top.parentElement && top.parentElement !== ed && !/^LI$/.test(top.parentElement.tagName) && /^(P|H[1-6]|SPAN|B|STRONG|I|EM|U|FONT|A)$/.test(top.parentElement.tagName)) top = top.parentElement;
    top.after(f); if (!h.textContent.trim() && !$('img', h)) h.remove();
  });
}
/* 清單項目裡的圖片一律放在那一項的文字後面（子清單前面），畫面才會是「1. 文字 → 圖片 → 2.」 */
const liInline = n => n.nodeType === 3 ? !!n.nodeValue.trim() : n.nodeType === 1 && !/^(FIGURE|OL|UL|P|DIV|TABLE|ASIDE|BR)$/.test(n.tagName);
function figsAfterText(li) {
  const isFig = n => n.nodeName === 'FIGURE' || n.classList?.contains('figrow');
  const kids = [...li.childNodes].filter(n => !(n.nodeType === 3 && !n.nodeValue.trim()) && n.nodeName !== 'BR');
  const lead = []; let k = 0; while (k < kids.length && isFig(kids[k])) lead.push(kids[k++]);
  if (!lead.length || k >= kids.length || !liInline(kids[k])) return;
  let at = kids[k]; while (at.nextSibling && (liInline(at.nextSibling) || at.nextSibling.nodeName === 'BR' || (at.nextSibling.nodeType === 3 && !at.nextSibling.nodeValue.trim()))) at = at.nextSibling;
  at.after(...lead);
}
/* 並排：把圖片放進同一列（div.figrow）。按「並排」會跟前一張圖排在一起，每張自動變成一樣寬 */
function fixRows(ed) {
  $$('.figrow', ed).forEach(r => {
    [...r.childNodes].forEach(n => { if (n.nodeName !== 'FIGURE') n.remove(); });
    if (r.children.length < 2) { [...r.children].forEach(x => { x.dataset.w = '100'; x.dataset.align = 'center'; }); r.before(...r.children); r.remove(); return; }
    r.contentEditable = 'false';
  });
}
const ROWW = { 2: '45', 3: '30', 4: '20' };
function rowFig(f, ed) {
  const row = f.parentElement.classList.contains('figrow') ? f.parentElement : null;
  if (row) { // 取消並排：拿出來放在這一列後面，恢復滿寬
    row.after(f); f.dataset.w = '100'; f.dataset.align = 'center';
    const rest = [...row.children]; rest.forEach(x => x.dataset.w = ROWW[rest.length] || '100');
    prepFigs(ed); edChanged(ed); selectFig(f); return toast('這張圖已取消並排');
  }
  const all = $$('figure', ed), i = all.indexOf(f), prev = i > 0 ? all[i - 1] : null;
  if (!prev) return toast('前面沒有圖片可以並排。先放好第一張，再對第二張按「並排」', 'bad');
  let r = prev.parentElement.classList.contains('figrow') ? prev.parentElement : null;
  if (r && r.children.length >= 4) return toast('一列最多並排 4 張', 'bad');
  if (!r) { r = document.createElement('div'); r.className = 'figrow'; prev.before(r); r.append(prev); }
  r.append(f); const L = [...r.children]; L.forEach(x => { x.dataset.w = ROWW[L.length]; x.dataset.align = 'left'; });
  prepFigs(ed); edChanged(ed); selectFig(f); toast(`已經跟前一張並排（這一列 ${L.length} 張）`);
}
/* 上移／下移：一次跳一行（標題、段落或清單的一項），圖片永遠放在那一行的下面 */
function figSlots(ed) {
  const out = [];
  for (const c of ed.children) {
    if (c.tagName === 'FIGURE' || c.classList.contains('figrow')) continue;
    if (/^(OL|UL)$/.test(c.tagName)) out.push(...$$('li', c)); else out.push(c);
  }
  return out;
}
function moveFig(f, ed, d) {
  const row = f.parentElement.classList.contains('figrow') ? f.parentElement : null;
  if (row) { // 在並排裡：左右換位置
    const sib = d < 0 ? f.previousElementSibling : f.nextElementSibling; if (!sib) return false;
    d < 0 ? sib.before(f) : sib.after(f); return true;
  }
  const S = figSlots(ed); let i;
  const li = f.parentElement.closest('li'); if (li && ed.contains(li)) i = S.indexOf(li);
  else { let p = f.previousElementSibling; while (p && (p.tagName === 'FIGURE' || p.classList.contains('figrow'))) p = p.previousElementSibling; i = !p ? -1 : /^(OL|UL)$/.test(p.tagName) ? S.indexOf($$('li', p).pop()) : S.indexOf(p); }
  const t = i + d; if (t < -1 || t >= S.length) return false;
  if (t === -1) { ed.prepend(f); return true; }
  const s = S[t];
  if (s.tagName === 'LI') { const sub = [...s.children].find(n => /^(OL|UL)$/.test(n.tagName)); sub ? sub.before(f) : s.append(f); }
  else s.after(f);
  return true;
}
/* 只放圖片、沒有字的那一項（會多一個點點或編號）：圖片併到上一項底下；第一項就移到清單上面 */
function loneFigLis(ed) {
  $$('li', ed).forEach(li => {
    const blank = n => (n.nodeType === 3 && !n.nodeValue.replace(/\u200b/g, '').trim()) || n.nodeName === 'BR' || (n.nodeType === 1 && !/^(FIGURE|IMG|TABLE|OL|UL)$/.test(n.nodeName) && !n.classList.contains('figrow') && !n.textContent.replace(/\u200b/g, '').trim() && !$('img,figure', n));
    const kids = [...li.childNodes].filter(n => !blank(n));
    if (!kids.length || !kids.every(n => n.nodeName === 'FIGURE' || n.classList?.contains('figrow'))) return;
    const prev = li.previousElementSibling, L = li.parentElement;
    if (prev && prev.tagName === 'LI') { const sub = [...prev.children].find(n => /^(OL|UL)$/.test(n.tagName)); sub ? sub.before(...kids) : prev.append(...kids); }
    else if (L.parentElement === ed) L.before(...kids); else return;
    li.remove(); if (!L.children.length) L.remove();
  });
}
/* 沒有圖片的圖片框、跑到圖片外面的「圖片說明」：拿掉（有字的話留下那行字） */
const noPic = f => !$$('img', f).some(i => i.dataset.fid || i.getAttribute('src'));
function dropEmptyFigs(ed, keepWords = true) {
  const toLine = (x, t) => { if (keepWords && t) { const p = document.createElement('p'); p.textContent = t; x.replaceWith(p); } else if (!t) x.remove(); };
  $$('figcaption', ed).forEach(c => { if (!c.parentElement?.closest('figure')) toLine(c, c.textContent.replace(/\u200b/g, '').trim()); });
  $$('figure', ed).forEach(f => { if (noPic(f)) toLine(f, ($('figcaption', f)?.textContent || '').replace(/\u200b/g, '').trim()); });
  $$('.figrow', ed).forEach(r => { if (!$('figure', r)) r.remove(); });
}
function prepFigs(ed) {
  dropEmptyFigs(ed); fixRows(ed); liftFigs(ed); loneFigLis(ed); mergeSplitLists(ed); $$('li', ed).forEach(figsAfterText);
  $$('figure', ed).forEach(f => {
    f.contentEditable = 'false'; f.draggable = true;
    let c = $('figcaption', f); if (!c) { c = document.createElement('figcaption'); f.append(c); }
    $$('figcaption', f).slice(1).forEach(x => { if (x.textContent.trim()) c.append(' ', ...x.childNodes); x.remove(); });
    $$('div,p,br', c).forEach(x => x.nodeName === 'BR' ? x.replaceWith(' ') : x.replaceWith(' ', ...x.childNodes));
    if (!c.textContent.replace(/\u200b/g, '').trim()) c.innerHTML = '';
    c.contentEditable = 'true'; c.dataset.ph = '圖片說明';
  });
  if (!ed.lastElementChild || ed.lastElementChild.matches('figure,table,aside')) ed.insertAdjacentHTML('beforeend', '<p><br></p>');
}
const readRich = ed => { const h = sanitize(ed.innerHTML.replace(/ src="blob:[^"]*"/g, '')); return isBlankHTML(h) ? '' : h.replace(/<p><\/p>/g, '').replace(/(<p><br><\/p>)+$/, ''); };
const edChanged = ed => ed && ed.dispatchEvent(new Event('input', { bubbles: true }));

document.addEventListener('selectionchange', () => {
  const s = getSelection(); if (!s.rangeCount) return;
  const n = s.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentElement), ed = el && el.closest('.rich');
  if (!ed) return;
  CUR = ed; RNG = s.getRangeAt(0).cloneRange();
  const t = $('#tblTools'); if (t) t.hidden = !el.closest('td,th');
});
function restore() {
  if (!CUR || !CUR.isConnected) { CUR = $('.rich.main') || $('.rich'); RNG = null; }
  if (!CUR) return false;
  const now = getSelection(); if (document.activeElement === CUR && now.rangeCount && CUR.contains(now.anchorNode)) return true; // 游標還在，不要動它
  CUR.focus({ preventScroll: true });
  if (RNG && CUR.contains(RNG.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(RNG); }
  else { const r = document.createRange(); r.selectNodeContents(CUR); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  return true;
}
const caretEl = () => { const n = getSelection().anchorNode; return n && (n.nodeType === 1 ? n : n.parentElement); };
/* 將區塊插在游標所在段落的後面 */
/* 放進圖片後，游標放到最後一張圖下面那一行（清單裡的照原本的做法） */
function caretUnder(nodes, ed) {
  const f = (nodes || []).filter(n => n.isConnected && n.nodeType === 1 && (n.nodeName === 'FIGURE' || n.classList.contains('figrow'))).pop();
  if (!f || f.closest('li') || !ed?.isConnected) return; leaveFig(f.closest('.figrow') || f, ed, false);
}
/* 找游標所在的那一行（最近的段落或標題），圖片放在它下面；
   整段被包在一個大框裡、或好幾行擠在同一段（用換行隔開）時，也只放在游標那一行下面，不會跑到最下面 */
function caretTop(ed) {
  const sl = getSelection(); if (!sl.rangeCount) return null; let n = sl.anchorNode; const off = sl.anchorOffset;
  if (!n || !ed.contains(n)) return null;
  if (n.nodeType === 1 && !/^(P|H[1-6]|LI)$/.test(n.tagName) && n.childNodes.length) { const c = n.childNodes[off - 1]; if (c) n = c; else if (n === ed) return { start: true }; else n = n.firstChild; }
  if (n === ed) return null;
  const BLK = /^(P|H[1-6]|DIV|BLOCKQUOTE|PRE|OL|UL|TABLE|FIGURE|HR)$/;
  let b = n.nodeType === 1 ? n : n.parentNode;
  while (b && b !== ed && !BLK.test(b.tagName)) b = b.parentNode;
  if (!b || b === ed) { let t = n; while (t.parentNode !== ed) t = t.parentNode; return { after: t }; }
  const fr = b.closest('.figrow'); if (fr && ed.contains(fr)) return { after: fr };
  const tb = b.closest('table'); if (tb && ed.contains(tb)) b = tb;
  if (/^(P|DIV|H[1-6])$/.test(b.tagName) && !b.querySelector('p,div,h1,h2,h3,h4,h5,h6,ol,ul,table,figure')) {
    const at = document.createRange(); at.setStart(sl.anchorNode, off);
    const br = [...b.querySelectorAll('br')].find(x => at.comparePoint(x, 0) >= 0);
    if (br) { const tail = document.createRange(); tail.setStartAfter(br); tail.setEndAfter(b.lastChild); const frag = tail.cloneContents(); const box = document.createElement('div'); box.append(frag);
      if (box.textContent.trim() || box.querySelector('img')) { tail.deleteContents(); br.remove(); const nb = b.cloneNode(false); nb.removeAttribute('id'); nb.append(...box.childNodes); b.after(nb); } }
  }
  return { after: b };
}
function insertBlock(html, ed = CUR, ref) {
  let top = ref;
  if (!top) { const c = caretTop(ed); if (c?.start) { const box0 = document.createElement('div'); box0.innerHTML = html; const ns = [...box0.childNodes]; ed.prepend(...ns); prepFigs(ed); hydrate(ed); edChanged(ed); return ns; } top = c?.after || null; }
  // 游標在清單中間時，把清單從這一項拆開，圖片才能放在兩項之間，編號會接續
  const li = !ref && top?.nodeType === 1 && /^(OL|UL)$/.test(top.tagName) && caretEl()?.closest('li');
  const box = document.createElement('div'); box.innerHTML = html; const nodes = [...box.childNodes];
  if (li && top.contains(li)) {
    const sub = [...li.children].find(n => /^(OL|UL)$/.test(n.tagName)); sub ? sub.before(...nodes) : li.append(...nodes); prepFigs(ed); hydrate(ed);
    const r = document.createRange(), sel = getSelection(); r.setStartBefore(nodes[0]); r.collapse(true); sel.removeAllRanges(); sel.addRange(r);
    edChanged(ed); return nodes;
  }
  if (top) { top.after(...nodes); if (top.nodeType === 1 && top.tagName === 'P' && !top.textContent && !$('img', top)) top.remove(); } else ed.append(...nodes);
  const last = nodes[nodes.length - 1];
  if (!last.nextElementSibling) last.after(Object.assign(document.createElement('p'), { innerHTML: '<br>' }));
  prepFigs(ed); hydrate(ed); edChanged(ed); return nodes;
}
const caretIn = el => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };

async function insertImages(files, ed = CUR, ref) {
  /* 先記住貼上當下的游標位置：圖片壓縮存檔要一點時間，這段時間游標可能被移走，圖就會跑到筆記最下面 */
  const s0 = getSelection(), keep = ref ? null : s0.rangeCount && ed?.contains(s0.anchorNode) ? s0.getRangeAt(0).cloneRange() : RNG && ed?.contains(RNG.startContainer) ? RNG.cloneRange() : null;
  const done = await storeFiles(files, true); if (!done.length) return;
  if (!ed || !ed.isConnected) return;
  if (keep && keep.startContainer.isConnected && ed.contains(keep.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(keep); }
  caretUnder(insertBlock(done.map(figHTML).join(''), ed, ref), ed); toast(`已插入 ${done.length} 張圖片`);
}
/* 往上找同一段落的上一個編號清單；遇到大小標題、分隔線、整行螢光的幣種標題就停，那裡重新從 1 開始 */
function prevList(ol) {
  if (ol.parentElement.closest('ol,ul,table')) return null; // 清單裡的小清單自己從 1 開始
  const titled = n => { const t = n.textContent.trim(); return t && $$('span[style*="background-color"]', n).map(x => x.textContent).join('').trim() === t; };
  /* 瀏覽器常把清單再包一層，所以照整篇的前後順序找，不只看隔壁 */
  const before = $$('ol,h2,h3,hr,p,div', CUR).filter(n => (n.compareDocumentPosition(ol) & Node.DOCUMENT_POSITION_FOLLOWING) && !n.contains(ol));
  for (const n of before.reverse()) {
    if (n.tagName === 'OL') { if (!n.parentElement.closest('ol,ul,table')) return n; }
    else if (/^(H2|H3|HR)$/.test(n.tagName) || titled(n)) return null;
  }
  return null;
}
/* 瀏覽器會把清單包在段落裡，這裡拆開並把游標放回原位 */
function listCmd(cmd) {
  const s = getSelection(), one = s.isCollapsed, blk = () => caretEl()?.closest('li,p,h2,h3,td,th,div') || CUR;
  const r = document.createRange(); r.selectNodeContents(blk()); if (one) r.setEnd(s.anchorNode, s.anchorOffset);
  let left = r.toString().length;
  document.execCommand(cmd);
  const n = s.anchorNode, o = s.anchorOffset, b = one && blk();
  $$('p>ul,p>ol', CUR).forEach(l => l.parentElement.replaceWith(...l.parentElement.childNodes));
  // 中間插了一般文字或圖片，再開編號清單時接續上一段的號碼
  const ol = caretEl()?.closest('ol'), pv = ol && prevList(ol);
  if (cmd === 'insertOrderedList' && pv && ol.children.length === 1) ol.start = pv.start + $$(':scope>li', pv).length;
  if (!one) return;
  if (left && b.isConnected) { // 依字數找回原來的游標位置
    const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let t;
    while ((t = w.nextNode())) { if (left <= t.length) return s.collapse(t, left); left -= t.length; }
  }
  if (n && n.isConnected) s.collapse(n, o);
}
const ED = {
  block: v => document.execCommand('formatBlock', false, v), bold: () => { document.execCommand('styleWithCSS', false, false); document.execCommand('bold'); }, fs: v => fontStep(+v),
  color: v => { document.execCommand('styleWithCSS', false, true); document.execCommand('foreColor', false, v); },
  mark: v => { document.execCommand('styleWithCSS', false, true); document.execCommand('hiliteColor', false, v); },
  clear: () => {
    document.execCommand('removeFormat');
    const box = caretEl()?.closest('p,h2,h3,li,td,th');
    if (getSelection().isCollapsed && box && !box.textContent && !$('img', box)) { box.innerHTML = '<br>'; caretIn(box); }
    else if (getSelection().isCollapsed) { // 沒有選字時，讓接下來輸入的字回到一般樣式
      if (document.queryCommandState('bold')) document.execCommand('bold');
      document.execCommand('styleWithCSS', false, true); document.execCommand('foreColor', false, '#20303c'); document.execCommand('hiliteColor', false, '#ffffff');
    }
  }, 
  ul: () => listCmd('insertUnorderedList'), ol: () => listCmd('insertOrderedList'),
  undo: () => histGo(CUR, -1), redo: () => histGo(CUR, 1),
  async image() { const ed = CUR, fs = await pickImages(true); if (fs.length) { CUR = ed; restore(); await insertImages(fs, ed); } },
  async link() {
    const ed = CUR, r = RNG, sel = r ? r.toString() : '', { v, data } = await dialog({ title: '插入連結', body: `<label>網址<input name="u" type="url" placeholder="https://" autofocus></label><label>顯示文字<input name="t" value="${esc(sel)}"></label>`, buttons: [['ok', '插入連結', 'pri']] });
    if (v !== 'ok' || !data.u.trim()) return;
    let u = data.u.trim(); if (!/^(https?:|mailto:)/i.test(u)) u = 'https://' + u.replace(/^\/+/, '');
    CUR = ed; RNG = r; restore(); document.execCommand('insertHTML', false, sanitize(`<a href="${esc(u)}">${esc(data.t || u)}</a>`) + '&nbsp;'); edChanged(ed);
  },
  async table() {
    const ed = CUR, r = RNG, { v, data } = await dialog({ title: '插入表格', body: `<div class="two"><label>列數<input name="r" type="number" min="1" max="30" value="3"></label><label>欄數<input name="c" type="number" min="1" max="10" value="3"></label></div><p class="muted">第一列會當作標題列。</p>`, buttons: [['ok', '插入表格', 'pri']] });
    if (v !== 'ok') return; CUR = ed; RNG = r; restore();
    const R = Math.min(30, Math.max(1, +data.r || 3)), C = Math.min(10, Math.max(1, +data.c || 3));
    const n = insertBlock('<table><tbody>' + Array.from({ length: R }, (_, i) => '<tr>' + `<${i ? 'td' : 'th'}><br></${i ? 'td' : 'th'}>`.repeat(C) + '</tr>').join('') + '</tbody></table>');
    caretIn($('th', n[0]));
  },
  note() { const n = insertBlock('<aside class="note"><p><br></p></aside>'); caretIn($('p', n[0])); }
};
function tableOp(op) {
  const c = caretEl()?.closest('td,th'); if (!c) return;
  const tr = c.parentElement, tb = c.closest('table'), i = c.cellIndex, ed = tb.closest('.rich');
  if (op === 'row+') { const n = document.createElement('tr'); n.innerHTML = '<td><br></td>'.repeat(tr.cells.length); tr.after(n); }
  if (op === 'col+') for (const r of tb.rows) { const n = document.createElement((r.cells[i] || r.cells[0]).tagName); n.innerHTML = '<br>'; (r.cells[i] || r.lastElementChild).after(n); }
  if (op === 'row-') tr.remove();
  if (op === 'col-') for (const r of [...tb.rows]) r.cells[i]?.remove();
  if (op === 'tbl-' || !tb.rows.length || !tb.rows[0].cells.length) tb.remove();
  prepFigs(ed); edChanged(ed);
}
document.addEventListener('mousedown', e => { if (e.target.closest('#tools button,#terms button,#figbar button')) e.preventDefault(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ed]');
  if (b) { if (!restore()) return; const k = b.dataset.ed; if (/[+-]$/.test(k)) tableOp(k); else { ED[k](b.dataset.v); edChanged(CUR); } return; }
  const f = e.target.closest('.rich figure');
  if (f && !e.target.closest('figcaption')) selectFig(f); else if (!e.target.closest('#figbar,dialog,.figgrip')) selectFig(null);
});
document.addEventListener('dblclick', e => { const f = e.target.closest('.rich figure'); if (f && e.target.tagName === 'IMG') zoomIn(f); });
const zoomIn = f => { const all = $$('figure', f.closest('.rich,.reader')).filter(x => x.dataset.fid).map(x => ({ id: x.dataset.fid, caption: $('figcaption', x)?.textContent || '', el: x })); lightbox(all, Math.max(0, all.findIndex(x => x.el === f))); };

/* 畫面縮放時，量到的位置是螢幕上的大小，擺放用的是縮放前的大小，要換算 */
const zoomOf = el => (el.offsetWidth && el.getBoundingClientRect().width / el.offsetWidth) || 1;
/* 圖片工具列：大小、位置、搬移、替換、刪除 */
function selectFig(f) {
  if (FIG) FIG.classList.remove('sel'); $$('#figbar,.figgrip').forEach(x => x.remove()); FIG = f; if (!f || !f.isConnected) { FIG = null; return; }
  f.classList.add('sel'); const fim = $('img', f); if (fim && !fim.complete) fim.addEventListener('load', () => { if (FIG === f) selectFig(f); }, { once: true });
  const b = document.createElement('div'); b.id = 'figbar'; b.contentEditable = 'false';
  b.innerHTML = `${[['25', '小'], ['50', '中'], ['75', '大'], ['100', '滿版']].map(x => `<button type="button" data-fg="w" data-v="${x[0]}">${x[1]}</button>`).join('')}<i></i>${[['left', '靠左'], ['center', '置中'], ['right', '靠右']].map(x => `<button type="button" data-fg="align" data-v="${x[0]}">${x[1]}</button>`).join('')}<i></i><button type="button" data-fg="up">上移</button><button type="button" data-fg="down">下移</button><i></i><button type="button" data-fg="zoom">放大</button><button type="button" data-fg="crop">✂️ 裁切</button><button type="button" data-fg="mark">🟥 框起來・打字</button><button type="button" data-fg="row">${f.parentElement?.classList.contains('figrow') ? '取消並排' : '並排'}</button><button type="button" data-fg="cut">剪下</button><button type="button" data-fg="swap">替換</button><button type="button" data-fg="del">刪除</button>`;
  f.closest('.richwrap').append(b);
  const w = f.closest('.richwrap').getBoundingClientRect(), r = f.getBoundingClientRect();
  const z = zoomOf(f.closest('.richwrap'));
  b.style.top = ((r.top - w.top) / z + 6) + 'px'; b.style.left = Math.max(4, Math.min((r.left - w.left) / z + 6, w.width / z - b.offsetWidth - 4)) + 'px';
  /* 右下角拉把：按住拖曳就能自己調大小 */
  const g = document.createElement('span'); g.className = 'figgrip'; g.contentEditable = 'false'; g.title = '按住拖曳調整圖片大小'; g.tabIndex = 0;
  Object.entries({ role: 'slider', 'aria-label': '圖片大小（按住拖曳，或用左右鍵）', 'aria-valuemin': 10, 'aria-valuemax': 100, 'aria-valuenow': +f.dataset.w || 100, 'aria-valuetext': (f.dataset.w || 100) + '%' }).forEach(([k, v]) => g.setAttribute(k, v));
  f.closest('.richwrap').append(g); placeGrip(f, g);
}
function placeGrip(f, g = $('.figgrip')) {
  if (!g || !f.isConnected) return; const w = f.closest('.richwrap').getBoundingClientRect(), im = $('img', f) || f, r = im.getBoundingClientRect();
  const z = zoomOf(f.closest('.richwrap'));
  g.style.left = ((r.right - w.left) / z - 11) + 'px'; g.style.top = ((r.bottom - w.top) / z - 11) + 'px';
}
/* 拖曳調整大小：以 5% 為一格，最小 10%、最大 100% */
let GRIP = null;
document.addEventListener('pointerdown', e => {
  const g = e.target.closest?.('.figgrip'); if (!g || !FIG) return;
  e.preventDefault(); const ed = FIG.closest('.rich'), cs = getComputedStyle(ed);
  GRIP = { f: FIG, x: e.clientX, z: zoomOf(ed), w0: FIG.getBoundingClientRect().width / zoomOf(ed), cw: ed.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), k: FIG.dataset.align === 'center' && FIG.dataset.w !== '100' ? 2 : FIG.dataset.align === 'right' ? -1 : 1 };
  g.setPointerCapture?.(e.pointerId); $('#figbar')?.classList.add('dim'); document.documentElement.classList.add('resizing');
});
document.addEventListener('pointermove', e => {
  if (!GRIP) return; const { f, x, w0, cw, k, z } = GRIP;
  const pct = Math.max(10, Math.min(100, Math.round((w0 + (e.clientX - x) / z * k) / cw * 20) * 5));
  if (f.dataset.w !== String(pct)) { f.dataset.w = String(pct); if (pct === 100) f.dataset.align = 'center'; }
  const g = $('.figgrip'); if (g) { g.dataset.pct = pct + '%'; placeGrip(f, g); }
});
const endGrip = () => { if (!GRIP) return; const f = GRIP.f; GRIP = null; document.documentElement.classList.remove('resizing'); const ed = f.closest('.rich'); if (ed) { prepFigs(ed); edChanged(ed); } selectFig(f); };
document.addEventListener('pointerup', endGrip); document.addEventListener('pointercancel', endGrip);
/* 圖片被刪掉（按刪除、Backspace、復原）時，工具列和拉把一起收掉 */
new MutationObserver(() => { if (FIG && !FIG.isConnected) selectFig(null); }).observe(document.body, { childList: true, subtree: true });
document.addEventListener('keydown', e => {
  if (!FIG || !['Delete', 'Backspace'].includes(e.key) || e.target.closest?.('figcaption,input,textarea')) return;
  const ed = FIG.closest('.rich'); if (!ed || document.activeElement !== ed) return;
  const sel = getSelection(); if (sel.rangeCount && !sel.getRangeAt(0).collapsed) return;
  e.preventDefault(); const f = FIG, li0 = f.closest('li'); selectFig(null); f.remove(); figGone(li0); toast('已從筆記刪除圖片'); prepFigs(ed); edChanged(ed);
});
addEventListener('resize', () => { if (FIG) selectFig(FIG); });
/* 清單：有圖片的那一項按 Enter，直接開下一項（圖片留在原本那一項）；Tab 縮排、Shift+Tab 退回 */
document.addEventListener('keydown', e => {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || !['Enter', 'Tab'].includes(e.key)) return;
  const ed = e.target.closest?.('.rich'); if (!ed || e.target.closest('figcaption')) return;
  const sel = getSelection(); if (!sel.rangeCount) return; const li = caretEl()?.closest('li'); if (!li || !ed.contains(li)) return;
  if (e.key === 'Tab') { e.preventDefault(); document.execCommand(e.shiftKey ? 'outdent' : 'indent'); return edChanged(ed); }
  if (e.shiftKey || !$(':scope>figure,:scope>.figrow', li)) return;
  const r = sel.getRangeAt(0); if (!r.collapsed) return;
  const after = document.createRange(); after.setStart(r.endContainer, r.endOffset); after.setEndAfter(li.lastChild);
  const rest = after.cloneContents(); $$('figure', rest).forEach(f => f.remove());
  if (rest.textContent.trim()) return;
  e.preventDefault(); const n = document.createElement('li'); n.innerHTML = '<br>'; li.after(n);
  const c = document.createRange(); c.setStart(n, 0); c.collapse(true); sel.removeAllRanges(); sel.addRange(c); edChanged(ed);
});
/* 鍵盤：選到拉把後用左右鍵，每次 5% */
document.addEventListener('keydown', e => {
  if (!e.target.classList?.contains('figgrip') || !FIG || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault(); const f = FIG, d = ['ArrowRight', 'ArrowUp'].includes(e.key) ? 5 : -5, w = Math.max(10, Math.min(100, (+f.dataset.w || 100) + d));
  f.dataset.w = String(w); if (w === 100) f.dataset.align = 'center'; const ed = f.closest('.rich'); prepFigs(ed); edChanged(ed); selectFig(f); $('.figgrip')?.focus();
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-fg]'); if (!b || !FIG) return;
  const f = FIG, ed = f.closest('.rich'), k = b.dataset.fg, li0 = f.closest('li');
  if (k === 'w' || k === 'align') f.dataset[k] = b.dataset.v;
  if (k === 'up' || k === 'down') { const r = moveFig(f, ed, k === 'up' ? -1 : 1); if (!r) return toast(k === 'up' ? '已經在最上面了' : '已經在最下面了'); }
  if (k === 'zoom') return zoomIn(f);
  if (k === 'crop') return cropFig(f);
  if (k === 'row') return rowFig(f, ed);
  if (k === 'mark') return markFig(f, ed);
  if (k === 'cut') return cutFig(f);
  if (k === 'swap') { const [x] = await storeFiles((await pickImages(false)).slice(0, 1), true); if (!x) return; f.dataset.fid = x.id; const im = $('img', f); im.removeAttribute('src'); im.dataset.fid = x.id; await hydrate(f); }
  if (k === 'del') { selectFig(null); f.remove(); figGone(li0); toast('已從筆記刪除圖片'); prepFigs(ed); return edChanged(ed); }
  if (li0 && li0 !== f.closest('li')) figGone(li0);
  prepFigs(ed); edChanged(ed); selectFig(f);
});

/* 貼上與拖放 */
document.addEventListener('paste', async e => {
  const ed = e.target.closest?.('.rich'); if (!ed) return;
  const d = e.clipboardData, html = d.getData('text/html'), txt = d.getData('text/plain');
  let imgs = [...d.files].filter(isImg); if (!imgs.length) imgs = [...d.items].filter(i => i.kind === 'file').map(i => i.getAsFile()).filter(f => f && isImg(f));
  e.preventDefault(); CUR = ed;
  if (e.target.closest('figcaption')) return document.execCommand('insertText', false, txt.replace(/\s+/g, ' '));
  if (txt.trim() === CUT_MARK || (CUT_FIG && !imgs.length && !txt.trim())) { if (!CUT_FIG) CUT_FIG = cutStored(); return CUT_FIG ? pasteCutFig(ed) : toast('找不到剪下的圖片，請再剪下一次', 'bad'); }
  if (imgs.length) { const only = !txt.trim() || /^https?:\/\/\S+$/.test(txt.trim()); await insertImages(imgs, ed); if (only) return edChanged(ed); }
  if (html) {
    const info = {}, h = sanitize(html, info); document.execCommand('insertHTML', false, h); prepFigs(ed); hydrate(ed);
    if (info.droppedImg && !imgs.length) await pasteWebImages(html, ed);
  } else if (txt) document.execCommand('insertText', false, txt);
  edChanged(ed);
});
/* 從網頁複製的圖片：剪貼簿裡只有圖片網址時，試著把圖片抓下來存進筆記 */
async function pasteWebImages(html, ed) {
  const srcs = [...new DOMParser().parseFromString(html, 'text/html').images].map(i => i.getAttribute('src') || '').filter(u => /^(https:|data:image\/)/.test(u)).slice(0, 10), got = [];
  for (const u of srcs) {
    try {
      let b;
      if (u.startsWith('data:')) { const [m, d] = u.split(','), bin = atob(d); b = new Blob([Uint8Array.from(bin, c => c.charCodeAt(0))], { type: m.slice(5).split(';')[0] }); }
      else { const r = await fetch(u, { mode: 'cors', credentials: 'omit' }); if (!r.ok) throw 0; b = await r.blob(); }
      if (/^image\//.test(b.type)) got.push(new File([b], 'paste.' + (b.type.split('/')[1] || 'png'), { type: b.type }));
    } catch (e) { /* 那個網站不讓別人抓圖 */ }
  }
  if (got.length) await insertImages(got, ed);
  if (got.length < srcs.length) toast('有圖片沒辦法直接貼上：請在圖片上按右鍵「複製圖片」再貼，或截圖後貼上。', 'bad');
}
let DRAG = null;
document.addEventListener('dragstart', e => { DRAG = e.target.closest?.('.rich figure') || null; });
document.addEventListener('dragend', () => { DRAG = null; });
document.addEventListener('dragover', e => { if (DRAG || [...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
document.addEventListener('drop', async e => {
  const ed = e.target.closest?.('.rich'), fs = [...(e.dataTransfer?.files || [])];
  if (!DRAG && !fs.length) return;
  e.preventDefault();
  if (ed) {
    let ref = null; for (const c of ed.children) { if (c === DRAG) continue; const r = c.getBoundingClientRect(); if (r.top + r.height / 2 < e.clientY) ref = c; }
    if (DRAG) { const from = DRAG.closest('.rich'), li0 = DRAG.closest('li'); selectFig(null); ref ? ref.after(DRAG) : ed.prepend(DRAG); figGone(li0); prepFigs(ed); edChanged(ed); if (from !== ed) edChanged(from); }
    else insertImages(fs, ed, ref);
  } else if (fs.length) { const g = e.target.closest?.('.fgroup'); if (g && $('.gadd', g)) addToGroup(g.dataset.group, fs); }
  DRAG = null;
});

/* 裁切：在圖片上拉一個框，只留框裡的部分（另存成新圖，原圖不改） */
/* 在圖片上畫框、打字（紅色或黃色）：存好後會畫進圖片裡。視窗幾乎滿版，圖片可以再放大來細畫 */
const MARK_COLORS = { red: ['紅色', '#e5232f'], yellow: ['黃色', '#ffd400'] };
/* 粗細和字的大小，照圖片長邊的比例算，畫面上看到的和存出來的一樣 */
const MARK_SIZES = { s: ['細', .0022, .018], m: ['中', .004, .027], l: ['粗', .007, .04] };
const markEdge = c => c === 'yellow' ? '#222' : '#fff';
async function markFig(f, ed) {
  const im = $('img', f); if (!im?.src) return toast('圖片還沒載入，等一下再試', 'bad');
  const items = [], past = []; const snap = () => past.push(JSON.stringify(items)); let color = 'red', size = 'm', tool = 'box', zoom = 1, commit = () => {};
  const chips = (attr, list, cur) => list.map(([k, html]) => `<button type="button" class="chip mkc ${k === cur ? 'on' : ''}" data-${attr}="${k}" aria-pressed="${k === cur}">${html}</button>`).join('');
  const { v } = await dialog({ title: '🟥 在圖上畫框、畫線、打字', wide: true, buttons: [['ok', '存好', 'pri']],
    body: `<div class="markbar">${chips('mkt', [['box', '⬜ 畫框'], ['line', '📏 畫線'], ['text', '🔤 打字'], ['move', '✋ 移動圖片']], tool)}<i class="mksep"></i>${chips('mkc', Object.entries(MARK_COLORS).map(([k, c]) => [k, `<i style="background:${c[1]}"></i>${c[0]}`]), color)}<i class="mksep"></i>${chips('mks', Object.entries(MARK_SIZES).map(([k, s]) => [k, s[0]]), size)}<i class="mksep"></i><button type="button" class="btn sm" data-mk="out" aria-label="圖片縮小">－</button><span class="mkz">100%</span><button type="button" class="btn sm" data-mk="in" aria-label="圖片放大">＋</button><i class="mksep"></i><button type="button" class="btn sm" data-mk="undo">↶ 復原</button><button type="button" class="btn sm" data-mk="clear">全部清除</button></div><div class="markview"><div class="crop mark"><img src="${im.src}" alt="要畫框的圖片" draggable="false"></div></div><p class="mkn muted small"></p>`,
    onOpen(d) {
      d.classList.add('markdlg');
      const view = $('.markview', d), wrap = $('.mark', d), pic = $('img', wrap), n = $('.mkn', d);
      const long = () => Math.max(pic.clientWidth, pic.clientHeight);
      const help = { box: '按住拖曳就畫出一個框。打好的字可以按住拖曳搬位置。', line: '按住從起點拖到終點就畫出一條線（接近水平、垂直會自動拉直）。打好的字可以拖曳搬位置。', text: '點一下圖片打字，按 Enter 完成；點字可以修改，按住拖曳可以搬位置。', move: '拖曳或捲動來看圖片的其他地方，這時不會畫到。' };
      const draw = () => {
        $$('.mkbox,.mkline,.mktext', wrap).forEach(x => x.remove());
        items.forEach((b, i) => {
          const el = document.createElement('div'), s = MARK_SIZES[b.s];
          if (b.x2 !== undefined) { const W = pic.clientWidth, H = pic.clientHeight, dx = (b.x2 - b.x) * W, dy = (b.y2 - b.y) * H, h = Math.max(1.5, long() * s[1]); el.className = 'mkline'; Object.assign(el.style, { left: b.x * 100 + '%', top: b.y * 100 + '%', width: Math.hypot(dx, dy) + 'px', height: h + 'px', marginTop: -h / 2 + 'px', background: MARK_COLORS[b.c][1], transform: `rotate(${Math.atan2(dy, dx)}rad)` }); }
          else if (b.t === undefined) { el.className = 'mkbox'; Object.assign(el.style, { left: b.x * 100 + '%', top: b.y * 100 + '%', width: b.w * 100 + '%', height: b.h * 100 + '%', borderColor: MARK_COLORS[b.c][1], borderWidth: Math.max(1, long() * s[1]) + 'px' }); }
          else { el.className = 'mktext'; el.textContent = b.t; el.dataset.i = i; const px = long() * s[2]; Object.assign(el.style, { left: b.x * 100 + '%', top: b.y * 100 + '%', fontSize: px + 'px', color: MARK_COLORS[b.c][1], webkitTextStroke: px * .18 + 'px ' + markEdge(b.c) }); }
          wrap.append(el);
        });
        const nt = items.filter(b => b.t !== undefined).length, nl = items.filter(b => b.x2 !== undefined).length, nb = items.length - nt - nl;
        n.textContent = help[tool] + (items.length ? `（已畫 ${nb} 個框、${nl} 條線、${nt} 段字）` : '');
      };
      /* 100% ＝整張圖剛好放進視窗 */
      const fit = () => { if (!pic.naturalWidth) return; const w = Math.min(view.clientWidth, view.clientHeight * pic.naturalWidth / pic.naturalHeight); wrap.style.width = Math.floor(w * zoom) + 'px'; $('.mkz', d).textContent = Math.round(zoom * 100) + '%'; draw(); };
      pic.complete ? requestAnimationFrame(fit) : pic.addEventListener('load', fit);
      const pick = (attr, el) => $$(`[data-${attr}]`, d).forEach(x => { x.classList.toggle('on', x === el); x.setAttribute('aria-pressed', x === el); });
      d.addEventListener('click', e => {
        let c;
        if ((c = e.target.closest('[data-mkc]'))) { color = c.dataset.mkc; pick('mkc', c); return; }
        if ((c = e.target.closest('[data-mks]'))) { size = c.dataset.mks; pick('mks', c); return; }
        if ((c = e.target.closest('[data-mkt]'))) { tool = c.dataset.mkt; pick('mkt', c); wrap.dataset.tool = tool; draw(); return; }
        const m = e.target.closest('[data-mk]'); if (!m) return;
        if (m.dataset.mk === 'in' || m.dataset.mk === 'out') { zoom = Math.max(1, Math.min(4, zoom + (m.dataset.mk === 'in' ? .5 : -.5))); return fit(); }
        if (m.dataset.mk === 'undo') { if (past.length) items.splice(0, items.length, ...JSON.parse(past.pop())); } else { snap(); items.length = 0; } draw();
      });
      let M = null; const cl = a => Math.max(0, Math.min(1, a));
      const pt = e => { const r = pic.getBoundingClientRect(); return { x: cl((e.clientX - r.left) / r.width), y: cl((e.clientY - r.top) / r.height) }; };
      const typeAt = (p, old) => {
        const c = old?.c || color, s = old?.s || size, px = long() * MARK_SIZES[s][2], inp = document.createElement('input');
        inp.className = 'mkinput'; inp.value = old?.t || ''; inp.maxLength = 80; inp.setAttribute('aria-label', '要打在圖上的字'); inp.dataset.c = c;
        Object.assign(inp.style, { left: p.x * 100 + '%', top: p.y * 100 + '%', fontSize: Math.max(14, px) + 'px', color: MARK_COLORS[c][1] });
        let done = false;
        /* 框跟著字變寬；靠右邊打字時往左讓，字才不會超出圖片 */
        const x0 = p.x, place = () => {
          const g = document.createElement('canvas').getContext('2d'); g.font = `bold ${parseFloat(inp.style.fontSize)}px ${getComputedStyle(inp).fontFamily}`;
          const W = wrap.clientWidth, w = Math.min(W, Math.max(g.measureText(inp.value).width + 24, parseFloat(inp.style.fontSize) * 7)), left = Math.max(0, Math.min(x0 * W, W - w));
          inp.style.width = w + 'px'; inp.style.left = left + 'px'; p = { x: left / W, y: p.y };
        };
        const end = keep => { if (done) return; done = true; commit = () => {}; const t = inp.value.trim(); inp.remove();
          if (keep && t) { if (!old || old.t !== t) snap(); if (old) old.t = t; else items.push({ t, x: p.x, y: p.y, c, s }); } else if (keep && old) { snap(); items.splice(items.indexOf(old), 1); }
          draw(); };
        commit = () => end(true);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); } });
        inp.addEventListener('blur', () => end(true));
        wrap.append(inp);
        inp.addEventListener('input', place); place(); inp.focus({ preventScroll: true });
      };
      /* 按在打好的字上拖曳＝搬位置；沒有移動的點一下，在「打字」工具是修改 */
      let D = null, dragged = false;
      wrap.addEventListener('click', e => {
        if (dragged) { dragged = false; return; }
        if (tool !== 'text' || e.target.closest('.mkinput')) return;
        const t = e.target.closest('.mktext'), old = t && items[+t.dataset.i];
        if (t) t.remove();
        typeAt(old ? { x: old.x, y: old.y } : pt(e), old);
      });
      wrap.addEventListener('pointerdown', e => {
        dragged = false;
        if (tool === 'move' || e.target.closest('.mkinput')) return;
        const t = e.target.closest('.mktext');
        if (t) { const it = items[+t.dataset.i], w = t.offsetWidth / pic.clientWidth, h = t.offsetHeight / pic.clientHeight; e.preventDefault(); D = { it, p: pt(e), x: it.x, y: it.y, w, h, sx: e.clientX, sy: e.clientY, on: false }; return; }
        if (tool === 'text') return;
        e.preventDefault(); const p = pt(e), at = { x: p.x, y: p.y, c: color, s: size };
        snap(); M = { p, b: tool === 'line' ? { ...at, x2: p.x, y2: p.y } : { ...at, w: 0, h: 0 } }; items.push(M.b); wrap.setPointerCapture(e.pointerId); draw();
      });
      wrap.addEventListener('pointermove', e => {
        if (D) {
          if (!D.on && Math.hypot(e.clientX - D.sx, e.clientY - D.sy) < 5) return;
          if (!D.on) { snap(); D.on = true; wrap.setPointerCapture(e.pointerId); }
          const p = pt(e); D.it.x = Math.max(0, Math.min(1 - D.w, D.x + p.x - D.p.x)); D.it.y = Math.max(0, Math.min(1 - D.h, D.y + p.y - D.p.y)); return draw();
        }
        if (!M) return; const p = pt(e);
        if (M.b.x2 === undefined) Object.assign(M.b, { x: Math.min(M.p.x, p.x), y: Math.min(M.p.y, p.y), w: Math.abs(p.x - M.p.x), h: Math.abs(p.y - M.p.y) });
        else { const dx = Math.abs(p.x - M.p.x) * pic.clientWidth, dy = Math.abs(p.y - M.p.y) * pic.clientHeight; M.b.x2 = dx < dy * .07 ? M.p.x : p.x; M.b.y2 = dy < dx * .07 ? M.p.y : p.y; }
        draw();
      });
      const up = () => {
        if (D) { dragged = D.on; D = null; }
        if (M) { const b = M.b, W = pic.clientWidth, H = pic.clientHeight, tiny = b.x2 === undefined ? b.w * W < 4 || b.h * H < 4 : Math.hypot((b.x2 - b.x) * W, (b.y2 - b.y) * H) < 6; if (tiny) { items.splice(items.indexOf(b), 1); past.pop(); } M = null; }
        draw();
      };
      wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
    } });
  commit(); // 字打到一半就按「存好」也算
  if (v !== 'ok' || !items.length) return;
  try {
    if (!im.complete || !im.naturalWidth) await new Promise((ok, no) => { im.onload = ok; im.onerror = no; });
    const W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, W, H); x.lineJoin = 'round';
    const font = getComputedStyle(document.body).fontFamily;
    for (const b of items) {
      const s = MARK_SIZES[b.s];
      if (b.x2 !== undefined) { x.lineWidth = Math.max(1.5, Math.round(Math.max(W, H) * s[1])); x.strokeStyle = MARK_COLORS[b.c][1]; x.lineCap = 'round'; x.beginPath(); x.moveTo(b.x * W, b.y * H); x.lineTo(b.x2 * W, b.y2 * H); x.stroke(); }
      else if (b.t === undefined) { const L = Math.max(1, Math.round(Math.max(W, H) * s[1])); x.lineWidth = L; x.strokeStyle = MARK_COLORS[b.c][1]; x.strokeRect(b.x * W + L / 2, b.y * H + L / 2, Math.max(1, b.w * W - L), Math.max(1, b.h * H - L)); }
      else { const px = Math.max(10, Math.round(Math.max(W, H) * s[2])); x.font = `bold ${px}px ${font}`; x.textBaseline = 'top'; x.lineWidth = px * .18; x.strokeStyle = markEdge(b.c); x.strokeText(b.t, b.x * W, b.y * H + px * .1); x.fillStyle = MARK_COLORS[b.c][1]; x.fillText(b.t, b.x * W, b.y * H + px * .1); }
    }
    const old = await dbGet('files', f.dataset.fid).catch(() => null), type = old?.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', blob = await new Promise(r => c.toBlob(r, type, .92));
    if (!blob) throw new Error('no blob');
    const [nf] = await storeFiles([new File([blob], type === 'image/png' ? '框選.png' : '框選.jpg', { type })], true); if (!nf) return;
    f.dataset.fid = nf.id; im.removeAttribute('src'); im.dataset.fid = nf.id; await hydrate(f);
    prepFigs(ed); edChanged(ed); selectFig(f); toast('已畫到圖片上');
  } catch (e) { console.error('mark', e); toast('畫圖失敗，請再試一次', 'bad'); }
}
async function cropFig(f) {
  const im = $('img', f); if (!im?.src) return toast('圖片還沒載入，等一下再試', 'bad');
  let B = { x: .1, y: .1, w: .8, h: .8 };
  const { v } = await dialog({ title: '✂️ 裁切圖片', wide: true, buttons: [['ok', '裁切', 'pri']],
    body: `<p class="muted small">拖曳框框搬移位置，拉四個角調整大小；也可以在圖片上直接拉一個新的框。</p><div class="crop"><img src="${im.src}" alt="要裁切的圖片" draggable="false"><div class="cropbox">${['nw', 'ne', 'sw', 'se'].map(h => `<i data-h="${h}"></i>`).join('')}</div></div><p class="cropsz muted small"></p>`,
    onOpen(d) {
      const wrap = $('.crop', d), box = $('.cropbox', d), pic = $('img', wrap), sz = $('.cropsz', d);
      const draw = () => { Object.assign(box.style, { left: B.x * 100 + '%', top: B.y * 100 + '%', width: B.w * 100 + '%', height: B.h * 100 + '%' }); sz.textContent = pic.naturalWidth ? `裁切後 ${Math.round(B.w * pic.naturalWidth)} × ${Math.round(B.h * pic.naturalHeight)} 像素` : ''; };
      pic.complete ? draw() : pic.addEventListener('load', draw); draw();
      let M = null; const cl = (a, lo, hi) => Math.max(lo, Math.min(hi, a)), MIN = .03;
      const pt = e => { const r = pic.getBoundingClientRect(); return { x: cl((e.clientX - r.left) / r.width, 0, 1), y: cl((e.clientY - r.top) / r.height, 0, 1) }; };
      wrap.addEventListener('pointerdown', e => {
        e.preventDefault(); const p = pt(e), h = e.target.dataset?.h;
        M = h ? { h, b: { ...B } } : e.target.closest('.cropbox') ? { h: 'move', p, b: { ...B } } : { h: 'new', p };
        if (M.h === 'new') B = { x: p.x, y: p.y, w: MIN, h: MIN };
        wrap.setPointerCapture(e.pointerId); draw();
      });
      wrap.addEventListener('pointermove', e => {
        if (!M) return; const p = pt(e), b = M.b;
        if (M.h === 'move') B = { ...b, x: cl(b.x + p.x - M.p.x, 0, 1 - b.w), y: cl(b.y + p.y - M.p.y, 0, 1 - b.h) };
        else if (M.h === 'new') B = { x: Math.min(M.p.x, p.x), y: Math.min(M.p.y, p.y), w: Math.max(MIN, Math.abs(p.x - M.p.x)), h: Math.max(MIN, Math.abs(p.y - M.p.y)) };
        else {
          let x1 = b.x, y1 = b.y, x2 = b.x + b.w, y2 = b.y + b.h;
          if (M.h.includes('w')) x1 = cl(p.x, 0, x2 - MIN); else x2 = cl(p.x, x1 + MIN, 1);
          if (M.h.includes('n')) y1 = cl(p.y, 0, y2 - MIN); else y2 = cl(p.y, y1 + MIN, 1);
          B = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
        }
        B.w = Math.min(B.w, 1 - B.x); B.h = Math.min(B.h, 1 - B.y); draw();
      });
      const up = () => { M = null; }; wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
    } });
  if (v !== 'ok') return;
  try {
    /* 直接用畫面上已經載入的圖片來畫（網址版的安全設定不允許 fetch 圖片網址） */
    if (!im.complete || !im.naturalWidth) await new Promise((ok, no) => { im.onload = ok; im.onerror = no; });
    const W = im.naturalWidth, H = im.naturalHeight, sx = Math.round(B.x * W), sy = Math.round(B.y * H), w = Math.max(1, Math.round(B.w * W)), h = Math.max(1, Math.round(B.h * H));
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, sx, sy, w, h, 0, 0, w, h);
    const old = await dbGet('files', f.dataset.fid).catch(() => null), type = old?.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', blob = await new Promise(r => c.toBlob(r, type, .92));
    if (!blob) throw new Error('no blob');
    const [x] = await storeFiles([new File([blob], type === 'image/png' ? '裁切.png' : '裁切.jpg', { type })], true); if (!x) return;
    f.dataset.fid = x.id; im.removeAttribute('src'); im.dataset.fid = x.id; await hydrate(f);
    const ed = f.closest('.rich'); if (ed) { prepFigs(ed); edChanged(ed); } selectFig(f); toast('已裁切圖片');
  } catch (e) { console.error('crop', e); toast('這張圖片沒辦法裁切，請換一張試試', 'bad'); }
}

/* 剪下圖片：工具列「剪下」或選到圖片按 Ctrl+X，再到要放的位置按 Ctrl+V（大小、位置、說明都保留） */
let CUT_FIG = ''; const CUT_MARK = '〔Casevora-Notes 剪下的圖片〕', CUT_KEY = 'casevoraNotes_cut';
/* 剪下的圖片也記在這台瀏覽器，重新整理或換一篇筆記後還能貼 */
const cutStored = () => { try { return localStorage.getItem(CUT_KEY) || ''; } catch (e) { return ''; } };
const cutKeep = h => { try { h ? localStorage.setItem(CUT_KEY, h) : localStorage.removeItem(CUT_KEY); } catch (e) { /* 無痕模式 */ } };
function cutFig(f) {
  const ed = f.closest('.rich'), c = f.cloneNode(true); c.classList.remove('sel'); c.removeAttribute('contenteditable'); c.removeAttribute('draggable'); $('img', c)?.removeAttribute('src');
  CUT_FIG = sanitize(c.outerHTML); cutKeep(CUT_FIG); CUT_FROM = { ed, prev: f.previousElementSibling }; navigator.clipboard?.writeText(CUT_MARK).catch(() => {});
  const li0 = f.closest('li'); selectFig(null); f.remove(); figGone(li0); prepFigs(ed); edChanged(ed); cutBar(); toast('已剪下圖片：點到要放的地方，按 Ctrl+V 或「貼到游標位置」');
}
let CUT_FROM = null;
/* 剪下後在編輯框上方顯示一條提示列：貼到游標位置／放回原處（萬一忘了貼，圖片也不會不見） */
function cutBar() {
  $$('.cutbar').forEach(x => x.remove()); if (!CUT_FIG || !CUT_FROM?.ed?.isConnected) return;
  const b = document.createElement('div'); b.className = 'cutbar'; b.contentEditable = 'false';
  b.innerHTML = '<span>✂️ 已剪下 1 張圖片</span><button type="button" class="btn pri" data-cut="paste">貼到游標位置</button><button type="button" class="btn" data-cut="back">放回原處</button>';
  CUT_FROM.ed.closest('.richwrap').prepend(b);
}
document.addEventListener('mousedown', e => { if (e.target.closest('.cutbar button')) e.preventDefault(); });
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-cut]'); if (!b || !CUT_FIG) return;
  const ed = CUT_FROM.ed;
  if (b.dataset.cut === 'back') {
    const t = document.createElement('div'); t.innerHTML = CUT_FIG; const fig = t.firstElementChild;
    const prev = CUT_FROM.prev; prev && prev.isConnected && prev.parentNode === ed ? prev.after(fig) : ed.prepend(fig);
    CUT_FIG = ''; cutKeep(''); prepFigs(ed); await hydrate(ed); edChanged(ed); cutBar(); navigator.clipboard?.writeText('').catch(() => {}); return toast('圖片放回原處了');
  }
  const sel = getSelection(), target = sel.rangeCount && sel.anchorNode && sel.anchorNode.parentElement?.closest('.rich');
  if (!target) { ed.focus(); const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
  pasteCutFig(target || ed);
});
async function pasteCutFig(ed) {
  const h = CUT_FIG; CUT_FIG = ''; cutKeep(''); cutBar(); navigator.clipboard?.writeText('').catch(() => {});
  caretUnder(await insertBlock(h, ed), ed); toast('已貼上圖片');
}
document.addEventListener('keydown', e => {
  if (!FIG || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'x' || e.target.closest?.('figcaption,input,textarea')) return;
  const sel = getSelection(); if (sel.rangeCount && !sel.getRangeAt(0).collapsed) return;
  e.preventDefault(); cutFig(FIG);
});
/* 選到圖片後開始打字或按方向鍵，就取消選取，避免 Backspace 誤刪圖片 */
document.addEventListener('keydown', e => { if (FIG && !e.ctrlKey && !e.metaKey && !e.target.classList?.contains('figgrip') && (e.key.length === 1 || /^Arrow|^Enter$/.test(e.key))) selectFig(null); });

/* 復原／重做（Ctrl+Z、Ctrl+Y、Ctrl+Shift+Z）：打字和圖片的動作（移動、大小、對齊、並排、剪下、刪除、框起來）都記下來 */
const HIST = new WeakMap(); let HIST_SKIP = false, HIST_T = null;
const histHTML = ed => ed.innerHTML.replace(/ src="blob:[^"]*"/g, '').replace(/ class="sel"/g, '').replace(/ sel(?=")/g, '');
function histOf(ed) { let h = HIST.get(ed); if (!h) { h = { list: [histHTML(ed)], pos: 0 }; HIST.set(ed, h); } return h; }
function histSave(ed) {
  const h = histOf(ed), now = histHTML(ed); if (h.list[h.pos] === now) return;
  h.list.splice(h.pos + 1); h.list.push(now); if (h.list.length > 150) h.list.shift(); h.pos = h.list.length - 1;
}
async function histGo(ed, d) {
  if (!ed || !ed.isConnected) ed = CUR && CUR.isConnected ? CUR : $('.rich'); if (!ed) return;
  clearTimeout(HIST_T); histSave(ed); const h = histOf(ed), to = h.pos + d;
  if (to < 0 || to >= h.list.length) return toast(d < 0 ? '沒有可以復原的了' : '沒有可以重做的了');
  h.pos = to; selectFig(null); HIST_SKIP = true; ed.innerHTML = h.list[to]; prepFigs(ed); h.list[to] = histHTML(ed); await hydrate(ed); h.list[to] = histHTML(ed);
  ed.dispatchEvent(new Event('input', { bubbles: true })); HIST_SKIP = false;
  ed.focus(); const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  if ($('.cutbar') && typeof cutBar === 'function') cutBar();
}
document.addEventListener('focusin', e => { const ed = e.target.closest?.('.rich'); if (ed) histOf(ed); });
document.addEventListener('pointerdown', e => { const ed = e.target.closest?.('.rich'); if (ed) histOf(ed); }, true);
document.addEventListener('input', e => {
  const ed0 = e.target.closest?.('.rich'); if (ed0 && !HIST_SKIP) dropEmptyFigs(ed0, false);
  const ed = e.target.closest?.('.rich'); if (!ed || HIST_SKIP) return; histOf(ed);
  clearTimeout(HIST_T); const typing = e.inputType && /^insert(Text|CompositionText)|^delete(Content|Word)/.test(e.inputType);
  if (typing) HIST_T = setTimeout(() => histSave(ed), 600); else histSave(ed);
});
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = e.key.toLowerCase(); if (k !== 'z' && k !== 'y') return;
  const t = e.target; if (t.closest?.('input,textarea,figcaption,dialog')) return;
  const ed = t.closest?.('.rich') || (FIG && FIG.closest('.rich')) || (t.closest?.('#figbar,.figgrip') && CUR); if (!ed) return;
  e.preventDefault(); histGo(ed, k === 'y' || e.shiftKey ? 1 : -1);
});

/* 字放大／縮小：選取的字一次跳一級（標準 → 大 → 更大 → 特大）；沒有選字時，整行一起變 */
const FS_STEPS = ['0.72em', '0.86em', '', '1.15em', '1.3em'];
/* 2026/12/24 預設字加大成原本按兩次 A＋ 的大小；舊筆記裡標過大小的字維持原來看起來的樣子 */
const FS_OLD = { '0.85em': '0.72em', '1.2em': '0.86em', '1.4em': '', '1.7em': '1.15em' };
function fontStep(d) {
  const sel = getSelection(); if (!sel.rangeCount || !CUR) return; const sy = window.scrollY; requestAnimationFrame(() => window.scrollTo(0, sy)); setTimeout(() => window.scrollTo(0, sy), 60);
  if (sel.isCollapsed) { const blk = caretEl()?.closest('li,p,h2,h3,td,th'); if (!blk || !CUR.contains(blk)) return toast('先選取要放大的字', 'bad'); const r = document.createRange(); r.selectNodeContents(blk); sel.removeAllRanges(); sel.addRange(r); }
  const rg = sel.getRangeAt(0), anc = rg.commonAncestorContainer.nodeType === 1 ? rg.commonAncestorContainer : rg.commonAncestorContainer.parentElement;
  const inside = [...anc.querySelectorAll('span[style*="font-size"]')].find(x => rg.intersectsNode(x));
  const cur = (caretEl()?.closest('span[style*="font-size"]') || anc.closest('span[style*="font-size"]') || inside)?.style.fontSize.replace('rem', 'em') || '';
  const i0 = FS_OLD[cur] ?? cur;
  const i = Math.max(0, FS_STEPS.indexOf(i0)), next = FS_STEPS[Math.max(0, Math.min(FS_STEPS.length - 1, i + d))];
  document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, '7');
  $$('font[size="7"]', CUR).forEach(f => {
    const sp = document.createElement('span'); if (next) sp.style.fontSize = next; while (f.firstChild) sp.append(f.firstChild); f.replaceWith(sp);
    $$('span', sp).forEach(x => { x.style.fontSize = ''; if (!x.getAttribute('style')) x.replaceWith(...x.childNodes); });
    if (!next) { const kids = [...sp.childNodes]; sp.replaceWith(...kids); if (kids.length) { const r2 = document.createRange(); r2.setStartBefore(kids[0]); r2.setEndAfter(kids[kids.length - 1]); sel.removeAllRanges(); sel.addRange(r2); } }
    else { const r2 = document.createRange(); r2.selectNodeContents(sp); sel.removeAllRanges(); sel.addRange(r2); }
  });
  $$('span', CUR).forEach(x => { if (x.style.fontSize === 'xxx-large' || x.style.fontSize === '48px') x.style.fontSize = next; });
  toast(next ? `字級：${{ '0.72em': '更小', '0.86em': '小', '1.15em': '大', '1.3em': '特大' }[next]}` : '字級：標準');
}
/* 空的清單項目按 Backspace 或 Delete 直接刪掉那一行 */
document.addEventListener('keydown', e => {
  if (!['Backspace', 'Delete'].includes(e.key) || e.isComposing || FIG) return;
  const ed = e.target.closest?.('.rich'); if (!ed) return; const sel = getSelection(); if (!sel.rangeCount || !sel.isCollapsed) return;
  const li = caretEl()?.closest('li'); if (!li || !ed.contains(li) || !liEmpty(li) || $('ol,ul', li)) return;
  e.preventDefault(); const list = li.parentElement, prev = li.previousElementSibling, next = li.nextElementSibling;
  let to = e.key === 'Backspace' ? (prev || list.previousElementSibling) : (next || list.nextElementSibling);
  li.remove(); if (!list.children.length) { const before = list.previousElementSibling; list.remove(); to = to || before; }
  if (to && /^(OL|UL)$/.test(to.tagName)) to = e.key === 'Backspace' ? to.lastElementChild : to.firstElementChild;
  if (to && ed.contains(to)) { const r = document.createRange(); r.selectNodeContents(to); r.collapse(e.key === 'Backspace' ? false : true); sel.removeAllRanges(); sel.addRange(r); }
  prepFigs(ed); edChanged(ed);
});

const isFigN = n => n && (n.nodeName === 'FIGURE' || n.classList?.contains('figrow'));
/* 圖片說明：按 Enter 跳到圖片下面繼續寫；說明是空的時候，按 Backspace 跳到圖片上面、Delete 跳到下面，不會留下一個空框 */
function leaveFig(f, ed, back) {
  const box = f.parentElement?.classList.contains('figrow') ? f.parentElement : f, r = document.createRange(), sel = getSelection();
  let n = back ? box.previousSibling : box.nextSibling; while (n && n.nodeType === 3 && !n.nodeValue.replace(/\u200b/g, '').trim()) n = back ? n.previousSibling : n.nextSibling;
  if (n && !isFigN(n) && !/^(TABLE|ASIDE|OL|UL)$/.test(n.nodeName)) { if (n.nodeType === 1 && n.nodeName !== 'BR') r.selectNodeContents(n); else back ? r.setStartAfter(n) : r.setStartBefore(n); r.collapse(!back); }
  else { const p = document.createElement('p'); p.innerHTML = '<br>'; back ? box.before(p) : box.after(p); r.setStart(p, 0); r.collapse(true); }
  ed.focus({ preventScroll: true }); sel.removeAllRanges(); sel.addRange(r);
}
document.addEventListener('keydown', e => {
  const c = e.target.closest?.('figcaption'); if (!c || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey) return;
  const f = c.closest('figure'), ed = c.closest('.rich'); if (!ed) return;
  const empty = !c.textContent.replace(/\u200b/g, '').trim();
  if (e.key !== 'Enter' && !(empty && ['Backspace', 'Delete'].includes(e.key))) return;
  e.preventDefault(); e.stopPropagation(); if (empty) c.innerHTML = '';
  const gone = !f || noPic(f), box = f || c; leaveFig(box, ed, e.key === 'Backspace');
  if (gone && e.key !== 'Enter') { box.remove(); toast('已刪除空的圖片框'); }
  edChanged(ed);
}, true);
const blankN = n => n && ((n.nodeType === 3 && !n.nodeValue.replace(/\u200b/g, '').trim()) || n.nodeName === 'BR');
function nearFig(r, back) { // 游標正旁邊是不是圖片（跳過空白）
  let n = r.startContainer, o = r.startOffset;
  if (n.nodeType === 3) { const t = back ? n.nodeValue.slice(0, o) : n.nodeValue.slice(o); if (t.replace(/\u200b/g, '').trim()) return null; }
  else { const c = back ? n.childNodes[o - 1] : n.childNodes[o]; if (c) { let x = c; while (blankN(x)) x = back ? x.previousSibling : x.nextSibling; return isFigN(x) ? x : null; } }
  let x = n.nodeType === 3 ? n : null, up = n.nodeType === 3 ? n : n;
  while (up && !(up.nodeType === 1 && (up.matches('li,p,h2,h3,td,th') || up.classList.contains('rich')))) {
    x = back ? up.previousSibling : up.nextSibling; while (blankN(x)) x = back ? x.previousSibling : x.nextSibling;
    if (x) return isFigN(x) ? x : null; up = up.parentNode;
  }
  return null;
}
document.addEventListener('keydown', e => {
  if (!['Backspace', 'Delete'].includes(e.key) || e.isComposing || FIG || e.defaultPrevented) return;
  const ed = e.target.closest?.('.rich'); if (!ed || e.target.closest('figcaption')) return;
  const sel = getSelection(); if (!sel.rangeCount || !sel.isCollapsed) return; const r = sel.getRangeAt(0), back = e.key === 'Backspace';
  const blk = caretEl()?.closest('li,p,h2,h3'); if (!blk || !ed.contains(blk)) return;
  const pre = document.createRange(); pre.selectNodeContents(blk); back ? pre.setEnd(r.startContainer, r.startOffset) : pre.setStart(r.startContainer, r.startOffset);
  const frag = pre.cloneContents(), atEdge = !frag.textContent.replace(/\u200b/g, '').trim() && !$('img,figure', frag);
  if (back && atEdge && blk.tagName === 'LI') { // 這一號的最前面按 Backspace：前一號最後是圖片 → 拿掉編號，字接在前一號圖片下面
    const prev = blk.previousElementSibling; if (!prev) return;
    let last = prev.lastChild; while (last && (blankN(last) || /^(OL|UL)$/.test(last.nodeName))) last = last.previousSibling;
    if (!isFigN(last)) return;
    e.preventDefault(); const sub = [...prev.children].find(n => /^(OL|UL)$/.test(n.tagName));
    const first = blk.firstChild, mv = [...blk.childNodes]; sub ? sub.before(...mv) : prev.append(...mv); blk.remove();
    const c = document.createRange(); first && first.nodeType === 3 ? c.setStart(first, 0) : first ? c.setStartBefore(first) : c.selectNodeContents(prev); c.collapse(true); sel.removeAllRanges(); sel.addRange(c);
    return edChanged(ed);
  }
  const f = nearFig(r, back) || (atEdge && blk.tagName !== 'LI' ? (back ? blk.previousElementSibling : blk.nextElementSibling) : null);
  if (!isFigN(f)) return;
  e.preventDefault();
  if (!blk.textContent.trim() && !$('img', blk) && blk.tagName !== 'LI' && ed.children.length > 1) { const nx = blk.nextElementSibling; blk.remove(); if (nx && !isFigN(nx)) caretIn(nx); return edChanged(ed); }
  toast('要刪圖片：點一下圖片，再按「刪除」');
});

/* 共用小工具：文字處理、日期、對話框、HTML 淨化 */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const p2 = n => String(n).padStart(2, '0');
const ymd = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
/* 自己打日期：2026/12/24、2026-12-24、2026.12.24、20261224、12/24（今年）都可以；看不懂回傳 null */
function parseYmd(s) {
  const t = String(s || '').normalize('NFKC').trim(); if (!t) return '';
  const p = t.split(/\D+/).filter(Boolean), Y = ymd().slice(0, 4); let y, m, d;
  if (p.length === 1 && /^\d{8}$/.test(p[0])) [y, m, d] = [p[0].slice(0, 4), p[0].slice(4, 6), p[0].slice(6)];
  else if (p.length === 1 && /^\d{4}$/.test(p[0])) [y, m, d] = [Y, p[0].slice(0, 2), p[0].slice(2)];
  else if (p.length === 2) [y, m, d] = [Y, p[0], p[1]];
  else if (p.length === 3) [y, m, d] = p; else return null;
  y = +(String(y).length === 2 ? '20' + y : y); m = +m; d = +d; const dt = new Date(y, m - 1, d);
  if (!(y >= 1900 && y <= 9999) || dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return `${y}-${p2(m)}-${p2(d)}`;
}
const slashYmd = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v.replace(/-/g, '/') : (v || '');
const dateBox = (attr, v) => `<span class="datebox"><input type="text" ${attr} data-date value="${esc(slashYmd(v))}" placeholder="例：2026/12/24" autocomplete="off"><span class="datepick" title="從月曆選">📅<input type="date" tabindex="-1" aria-label="從月曆選日期" value="${esc(v)}" max="9999-12-31"></span></span>`;
const showDate = s => s ? String(s).replace(/-/g, '/') : '';
const showDT = t => { if (!t) return ''; const d = new Date(t); return `${showDate(ymd(d))} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const showSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const clone = o => JSON.parse(JSON.stringify(o));
const nl2br = s => esc(s).replace(/\n/g, '<br>');
const safeName = s => (String(s || '未命名').replace(/[\\/:*?"<>|#&'\s]+/g, '_').slice(0, 60)) || '未命名';

function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind; el.textContent = msg;
  $('#toasts').append(el); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
  setTimeout(() => el.remove(), kind === 'bad' ? 8000 : 3200);
}
function download(blob, name) {
  const a = document.createElement('a'), u = URL.createObjectURL(blob);
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
/* 對話框：回傳按下的按鈕值與表單內容；按 Esc 等於取消 */
function dialog({ title, body = '', buttons = [['ok', '確定', 'pri']], wide = false, onOpen }) {
  return new Promise(done => {
    const d = document.createElement('dialog');
    d.className = 'dlg' + (wide ? ' wide' : '');
    d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><div class="dlg-b">${body}</div><div class="dlg-f"><button type="button" class="btn" data-v="">取消</button>${buttons.map(b => `<button type="button" class="btn ${b[2] || ''}" data-v="${b[0]}">${esc(b[1])}</button>`).join('')}</div></form>`;
    document.body.append(d);
    let val = '';
    const finish = v => { val = v; d.close(); };
    d.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) finish(b.dataset.v); });
    $('form', d).addEventListener('submit', e => { e.preventDefault(); finish(buttons[buttons.length - 1][0]); });
    d.addEventListener('close', () => {
      const data = {}; $$('[name]', d).forEach(i => { data[i.name] = i.type === 'checkbox' ? i.checked : i.type === 'radio' ? (i.checked ? i.value : data[i.name]) : i.value; });
      d.remove(); done({ v: val, data, el: d });
    });
    d.showModal(); if (onOpen) onOpen(d, finish);
  });
}
const confirmDlg = async (title, text, ok = '確定', kind = 'danger') => (await dialog({ title, body: `<p>${nl2br(text)}</p>`, buttons: [['ok', ok, kind]] })).v === 'ok';

/* 只留下允許的標籤與屬性。貼上、讀檔、還原備份時都會經過這裡，避免夾帶程式碼 */
const OK_TAGS = new Set('P BR H2 H3 B STRONG I EM U S SPAN UL OL LI A TABLE THEAD TBODY TR TH TD ASIDE FIGURE IMG FIGCAPTION BLOCKQUOTE DIV HR'.split(' '));
const DROP_TAGS = new Set('SCRIPT STYLE IFRAME OBJECT EMBED SVG MATH TEMPLATE NOSCRIPT HEAD TITLE META LINK FORM INPUT BUTTON SELECT TEXTAREA VIDEO AUDIO'.split(' '));
const FID = /^f_[a-z0-9]{6,40}$/;
const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s,.%/]+\)|[a-z]{3,20})$/i;
function sanitize(html, info = {}) {
  const src = new DOMParser().parseFromString('<body>' + (html || ''), 'text/html').body;
  const walk = (from, to) => {
    for (const n of [...from.childNodes]) {
      if (n.nodeType === 3) { to.append(document.createTextNode(n.data)); continue; }
      if (n.nodeType !== 1) continue;
      let t = n.tagName.toUpperCase();
      if (DROP_TAGS.has(t)) continue;
      if (t === 'H1') t = 'H2'; if (/^H[456]$/.test(t)) t = 'H3';
      if (t === 'FONT') t = 'SPAN';
      if (!OK_TAGS.has(t)) { walk(n, to); continue; }
      if (t === 'IMG' && !FID.test(n.dataset.fid || '')) { info.droppedImg = (info.droppedImg || 0) + 1; continue; }
      if (t === 'FIGURE' && !FID.test(n.dataset.fid || '')) { walk(n, to); continue; }
      const el = document.createElement(t);
      if (t === 'A') {
        const h = (n.getAttribute('href') || '').trim();
        if (/^(https?:|mailto:)/i.test(h)) { el.setAttribute('href', h); el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
      }
      if (t === 'IMG' || t === 'FIGURE') el.dataset.fid = n.dataset.fid;
      if (t === 'FIGURE') {
        el.dataset.w = /^(1[0-9]|[2-9][0-9]|100)$/.test(n.dataset.w || '') && +n.dataset.w % 5 === 0 ? n.dataset.w : '100';
        el.dataset.align = ['left', 'center', 'right'].includes(n.dataset.align) ? n.dataset.align : 'center';
      }
      if (t === 'OL') { const v = parseInt(n.getAttribute('start'), 10); if (v > 1 && v < 1000) el.setAttribute('start', v); }
      if (t === 'ASIDE') el.className = 'note';
      if (t === 'DIV' && n.classList?.contains('figrow')) el.className = 'figrow';
      if (t === 'TD' || t === 'TH') for (const a of ['colspan', 'rowspan']) { const v = +n.getAttribute(a); if (v > 1 && v < 50) el.setAttribute(a, v); }
      if (/^(0\.85|1\.2|1\.4|1\.7)r?em$/.test(n.style?.fontSize || '')) el.style.fontSize = n.style.fontSize;
      const fw = n.style?.fontWeight || ''; if (/^(normal|[1-4]00)$/.test(fw)) el.style.fontWeight = 'normal'; else if (/^(bold|bolder|[6-9]00)$/.test(fw)) el.style.fontWeight = 'bold'; // 取消粗體／粗體也要存住
      const c = n.style.color || n.getAttribute('color'), bg = n.style.backgroundColor;
      if (c && COLOR.test(c) && c.replace(/\s/g, '') !== 'rgb(32,48,60)') el.style.color = c;
      if (bg && COLOR.test(bg) && !/^(transparent|white|rgba\(0, 0, 0, 0\)|rgb\(255, 255, 255\))$/.test(bg)) el.style.backgroundColor = bg;
      walk(n, el); if (t === 'SPAN' && !el.getAttribute('style')) to.append(...el.childNodes); else to.append(el);
    }
  };
  const out = document.createElement('div'); walk(src, out);
  return out.innerHTML;
}
function textOf(html) {
  if (!html) return '';
  const b = new DOMParser().parseFromString(html.replace(/<(br|\/p|\/h2|\/h3|\/li|\/tr|\/div|\/aside|\/figcaption)[^>]*>/gi, '\n$&').replace(/<\/t[dh]>/gi, '　$&'), 'text/html').body;
  return b.textContent.replace(/\n{2,}/g, '\n').trim();
}
const isBlankHTML = h => !h || (!/<(img|table)/i.test(h) && !textOf(h));

/* AI 回傳或貼上的 Markdown 轉成筆記格式 */
function mdToHTML(md) {
  const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const out = []; let list = '', tbl = [];
  const endL = () => { if (list) { out.push(`</${list}>`); list = ''; } };
  const endT = () => {
    if (!tbl.length) return;
    const rows = tbl.filter(r => !/^\|?[\s:|-]+\|?$/.test(r)).map(r => r.replace(/^\||\|$/g, '').split('|').map(c => inl(c.trim())));
    out.push('<table><tbody>' + rows.map((r, i) => '<tr>' + r.map(c => i ? `<td>${c}</td>` : `<th>${c}</th>`).join('') + '</tr>').join('') + '</tbody></table>'); tbl = [];
  };
  for (const raw of String(md).split(/\r?\n/)) {
    const l = raw.trim(); let m;
    if (/^\|.*\|$/.test(l)) { endL(); tbl.push(l); continue; } endT();
    if (!l) { endL(); continue; }
    if ((m = l.match(/^(#{1,6})\s+(.*)/))) { endL(); const t = m[1].length <= 2 ? 'h2' : 'h3'; out.push(`<${t}>${inl(m[2])}</${t}>`); }
    else if ((m = l.match(/^[-*•]\s+(.*)/))) { if (list !== 'ul') { endL(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inl(m[1])}</li>`); }
    else if ((m = l.match(/^\d+[.)、]\s*(.*)/))) { if (list !== 'ol') { endL(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inl(m[1])}</li>`); }
    else { endL(); out.push(`<p>${inl(l)}</p>`); }
  }
  endL(); endT(); return sanitize(out.join(''));
}

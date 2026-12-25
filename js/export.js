/* 閱讀畫面、PDF 與單筆 JSON 匯出。閱讀與列印共用同一份版面 */
'use strict';
function docHTML(r, exp = false) {
  const m = MODULES[r.type], out = [`<h1>${esc(titleOf(r))}</h1>`];
  if (r.tags.length) out.push(`<p class="tags">${r.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</p>`);
  const files = (k) => r.files[k]?.length ? groupHTML(r.files[k], { key: 'files.' + k, cols: r.cols[k] || 3, edit: false }) : '';
  for (const s of m.sections) {
    const meta = [], body = [];
    for (const f of s.fields) {
      const v = r.f[f.k];
      if (f.type === 'rich') { if (!isBlankHTML(v)) body.push((s.fields.length > 1 ? `<h3>${esc(f.label)}</h3>` : '') + `<div class="reader">${sanitize(v)}</div>`); }
      else if (f.type === 'files') { const h = files(f.k); if (h) body.push((s.fields.length > 1 ? `<h3>${esc(f.label)}</h3>` : '') + (exp && r.type === 'ticket' && s.id === 'info' ? `<div class="bigpics">${h}</div>` : h)); }
      else if (f.type === 'todos') { if (r.todos.length) body.push(`<ul class="todo-r">${r.todos.map(t => `<li>${t.done ? '☑' : '☐'} ${esc(t.t)}</li>`).join('')}</ul>`); }
      else if (f.type === 'trades') (r.trades || []).forEach((t, i) => { const h = tradeRead(t, i, r.cols[t.id]); if (h) body.push(h); });
      else if (f.type === 'chapters') r.chapters.forEach((c, i) => { const p = CH_FIELDS.filter(x => !isBlankHTML(c.f[x.k])); if (c.title || p.length) body.push(`<h3>第 ${i + 1} 章　${esc(c.title)}</h3>` + p.map(x => `<h4>${esc(x.label)}</h4><div class="reader">${sanitize(c.f[x.k])}</div>`).join('')); });
      else if (f.type === 'tracks') { if (r.tracks.length) body.push(`<ol class="timeline">${sortTracks(r).reverse().map(t => trackItem(t, false)).join('')}</ol>`); }
      else if (f.type === 'transcript') { if (v) body.push(`<div class="script">${nl2br(v)}</div>`); }
      else if (f.type === 'log') { if (r.log.length && !exp) body.push(logHTML(r)); }
      else if (f.type === 'calc') { const t = calcText(r.f, f.k); if (t) meta.push(`<tr><th>${esc(f.label)}</th><td><b>${t.replace(/\n/g, '<br>')}</b></td></tr>`); }
      else if (v) meta.push(`<tr><th>${esc(f.label)}</th><td>${f.type === 'date' ? showDate(v) : f.type === 'url' && webURL(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">${esc(v)}</a>` : nl2br(v)}</td></tr>`);
    }
    if (s.id === 'd' && r.rounds.length) body.push(`<h3>先前各輪改善</h3>` + r.rounds.map(roundHTML).join(''));
    if (meta.length || body.length) out.push(`<h2${(r.type === 'class' && s.id === 'content') || (exp && r.type === 'ticket' && s.id === 'price') ? ' class="pgbreak"' : ''}>${esc(s.title === '逐字稿與 AI 整理' ? '逐字稿' : s.title)}</h2>`, meta.length ? `<table class="meta"><tbody>${meta.join('')}</tbody></table>` : '', ...body);
  }
  return `<article class="reader-doc">${out.join('')}</article>`;
}
/* 單筆 PDF 和清單勾選匯出用同一套做法，顏色、螢光標記、檔名才會一樣 */
async function exportPDF(r) {
  toast('PDF 製作中…');
  try { download(await buildPdf([await recBlocks(r)]), expName([r]) + '.pdf'); toast('已匯出這筆紀錄（PDF）'); }
  catch (e) { console.error('docexp', e); toast('匯出失敗，請再試一次', 'bad'); }
}
async function exportOne(r) { download(await buildBackup([r]), expName([r]) + '.json'); toast('已匯出這筆紀錄'); }

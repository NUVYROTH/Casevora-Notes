/* 清單打勾，匯出 Word（.docx）或 PDF。兩種檔案都在瀏覽器裡做好，不經過任何伺服器 */
'use strict';
const PICK = new Set();
/* 年份選項：紀錄裡出現過的年份，加上今年和明年 */
function yearList(recs = live()) { const y = new Date().getFullYear(); return [...new Set([y + 1, y, ...recs.map(r => +dateOf(r).slice(0, 4)).filter(Boolean)])].sort((a, b) => b - a).map(String); }
const pickBar = (m = '') => { const ys = yearList(m ? live(m) : live()), cy = String(new Date().getFullYear());
  return `<div class="pickbar" role="group" aria-label="勾選匯出" data-pm="${m}"><div class="pkrow"><button type="button" class="btn sm" data-act="pickAll">全部選</button><button type="button" class="btn sm" data-act="pickNone">全不選</button><span class="pkym"><select data-pky aria-label="勾選年份">${ys.map(y => `<option value="${y}" ${y === cy ? 'selected' : ''}>${y} 年</option>`).join('')}</select><select data-pkm aria-label="勾選月份"><option value="">全年（全部月份）</option>${Array.from({ length: 12 }, (_, i) => `<option value="${String(i + 1).padStart(2, '0')}">${i + 1} 月</option>`).join('')}</select><button type="button" class="btn sm" data-act="pickYM">勾選這段</button></span><span class="pkn" aria-live="polite">${pickText()}</span></div><div class="pkbtns"><button type="button" class="btn" data-act="pickExp" data-fmt="docx" ${PICK.size ? '' : 'disabled'}>📄 匯出 Word</button><button type="button" class="btn" data-act="pickExp" data-fmt="pdf" ${PICK.size ? '' : 'disabled'}>📕 匯出 PDF</button><button type="button" class="link" data-act="pickExp" data-fmt="more" ${PICK.size ? '' : 'disabled'}>Excel／備份檔</button></div></div>`; };
function pickText() { for (const id of PICK) { const r = REC.get(id); if (!r || r.deletedAt) PICK.delete(id); } return PICK.size ? `已勾選 <b>${PICK.size}</b> 筆` : '還沒勾選'; }
const pickBox = r => `<label class="pk" title="勾選後可以匯出"><input type="checkbox" data-pick="${r.id}" ${PICK.has(r.id) ? 'checked' : ''} aria-label="勾選 ${esc(titleOf(r))}"></label>`;
function pickRefresh() {
  $$('[data-pick]').forEach(b => { b.checked = PICK.has(b.dataset.pick); b.closest('.row')?.classList.toggle('picked', b.checked); });
  const bar = $('.pickbar'); if (!bar) return;
  bar.querySelector('.pkn').innerHTML = pickText(); $$('[data-act="pickExp"]', bar).forEach(b => b.disabled = !PICK.size);
}
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset?.pick) { t.checked ? PICK.add(t.dataset.pick) : PICK.delete(t.dataset.pick); t.closest('.row')?.classList.toggle('picked', t.checked); return pickRefresh(); }
});
const pickedRecs = () => [...PICK].map(id => REC.get(id)).filter(r => r && !r.deletedAt).sort((a, b) => dateOf(a).localeCompare(dateOf(b)) || a.createdAt - b.createdAt);
Object.assign(ACT, {
  pickAll() { $$('[data-pick]').forEach(b => PICK.add(b.dataset.pick)); pickRefresh(); toast(`已勾選畫面上的 ${$$('[data-pick]').length} 筆`); },
  pickNone() { PICK.clear(); pickRefresh(); },
  pickYM(b) {
    const bar = b.closest('.pickbar'), y = bar.querySelector('[data-pky]').value, mo = bar.querySelector('[data-pkm]').value, m = bar.dataset.pm;
    const L = (m ? live(m) : live()).filter(r => { const d = dateOf(r); return d.slice(0, 4) === y && (!mo || d.slice(5, 7) === mo); });
    PICK.clear(); L.forEach(r => PICK.add(r.id)); pickRefresh();
    toast(L.length ? `已勾選 ${y} 年${mo ? +mo + ' 月' : '全部月份'}的 ${L.length} 筆，可以按「匯出 Word」或「匯出 PDF」` : `${y} 年${mo ? +mo + ' 月' : ''}沒有紀錄`, L.length ? '' : 'bad');
  },
  async pickExp(b) {
    const L = pickedRecs(); if (!L.length) return toast('先勾選要匯出的紀錄', 'bad');
    const name = expName(L);
    let fmt = b.dataset.fmt;
    if (fmt === 'more') {
      const res = await dialog({ title: `匯出勾選的 ${L.length} 筆`, body: `<div class="expdlg"><label class="opt"><input type="radio" name="f2" value="xlsx" checked> Excel 表格（.xlsx）</label><label class="opt"><input type="radio" name="f2" value="json"> 備份檔（.json，含圖片，可以在別台裝置匯入）</label><label class="opt"><input type="checkbox" name="txt"> Excel 包含筆記內文</label></div>`, buttons: [['go', '下載', 'pri']] });
      if (res.v !== 'go') return; fmt = res.el.querySelector('[name="f2"]:checked').value;
      try {
        if (fmt === 'json') { download(await buildBackup(L), name + '.json'); return toast(`已匯出 ${L.length} 筆（備份檔）`); }
        download(buildXlsx(L, { grp: 'm', txt: res.el.querySelector('[name="txt"]').checked, types: Object.keys(MODULES) }, '勾選'), name + '.xlsx'); return toast(`已匯出 ${L.length} 筆（Excel）`);
      } catch (e) { console.error('export', e); return toast('匯出失敗，請再試一次', 'bad'); }
    }
    b.disabled = true; const old = b.textContent; b.textContent = '製作中…';
    try {
      const blocks = []; for (const r of L) blocks.push(await recBlocks(r));
      if (fmt === 'docx') { download(await buildDocx(blocks), name + '.docx'); toast(`已匯出 ${L.length} 筆（Word）`); }
      else { download(await buildPdf(blocks), name + '.pdf'); toast(`已匯出 ${L.length} 筆（PDF）`); }
    } catch (e) { console.error('docexp', e); toast('匯出失敗，請再試一次', 'bad'); }
    finally { b.textContent = old; b.disabled = false; }
  }
});

/* 把一筆紀錄拆成段落：標題、內文、清單、欄位、圖片 */
/* 顏色轉成 #RRGGBB（Word 要用）；白色或透明當作沒有 */
function hexOf(c) {
  if (!c) return ''; let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
  if (m) { let h = m[1]; if (h.length === 3) h = h.replace(/./g, x => x + x); h = h.toUpperCase(); return h === 'FFFFFF' ? '' : h; }
  m = /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[ ,/]+([\d.]+))?/i.exec(c); if (!m || (m[4] !== undefined && +m[4] === 0)) return '';
  const h = [m[1], m[2], m[3]].map(v => (+v).toString(16).padStart(2, '0')).join('').toUpperCase(); return h === 'FFFFFF' ? '' : h;
}
/* 文字裡的網址變成可以點的連結（PDF、Word 都用） */
const URL_RE = /https?:\/\/[^\s<>"'，。、）」』]+/gi;
function linkRuns(rs) {
  const out = [];
  for (const r of rs) {
    if (r.h) { out.push(r); continue; }
    let i = 0; for (const m of r.t.matchAll(URL_RE)) { const u = m[0].replace(/[.,;:!?)]+$/, ''); if (m.index > i) out.push({ ...r, t: r.t.slice(i, m.index) }); out.push({ ...r, t: u, h: u }); i = m.index + u.length; }
    if (i < r.t.length) out.push(i ? { ...r, t: r.t.slice(i) } : r);
  }
  return out;
}
async function recBlocks(r) {
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-9999px;top:0;width:800px'; box.innerHTML = docHTML(r); document.body.append(box);
  $$('details', box).forEach(d => d.open = true); await hydrate(box);
  await Promise.all($$('img', box).map(i => i.decode ? i.decode().catch(() => {}) : null));
  const out = [], M = MODULES[r.type];
  const runs = (el, b0 = false) => { const rs = []; const walk = (n, st) => { for (const c of n.childNodes) { if (c.nodeType === 3) { const t = c.nodeValue.replace(/[ \t\r\n]+/g, ' '); if (t) rs.push({ ...st, t }); } else if (c.nodeType === 1) { if (c.tagName === 'BR') rs.push({ ...st, t: '\n' }); else if (!/^(IMG|FIGURE|UL|OL|TABLE|BUTTON|INPUT|SELECT)$/.test(c.tagName)) {
    const s2 = { ...st }, cs = c.style || {}, fw = cs.fontWeight || '';
    if (/^(B|STRONG|TH)$/.test(c.tagName) || /bold|[6-9]00/.test(fw)) s2.b = true; if (/^(normal|[1-4]00)$/.test(fw)) s2.b = false;
    if (cs.color) s2.c = cs.color; if (cs.backgroundColor) s2.bg = cs.backgroundColor;
    const fz = /^([\d.]+)r?em$/.exec(cs.fontSize || ''); if (fz) s2.z = +fz[1];
    if (c.tagName === 'A' && /^https?:\/\//i.test(c.getAttribute('href') || '')) s2.h = c.getAttribute('href');
    walk(c, s2); } } } }; walk(el, { b: b0 }); return linkRuns(rs); };
  const txt = rs => rs.map(x => x.t).join('').trim();
  const push = (t, el, extra = {}) => { const rs = runs(el, /^h/.test(t)); if (txt(rs)) out.push({ t, runs: rs, rich: !!el.closest?.('.reader'), al: el.style?.textAlign === 'center' ? 'center' : '', ...extra }); };
  const img = (im, w, cap, al) => { if (im && im.naturalWidth) out.push({ t: 'img', im, w: w || 100, cap: (cap || '').trim(), al: al || 'center' }); };
  const walk = (el, lvl = 0) => {
    for (const c of el.children) {
      const tg = c.tagName;
      if (/^H[1-6]$/.test(tg)) push(tg === 'H1' ? 'h1' : tg === 'H2' ? 'h2' : 'h3', c);
      else if (tg === 'P' || tg === 'BLOCKQUOTE' || tg === 'PRE') { push('p', c); $$('img', c).forEach(i => img(i)); }
      else if (tg === 'UL' || tg === 'OL') {
        let n = tg === 'OL' ? (c.start || 1) : 0;
        for (const li of c.children) { if (li.tagName !== 'LI') continue; push('li', li, { lvl, mark: tg === 'OL' ? (n++) + '.' : '•' }); for (const sub of li.children) { if (/^(UL|OL)$/.test(sub.tagName)) walk({ children: [sub] }, lvl + 1); else if (sub.tagName === 'FIGURE') walk({ children: [sub] }, lvl); else if (/^(P|DIV)$/.test(sub.tagName) && sub !== li.firstElementChild) walk(sub, lvl); } }
      }
      else if (tg === 'TABLE') {
        for (const tr of $$('tr', c)) { const cells = [...tr.children]; if (c.classList.contains('meta') && cells.length === 2) { const k = cells[0].textContent.trim(), v = cells[1].innerText ?? cells[1].textContent; if (v.trim()) out.push({ t: 'kv', k, v: v.trim() }); } else { const v = cells.map(x => x.textContent.trim()).filter(Boolean).join('　｜　'); if (v) out.push({ t: 'p', runs: [{ t: v, b: cells[0]?.tagName === 'TH' }] }); } }
      }
      else if (tg === 'FIGURE') img($('img', c), c.classList.contains('gpic') ? 60 : +c.dataset.w || 100, $('figcaption', c)?.textContent || $('img', c)?.alt?.replace(/^筆記圖片$/, '') || '', c.dataset.align);
      else if (tg === 'IMG') img(c);
      else if (/^(BUTTON|INPUT|SELECT|SCRIPT|STYLE)$/.test(tg)) continue;
      else if (c.children.length) walk(c, lvl);
      else push('p', c);
    }
  };
  walk(box.firstElementChild || box);
  const sub = [showDate(r.f[M.dateKey]), M.name, r.f.cat, ...M.metaKeys.map(k => r.f[k])].filter(Boolean).join('　');
  if (out[0]?.t === 'h1') out[0].sub = sub; else out.unshift({ t: 'h1', runs: [{ t: titleOf(r), b: true }], sub });
  box.remove(); return { r, blocks: out };
}

/* 圖片轉成檔案內容：大張的用 JPEG，小張保留 PNG 比較清楚 */
async function imgBytes(im) {
  let w = im.naturalWidth, h = im.naturalHeight; const k = Math.min(1, 2400 / w); w = Math.round(w * k); h = Math.round(h * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
  const png = w * h < 2.5e6, b = await new Promise(ok => c.toBlob(ok, png ? 'image/png' : 'image/jpeg', .92));
  return { data: new Uint8Array(await b.arrayBuffer()), ext: png ? 'png' : 'jpeg', w, h };
}

/* ---------- Word ---------- */
const xmlE = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
async function buildDocx(recs) {
  const FONT = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft JhengHei" w:cs="Calibri"/>';
  const run = (t, { b, sz = 22, color, u, bg } = {}) => t.split('\n').map((s, i) => `<w:r><w:rPr>${FONT}${b ? '<w:b/>' : ''}${color ? `<w:color w:val="${color}"/>` : ''}${u ? '<w:u w:val="single"/>' : ''}${bg ? `<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>` : ''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${xmlE(s)}</w:t></w:r>`).join('');
  const para = (inner, ppr = '') => `<w:p><w:pPr>${ppr}<w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr>${inner}</w:p>`;
  const media = [], body = [], links = []; let pid = 1; const MAXW = 6100000;
  const ro = (x, o) => ({ ...o, b: x.b ?? o.b, color: hexOf(x.c) || o.color, bg: hexOf(x.bg), sz: Math.round((o.sz || 22) * (x.z || 1)) });
  const rr = (rs, o = {}) => rs.map(x => x.h ? `<w:hyperlink r:id="rIdL${links.push(x.h)}" w:history="1">${run(x.t, { ...ro(x, o), color: '0563C1', u: 1 })}</w:hyperlink>` : run(x.t, ro(x, o))).join('');
  const jc = k => k.al === 'center' ? '<w:jc w:val="center"/>' : '';
  for (const [i, { blocks }] of recs.entries()) {
    if (i) body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    for (const k of blocks) {
      if (k.t === 'h1') { body.push(para(k.runs.map(x => run(x.t, { b: true, sz: 36 })).join(''), '<w:keepNext/>')); if (k.sub) body.push(para(run(k.sub, { sz: 20, color: '666666' }))); }
      else if (k.t === 'h2' && k.rich) body.push(para(rr(k.runs, { sz: 30 }), '<w:keepNext/>' + jc(k)));
      else if (k.t === 'h2') body.push(para(run(k.runs.map(x => x.t).join('').trim(), { b: true, sz: 28, color: 'B4463C' }), '<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="E8B4AE"/></w:pBdr>'));
      else if (k.t === 'h3') body.push(para(rr(k.runs, { sz: 25 }), '<w:keepNext/>' + jc(k)));
      else if (k.t === 'p') body.push(para(rr(k.runs), jc(k)));
      else if (k.t === 'li') body.push(para(run(k.mark + ' ', {}) + rr(k.runs), `<w:ind w:left="${360 + k.lvl * 360}" w:hanging="300"/>`));
      else if (k.t === 'kv') body.push(para(run(k.k + '：', { b: true, color: '555555' }) + rr(linkRuns([{ t: k.v }]))));
      else if (k.t === 'img') {
        const m = await imgBytes(k.im), n = media.length + 1; media.push([`word/media/image${n}.${m.ext}`, m.data, m.ext]);
        const cx = Math.round(MAXW * Math.min(100, k.w) / 100), cy = Math.round(cx * m.h / m.w), id = pid++;
        body.push(`<w:p><w:pPr><w:jc w:val="${k.al === 'left' ? 'left' : k.al === 'right' ? 'right' : 'center'}"/><w:spacing w:after="60"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="圖片 ${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="image${n}.${m.ext}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`);
        if (k.cap) body.push(para(run(k.cap, { sz: 18, color: '777777' }), '<w:jc w:val="center"/>'));
      }
    }
  }
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${media.map((m, i) => `<Relationship Id="rIdImg${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m[0].split('/').pop()}"/>`).join('')}${links.map((u, i) => `<Relationship Id="rIdL${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${xmlE(u)}" TargetMode="External"/>`).join('')}</Relationships>`;
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Casevora-Notes 匯出</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</dcterms:created></cp:coreProperties>`],
    ['word/document.xml', doc], ['word/_rels/document.xml.rels', rels], ...media.map(m => [m[0], m[1]])
  ];
  return zipStore(files, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

/* ---------- PDF：每頁先畫在畫布上，再存成 PDF ---------- */
async function buildPdf(recs) {
  const S = 2, PW = 595 * S, PH = 842 * S, MX = 48 * S, MT = 52 * S, MB = 60 * S, CW = PW - MX * 2;
  const FAM = getComputedStyle(document.body).fontFamily || 'sans-serif', ink = '#1f2a24';
  const pages = [], plinks = [], pimgs = []; let cv, x, y, title = '', LK = [], IM = [];
  /* 換頁時在新的一頁最上面寫「接上頁」：目前的段落（例如 BTC ｜ 做多 ｜ 2.天圖…） */
  const C = { h2: '', h3: '', item: '' }; let CUR = null;
  const crumbs = mode => {
    if (mode === 'none' || !CUR) return '';
    const t = CUR.t, parts = [];
    if (t !== 'h2') parts.push(C.h2);
    if (!/^h[23]$/.test(t) && t !== 'kv') parts.push(C.h3);
    if (mode === 'cont' && C.item) parts.push(C.item + '（接上頁）');
    return parts.filter(Boolean).join('　｜　');
  };
  const newPage = (mode = 'fresh') => {
    if (cv) { pages.push(cv); plinks.push(LK); pimgs.push(IM); } LK = []; IM = []; cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH); x.textBaseline = 'top'; y = MT;
    let h = crumbs(mode); if (!h) return;
    x.font = `700 ${10 * S}px ${FAM}`; while (h.length > 4 && x.measureText(h).width > CW) h = h.slice(0, -2) + '…';
    x.fillStyle = '#9a6b2f'; x.fillText(h, MX, 22 * S); x.fillStyle = '#ecd9b8'; x.fillRect(MX, 38 * S, CW, 1 * S);
  };
  const short = s => { s = s.replace(/\s+/g, ' ').trim(); return s.length > 34 ? s.slice(0, 33) + '…' : s; };
  const font = (sz, b) => { x.font = `${b ? 700 : 400} ${sz * S}px ${FAM}`; };
  const toks = s => s.match(/\n|[A-Za-z0-9.,:;!?%#@&+\-_/()[\]'"$=<>]+[ \u00a0]*|[ \u00a0\t]+|./gsu) || [];
  /* 把一段文字切成行，每行是 [{t,b,c,bg,z,h}] */
  const lines = (rs, sz, w) => {
    const L = []; let cur = [], cw = 0;
    for (const r of rs) for (const tk of toks(r.t)) {
      if (tk === '\n') { L.push(cur); cur = []; cw = 0; continue; }
      const fs = sz * (r.z || 1); font(fs, r.b); let tw = x.measureText(tk).width;
      if (cw + tw > w && cur.length) { L.push(cur); cur = []; cw = 0; if (!tk.trim()) continue; }
      if (tw > w) { for (const ch of tk) { const c2 = x.measureText(ch).width; if (cw + c2 > w && cur.length) { L.push(cur); cur = []; cw = 0; } cur.push({ ...r, t: ch, w: c2 }); cw += c2; } continue; }
      cur.push({ ...r, t: tk, w: tw }); cw += tw;
    }
    if (cur.length) L.push(cur); return L;
  };
  const text = (rs, { sz = 11, lh = 1.65, indent = 0, color = ink, gap = 6, mark = '', keep = 0, al = '' } = {}) => {
    const L = lines(rs, sz, CW - indent * S);
    const hOf = line => sz * lh * S * Math.max(1, ...line.map(p => p.z || 1));
    if (keep && L.length && y + hOf(L[0]) + keep > PH - MB) newPage();
    for (const [i, line] of L.entries()) {
      const h = hOf(line);
      if (y + h > PH - MB) newPage(i ? 'cont' : 'fresh');
      const lw = line.reduce((a, p) => a + p.w, 0);
      let cx = MX + indent * S + (al === 'center' ? Math.max(0, (CW - indent * S - lw) / 2) : 0);
      if (i === 0 && mark) { font(sz, false); x.fillStyle = color; x.fillText(mark, cx - x.measureText(mark).width - 5 * S, y + (h - sz * S) / 2); }
      for (const p of line) {
        const fs = sz * (p.z || 1) * S, ty = y + (h - fs) / 2; font(sz * (p.z || 1), p.b);
        if (p.bg && hexOf(p.bg)) { x.fillStyle = '#' + hexOf(p.bg); x.fillRect(cx, ty - fs * .12, p.w + .5, fs * 1.24); }
        x.fillStyle = p.h ? '#1a5fb4' : (p.c && hexOf(p.c) ? '#' + hexOf(p.c) : color); x.fillText(p.t, cx, ty);
        if (p.h) { x.fillRect(cx, ty + fs * 1.02, p.w, Math.max(1, S * .7)); LK.push({ x: cx, y, w: p.w, h, u: p.h }); }
        cx += p.w;
      }
      y += h;
    }
    y += gap * S;
  };
  for (const { blocks } of recs) {
    CUR = null; newPage('none'); title = blocks[0]?.runs?.map(r => r.t).join('') || ''; C.h2 = C.h3 = C.item = '';
    for (const k of blocks) {
      CUR = k; const kt = (k.runs || []).map(r => r.t).join('');
      if (k.t === 'h1') C.h2 = C.h3 = C.item = '';
      else if (k.t === 'h2') { C.h2 = short(kt); C.h3 = C.item = ''; }
      else if (k.t === 'h3') { C.h3 = short(kt); C.item = ''; }
      else if (k.t === 'li') C.item = short((k.mark === '•' ? '' : k.mark + ' ') + kt);
      else if (k.t === 'p') C.item = short(kt);
      if (k.t === 'h1') { text(k.runs.map(r => ({ t: r.t, b: true })), { sz: 18, lh: 1.4, gap: 2 }); if (k.sub) text([{ t: k.sub }], { sz: 9.5, color: '#666', gap: 10 }); }
      else if (k.t === 'h2' && k.rich) { if (y + 110 * S > PH - MB) newPage('fresh'); y += 4 * S; text(k.runs, { sz: 14, lh: 1.5, gap: 4, al: k.al }); }
      else if (k.t === 'h2') { if (y + 110 * S > PH - MB) newPage('fresh'); y += 6 * S; text([{ t: kt.trim(), b: true }], { sz: 13.5, lh: 1.4, color: '#b4463c', gap: 2 }); x.fillStyle = '#e8b4ae'; x.fillRect(MX, y, CW, 1.2 * S); y += 8 * S; }
      else if (k.t === 'h3') text(k.runs, { sz: 12, lh: 1.5, gap: 3, keep: 40 * S, al: k.al });
      else if (k.t === 'p') text(k.runs, { al: k.al });
      else if (k.t === 'li') text(k.runs, { indent: 18 + k.lvl * 16, mark: k.mark, gap: 3 });
      else if (k.t === 'kv') text([{ t: k.k + '：', b: true }, ...linkRuns([{ t: k.v }])], { gap: 3, color: ink });
      else if (k.t === 'img') {
        const iw = k.im.naturalWidth, ih = k.im.naturalHeight; let w = CW * Math.min(100, k.w) / 100, h = w * ih / iw;
        const maxH = PH - MT - MB - 20 * S; if (h > maxH) { h = maxH; w = h * iw / ih; }
        if (y + h > PH - MB) newPage('cont');
        const ix = k.al === 'left' ? MX : k.al === 'right' ? MX + CW - w : MX + (CW - w) / 2;
        IM.push({ im: k.im, x: ix, y, w, h }); y += h + 4 * S; // 圖片用原圖另外放進 PDF，比較清楚
        if (k.cap) text([{ t: k.cap }], { sz: 9, color: '#777', gap: 6, al: k.al === 'center' ? 'center' : '' }); else y += 6 * S;
      }
    }
  }
  if (cv) { pages.push(cv); plinks.push(LK); pimgs.push(IM); }
  /* 頁尾：頁碼 */
  pages.forEach((p, i) => { const c = p.getContext('2d'); c.font = `400 ${8.5 * S}px ${FAM}`; c.fillStyle = '#999'; c.textBaseline = 'alphabetic'; const s = `Casevora-Notes　${i + 1} / ${pages.length}`; c.fillText(s, (PW - c.measureText(s).width) / 2, PH - 26 * S); });
  const jpgs = await Promise.all(pages.map(p => new Promise(ok => p.toBlob(ok, 'image/jpeg', .92)).then(b => b.arrayBuffer()).then(a => new Uint8Array(a))));
  const cache = new Map();
  const ims = [];
  for (const L of pimgs) {
    const row = [];
    for (const a of L) {
      if (!cache.has(a.im)) {
        let w = a.im.naturalWidth, h = a.im.naturalHeight; const k = Math.min(1, 2400 / Math.max(w, h)); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(a.im, 0, 0, w, h);
        const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .92)); cache.set(a.im, { data: new Uint8Array(await b.arrayBuffer()), pw: w, ph: h });
      }
      row.push({ ...cache.get(a.im), x: a.x / S, y: 842 - (a.y + a.h) / S, w: a.w / S, h: a.h / S });
    }
    ims.push(row);
  }
  return pdfFromJpegs(jpgs, PW, PH, plinks.map(L => L.map(a => ({ x: a.x / S, y: 842 - (a.y + a.h) / S, w: a.w / S, h: a.h / S, u: a.u }))), ims);
}
function pdfFromJpegs(jpgs, w, h, links = [], imgs = []) {
  const pu = u => u.replace(/[^\x21-\x7e]/g, c => encodeURIComponent(c)).replace(/[()\\]/g, '\\$&');
  const annots = L => L && L.length ? ' /Annots [' + L.map(a => `<< /Type /Annot /Subtype /Link /Rect [${a.x.toFixed(1)} ${a.y.toFixed(1)} ${(a.x + a.w).toFixed(1)} ${(a.y + a.h).toFixed(1)}] /Border [0 0 0] /A << /S /URI /URI (${pu(a.u)}) >> >>`).join(' ') + ']' : '';
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const add = d => { const u = typeof d === 'string' ? enc.encode(d) : d; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add('\nendobj\n'); };
  const image = (n, data, iw, ih) => obj(n, () => { add(`<< /Type /XObject /Subtype /Image /Width ${iw} /Height ${ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${data.length} >>\nstream\n`); add(data); add('\nendstream'); });
  let next = 3; const plan = jpgs.map((_, i) => ({ page: next++, cont: next++, bg: next++, ex: (imgs[i] || []).map(() => next++) }));
  const total = next, N = jpgs.length;
  add('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => add(`<< /Type /Pages /Kids [${plan.map(P => `${P.page} 0 R`).join(' ')}] /Count ${N} >>`));
  plan.forEach((P, i) => {
    const ex = imgs[i] || [];
    const cs = 'q 595 0 0 842 0 0 cm /Im0 Do Q' + ex.map((e, k) => ` q ${e.w.toFixed(2)} 0 0 ${e.h.toFixed(2)} ${e.x.toFixed(2)} ${e.y.toFixed(2)} cm /Im${k + 1} Do Q`).join('');
    const xo = `/Im0 ${P.bg} 0 R` + P.ex.map((n, k) => ` /Im${k + 1} ${n} 0 R`).join('');
    obj(P.page, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << ${xo} >> >> /Contents ${P.cont} 0 R${annots(links[i])} >>`));
    obj(P.cont, () => add(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    image(P.bg, jpgs[i], w, h);
    ex.forEach((e, k) => image(P.ex[k], e.data, e.pw, e.ph));
  });
  const xref = len;
  add(`xref\n0 ${total}\n0000000000 65535 f \n` + Array.from({ length: total - 1 }, (_, i) => String(offs[i + 1]).padStart(10, '0') + ' 00000 n \n').join(''));
  add(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

/* 匯出檔名：一筆 → Casevora-Notes＋那篇的標題；很多筆 → Casevora-Notes＋第一天-最後一天＋直播／上課／開單 */
const EXP_KIND = { live: '直播', class: '上課', ticket: '開單' };
function expName(L) {
  const clean = s => String(s || '').replace(/[\\/:]/g, '-').replace(/[*?"<>|]/g, '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (L.length === 1) { const r = L[0], t = clean(titleOf(r)); return 'Casevora-Notes' + (t && t !== '未命名' ? t : (dateOf(r) || ymd()).replace(/-/g, '')); }
  const ds = L.map(dateOf).filter(Boolean).sort(), a = (ds[0] || ymd()).replace(/-/g, ''), z = (ds[ds.length - 1] || ymd()).replace(/-/g, '');
  const kinds = new Set(L.map(r => r.type)), kind = kinds.size === 1 ? EXP_KIND[[...kinds][0]] || '' : '';
  return `Casevora-Notes${a === z ? a : a + '-' + z}${kind}`;
}

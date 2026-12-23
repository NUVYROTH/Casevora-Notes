/* 圖片與附件：上傳、壓縮、顯示、放大檢視 */
'use strict';
const IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const isImg = f => IMG_TYPES.includes(f.type);
const URLS = new Map();
async function fileURL(id) {
  if (!URLS.has(id)) URLS.set(id, dbGet('files', id).then(f => f && isImg(f) ? URL.createObjectURL(f.blob) : null));
  return URLS.get(id);
}
function freeURLs() { for (const p of URLS.values()) p.then(u => u && URL.revokeObjectURL(u)).catch(() => {}); URLS.clear(); }
/* 把 <img data-fid> 換成實際圖片 */
async function hydrate(root) {
  await Promise.all($$('img[data-fid]', root).map(async im => {
    if (im.src) return;
    const u = await fileURL(im.dataset.fid).catch(() => null);
    if (u) { im.src = u; im.alt = im.alt || '筆記圖片'; } else { im.alt = '找不到這張圖片的檔案'; im.classList.add('missing'); }
  }));
}
async function shrink(file) {
  let bmp; try { bmp = await createImageBitmap(file); } catch (e) { throw new Error(`「${file.name}」無法讀取，可能已損壞或不是真正的圖片`); }
  const long = Math.max(bmp.width, bmp.height), MAX = 2400;
  if (!CFG.compress || (long <= MAX && file.size < 1.5 * 1048576)) { bmp.close(); return file; }
  const k = Math.min(1, MAX / long), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
  const b = await new Promise(r => c.toBlob(r, type, 0.88));
  return b && b.size < file.size && IMG_TYPES.includes(b.type) ? b : file;
}
/* 存進資料庫，回傳 [{id,name,type,size,caption}] */
async function storeFiles(list, onlyImg = false) {
  const out = [];
  for (const f of [...list]) {
    try {
      if (onlyImg && !isImg(f)) { toast(`「${f.name}」不是 JPG、PNG 或 WEBP 圖片，沒有加入`, 'bad'); continue; }
      const blob = isImg(f) ? await shrink(f) : f;
      const row = { id: uid('f'), name: f.name || '貼上的圖片', type: blob.type || 'application/octet-stream', size: blob.size, createdAt: Date.now(), blob: blob instanceof File ? new Blob([await blob.arrayBuffer()], { type: blob.type }) : blob };
      await dbPut('files', row);
      out.push({ id: row.id, name: row.name, type: row.type, size: row.size, caption: '' });
    } catch (e) { toast(e.name === 'QuotaExceededError' ? '瀏覽器空間不足，檔案沒有存進去。請先備份並清理回收桶。' : e.message, 'bad'); }
  }
  return out;
}
function pickFiles({ accept = '', multiple = true } = {}) {
  return new Promise(ok => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.className = 'hidepick';
    i.onchange = () => { ok([...i.files]); i.remove(); }; i.oncancel = () => { ok([]); i.remove(); };
    document.body.append(i); i.click();
  });
}
const pickImages = m => pickFiles({ accept: IMG_TYPES.join(','), multiple: m });
async function saveFileAs(id) { const f = await dbGet('files', id); if (!f) return toast('找不到這個檔案', 'bad'); download(f.blob, f.name); }

/* 放大檢視：左右切換、鍵盤操作 */
function lightbox(items, at = 0) {
  const d = document.createElement('dialog'); d.className = 'lbx';
  d.innerHTML = `<div class="lbx-img"><img alt=""></div><div class="lbx-bar"><button data-l="-1" aria-label="上一張">‹</button><p></p><button data-l="1" aria-label="下一張">›</button><button data-l="0">關閉</button></div>`;
  const show = async () => {
    const im = $('img', d), it = items[at]; im.src = await fileURL(it.id) || ''; im.alt = it.caption || '放大的圖片';
    $('p', d).textContent = [it.caption, items.length > 1 ? `${at + 1} / ${items.length}` : ''].filter(Boolean).join('　');
    $$('[data-l="1"],[data-l="-1"]', d).forEach(b => b.hidden = items.length < 2);
  };
  const go = n => { at = (at + n + items.length) % items.length; show(); };
  d.onclick = e => { const b = e.target.closest('[data-l]'); if (b) { +b.dataset.l ? go(+b.dataset.l) : d.close(); } else if (e.target.tagName === 'IMG') e.target.classList.toggle('full'); else if (e.target.closest('.lbx-img')) d.close(); };
  d.onkeydown = e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
  d.onclose = () => d.remove(); document.body.append(d); d.showModal(); show();
}

/* 一組圖片／附件的畫面。edit=false 時為閱讀樣式 */
function groupHTML(items, { key, cols = 3, edit = true }) {
  const pics = items.filter(isImg), docs = items.filter(x => !isImg(x));
  return `<div class="fgroup" data-group="${esc(key)}">
  ${pics.length ? `<div class="gal c${cols}">${pics.map(x => `<figure class="gpic" data-id="${x.id}"><button type="button" class="zoom" data-act="zoomGroup" aria-label="放大圖片"><img data-fid="${x.id}" alt="${esc(x.caption)}"></button>
    ${edit ? `<input class="cap" data-cap="${x.id}" value="${esc(x.caption)}" placeholder="圖片說明" aria-label="圖片說明"><div class="gbtn"><button type="button" data-act="gMove" data-n="-1" aria-label="往前移">←</button><button type="button" data-act="gMove" data-n="1" aria-label="往後移">→</button><button type="button" data-act="gSwap">替換</button><button type="button" data-act="gDel">刪除</button></div>` : x.caption ? `<figcaption>${esc(x.caption)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
  ${docs.map(x => `<div class="fdoc" data-id="${x.id}"><button type="button" class="link" data-act="gGet">📎 ${esc(x.name)}</button><span class="muted">${showSize(x.size)}</span>${edit ? `<input class="cap" data-cap="${x.id}" value="${esc(x.caption)}" placeholder="附件說明" aria-label="附件說明"><button type="button" class="link" data-act="gSwap">替換</button><button type="button" class="link" data-act="gDel">刪除</button>` : `<span>${esc(x.caption)}</span>`}</div>`).join('')}
  ${edit ? `<div class="gadd"><button type="button" class="btn" data-act="gAdd">＋ 上傳檔案</button><span class="muted hint">可一次選多張、拖曳到這裡，或點一下這裡再按 Ctrl+V 貼上</span>${pics.length > 1 ? `<label class="colsel">每列 <select data-cols="${esc(key)}">${[1, 2, 3, 4].map(n => `<option ${n === cols ? 'selected' : ''}>${n}</option>`).join('')}</select> 張</label>` : ''}</div>` : ''}</div>`;
}

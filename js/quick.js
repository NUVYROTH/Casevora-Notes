/* 快速開單：一個小視窗只填重點，存好之後還能打開完整的交易單補細節 */
'use strict';
const quickItems = () => {
  const recent = [...live('ticket')].sort((a, b) => b.createdAt - a.createdAt).map(r => (r.f.item || '').trim()).filter(Boolean);
  return [...new Set(['BTC', 'ETH', '黃金', ...recent, ...splitList(CFG.assets)])].slice(0, 10);
};
async function quickTicket() {
  document.body.classList.remove('side');
  const items = quickItems(), shots = [];
  const last = [...live('ticket')].sort((a, b) => b.createdAt - a.createdAt).map(r => (r.f.item || '').trim()).find(Boolean) || items[0];
  const chip = (act, v, on = false) => `<button type="button" class="chip ${on ? 'on' : ''}" data-q="${act}" data-val="${esc(v)}" aria-pressed="${on}">${esc(v)}</button>`;
  const chosen0 = items.includes(last) ? last : items[0];
  /* 進場依據：選好的項目、是不是在刪除模式 */
  const picked = new Set(); let deleting = false;
  const setups = () => CFG.setups.map(s => deleting ? `<button type="button" class="chip del" data-q="setupDel" data-val="${esc(s)}" aria-label="刪除常用 ${esc(s)}">${esc(s)} ×</button>` : chip('setup', s, picked.has(s))).join('')
    + (deleting ? '<button type="button" class="chip add" data-q="setupEdit">完成</button>' : '<button type="button" class="chip add" data-q="setupNew">＋ 新增常用</button>' + (CFG.setups.length ? '<button type="button" class="chip add" data-q="setupEdit">刪除常用</button>' : ''));
  const body = `<div class="qk">
    <div class="qrow"><span class="lab">商品</span><div class="setchips">${items.map(v => chip('item', v, v === last)).join('')}<input class="qother" name="other" placeholder="其他商品" aria-label="其他商品" maxlength="20"></div></div>
    <div class="qrow qdir qkind"><span class="lab">類型</span><div class="seg">${['合約', '現貨'].map((v, i) => `<label><input type="radio" name="kind" value="${v}" ${i ? '' : 'checked'}><span>${v}</span></label>`).join('')}</div></div>
    <div class="qrow qdir qfund"><span class="lab">資金</span><div class="seg">${FUNDS.map((v, i) => `<label><input type="radio" name="fund" value="${v}" ${i ? '' : 'checked'}><span>${v}</span></label>`).join('')}</div></div>
    <div class="qrow qdir"><span class="lab qside">方向</span><div class="seg"><label><input type="radio" name="side" value="做多" checked><span>做多</span></label><label><input type="radio" name="side" value="做空"><span>做空</span></label></div>
      <span class="lab">類別</span><select name="cat" aria-label="交易類別">${CFG.cats.ticket.map(c => `<option ${c === '日內' ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
    <div class="qprice"><label>進場價<input name="entry" inputmode="decimal" autocomplete="off"></label><div class="qpx"><label>止盈價<input name="target" inputmode="decimal" autocomplete="off"></label>${pctHTML('target', '')}</div><div class="qpx"><label>停損價<input name="stop" inputmode="decimal" autocomplete="off"></label>${pctHTML('stop', '')}</div><div class="qlev"><span>槓桿倍數</span>${levHTML('name="lev"', defLev())}</div><label>本金（U）<input name="margin" inputmode="decimal" autocomplete="off" placeholder="選填"></label><div class="qlev"><span>手續費</span>${feeHTML('name="fee"', '', chosen0)}</div></div>
    <p class="qpl muted small" aria-live="polite"></p>
    <p class="qrr muted small" aria-live="polite">填好三個價格會自動算盈虧比</p>
    <div class="qrow"><span class="lab">進場依據</span><div class="setchips qsetups">${setups()}</div></div>
    <div class="qshot" tabindex="0" role="button" aria-label="進場截圖：點一下再按 Ctrl+V 貼上，或點兩下選檔案"><span class="muted">📋 進場截圖：點一下這裡再按 <b>Ctrl+V</b> 貼上（點兩下可以選檔案）</span><div class="qthumbs"></div></div>
    <label class="qnote">一句話想法（選填）<input name="note" maxlength="200" placeholder="例：15m CISD 後回到 FVG 進場"></label>
  </div>`;
  let chosen = items.includes(last) ? last : items[0];
  const res = await dialog({ title: '⚡ 快速開單', wide: true, body, buttons: [['open', '存好並打開完整單'], ['ok', '存好', 'pri']], onOpen(d) {
    const q = n => d.querySelector(`[name="${n}"]`), rr = d.querySelector('.qrr'), box = d.querySelector('.qshot'), th = d.querySelector('.qthumbs');
    const calcRR = () => { const v = rrOf({ entry: q('entry').value, stop: q('stop').value, target: q('target').value, side: d.querySelector('[name="side"]:checked').value, kind: d.querySelector('[name="kind"]:checked').value }, 'plannedRR'); rr.textContent = v === null ? '填好三個價格會自動算盈虧比' : `計畫盈虧比 ${v >= 0 ? '' : '−'}${Math.abs(v).toLocaleString('zh-TW', { maximumFractionDigits: 2 })} R`; rr.classList.toggle('bad', v !== null && v < 0); };
    const curItem = () => q('other').value.trim() || chosen;
    let feePicked = false;
    const autoFee = () => { if (feePicked) return; const i = d.querySelector(`[name="fee"][value="${noFeeItem(curItem()) ? '0' : '0.05'}"]`); if (i) i.checked = true; };
    d.addEventListener('change', e => { if (e.target.name === 'fee') feePicked = true; });
    const calcPL = () => { d.querySelector('.qpl').textContent = calcText({ item: curItem(), fund: d.querySelector('[name="fund"]:checked').value, entry: q('entry').value, stop: q('stop').value, target: q('target').value, lev: q('lev').value, margin: q('margin').value, fee: d.querySelector('[name="fee"]:checked').value, side: d.querySelector('[name="side"]:checked').value, kind: d.querySelector('[name="kind"]:checked').value }, 'plannedPL'); };
    d.addEventListener('input', calcRR); d.addEventListener('change', calcRR); d.addEventListener('input', calcPL); d.addEventListener('change', calcPL);
    const drawSetups = () => { d.querySelector('.qsetups').innerHTML = setups(); };
    d.addEventListener('click', async e => {
      const b = e.target.closest('[data-q]'); if (!b) return;
      if (b.dataset.q === 'setupEdit') { deleting = !deleting; return drawSetups(); }
      if (b.dataset.q === 'setupDel') { const t = b.dataset.val; CFG.setups = CFG.setups.filter(s => s !== t); picked.delete(t); if (!CFG.setups.length) deleting = false; await saveCfg(); drawSetups(); return toast(`已移除常用「${t}」`); }
      if (b.dataset.q === 'setupNew') {
        const { v, data } = await dialog({ title: '新增常用進場依據', body: '<label>名稱<input name="t" maxlength="30" placeholder="例：OTE 回撤" autofocus></label>', buttons: [['ok', '新增並選取', 'pri']] });
        const t = (data.t || '').replace(/[,，、\n]/g, ' ').trim(); if (v !== 'ok' || !t) return;
        if (!CFG.setups.includes(t)) { CFG.setups.push(t); await saveCfg(); }
        picked.add(t); return drawSetups();
      }
      if (b.dataset.q === 'item') { chosen = b.dataset.val; q('other').value = ''; d.querySelectorAll('[data-q="item"]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); autoFee(); calcPL(); }
      else { b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')); picked[b.classList.contains('on') ? 'add' : 'delete'](b.dataset.val); }
    });
    q('other').addEventListener('input', () => { autoFee(); calcPL(); if (q('other').value.trim()) d.querySelectorAll('[data-q="item"]').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); });
    const addShots = list => { for (const f of list) { if (!isImg(f) || shots.length >= 6) continue; shots.push(f); const im = document.createElement('img'); im.src = URL.createObjectURL(f); im.alt = '進場截圖'; th.append(im); } };
    d.addEventListener('paste', e => { const cd = e.clipboardData; let imgs = [...cd.files].filter(isImg); if (!imgs.length) imgs = [...cd.items].filter(i => i.kind === 'file').map(i => i.getAsFile()).filter(f => f && isImg(f)); if (!imgs.length) return; e.preventDefault(); addShots(imgs); toast(`已貼上 ${imgs.length} 張截圖`); });
    box.addEventListener('dblclick', async () => addShots(await pickImages(true)));
    box.addEventListener('keydown', async e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); addShots(await pickImages(true)); } });
    box.addEventListener('dragover', e => e.preventDefault()); box.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); addShots([...(e.dataTransfer?.files || [])]); });
    setTimeout(() => q('entry').focus(), 30);
  } });
  $$('.qthumbs img', res.el).forEach(i => URL.revokeObjectURL(i.src));
  if (res.v !== 'ok' && res.v !== 'open') return;
  const D = res.data, item = (D.other || '').trim() || chosen;
  const chosenSetups = CFG.setups.filter(s => picked.has(s));
  const r = newRecord('ticket');
  Object.assign(r.f, { item, kind: D.kind, fund: D.fund, side: D.kind === '現貨' ? '做多' : D.side, cat: D.cat, entry: (D.entry || '').trim(), stop: (D.stop || '').trim(), target: (D.target || '').trim(), lev: (D.lev || '').trim(), margin: (D.margin || '').trim(), fee: D.fee || '', setup: chosenSetups.join('、'), status: STATUS[1] });
  if ((D.note || '').trim()) r.f.plan = `<p>${esc(D.note.trim())}</p>`;
  if (shots.length) { const got = await storeFiles(shots, true); if (got.length) r.files.files = got; }
  await saveRecord(r); toast(`已存好 ${r.f.no}${item ? ' ' + item : ''}`);
  if (res.v === 'open') location.hash = `#/ticket/${r.id}`; else if (!V) route();
}
Object.assign(ACT, { quickTicket });

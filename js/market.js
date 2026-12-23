/* 行情筆記：範本、常用術語、從筆記擷取價位帶入盈虧比 */
'use strict';
const Y = '#fff200', C = '#7df3f7';
const splitList = s => String(s || '').split(/[,，、\n]+/).map(x => x.trim()).filter(Boolean);
const marketHTML = assets => '<p><span style="color:#c25a00"><b>*提醒：</b></span></p>' + assets.map(a => `<h2><span style="background-color:${Y}">${esc(a)}</span></h2>` + ['複盤', '做多', '做空'].map(x => `<h3><span style="background-color:${C}">${x}</span></h3><ol><li><br></li></ol>`).join('')).join('');
const termsHTML = () => `<div id="terms" hidden><button type="button" class="tclose" data-act="terms" aria-label="收起術語">✕ 收起</button>${splitList(CFG.terms).map(t => `<button type="button" data-ed="term" data-v="${esc(t)}">${esc(t)}</button>`).join('')}<a href="#/settings">編輯術語</a></div>`;
ED.term = v => { document.execCommand('insertText', false, v + (/[→。，]$/.test(v) ? '' : ' ')); keepCaretVisible(); };
/* 游標如果被上方固定的工具列擋住，就把畫面往下捲一點 */
function keepCaretVisible() {
  const s = getSelection(); if (!s.rangeCount) return; const r = s.getRangeAt(0).getBoundingClientRect(), bar = $('.recbar')?.getBoundingClientRect();
  if (!r.height || !bar) return; if (r.top < bar.bottom + 8) scrollBy(0, r.top - bar.bottom - 40); else if (r.bottom > innerHeight - 20) scrollBy(0, r.bottom - innerHeight + 60);
}

/* 讀出「商品 → 做多／做空 → 價位」。週期（15m、1H）與比例（0.62）不算價位 */
function parseLevels(html) {
  const out = [], box = document.createElement('template'); box.innerHTML = sanitize(html); let asset = '', side = null;
  const N = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?', re = new RegExp(`(?<![A-Za-z\\d.,/])(${N})(?:\\s*[-–—~～至到]\\s*(${N}))?(?![\\d%/]|\\s*(?:[mMhHdDwW](?![a-z])|分|小時|時|倍|日|月|週|年))`, 'g');
  const line = t => { for (const m of t.matchAll(re)) { const v = [num(m[1]), m[2] ? num(m[2]) : num(m[1])].sort((a, b) => a - b); out.push({ asset, side, lo: v[0], hi: v[1], text: t.trim() }); } };
  const head = t => { const s = t.replace(/^[\s\-－*]+/, '').trim(), k = s.match(/^(做多|做空|[複復]盤)/); if (k && s.length < 12) { side = k[1] === '做多' ? 'long' : k[1] === '做空' ? 'short' : null; return true; } return false; };
  for (const el of box.content.children) {
    const t = el.textContent;
    if (head(t)) continue;
    if (el.tagName === 'H2') { asset = t.replace(/^[\s\-－]+/, '').split(/[（(]/)[0].trim(); side = null; continue; }
    if (/^(UL|OL)$/.test(el.tagName)) $$('li', el).forEach(li => line(li.textContent)); else if (el.tagName !== 'FIGURE') line(t);
  }
  const top = {}; out.forEach(l => { top[l.asset] = Math.max(top[l.asset] || 0, l.hi); });
  return out.filter(l => l.lo >= top[l.asset] * 0.05); // 比同商品最高價小太多的是比例或編號
}
const noteLevels = () => { collect(); return parseLevels(V.rec.f.points || ''); };
const plain = n => String(+n.toFixed(8));
const midOf = l => plain((l.lo + l.hi) / 2);
const rangeText = l => l.lo === l.hi ? plain(l.lo) : `${plain(l.lo)}–${plain(l.hi)}`;
Object.assign(ACT, {
  terms() { const t = $('#terms'); t.hidden = !t.hidden; $('[data-act=terms]', $('#tools'))?.classList.toggle('on', !t.hidden); },
  async market() {
    const { v, data } = await dialog({ title: '套用行情範本', body: `<label>這場直播有哪些商品（用頓號分開）<input name="a" value="${esc(CFG.assets)}"></label><p class="muted">每個商品會建立「複盤、做多、做空」三段，加在現有內容後面。</p>`, buttons: [['ok', '套用範本', 'pri']] });
    const a = splitList(data.a); if (v !== 'ok' || !a.length) return;
    if (CFG.assets !== a.join('、')) { CFG.assets = a.join('、'); await saveCfg(); }
    const ed = $('.rich[data-path="f.points"]'); if (isBlankHTML(readRich(ed))) ed.innerHTML = '';
    ed.insertAdjacentHTML('beforeend', marketHTML(a)); prepFigs(ed); edChanged(ed); drawAside(); ed.focus({ preventScroll: true }); caretIn($('ol li', ed));
  },
  async levels() {
    const L = noteLevels().filter(l => l.side);
    if (!L.length) return void await dialog({ title: '還沒有可以帶入的價位', body: '<p>請先在「直播重點」的「做多」或「做空」標題下面寫價位，例如「1H FVG 失衡區 67260-67370.3」。</p>', buttons: [['ok', '知道了', 'pri']] });
    let pick = null; const groups = [...new Set(L.map(l => l.asset))];
    await dialog({ title: '選擇進場價位', wide: true, body: `<p class="muted">這些價位來自你的筆記。選好進場後，再自己填停損和止盈。</p>${groups.map(g => `<h3>${esc(g || '未寫商品')}</h3><ul class="lv">${L.map((l, i) => l.asset !== g ? '' : `<li><span class="st ${l.side === 'long' ? 's-done' : 's-todo'}">${l.side === 'long' ? '做多' : '做空'}</span><span class="t">${esc(l.text)}</span><span class="btns">${(l.lo === l.hi ? [['', plain(l.lo)]] : [['上緣', plain(l.hi)], ['中間', midOf(l)], ['下緣', plain(l.lo)]]).map(x => `<button type="button" class="btn" data-lv="${i}" data-p="${x[1]}">${x[0]} ${x[1]}</button>`).join('')}</span></li>`).join('')}</ul>`).join('')}`, buttons: [], onOpen(d, finish) { d.addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (b) { pick = { l: L[+b.dataset.lv], p: b.dataset.p }; finish('ok'); } }); } });
    if (!pick) return;
    const t = newTrade(); Object.assign(t, { asset: pick.l.asset, name: `${pick.l.asset} ${pick.l.text}`.trim().slice(0, 60), side: pick.l.side, entry: pick.p });
    V.rec.trades.push(t); reTrades(); const c = $(`[data-trade="${t.id}"]`); c.scrollIntoView({ block: 'start' }); $('[data-tf=stop]', c).focus({ preventScroll: true });
  }
});
/* 點進價格欄時，列出同商品在筆記裡寫過的價位 */
document.addEventListener('focusin', e => {
  const i = e.target; if (!V || !i.closest('.trade') || !(i.dataset.tg || /^(entry|stop)$/.test(i.dataset.tf || ''))) return;
  const t = tradeOf(i), all = noteLevels(), L = all.filter(l => l.asset === t.asset), seen = new Set(), opt = [];
  for (const l of L.length ? L : all) for (const p of [l.hi, l.lo]) { const s = plain(p); if (!seen.has(s)) { seen.add(s); opt.push(`<option value="${s}">${esc(l.text.slice(0, 30))}</option>`); } }
  let dl = $('#dlLevels'); if (!dl) { dl = document.createElement('datalist'); dl.id = 'dlLevels'; $('#main').append(dl); } dl.innerHTML = opt.join(''); i.setAttribute('list', 'dlLevels');
});

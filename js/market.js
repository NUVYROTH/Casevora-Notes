/* 行情筆記：範本、常用術語、從筆記擷取價位帶入盈虧比 */
'use strict';
const Y = '#fff200', C = '#7df3f7';
const splitList = s => String(s || '').split(/[,，、\n]+/).map(x => x.trim()).filter(Boolean);
const MKT_PARTS = ['複盤', '今日規劃', '做多', '做空'];
const marketHTML = assets => '<p><span style="color:#c25a00"><b>*提醒：</b></span></p>' + assets.map(a => `<h2><span style="background-color:${Y}">${esc(a)}</span></h2>` + MKT_PARTS.map(x => `<h3><span style="background-color:${C}">${x}</span></h3><ol><li><br></li></ol>`).join('')).join('');
/* 常用術語分成幾類。存成一行一類：「分類名：術語、術語」，備份檔照舊是一段文字 */
const TERM_DEF = [['時間週期', '1m、5m、15m、1H、4H、天圖、週線、月線'], ['市場結構', '市場結構、BOS 結構突破、CHoCH 結構轉換、掃蕩、跌破、站上'], ['區塊與缺口', 'FVG 失衡區、IFVG 反向價值缺口、OB 訂單塊、MB 緩解塊、RJB 拒絕塊、BPR 價格平衡區間、PDA、折價區、溢價區'], ['流動性與關鍵價', '流動性、日開、週開、昨日高點、昨日低點'], ['交易時段', '亞洲盤、倫敦高點、倫敦低點、紐約高點、紐約低點'], ['常用字', '觀察、→']];
const termsStr = G => G.map(g => `${g.n}：${g.items.join('、')}`).join('\n');
const TERM_DEF_STR = termsStr(TERM_DEF.map(([n, s]) => ({ n, items: splitList(s) })));
function termGroups(s = CFG.terms) {
  return String(s || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const i = l.indexOf('：'); return i < 0 ? { n: '常用', items: splitList(l) } : { n: l.slice(0, i).trim() || '未命名', items: splitList(l.slice(i + 1)) }; });
}
/* 舊版是一整串，用預設分類自動分好，認不得的放「其他」 */
function migrateTerms(s) {
  s = String(s ?? ''); if (s === DEF_TERMS || s === OLD_TERMS || !s.trim()) return TERM_DEF_STR;
  if (s.includes('：')) return s;
  const G = TERM_DEF.map(([n, v]) => ({ n, all: splitList(v), items: [] })), other = { n: '其他', items: [] };
  splitList(s).forEach(t => (G.find(g => g.all.includes(t)) || other).items.push(t));
  return termsStr([...G, other].filter(g => g.items.length));
}
let TG = 0;
const termItems = () => (termGroups()[TG] || { items: [] }).items.map(t => `<button type="button" data-ed="term" data-v="${esc(t)}">${esc(t)}</button>`).join('');
const termsHTML = () => { const G = termGroups(); if (TG >= G.length) TG = 0; return `<div id="terms" hidden><div class="tgs"><button type="button" class="tclose" data-act="terms" aria-label="收起術語">✕ 收起</button>${G.map((g, i) => `<button type="button" class="tg ${i === TG ? 'on' : ''}" data-act="termTab" data-i="${i}">${esc(g.n)}</button>`).join('')}<a href="#/settings">編輯術語</a></div><div class="tis">${termItems()}</div></div>`; };
function termsSetHTML() {
  const G = termGroups(), mv = (a, d, i, j, dis) => `<button type="button" class="btn sm" data-act="${a}" data-d="${d}" data-g="${i}" ${j == null ? '' : `data-i="${j}"`} ${dis ? 'disabled' : ''} aria-label="${d < 0 ? '往上移' : '往下移'}">${d < 0 ? '↑' : '↓'}</button>`;
  return `<section class="panel" id="termSet"><h2>常用術語</h2><p class="muted">會出現在直播筆記工具列的「🏷️ 術語」，先點分類再點術語就會插入。</p>${G.map((g, i) => `<div class="tset"><div class="tset-h"><h3>${esc(g.n)}</h3><span class="btns">${mv('termGrpMove', -1, i, null, i === 0)}${mv('termGrpMove', 1, i, null, i === G.length - 1)}<button type="button" class="btn sm" data-act="termGrpRen" data-g="${i}">改名</button><button type="button" class="btn sm danger" data-act="termGrpDel" data-g="${i}">刪除分類</button></span></div><ul class="tlist">${g.items.map((t, j) => `<li><span>${esc(t)}</span><span class="btns">${mv('termMove', -1, i, j, j === 0)}${mv('termMove', 1, i, j, j === g.items.length - 1)}<button type="button" class="btn sm" data-act="termEdit" data-g="${i}" data-i="${j}">編輯</button><button type="button" class="btn sm danger" data-act="termDel" data-g="${i}" data-i="${j}">刪除</button></span></li>`).join('')}</ul><div class="tadd"><input class="taddIn" data-g="${i}" placeholder="新增術語，例如 OTE" maxlength="40" aria-label="新增到${esc(g.n)}"><button type="button" class="btn" data-act="termAdd" data-g="${i}">＋ 加入</button></div></div>`).join('')}<div class="btns"><button type="button" class="btn" data-act="termGrpAdd">＋ 新增分類</button><button type="button" class="link" data-act="termReset">還原成預設術語</button></div></section>`;
}
async function saveTerms(G) { CFG.terms = termsStr(G.filter(g => g.n)); await saveCfg(); const s = $('#termSet'); if (s) s.outerHTML = termsSetHTML(); }
const askText = async (title, label, val = '', ok = '儲存') => { const { v, data } = await dialog({ title, body: `<label>${label}<input name="t" maxlength="40" value="${esc(val)}" autofocus></label>`, buttons: [['ok', ok, 'pri']] }); const t = (data.t || '').replace(/[,，、：\n]/g, ' ').trim(); return v === 'ok' && t ? t : ''; };
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList?.contains('taddIn') && !e.isComposing) { e.preventDefault(); ACT.termAdd(e.target); } });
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
  const head = t => { const s = t.replace(/^[\s\-－*]+/, '').trim(), k = s.match(/^(做多|做空|[複復]盤|今日規劃)/); if (k && s.length < 12) { side = k[1] === '做多' ? 'long' : k[1] === '做空' ? 'short' : null; return true; } return false; };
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
  termTab(b) { TG = +b.dataset.i; $('#terms .tis').innerHTML = termItems(); document.querySelectorAll('#terms .tg').forEach((x, i) => x.classList.toggle('on', i === TG)); },
  async termAdd(b) { const g = +b.dataset.g, inp = $(`.taddIn[data-g="${g}"]`), G = termGroups(); const t = (inp?.value || '').replace(/[,，、：\n]/g, ' ').trim(); if (!t) return inp?.focus(); if (!G[g].items.includes(t)) G[g].items.push(t); await saveTerms(G); $(`.taddIn[data-g="${g}"]`)?.focus(); },
  async termEdit(b) { const G = termGroups(), g = +b.dataset.g, i = +b.dataset.i, t = await askText('編輯術語', '術語', G[g].items[i]); if (!t) return; G[g].items[i] = t; await saveTerms(G); },
  async termDel(b) { const G = termGroups(); G[+b.dataset.g].items.splice(+b.dataset.i, 1); await saveTerms(G); },
  async termMove(b) { const G = termGroups(), L = G[+b.dataset.g].items, i = +b.dataset.i, j = i + +b.dataset.d; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; await saveTerms(G); },
  async termGrpMove(b) { const G = termGroups(), i = +b.dataset.g, j = i + +b.dataset.d; if (j < 0 || j >= G.length) return; [G[i], G[j]] = [G[j], G[i]]; await saveTerms(G); },
  async termGrpAdd() { const n = await askText('新增術語分類', '分類名稱', '', '新增'); if (!n) return; const G = termGroups(); G.push({ n, items: [] }); await saveTerms(G); },
  async termGrpRen(b) { const G = termGroups(), g = +b.dataset.g, n = await askText('分類改名', '分類名稱', G[g].n); if (!n) return; G[g].n = n; await saveTerms(G); },
  async termGrpDel(b) { const G = termGroups(), g = +b.dataset.g; if (G[g].items.length && !await confirmDlg(`刪除「${G[g].n}」分類？`, `裡面的 ${G[g].items.length} 個術語會一起刪除，已經寫進筆記的字不受影響。`, '刪除分類')) return; G.splice(g, 1); await saveTerms(G); },
  async termReset() { if (!await confirmDlg('還原成預設術語？', '你自己加的術語和分類會被換掉。', '還原')) return; CFG.terms = TERM_DEF_STR; await saveCfg(); const s = $('#termSet'); if (s) s.outerHTML = termsSetHTML(); },
  async market() {
    const { v, data } = await dialog({ title: '套用行情範本', body: `<label>這場直播有哪些商品（用頓號分開）<input name="a" value="${esc(CFG.assets)}"></label><p class="muted">照你打的順序，每個商品建立「複盤、今日規劃、做多、做空」四段，加在現有內容後面。下次會記得這次打的商品。</p><p class="muted small">之後想再加一個商品：在筆記裡按工具列「標題」，打商品名稱再按 Enter，下面就會自動跳出這四段。</p>`, buttons: [['ok', '套用範本', 'pri']] });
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

/* 在直播重點用「標題」打商品名稱按 Enter：下面自動跳出 複盤、今日規劃、做多、做空 */
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  const ed = e.target.closest?.('.rich[data-path="f.points"]'); if (!ed) return;
  const sel = getSelection(); if (!sel.rangeCount) return;
  let h = sel.anchorNode; while (h && h !== ed && !(h.nodeType === 1 && h.tagName === 'H2')) h = h.parentNode;
  if (!h || h === ed || h.parentNode !== ed) return;
  const name = h.textContent.trim(); if (!name || name.length > 20) return;
  const nx = h.nextElementSibling; if (nx && nx.tagName === 'H3') return; // 已經有分段
  e.preventDefault();
  if (!h.querySelector('span[style]')) h.innerHTML = `<span style="background-color:${Y}">${esc(name)}</span>`;
  h.insertAdjacentHTML('afterend', MKT_PARTS.map(x => `<h3><span style="background-color:${C}">${x}</span></h3><ol><li><br></li></ol>`).join(''));
  prepFigs(ed); edChanged(ed); drawAside(); caretIn(h.nextElementSibling.nextElementSibling.querySelector('li'));
  if (!splitList(CFG.assets).includes(name)) toast(`已加上「${name}」的複盤、今日規劃、做多、做空`);
});

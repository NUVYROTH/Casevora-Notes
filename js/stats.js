/* 統計分析：選年度／每季／每月／每週，看數字卡、交易分析、趨勢圖；可選項目匯出 Excel 或備份檔 */
'use strict';
const ST_MODES = [['y', '年度'], ['q', '每季'], ['m', '每月'], ['w', '每週']];
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const monOf = s => { const d = pd(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); };
const lastOfM = (y, m) => ymd(new Date(y, m, 0));
const md = s => `${+s.slice(5, 7)}/${+s.slice(8, 10)}`;
const dateOf = r => r.f[MODULES[r.type].dateKey] || '';
/* 損益金額：取第一個數字，可帶 + − 號和千分位 */
const pnlOf = r => { const v = pnlRaw(r); return v !== null && v < 0 && isFree(r.f) ? 0 : v; };
const pnlRaw = r => { const t = String(r.f.pnl || '').normalize('NFKC').replace(/[−–]/g, '-'), m = t.match(/[-+]?\s*\d[\d,]*(\.\d+)?/); if (m) return parseFloat(m[0].replace(/[\s,]/g, '')); const p = plOf(r.f, r.f.exit); return p && p.u !== null ? Math.round(p.u * 100) / 100 : null; }; // 沒填損益金額，就用本金和槓桿算的
const stN = (v, d = 2) => (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('zh-TW', { maximumFractionDigits: d });

const STV = (() => { const t = ymd(); return { mode: 'm', y: +t.slice(0, 4), m: +t.slice(5, 7), w: monOf(t) }; })();
/* 期間：本期還沒過完時，上期只算到同一天 */
function stRange(v = STV) {
  let from, to, label, pf, pt;
  if (v.mode === 'y') { from = `${v.y}-01-01`; to = `${v.y}-12-31`; label = `${v.y} 年`; pf = `${v.y - 1}-01-01`; pt = `${v.y - 1}-12-31`; }
  else if (v.mode === 'q') { const q = Math.ceil(v.m / 3), py = q === 1 ? v.y - 1 : v.y, pq = q === 1 ? 4 : q - 1; from = `${v.y}-${p2(q * 3 - 2)}-01`; to = lastOfM(v.y, q * 3); label = `${v.y} 年 Q${q}`; pf = `${py}-${p2(pq * 3 - 2)}-01`; pt = lastOfM(py, pq * 3); }
  else if (v.mode === 'm') { const mm = p2(v.m); from = `${v.y}-${mm}-01`; to = lastOfM(v.y, v.m); label = `${v.y} 年 ${v.m} 月`; const py = v.m === 1 ? v.y - 1 : v.y, pm = v.m === 1 ? 12 : v.m - 1; pf = `${py}-${p2(pm)}-01`; pt = lastOfM(py, pm); }
  else { from = v.w; to = addD(v.w, 6); label = `${v.w.slice(0, 4)} 年 ${md(from)}–${md(to)} 那一週`; pf = addD(v.w, -7); pt = addD(v.w, -1); }
  const today = ymd();
  if (today >= from && today < to) { const days = Math.round((pd(today) - pd(from)) / 864e5); const cut = addD(pf, days); if (cut < pt) pt = cut; }
  return { from, to, label, pf, pt, prevName: { y: '去年', q: '上季', m: '上月', w: '上週' }[v.mode] };
}
const inR = (r, a, b) => { const d = dateOf(r); return d && d >= a && d <= b; };
/* 細分：年度看 12 個月、每月看每週、每週看每天 */
function buckets(v = STV) {
  const R = stRange(v);
  if (v.mode === 'y') return Array.from({ length: 12 }, (_, i) => ({ l: `${i + 1}月`, a: `${v.y}-${p2(i + 1)}-01`, b: lastOfM(v.y, i + 1) }));
  if (v.mode === 'q') { const q = Math.ceil(v.m / 3); return [2, 1, 0].map(k => q * 3 - k).map(m => ({ l: `${m}月`, a: `${v.y}-${p2(m)}-01`, b: lastOfM(v.y, m) })); }
  if (v.mode === 'w') return Array.from({ length: 7 }, (_, i) => { const d = addD(R.from, i); return { l: `${md(d)}(${'一二三四五六日'[i]})`, a: d, b: d }; });
  const out = []; for (let s = monOf(R.from); s <= R.to; s = addD(s, 7)) { const a = s < R.from ? R.from : s, e = addD(s, 6), b = e > R.to ? R.to : e; out.push({ l: `${md(a)}–${md(b)}`, a, b }); }
  return out;
}
/* 統計頁的歸期：交易單看出場日期，沒填看進場日期；選了結果就算已出場 */
const stDate = r => (r.type === 'ticket' && r.f.exitDate) || dateOf(r);
const inS = (r, a, b) => { const d = stDate(r); return d && d >= a && d <= b; };
const isDone = r => r.f.status === ST_DONE || !!r.f.result;
/* 一段期間的數字 */
function calc(recs) {
  const T = recs.filter(r => r.type === 'ticket'), D = T.filter(isDone), win = D.filter(r => inRate(r) && r.f.result === '止盈').length, lose = D.filter(r => inRate(r) && r.f.result === '止損').length;
  const P = D.map(pnlOf).filter(v => v !== null), R = D.filter(inRate).map(r => rrOf(r.f, 'realRR')).filter(v => v !== null);
  return { live: recs.filter(r => r.type === 'live').length, cls: recs.filter(r => r.type === 'class').length, t: T.length, done: D.length, open: T.length - D.length, win, lose,
    rate: win + lose ? win / (win + lose) * 100 : null, pnl: P.length ? P.reduce((a, b) => a + b, 0) : null, avgR: R.length ? R.reduce((a, b) => a + b, 0) / R.length : null };
}
/* ▲▼：good=1 變多是好事（綠），good=0 只看變化（灰），pp=百分點 */
function chg(cur, prev, good = 1, pp = false, title = '') {
  if (cur === null || prev === null) return `<span class="chg chg-eq" title="${esc(title)}">上期沒有資料</span>`;
  if (pp || prev === 0) {
    if (!pp && cur === 0) return `<span class="chg chg-eq" title="${esc(title)}">持平</span>`;
    if (!pp) return `<span class="chg ${good ? 'chg-good' : 'chg-eq'}" title="${esc(title)}">新增</span>`;
  }
  const d = pp ? cur - prev : (cur - prev) / Math.abs(prev) * 100;
  if (Math.abs(d) < .05) return `<span class="chg chg-eq" title="${esc(title)}">持平</span>`;
  const cls = !good ? 'chg-eq' : d > 0 ? 'chg-good' : 'chg-bad';
  return `<span class="chg ${cls}" title="${esc(title)}">${d > 0 ? '▲ +' : '▼ −'}${Math.abs(d).toFixed(pp ? 1 : 0)}${pp ? ' 個百分點' : '%'}</span>`;
}
let ST_LAST = []; // 這次畫面用到的紀錄，給點開清單用
const kpi = (n, l, c, i, ch, act = '') => `<a ${act ? `role="button" tabindex="0" data-act="stList" ${act}` : ''} class="${c}"><strong>${n}</strong><span>${l}</span><i aria-hidden="true">${i}</i><em class="kchg">${ch}</em></a>`;
function hbars(rows, total, unit = '筆') {
  if (!rows.length) return '<p class="muted small">這段期間沒有資料。</p>';
  const max = Math.max(...rows.map(r => r.n));
  return rows.map(r => `<button type="button" class="hb" data-act="stList" data-k="${esc(r.k)}" data-v="${esc(r.v)}"><span class="hl1">${esc(r.v)}</span><span class="b"><i style="width:${Math.max(3, r.n / max * 100)}%"></i></span><span class="v">${r.n}${unit}</span><span class="x">${r.x || ''}</span></button>`).join('');
}
const groupBy = (recs, keyFn) => { const m = new Map(); for (const r of recs) for (const k of [].concat(keyFn(r)).filter(Boolean)) { if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return [...m].map(([v, L]) => ({ v, L, n: L.length })).sort((a, b) => b.n - a.n); };
const setupsOf = r => String(r.f.setup || '').split(/[、,，\n]+/).map(s => s.trim()).filter(Boolean);
const tradeX = L => { const c = calc(L); return [c.rate !== null ? `勝率 ${Math.round(c.rate)}%` : '', c.pnl !== null ? `<b class="${c.pnl >= 0 ? 'pos' : 'neg'}">${c.pnl >= 0 ? '+' : ''}${stN(c.pnl)}</b>` : ''].filter(Boolean).join('　'); };
const COLS = { live: 'var(--live)', class: 'var(--class)', ticket: 'var(--ticket)' };
function donut(parts) {
  const tot = parts.reduce((a, p) => a + p.n, 0); if (!tot) return '<p class="muted small">這段期間沒有交易單。</p>';
  const C = 2 * Math.PI * 44; let off = 0;
  const arcs = parts.filter(p => p.n).map(p => { const len = p.n / tot * C, s = `<circle cx="60" cy="60" r="44" fill="none" stroke="${p.c}" stroke-width="22" stroke-dasharray="${len} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"><title>${p.l} ${p.n} 筆</title></circle>`; off += len; return s; }).join('');
  return `<div class="dn"><svg viewBox="0 0 120 120" width="132" height="132" role="img" aria-label="交易結果"><circle cx="60" cy="60" r="44" fill="none" stroke="var(--line)" stroke-width="22"/>${arcs}<text x="60" y="58" text-anchor="middle" font-size="22" font-weight="800" fill="currentColor">${tot}</text><text x="60" y="76" text-anchor="middle" font-size="11" fill="currentColor">筆</text></svg><div class="dnleg">${parts.map(p => `<button type="button" data-act="stList" data-k="res" data-v="${esc(p.l)}"><i style="background:${p.c}"></i><span>${p.l}</span><b>${p.n}</b><small>${Math.round(p.n / tot * 100)}%</small></button>`).join('')}</div></div>`;
}
/* 手機上圖表用窄一點的畫布，字才不會縮到看不清楚 */
const chartW = () => innerWidth <= 820 ? 420 : 960;
/* 折線圖：各細分期間的直播、上課、交易單數 */
function lineChart(B, series) {
  const W = chartW(), H = 220, L = 40, Rt = 50, Tp = 12, Bt = 34, max = Math.max(1, ...series.flatMap(s => s.v)), n = B.length;
  const x = i => L + 40 + (n === 1 ? (W - L - Rt - 40) / 2 : i * (W - L - Rt - 40) / (n - 1)), y = v => Tp + (H - Tp - Bt) * (1 - v / max);
  const ticks = [...new Set([0, Math.round(max / 2), max])];
  return `<svg class="lc" viewBox="0 0 ${W} ${H}" role="img" aria-label="數量趨勢">${ticks.map(t => `<line x1="${L}" x2="${W - Rt}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end" font-size="11" fill="currentColor">${t}</text>`).join('')}
  ${B.map((b, i) => `<text x="${x(i)}" y="${H - 12}" text-anchor="middle" font-size="${n > 8 ? 10 : 11}" fill="currentColor">${esc(b.l)}</text>`).join('')}
  ${series.map((s, k) => `<polyline points="${s.v.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="${s.c}" stroke-width="${7 - k * 2.2}" stroke-opacity="${k ? 1 : .55}" stroke-linejoin="round"/>${s.v.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${s.c}" stroke="#fff" stroke-width="1.5"><title>${esc(B[i].l)} ${s.l}：${v}</title></circle>`).join('')}`).join('')}</svg>
  <div class="lcleg">${series.map(s => `<span><i style="background:${s.c}"></i>${s.l} ${s.v.reduce((a, b) => a + b, 0)}</span>`).join('')}</div>`;
}
function pnlChart(B, vals, name = '損益', empty = '這段期間沒有填「損益金額」的已出場交易單。') {
  if (vals.every(v => v === null)) return `<p class="muted small">${empty}</p>`;
  const W = chartW(), H = 200, L = 60, Tp = 12, Bt = 34, mx = Math.max(1, ...vals.map(v => Math.abs(v || 0))), n = B.length, bw = (W - L - 10) / n, y0 = Tp + (H - Tp - Bt) / 2, sc = (H - Tp - Bt) / 2 / mx;
  return `<svg class="lc" viewBox="0 0 ${W} ${H}" role="img" aria-label="${name}"><line x1="${L}" x2="${W - 10}" y1="${y0}" y2="${y0}" stroke="var(--soft)"/><text x="${L - 6}" y="${y0 + 4}" text-anchor="end" font-size="11" fill="currentColor">0</text><text x="${L - 6}" y="${Tp + 8}" text-anchor="end" font-size="11" fill="currentColor">${stN(mx, 0)}</text>
  ${vals.map((v, i) => { const cx = L + i * bw; const lab = `<text x="${cx + bw / 2}" y="${H - 12}" text-anchor="middle" font-size="${n > 8 ? 10 : 11}" fill="currentColor">${esc(B[i].l)}</text>`; if (!v) return lab; const h = Math.abs(v) * sc; return `<rect x="${cx + bw * .2}" width="${bw * .6}" y="${v > 0 ? y0 - h : y0}" height="${Math.max(1, h)}" rx="3" fill="${v > 0 ? '#1b8a4a' : '#c8372d'}"><title>${esc(B[i].l)} ${name}：${v > 0 ? '+' : ''}${stN(v)}</title></rect>${lab}`; }).join('')}</svg>`;
}
const typeIc = r => MODULES[r.type].icon;
const recLi = r => `<li><a href="#/${r.type}/${r.id}"><span class="dot m-${r.type}"></span><span class="t">${typeIc(r)} ${esc(titleOf(r))}</span>${badge(r)}${r.type === 'ticket' && r.f.result ? `<span class="muted"><span class="rtag ${RES_CLS[r.f.result] || ''}">${esc(r.f.result)}</span>${pnlOf(r) !== null ? ' ' + (pnlOf(r) > 0 ? '+' : '') + stN(pnlOf(r)) : ''}</span>` : ''}<time>${showDate(dateOf(r)).slice(5)}</time></a></li>`;
/* 點開的清單：有欄位標題、上下對齊的表格 */
function recTable(L) {
  const tk = L.every(r => r.type === 'ticket');
  const name = r => `<td class="nm"><a href="#/${r.type}/${r.id}"><span class="dot m-${r.type}"></span>${esc(titleOf(r))}${extraTags(r).map(t => ` <span class="rtag r-extra">${esc(t)}</span>`).join('')}</a></td>`;
  const day = r => `<td>${showDate(dateOf(r)).slice(5)}</td>`;
  const row = r => { if (!tk) return `<tr>${day(r)}${name(r)}<td>${esc(r.f.cat || '—')}</td></tr>`;
    const n = pnlOf(r);
    return `<tr>${day(r)}${name(r)}<td>${badge(r)}</td><td>${r.f.result ? `<span class="rtag ${RES_CLS[r.f.result] || ''}">${esc(r.f.result)}</span>` : '—'}</td><td class="num ${n > 0 ? 'up' : n < 0 ? 'down' : ''}">${n === null ? '—' : (n > 0 ? '+' : '') + stN(n)}</td></tr>`; };
  const heads = tk ? ['日期', '商品', '狀態', '結果', '損益'] : ['日期', '標題', '分類'];
  return `<div class="tscroll"><table class="stdl ${tk ? 'tk' : ''}"><thead><tr>${heads.map(h => `<th ${h === '損益' ? 'class="num"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>`;
}

function periodBar() {
  const v = STV, yrs = [...new Set([...live().map(stDate).filter(Boolean).map(d => +d.slice(0, 4)), +ymd().slice(0, 4), v.y, +v.w.slice(0, 4)])].sort((a, b) => b - a);
  const wy = +v.w.slice(0, 4), weeks = []; for (let s = monOf(`${wy}-01-04`); s.slice(0, 4) <= String(wy); s = addD(s, 7)) if (s.slice(0, 4) === String(wy) || addD(s, 6).slice(0, 4) === String(wy)) weeks.push(s);
  const ySel = (val, act) => `<select data-st="${act}" aria-label="年份">${yrs.map(y => `<option value="${y}" ${y === val ? 'selected' : ''}>${y} 年</option>`).join('')}</select>`;
  return `<div class="pbar"><div class="pseg" role="group" aria-label="統計期間">${ST_MODES.map(([k, l]) => `<button type="button" data-act="stMode" data-v="${k}" class="${v.mode === k ? 'on' : ''}" aria-pressed="${v.mode === k}">${l}</button>`).join('')}</div>
  <div class="pnav"><button type="button" class="parr" data-act="stStep" data-v="-1" aria-label="上一期">◀</button>
  ${v.mode === 'w' ? `${ySel(wy, 'wy')}<select data-st="w" aria-label="哪一週">${weeks.map((s, i) => `<option value="${s}" ${s === v.w ? 'selected' : ''}>第 ${i + 1} 週 ${md(s)}–${md(addD(s, 6))}</option>`).join('')}</select>` : ySel(v.y, 'y')}
  ${v.mode === 'q' ? `<select data-st="q" aria-label="哪一季">${[1, 2, 3, 4].map(i => `<option value="${i}" ${i === Math.ceil(v.m / 3) ? 'selected' : ''}>Q${i}</option>`).join('')}</select>` : ''}
  ${v.mode === 'm' ? `<select data-st="m" aria-label="月份">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${i + 1 === v.m ? 'selected' : ''}>${i + 1} 月</option>`).join('')}</select>` : ''}
  <button type="button" class="parr" data-act="stStep" data-v="1" aria-label="下一期">▶</button></div><button type="button" class="btn" data-act="stToday">今天這一期</button></div>`;
}
function statsPage() {
  const R = stRange(), all = live(), cur = all.filter(r => inS(r, R.from, R.to)), prev = all.filter(r => inS(r, R.pf, R.pt)), c = calc(cur), p = calc(prev); ST_LAST = cur;
  const tip = `${R.prevName}（${showDate(R.pf)}～${showDate(R.pt)}）`, T = cur.filter(r => r.type === 'ticket'), B = buckets();
  const cnt = (b, t) => cur.filter(r => r.type === t && inS(r, b.a, b.b)).length;
  const bPnl = B.map(b => { const v = calc(T.filter(r => inS(r, b.a, b.b))).pnl; return v; });
  const bR = B.map(b => { const L = T.filter(r => inRate(r) && inS(r, b.a, b.b)).map(r => rrOf(r.f, 'realRR')).filter(v => v !== null); return L.length ? Math.round(L.reduce((x, y) => x + y, 0) * 100) / 100 : null; });
  const res = [...RESULTS.map((l, i) => ({ l, n: T.filter(r => inRate(r) && r.f.result === l).length, c: ['#1b8a4a', '#c8372d', '#7a8699', '#e39a1f'][i] })),
    { l: '已出場未填結果', n: T.filter(r => inRate(r) && isDone(r) && !RESULTS.includes(r.f.result)).length, c: '#b9a77e' }, { l: '計畫中／持倉中', n: T.filter(r => inRate(r) && !isDone(r)).length, c: '#cfd6e2' }].filter(x => x.n || RESULTS.includes(x.l));
  const grp = { y: [b => b.l], q: [b => b.l], m: [b => `${b.l} 那週`], w: [b => b.l] }[STV.mode][0];
  const noDate = all.filter(r => !stDate(r)).length;
  return head('📊', '統計分析', `<button type="button" class="btn pri" data-act="statExport">⬇ 匯出</button>`) + periodBar()
    + `<p class="muted small stnote">${esc(R.label)}（${showDate(R.from)}～${showDate(R.to)}）。依直播日期、上課日期分到各期；交易單看出場日期，沒填看進場日期。▲▼ 是比${tip}。${noDate ? `另有 ${noDate} 筆沒填日期，沒算進來。` : ''}</p>`
    + `<div class="stats skpi">${kpi(c.live, '直播筆記', 'm-live', '📺', chg(c.live, p.live, 1, false, tip), 'data-k="type" data-v="live"')}${kpi(c.cls, '上課筆記', 'm-class', '🎓', chg(c.cls, p.cls, 1, false, tip), 'data-k="type" data-v="class"')}${kpi(c.t, '交易單', 'm-ticket', '📋', chg(c.t, p.t, 0, false, tip), 'data-k="type" data-v="ticket"')}${kpi(c.done, '已出場', 'm-ticket', '✅', chg(c.done, p.done, 0, false, tip), 'data-k="done" data-v="1"')}${kpi(c.rate === null ? '—' : Math.round(c.rate) + '%', '勝率', 'm-ticket', '🏆', chg(c.rate, p.rate, 1, true, tip))}${kpi(c.pnl === null ? '—' : (c.pnl > 0 ? '+' : '') + stN(c.pnl), '損益合計', 'm-ticket ' + (c.pnl > 0 ? 'pos' : c.pnl < 0 ? 'neg' : ''), '💰', chg(c.pnl, p.pnl, 1, false, tip))}${kpi(c.avgR === null ? '—' : stN(c.avgR) + ' R', '盈虧比（平均）', 'm-ticket', '📐', chg(c.avgR, p.avgR, 1, false, tip))}</div>`
    + `<div class="stgrid"><section class="panel"><h2>🥧 交易結果</h2>${donut(res)}<p class="muted small">勝率和盈虧比不算贈金、倉位券、理財；贈金、倉位券虧損由平台承擔（算 0）；損益合計只算已出場、有填「損益金額」的單。</p></section>
    <section class="panel"><h2>💱 依商品</h2>${hbars(groupBy(T, r => r.f.item).slice(0, 10).map(g => ({ k: 'item', v: g.v, n: g.n, x: tradeX(g.L) })))}</section>
    <section class="panel"><h2>🎯 依進場依據</h2>${hbars(groupBy(T, setupsOf).slice(0, 10).map(g => ({ k: 'setup', v: g.v, n: g.n, x: tradeX(g.L) })))}<p class="muted small">一筆寫了兩個依據（用「、」分開），兩個各算一次。</p></section>
    <section class="panel"><h2>🗂️ 交易類別</h2>${hbars(groupBy(T, r => r.f.cat).map(g => ({ k: 'tcat', v: g.v, n: g.n, x: tradeX(g.L) })))}</section>
    <section class="panel"><h2>📺 直播分類</h2>${hbars(groupBy(cur.filter(r => r.type === 'live'), r => r.f.cat || '尚未分類').map(g => ({ k: 'lcat', v: g.v, n: g.n })), 0, '場')}</section>
    <section class="panel"><h2>🎤 講者</h2>${hbars(groupBy(cur.filter(r => r.type !== 'ticket'), r => r.f.speaker || r.f.teacher).slice(0, 10).map(g => ({ k: 'who', v: g.v, n: g.n })))}</section></div>`
    + `<section class="panel"><h2>📈 ${{ y: '每月', q: '每月', m: '每週', w: '每天' }[STV.mode]}趨勢</h2>${lineChart(B, [{ l: '直播筆記', c: '#d9534f', v: B.map(b => cnt(b, 'live')) }, { l: '上課筆記', c: '#3f9d71', v: B.map(b => cnt(b, 'class')) }, { l: '交易單', c: '#2a78d6', v: B.map(b => cnt(b, 'ticket')) }])}
    <h3>盈虧比合計（R）長條圖</h3>${pnlChart(B, bR, 'R', '這段期間沒有填好進場、停損、出場價的交易單。')}
    <h3>損益金額</h3>${pnlChart(B, bPnl)}
    <details class="sttbl"><summary>看數字表格</summary><div class="tscroll"><table><thead><tr><th>期間</th><th>直播</th><th>上課</th><th>交易單</th><th>已出場</th><th>勝率</th><th>損益</th></tr></thead><tbody>${B.map((b, i) => { const k = calc(cur.filter(r => inS(r, b.a, b.b))); return `<tr><td>${esc(b.l)}</td><td>${k.live}</td><td>${k.cls}</td><td>${k.t}</td><td>${k.done}</td><td>${k.rate === null ? '—' : Math.round(k.rate) + '%'}</td><td>${bPnl[i] === null ? '—' : (bPnl[i] > 0 ? '+' : '') + stN(bPnl[i])}</td></tr>`; }).join('')}</tbody></table></div></details></section>`
    + dayPanel(R) ;
}
/* 每天（年度、每季看每週）開了幾單，和損益累計的起伏 */
function dayPanel(R) {
  const fine = STV.mode === 'm' || STV.mode === 'w', D = [], today = ymd();
  if (fine) for (let d = R.from; d <= R.to; d = addD(d, 1)) D.push({ l: md(d), a: d, b: d });
  else for (let s = monOf(R.from); s <= R.to; s = addD(s, 7)) { const a = s < R.from ? R.from : s, e = addD(s, 6); D.push({ l: md(a), a, b: e > R.to ? R.to : e }); }
  const all = live('ticket'), opened = D.map(b => all.filter(r => inR(r, b.a, b.b)).length), n = D.length, step = Math.ceil(n / 12);
  let run = 0, any = false; const eq = D.map(b => { if (b.a > today) return null; const v = calc(all.filter(r => inS(r, b.a, b.b))).pnl; if (v !== null) { run += v; any = true; } return Math.round(run * 100) / 100; });
  const W = chartW(), lab = (i, x, H) => i % step && i !== n - 1 ? '' : `<text x="${x}" y="${H - 10}" text-anchor="middle" font-size="10" fill="currentColor">${esc(D[i].l)}</text>`;
  const H1 = 180, L = 44, Tp = 16, Bt = 30, mx = Math.max(1, ...opened), bw = (W - L - 10) / n, y1 = v => Tp + (H1 - Tp - Bt) * (1 - v / mx);
  const bars = `<svg class="lc" viewBox="0 0 ${W} ${H1}" role="img" aria-label="開單數"><line x1="${L}" x2="${W - 10}" y1="${y1(0)}" y2="${y1(0)}" stroke="var(--soft)"/><text x="${L - 6}" y="${y1(0) + 4}" text-anchor="end" font-size="11" fill="currentColor">0</text><text x="${L - 6}" y="${y1(mx) + 4}" text-anchor="end" font-size="11" fill="currentColor">${mx}</text>${opened.map((v, i) => { const cx = L + i * bw + bw / 2; return (v ? `<rect data-act="stDay" data-a="${D[i].a}" data-b="${D[i].b}" style="cursor:pointer" x="${cx - bw * .32}" width="${bw * .64}" y="${y1(v)}" height="${y1(0) - y1(v)}" rx="3" fill="#2a78d6"><title>${esc(D[i].l)} 開了 ${v} 單（點一下看是哪些）</title></rect>${n <= 31 ? `<text x="${cx}" y="${y1(v) - 3}" text-anchor="middle" font-size="10" fill="currentColor">${v}</text>` : ''}` : '') + lab(i, cx, H1); }).join('')}</svg>`;
  const pts = eq.map((v, i) => [i, v]).filter(p => p[1] !== null), lo = Math.min(0, ...pts.map(p => p[1])), hi = Math.max(0, ...pts.map(p => p[1])), H2 = 200, span = hi - lo || 1, y2 = v => Tp + (H2 - Tp - Bt) * (hi - v) / span, x2 = i => L + i * bw + bw / 2, last = pts.length ? pts[pts.length - 1][1] : 0, col = last >= 0 ? '#1b8a4a' : '#c8372d';
  const line = !any ? '<p class="muted small">這段期間還沒有填損益的已出場交易單。</p>' : `<svg class="lc" viewBox="0 0 ${W} ${H2}" role="img" aria-label="損益累計"><line x1="${L}" x2="${W - 10}" y1="${y2(0)}" y2="${y2(0)}" stroke="var(--soft)" stroke-dasharray="4 4"/><text x="${L - 6}" y="${y2(0) + 4}" text-anchor="end" font-size="11" fill="currentColor">0</text>${hi > 0 ? `<text x="${L - 6}" y="${y2(hi) + 4}" text-anchor="end" font-size="11" fill="currentColor">${stN(hi, 0)}</text>` : ''}${lo < 0 ? `<text x="${L - 6}" y="${y2(lo) + 4}" text-anchor="end" font-size="11" fill="currentColor">${stN(lo, 0)}</text>` : ''}<polyline points="${pts.map(p => `${x2(p[0])},${y2(p[1])}`).join(' ')}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round"/>${pts.map(p => `<circle data-act="stDay" data-k="x" data-a="${D[p[0]].a}" data-b="${D[p[0]].b}" style="cursor:pointer" cx="${x2(p[0])}" cy="${y2(p[1])}" r="5" fill="${p[1] >= 0 ? '#1b8a4a' : '#c8372d'}" stroke="#fff" stroke-width="1.5"><title>${esc(D[p[0]].l)} 累計 ${p[1] > 0 ? '+' : ''}${stN(p[1])}（點一下看這段出場的單）</title></circle>`).join('')}${D.map((b, i) => lab(i, x2(i), H2)).join('')}</svg>`;
  const weeks = []; for (let s = monOf(R.from); s <= R.to; s = addD(s, 7)) { const a = s < R.from ? R.from : s, e = addD(s, 6), b = e > R.to ? R.to : e; weeks.push({ a, b, n: all.filter(r => inR(r, a, b)).length }); }
  const tot = opened.reduce((a, b) => a + b, 0), top = Math.max(...opened), topI = opened.indexOf(top), vals = pts.map(p => p[1]);
  return `<section class="panel"><h2>📆 ${fine ? '每天' : '每週'}開幾單・盈虧浮動</h2><p class="muted small">共開了 ${tot} 單，平均每週 ${stN(tot / Math.max(1, weeks.length), 1)} 單${top ? `；最多是 ${esc(D[topI].l)}${fine ? '' : ' 那週'}，${top} 單` : ''}。開單數看進場日期；點長條或下面的圓點，可以看是哪幾單。</p>${bars}
  ${STV.mode === 'm' ? `<h3>每週開幾單</h3><div class="wkc">${weeks.map(w => `<span data-act="stDay" data-a="${w.a}" data-b="${w.b}" role="button" tabindex="0" style="cursor:pointer"><b>${w.n}</b> 單　${md(w.a)}–${md(w.b)}</span>`).join('')}</div>` : ''}
  <h3>損益累計（${fine ? '每天' : '每週'}）</h3>${line}${any ? `<p class="muted small">最高 ${stN(Math.max(...vals))}、最低 ${stN(Math.min(...vals))}、目前 ${last > 0 ? '+' : ''}${stN(last)}。只算已出場、有損益的單，日期看出場日期。</p>` : ''}</section>`;
}
PAGES.stats = () => statsPage();
const reStats = () => { if ((location.hash.slice(2).split('?')[0] || '') === 'stats') { $('#main').innerHTML = statsPage() + guideBox('stats'); } };
function stStep(dir) {
  const v = STV;
  if (v.mode === 'y') v.y += dir;
  else if (v.mode === 'q') { v.m = Math.ceil(v.m / 3) * 3 - 2 + 3 * dir; if (v.m < 1) { v.m += 12; v.y--; } if (v.m > 12) { v.m -= 12; v.y++; } }
  else if (v.mode === 'm') { v.m += dir; if (v.m < 1) { v.m = 12; v.y--; } if (v.m > 12) { v.m = 1; v.y++; } }
  else v.w = addD(v.w, 7 * dir);
}
Object.assign(ACT, {
  stMode(b) { const v = STV; if (b.dataset.v === 'w' && v.mode !== 'w') { const t = ymd(); v.w = monOf(v.y === +t.slice(0, 4) && (v.mode === 'y' || v.m === +t.slice(5, 7)) ? t : v.mode === 'm' ? `${v.y}-${p2(v.m)}-01` : `${v.y}-01-01`); } if (b.dataset.v !== 'w' && v.mode === 'w') { v.y = +v.w.slice(0, 4); v.m = +v.w.slice(5, 7); } v.mode = b.dataset.v; reStats(); },
  stStep(b) { stStep(+b.dataset.v); reStats(); },
  stDay(b) {
    const a = b.dataset.a, e = b.dataset.b, out = b.dataset.k === 'x';
    const L = live('ticket').filter(r => out ? isDone(r) && inS(r, a, e) : inR(r, a, e)).sort((x, y) => dateOf(y).localeCompare(dateOf(x)) || y.createdAt - x.createdAt);
    const when = a === e ? showDate(a) : `${showDate(a)}～${showDate(e)}`;
    dialog({ title: `${when} ${out ? '出場' : '開'}的單（${L.length} 筆）`, wide: true, body: L.length ? `${recTable(L)}<p class="muted small">點標題會打開那一筆；按瀏覽器的上一頁就回到統計。</p>` : '<p>這段期間沒有。</p>', buttons: [] });
    setTimeout(() => $$('.stdl a').forEach(x => x.addEventListener('click', () => x.closest('dialog')?.close())), 0);
  },
  stToday() { const t = ymd(); Object.assign(STV, { y: +t.slice(0, 4), m: +t.slice(5, 7), w: monOf(t) }); reStats(); },
  stList(b) {
    const k = b.dataset.k, v = b.dataset.v; if (!k) return;
    const L = ST_LAST.filter(r => k === 'type' ? r.type === v : k === 'done' ? r.type === 'ticket' && isDone(r) : k === 'item' ? r.type === 'ticket' && r.f.item === v : k === 'setup' ? r.type === 'ticket' && setupsOf(r).includes(v) : k === 'tcat' ? r.type === 'ticket' && r.f.cat === v : k === 'lcat' ? r.type === 'live' && (r.f.cat || '尚未分類') === v : k === 'who' ? r.type !== 'ticket' && (r.f.speaker || r.f.teacher) === v
      : k === 'res' ? r.type === 'ticket' && inRate(r) && (v === '計畫中／持倉中' ? !isDone(r) : v === '已出場未填結果' ? isDone(r) && !RESULTS.includes(r.f.result) : r.f.result === v) : false)
      .sort((a, c) => dateOf(c).localeCompare(dateOf(a)));
    const name = { type: MODULES[v]?.name, done: '已出場的交易單' }[k] || v;
    dialog({ title: `${name}（${L.length} 筆）`, wide: true, body: L.length ? `${recTable(L)}<p class="muted small">點標題會打開那一筆；按瀏覽器的上一頁就回到統計。</p>` : '<p>這段期間沒有。</p>', buttons: [] });
    setTimeout(() => $$('.stdl a').forEach(a => a.addEventListener('click', () => a.closest('dialog')?.close())), 0);
  }
});
document.addEventListener('change', e => {
  const k = e.target.dataset?.st; if (!k) return; const v = STV, val = e.target.value;
  if (k === 'y') v.y = +val; if (k === 'm') v.m = +val; if (k === 'q') v.m = +val * 3 - 2; if (k === 'w') v.w = val;
  if (k === 'wy') v.w = monOf(`${val}-${v.w.slice(5)}`.replace(/-02-(29|30|31)$/, '-02-28'));
  reStats();
});

/* ---------- 可選項目匯出 ---------- */
const GRP = { y: ['依年', d => d.slice(0, 4) + ' 年'], m: ['依月', d => `${d.slice(0, 4)} 年 ${+d.slice(5, 7)} 月`], w: ['依週', d => { const s = monOf(d); return `${s.slice(0, 4)} 年 ${md(s)}–${md(addD(s, 6))} 週`; }] };
const grpKey = (g, d) => g === 'w' ? monOf(d) : g === 'm' ? d.slice(0, 7) : d.slice(0, 4);
const EXP_SKIP = new Set(['files', 'trades', 'todos', 'chapters', 'tracks', 'log', 'transcript']);
function expPick(o) {
  const R = stRange();
  const [a, b] = o.range === 'cur' ? [R.from, R.to] : o.range === 'custom' ? [o.from || '0000-00-00', o.to || '9999-12-31'] : ['', ''];
  return live().filter(r => o.types.includes(r.type) && (!a || inR(r, a, b))).sort((x, y) => dateOf(x).localeCompare(dateOf(y)) || x.createdAt - y.createdAt);
}
async function statExport(_, preType) {
  const R = stRange(), onStats = !preType;
  const tps = Object.keys(MODULES).map(m => `<label class="opt"><input type="checkbox" name="t_${m}" ${!preType || preType === m ? 'checked' : ''}> ${MODULES[m].icon} ${MODULES[m].name}</label>`).join('');
  const body = `<div class="expdlg"><fieldset><legend>1. 期間</legend>
    ${onStats ? `<label class="opt"><input type="radio" name="range" value="cur" checked> 目前統計的期間：${esc(R.label)}</label>` : ''}
    <label class="opt"><input type="radio" name="range" value="all" ${onStats ? '' : 'checked'}> 全部紀錄</label>
    <label class="opt"><input type="radio" name="range" value="custom"> 自訂日期</label><div class="exdates"><input type="date" name="from" aria-label="開始日期"> 到 <input type="date" name="to" aria-label="結束日期"></div></fieldset>
    <fieldset><legend>2. 要匯出哪些</legend>${tps}</fieldset>
    <fieldset><legend>3. 分類方式（年、月、週）</legend><select name="grp">${Object.entries(GRP).map(([k, g]) => `<option value="${k}" ${k === (onStats ? { y: 'm', q: 'm', m: 'w', w: 'w' }[STV.mode] : 'm') ? 'selected' : ''}>${g[0]}分類</option>`).join('')}</select><p class="muted small">Excel 每一列會多一欄「期間」，並多一張「統計摘要」，每一期一列：筆數、勝率、損益。</p></fieldset>
    <fieldset><legend>4. 內容</legend><label class="opt"><input type="checkbox" name="txt"> 包含筆記內文（重點、心得、檢討等文字，檔案會比較大）</label></fieldset>
    <fieldset><legend>5. 格式</legend><label class="opt"><input type="radio" name="fmt" value="xlsx" checked> Excel 表格（.xlsx，可以用 Excel、Google 試算表打開）</label><label class="opt"><input type="radio" name="fmt" value="json"> 備份檔（.json，含圖片和附件，可以用「還原備份」匯回來）</label></fieldset>
    <p class="excnt" aria-live="polite"></p></div>`;
  const read = d => { const q = n => d.querySelector(`[name="${n}"]`), r = d.querySelector('[name="range"]:checked')?.value || 'all'; return { range: r, from: q('from').value, to: q('to').value, types: Object.keys(MODULES).filter(m => q('t_' + m).checked), grp: q('grp').value, txt: q('txt').checked, fmt: d.querySelector('[name="fmt"]:checked').value }; };
  const res = await dialog({ title: '⬇ 匯出', wide: true, body, buttons: [['go', '下載', 'pri']], onOpen(d) {
    const upd = () => { const o = read(d), L = expPick(o), go = d.querySelector('[data-v="go"]'); d.querySelector('.exdates').hidden = o.range !== 'custom'; d.querySelector('.excnt').textContent = L.length ? `符合：${Object.keys(MODULES).filter(m => o.types.includes(m)).map(m => `${MODULES[m].name} ${L.filter(r => r.type === m).length} 筆`).join('、')}` : '沒有符合的紀錄，換個期間或多勾幾種。'; go.disabled = !L.length; };
    d.addEventListener('input', upd); d.addEventListener('change', upd); upd();
  } });
  if (res.v !== 'go') return;
  const o = read(res.el), L = expPick(o); if (!L.length) return;
  const per = o.range === 'cur' ? R.label : o.range === 'custom' ? `${o.from || '最早'}～${o.to || '最新'}` : '全部';
  const fname = `交易學習Notes_${safeName(per)}_${ymd().replace(/-/g, '')}`;
  try {
    if (o.fmt === 'json') { download(await buildBackup(L), fname + '.json'); toast(`已匯出 ${L.length} 筆（備份檔）`); return; }
    download(buildXlsx(L, o, per), fname + '.xlsx'); toast(`已匯出 ${L.length} 筆（Excel）`);
  } catch (e) { console.error('export', e); toast('匯出失敗，請再試一次', 'bad'); }
}
Object.assign(ACT, { statExport: b => statExport(b, b?.dataset?.m) });
function expCols(m, txt) {
  return fieldsOf(m).filter(f => !EXP_SKIP.has(f.type) && (txt || f.type !== 'rich'))
    .map(f => ({ h: f.label, v: r => f.type === 'calc' ? (f.k.endsWith('PL') ? calcText(r.f, f.k) : rrOf(r.f, f.k)) : f.type === 'rich' ? textOf(r.f[f.k] || '') : f.k === 'pnl' ? (pnlOf(r) ?? r.f.pnl ?? '') : ['entry', 'stop', 'target', 'exit', 'lots'].includes(f.k) && isFinite(num(r.f[f.k])) ? num(r.f[f.k]) : (r.f[f.k] ?? ''), w: f.type === 'rich' || f.type === 'area' ? 40 : f.type === 'url' ? 30 : 14 }));
}
function buildXlsx(L, o, per) {
  const g = GRP[o.grp], sheets = [];
  const periodOf = r => dateOf(r) ? g[1](dateOf(r)) : '沒填日期';
  /* 統計摘要 */
  const keys = [...new Set(L.map(r => dateOf(r) ? grpKey(o.grp, dateOf(r)) : '~'))].sort();
  const sum = keys.map(k => { const S = L.filter(r => (dateOf(r) ? grpKey(o.grp, dateOf(r)) : '~') === k), c = calc(S); return [S[0] && dateOf(S[0]) ? periodOf(S[0]) : '沒填日期', c.live, c.cls, c.t, c.done, c.win, c.lose, c.rate === null ? '' : Math.round(c.rate * 10) / 10, c.pnl ?? '', c.avgR === null ? '' : Math.round(c.avgR * 100) / 100]; });
  const ca = calc(L);
  sheets.push({ name: '統計摘要', title: `交易學習Notes 統計摘要　期間：${per}　${g[0]}分類　製表日期：${showDate(ymd())}`, head: ['期間', '直播筆記', '上課筆記', '交易單', '已出場', '止盈', '止損', '勝率 %', '損益合計', '平均實際盈虧比 R'], w: [26, 10, 10, 10, 10, 8, 8, 10, 12, 16],
    rows: [...sum, ['合計', ca.live, ca.cls, ca.t, ca.done, ca.win, ca.lose, ca.rate === null ? '' : Math.round(ca.rate * 10) / 10, ca.pnl ?? '', ca.avgR === null ? '' : Math.round(ca.avgR * 100) / 100]] });
  for (const m of Object.keys(MODULES)) {
    const S = L.filter(r => r.type === m); if (!S.length) continue;
    const cols = [{ h: '期間', v: periodOf, w: 24 }, ...expCols(m, o.txt), { h: '標籤', v: r => r.tags.join('、'), w: 14 }];
    if (m === 'live') cols.push({ h: '待執行（未完成／全部）', v: r => `${(r.todos || []).filter(t => !t.done).length}／${(r.todos || []).length}`, w: 12 });
    cols.push({ h: '修改時間', v: r => showDT(r.updatedAt), w: 17 });
    sheets.push({ name: MODULES[m].name, head: cols.map(c => c.h), w: cols.map(c => c.w), rows: S.map(r => cols.map(c => c.v(r))) });
  }
  return xlsxBlob(sheets);
}
/* ---------- 不用外掛的 .xlsx 產生器（ZIP 不壓縮） ---------- */
const xEsc = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const xCol = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
const xCell = (c, r, v, s = 0) => v === '' || v === null || v === undefined ? '' : typeof v === 'number' && isFinite(v) ? `<c r="${xCol(c)}${r}" s="${s}"><v>${v}</v></c>` : `<c r="${xCol(c)}${r}" t="inlineStr" s="${s || 3}"><is><t xml:space="preserve">${xEsc(String(v).slice(0, 32000))}</t></is></c>`;
function xSheet(sh) {
  let r = 1; const rows = [];
  if (sh.title) rows.push(`<row r="${r}">${xCell(0, r++, sh.title, 2)}</row>`);
  const hr = r; rows.push(`<row r="${r}">${sh.head.map((h, i) => xCell(i, r, h, 1)).join('')}</row>`); r++;
  for (const row of sh.rows) { rows.push(`<row r="${r}">${row.map((v, i) => xCell(i, r, v)).join('')}</row>`); r++; }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="${hr}" topLeftCell="A${hr + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${sh.w.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData></worksheet>`;
}
function xlsxBlob(sheets) {
  const names = sheets.map((s, i) => s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet' + (i + 1));
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${xEsc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Microsoft JhengHei"/></font><font><b/><sz val="11"/><name val="Microsoft JhengHei"/></font><font><b/><sz val="13"/><name val="Microsoft JhengHei"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFCEFC8"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFD9CBA3"/></left><right style="thin"><color rgb="FFD9CBA3"/></right><top style="thin"><color rgb="FFD9CBA3"/></top><bottom style="thin"><color rgb="FFD9CBA3"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, xSheet(s)])
  ];
  return zipStore(files);
}
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipStore(files, type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)), dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate());
  for (const [name, text] of files) {
    const nm = enc.encode(name), data = typeof text === 'string' ? enc.encode(text) : text, crc = crc32(data), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), nm, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    cen.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + data.length;
  }
  const csz = cen.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csz, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type });
}

/* 清單頁：依年、月、週分組 */
function groupRowsHTML(m, L, q) {
  const g = FLT[m].grp; if (!g) return `<ul class="rows m-${m}">${L.map(r => rowHTML(r, q)).join('')}</ul>`;
  const map = new Map(); for (const r of L) { const d = dateOf(r), k = d ? GRP[g][1](d) : '沒填日期'; if (!map.has(k)) map.set(k, []); map.get(k).push(r); }
  return [...map].map(([k, R]) => `<h3 class="grp">📅 ${esc(k)}（${R.length}）</h3><ul class="rows m-${m}">${R.map(r => rowHTML(r, q)).join('')}</ul>`).join('');
}

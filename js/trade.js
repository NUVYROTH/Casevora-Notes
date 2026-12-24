/* 盈虧比計算：每筆直播筆記可以有多筆，圖片跟計算放在一起。只做算術，不提供買賣建議 */
'use strict';
const num = s => { const t = String(s ?? '').normalize('NFKC').replace(/[,\s]/g, ''); return /^\d*\.?\d+$|^\d+\.$/.test(t) ? parseFloat(t) : NaN; };
const fmtN = (n, d = 2) => n.toLocaleString('zh-TW', { maximumFractionDigits: d });
const priceDp = n => n >= 100 ? 2 : n >= 1 ? 4 : 8;
/* 外匯：商品名稱有貨幣對（EURUSD、EUR/USD）就換算點數與標準手；黃金（XAUUSD、黃金）換算手數 */
const FX = ['USD', 'EUR', 'JPY', 'GBP', 'AUD', 'NZD', 'CAD', 'CHF', 'CNH', 'HKD', 'SGD'];
function fxOf(t) {
  const s = `${t.asset || ''} ${t.name || ''}`.normalize('NFKC').toUpperCase();
  if (/XAU|黃金|GOLD/.test(s)) return { kind: 'gold', lot: 100, unit: '盎司', quote: 'USD' };
  const m = s.match(/(?<![A-Z])([A-Z]{3})\s*\/?\s*([A-Z]{3})(?![A-Z])/);
  if (!m || !FX.includes(m[1]) || !FX.includes(m[2]) || m[1] === m[2]) return null;
  return { kind: 'fx', pair: m[1] + m[2], pip: m[2] === 'JPY' ? 0.01 : 0.0001, lot: 100000, unit: m[1], quote: m[2] };
}
const pipsOf = (fx, d) => fx && fx.kind === 'fx' ? `，${fmtN(d / fx.pip, 1)} 點` : '';
const newTrade = () => ({ id: uid('p'), asset: '', name: '', side: 'long', entry: '', stop: '', targets: [''], fee: '', loss: '', files: [] });
/* fee 是單邊手續費率（%），進場與出場各算一次 */
function calcTrade(t) {
  const L = t.side !== 'short', e = num(t.entry), s = num(t.stop), fee = String(t.fee || '').trim() ? num(t.fee) / 100 : 0, loss = String(t.loss || '').trim() ? num(t.loss) : 0;
  if (!(e > 0) || !(s > 0)) return { msg: '填入進場價和停損價，就會開始計算。' };
  if (L ? s >= e : s <= e) return { err: L ? '做多的停損價要低於進場價。' : '做空的停損價要高於進場價。' };
  if (!(fee >= 0 && fee < 0.1)) return { err: '手續費率請填 0 到 10 之間的數字，例如 0.05。' };
  if (!(loss >= 0)) return { err: '最多願意賠的金額請填數字。' };
  const risk = Math.abs(e - s), netRisk = risk + fee * (e + s), rows = [], bad = [];
  t.targets.forEach((x, i) => {
    if (!String(x).trim()) return; const p = num(x);
    if (!(p > 0) || (L ? p <= e : p >= e)) { bad.push(`止盈 ${i + 1} 要${L ? '高於' : '低於'}進場價。`); return; }
    const gain = Math.abs(p - e), net = gain - fee * (e + p);
    rows.push({ i, p, gain, pct: gain / e * 100, rr: gain / risk, net: net / netRisk, win: net > 0 ? netRisk / (netRisk + net) * 100 : null });
  });
  return { fx: fxOf(t), e, s, risk, riskPct: risk / e * 100, fee, rows, bad, loss, size: loss ? loss / netRisk : 0, avg: rows.length > 1 ? rows.reduce((a, r) => a + r.net, 0) / rows.length : 0 };
}
function tradeResult(t) {
  const c = calcTrade(t); if (c.msg) return `<p class="muted">${c.msg}</p>`; if (c.err) return `<p class="late">${c.err}</p>`;
  return `<p>停損距離 ${fmtN(c.risk, priceDp(c.e))}（${fmtN(c.riskPct)}%${pipsOf(c.fx, c.risk)}）</p>${c.bad.map(b => `<p class="late">${b}</p>`).join('')}
  ${c.rows.length ? `<div class="tscroll"><table class="tr-t"><thead><tr><th>止盈</th><th>獲利距離</th><th>盈虧比</th>${c.fee ? '<th>扣手續費後</th>' : ''}<th>打平勝率</th></tr></thead><tbody>${c.rows.map(r => `<tr><td data-l="止盈">${r.i + 1}：${fmtN(r.p, priceDp(r.p))}</td><td data-l="獲利距離">${fmtN(r.gain, priceDp(r.p))}（${fmtN(r.pct)}%${pipsOf(c.fx, r.gain)}）</td><td data-l="盈虧比"><b>${fmtN(r.rr)}：1</b></td>${c.fee ? `<td data-l="扣手續費後">${r.net > 0 ? `<b>${fmtN(r.net)}：1</b>` : '不夠付手續費'}</td>` : ''}<td data-l="打平勝率">${r.win === null ? '無法打平' : fmtN(r.win, 1) + '%'}</td></tr>`).join('')}</tbody></table></div>` : c.bad.length ? '' : '<p class="muted">再填止盈價，就會算出盈虧比。</p>'}
  ${c.avg ? `<p>各止盈平均分批出場：${c.fee ? '扣手續費後' : ''}平均盈虧比 <b>${fmtN(c.avg)}：1</b>（假設全部止盈都有到）</p>` : ''}
  ${c.size ? `<p>最多賠 ${fmtN(c.loss)} 時，倉位約 <b>${fmtN(c.size, 6)}</b> 單位，名目價值約 <b>${fmtN(c.size * c.e)}</b>${c.fx ? `，約 <b>${fmtN(c.size / c.fx.lot, 2)}</b> 標準手（1 手 = ${fmtN(c.fx.lot)} ${c.fx.unit}；願意賠的金額要用 ${c.fx.quote} 算）` : ''}</p>` : ''}`;
}
const tIn = (t, k, label, ph = '') => `<label class="fld"><span class="lab">${label}</span><input data-tf="${k}" inputmode="decimal" value="${esc(t[k])}" placeholder="${ph}"></label>`;
function tradeCard(t, i) {
  return `<section class="chap trade" data-trade="${t.id}"><div class="chap-h"><span>第 ${i + 1} 筆</span><input data-tf="name" value="${esc(t.name)}" placeholder="商品與週期，例：EURUSD 15m、ETH 1 小時" aria-label="商品與週期"><button type="button" class="link" data-act="tpDel">刪除</button></div>
  <div class="grid"><div class="full">${groupHTML(t.files, { key: 'tp.' + t.id, cols: V.rec.cols[t.id] || 3 })}</div>
  <div class="fld full"><div class="seg">${[['long', '做多'], ['short', '做空']].map(o => `<label><input type="radio" name="side_${t.id}" data-side="${o[0]}" ${t.side === o[0] ? 'checked' : ''}><span>${o[1]}</span></label>`).join('')}</div></div>
  ${tIn(t, 'entry', '進場價')}${tIn(t, 'stop', '停損價')}${t.targets.map((x, j) => `<div class="fld"><label><span class="lab">止盈 ${j + 1}</span><input data-tg="${j}" inputmode="decimal" value="${esc(x)}"></label>${t.targets.length > 1 ? `<button type="button" class="link" data-act="tgDel" data-n="${j}">移除止盈 ${j + 1}</button>` : ''}</div>`).join('')}
  <div class="full"><button type="button" class="btn" data-act="tgAdd">＋ 新增止盈</button></div>${tIn(t, 'fee', '單邊手續費率 %（選填）', '例：0.05')}${tIn(t, 'loss', '這筆最多願意賠多少（選填）', '用計價幣別，例：50')}</div><div class="tr-out" role="status">${tradeResult(t)}</div></section>`;
}
const tradesHTML = () => `${V.rec.trades.map(tradeCard).join('')}<button type="button" class="btn" data-act="tpAdd">＋ 新增盈虧比計算</button> <button type="button" class="btn" data-act="levels">🎯 從筆記帶入價位</button>${V.rec.trades.length ? '<p class="muted">計算結果只供記錄與比較，不是買賣建議。未計入滑價與資金費率。</p>' : ''}`;
/* 閱讀與匯出：沒填的欄位不顯示；整筆都沒填、也沒有圖片就回傳空字串 */
const tradeRead = (t, i, cols) => {
  const has = v => String(v ?? '').trim();
  const px = [has(t.entry) && `進場 ${esc(t.entry)}`, has(t.stop) && `停損 ${esc(t.stop)}`, ...t.targets.map((x, j) => !(has(t.entry) && has(t.stop)) && has(x) && `止盈 ${j + 1} ${esc(x)}`)].filter(Boolean);
  if (!px.length && !t.targets.some(has) && !t.files.length) return '';
  return `<h3>第 ${i + 1} 筆　${esc(t.name)}</h3>${t.files.length ? groupHTML(t.files, { key: 'tp.' + t.id, cols: cols || 3, edit: false }) : ''}${px.length ? `<p>${t.side === 'short' ? '做空' : '做多'}　${px.join('　')}</p>` : ''}${calcTrade(t).msg ? '' : `<div class="tr-out">${tradeResult(t)}</div>`}`;
};
const tradeOf = el => V.rec.trades.find(t => t.id === el.closest('[data-trade]').dataset.trade);
const reTrades = () => { redraw('trades', tradesHTML()); dirty(); };
document.addEventListener('input', e => {
  const d = e.target.dataset; if (!V || !(d.tf || d.tg || d.side)) return; const t = tradeOf(e.target);
  if (d.tf) t[d.tf] = e.target.value; else if (d.tg) t.targets[+d.tg] = e.target.value; else t.side = d.side;
  $('.tr-out', e.target.closest('.trade')).innerHTML = tradeResult(t); dirty();
});
Object.assign(ACT, {
  tpAdd() { V.rec.trades.push(newTrade()); reTrades(); $$('.trade .chap-h input').pop().focus(); },
  async tpDel(b) { const t = tradeOf(b); if ((t.entry || t.files.length) && !await confirmDlg('刪除這筆計算？', '價位和圖片會從這篇筆記移除。', '刪除計算')) return; V.rec.trades = V.rec.trades.filter(x => x !== t); reTrades(); },
  tgAdd(b) { const t = tradeOf(b); t.targets.push(''); reTrades(); $$(`[data-trade="${t.id}"] [data-tg]`).pop().focus(); },
  tgDel(b) { tradeOf(b).targets.splice(+b.dataset.n, 1); reTrades(); }
});

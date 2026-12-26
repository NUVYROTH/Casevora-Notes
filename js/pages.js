/* 首頁、清單、搜尋、備份、回收桶、設定、使用說明 */
'use strict';
const FLT = {};
/* 開單勝率與盈虧比：盈虧比用每張單的實際盈虧比（R，虧損是負數），算平均與合計。開單勝率：本月、本季、今年，下面可以選年份看以前的。勝 ÷（勝＋敗）：止盈和賺錢的手動出場算勝，止損和賠錢的手動出場算敗，保本和沒填結果的不算；日期看出場日期，沒填就看進場日期 */
let WIN_Y = 0, WIN_OPEN = false;
const winDate = r => r.f.exitDate || r.f.date || '';
function winOf(y, from = 1, to = 12) {
  const L = live('ticket').filter(r => { const d = winDate(r), m = +d.slice(5, 7); return +d.slice(0, 4) === y && m >= from && m <= to; });
  const win = L.filter(r => isWin(r)).length, lose = L.filter(r => isLoss(r)).length;
  const R = L.filter(inRate).map(r => rrOf(r.f, 'realRR')).filter(v => v !== null), sum = R.reduce((a, v) => a + v, 0), rTxt = v => R.length ? `${v > 0.004 ? '+' : v < -0.004 ? '−' : ''}${Math.abs(v).toLocaleString('zh-TW', { maximumFractionDigits: 2 })} R` : '—';
  const P = L.filter(r => r.f.result || r.f.status === ST_DONE).map(pnlOf).filter(v => v !== null), u = Math.round(P.reduce((a, v) => a + v, 0) * 100) / 100;
  const uTxt = P.length ? `${u > 0 ? '+' : u < 0 ? '−' : ''}${Math.abs(u).toLocaleString('zh-TW', { maximumFractionDigits: 2 })} U` : '—';
  return { win, lose, rate: win + lose ? Math.round(win / (win + lose) * 100) + '%' : '—', avg: rTxt(sum / R.length), sum: rTxt(sum), u: uTxt, uc: !P.length ? '' : u > 0 ? 'pos' : u < 0 ? 'neg' : '' };
}
function winPanel() {
  const t = ymd(), now = +t.slice(0, 4), m = +t.slice(5, 7), q = Math.ceil(m / 3), y = WIN_Y || now;
  const years = [...new Set([now, y, ...live('ticket').map(r => +winDate(r).slice(0, 4)).filter(Boolean)])].sort((a, b) => b - a);
  const card = (name, w) => `<div><span>${name}</span><strong>${w.rate}</strong><small>${w.win} 勝 ${w.lose} 敗</small><b class="wu ${w.uc}">${w.u}</b><em>盈虧比 <b>${w.avg}</b></em><small>合計 ${w.sum}</small></div>`;
  const row = (name, w, c = '') => `<tr class="${c}"><th scope="row">${name}</th><td><b>${w.rate}</b></td><td>${w.win}勝${w.lose}敗</td><td class="${w.uc}"><b>${w.u}</b></td><td><b>${w.avg}</b></td><td>${w.sum}</td></tr>`;
  const table = (title, rows) => `<table><caption>${title}</caption><thead><tr><th>期間</th><th>勝率</th><th>勝敗</th><th>賺多少 U</th><th>盈虧比</th><th>合計</th></tr></thead><tbody>${rows}</tbody></table>`;
  return `<section class="winrate" aria-label="勝率與盈虧比"><h2>🏆 我的勝率與盈虧比</h2>
  <details ${WIN_OPEN ? 'open' : ''}><summary>📅 看以前的月、季、年</summary><label>年份 <select data-winy>${years.map(v => `<option value="${v}" ${v === y ? 'selected' : ''}>${v} 年</option>`).join('')}</select></label>
  ${table('全年', row(`${y} 年`, winOf(y)))}${table('每季', [1, 2, 3, 4].map(i => row(`Q${i}（${i * 3 - 2}–${i * 3} 月）`, winOf(y, i * 3 - 2, i * 3))).join(''))}${table('每月', Array.from({ length: 12 }, (_, i) => row(`${i + 1} 月`, winOf(y, i + 1, i + 1))).join(''))}</details>
  <div class="wcards">${card(`本月（${m} 月）`, winOf(now, m, m))}${card(`本季（Q${q}）`, winOf(now, q * 3 - 2, q * 3))}${card(`今年（${now}）`, winOf(now))}</div><p class="muted">賺多少 U 是這段期間已出場的單加起來（有填損益金額用損益金額，沒填就用本金和槓桿算）。勝率：止盈和賺錢的手動出場算勝，止損和賠錢的手動出場算敗，保本不算。贈金、倉位券、理財不算勝率和盈虧比；贈金、倉位券賺的照算，虧損由平台承擔（算 0）。盈虧比是有填進場、停損、出場價的單平均，虧損算負數；合計是全部加起來。</p></section>`;
}
document.addEventListener('change', e => { if (!e.target.matches('[data-winy]')) return; WIN_Y = +e.target.value; WIN_OPEN = true; e.target.closest('.winrate').outerHTML = winPanel(); });
document.addEventListener('toggle', e => { if (e.target.closest?.('.winrate')) WIN_OPEN = e.target.open; }, true);
/* 本金紀錄：匯入（出金是匯出）交易所的錢，和勝率分開記 */
let FUND_OPEN = false;
const uFmt = v => v.toLocaleString('zh-TW', { maximumFractionDigits: 2 });
function fundPanel() {
  const L = [...CFG.funds].sort((a, b) => b.date.localeCompare(a.date)), sum = out => Math.round(L.filter(x => x.out === out).reduce((a, x) => a + x.amt, 0) * 100) / 100;
  const inn = sum(false), out = sum(true);
  return `<details class="filters funds" ${FUND_OPEN ? 'open' : ''}><summary>💰 本金紀錄<span class="muted">　累計匯入 <b>${uFmt(inn)}</b> U${out ? `，匯出 <b>${uFmt(out)}</b> U` : ''}</span></summary>
  <button type="button" class="btn pri" data-act="fundAdd">＋ 記一筆</button>
  ${L.length ? `<div class="tscroll"><table class="stdl"><thead><tr><th>日期</th><th>類別</th><th class="num">金額（U）</th><th>備註</th><th></th></tr></thead><tbody>${L.map(x => `<tr><td>${showDate(x.date)}</td><td>${x.out ? '匯出' : '匯入'}</td><td class="num ${x.out ? 'down' : 'up'}">${x.out ? '−' : '+'}${uFmt(x.amt)}</td><td class="fnote">${esc(x.note)}</td><td><button type="button" class="link" data-act="fundDel" data-id="${esc(x.id)}">刪除</button></td></tr>`).join('')}</tbody></table></div>
  <p class="muted small">淨投入（匯入－匯出）：<b>${uFmt(Math.round((inn - out) * 100) / 100)} U</b></p>` : '<p class="muted small">還沒有紀錄。每次把錢匯進交易所，按「＋ 記一筆」。</p>'}</details>`;
}
const drawFunds = () => { const el = $('.funds'); if (el) el.outerHTML = fundPanel(); };
document.addEventListener('toggle', e => { if (e.target.classList?.contains('funds')) FUND_OPEN = e.target.open; }, true);
Object.assign(ACT, {
  async fundAdd() {
    const { v, data } = await dialog({ title: '記一筆本金', body: `<div class="seg"><label><input type="radio" name="dir" value="in" checked><span>匯入</span></label><label><input type="radio" name="dir" value="out"><span>匯出</span></label></div><label>金額（U）<input name="amt" inputmode="decimal" autocomplete="off" autofocus></label><label>日期<input name="date" type="date" value="${ymd()}"></label><label>備註（選填）<input name="note" maxlength="60" placeholder="例：台幣買 USDT"></label>`, buttons: [['ok', '存好', 'pri']] });
    if (v !== 'ok') return;
    const amt = parseFloat(String(data.amt || '').normalize('NFKC').replace(/[,\s]/g, ''));
    if (!(amt > 0)) return toast('金額要填大於 0 的數字', 'bad');
    CFG.funds.push({ id: uid('m'), date: data.date || ymd(), out: data.dir === 'out', amt, note: (data.note || '').trim() });
    FUND_OPEN = true; CFG.lastChange = Date.now(); await saveCfg(); drawFunds(); toast('已記下');
  },
  async fundDel(b) {
    const x = CFG.funds.find(f => f.id === b.dataset.id); if (!x || !await confirmDlg('刪除這筆本金紀錄？', `${showDate(x.date)} ${x.out ? '匯出' : '匯入'} ${uFmt(x.amt)} U`, '刪除')) return;
    CFG.funds = CFG.funds.filter(f => f !== x); CFG.lastChange = Date.now(); await saveCfg(); drawFunds();
  }
});
const badge = r => r.type === 'ticket' ? `<span class="st ${STATUS_CLS[r.f.status]}">${esc(r.f.status)}</span>${isOverdue(r) ? '<span class="st s-late">逾期</span>' : ''}` : '';
const mini = (r, k) => `<li><a href="#/${r.type}/${r.id}"><span class="dot m-${r.type}"></span><span class="t">${esc(titleOf(r))}</span>${badge(r)}<time>${showDT(r[k]).slice(5)}</time></a></li>`;
const head = (icon, t, right = '') => `<div class="ph"><h1><span aria-hidden="true">${icon}</span> ${t}</h1><div class="btns">${right}${zoomBox()}</div></div>` + (['首頁', '直播重點', '上課重點', '開單紀錄', '資料與備份'].includes(t) ? importantBar() : '');
const zoomBox = () => `<span class="zoombox" role="group" aria-label="整個畫面縮小或放大"><button type="button" class="btn" data-act="zoomOut" aria-label="畫面縮小" title="畫面縮小">－</button><button type="button" class="btn zv" data-act="zoomReset" title="回到 100%">${zoomNow()}%</button><button type="button" class="btn" data-act="zoomIn" aria-label="畫面放大" title="畫面放大">＋</button></span>`;
const newBtn = m => `<a class="btn pri m-${m}" href="#/${m}/new">＋ 新增${MODULES[m].unit}</a>`;
function backupNote() {
  if (!REC.size) return ''; const d = CFG.lastBackup ? Math.floor((Date.now() - CFG.lastBackup) / 864e5) : -1;
  if (CFG.lastChange <= CFG.lastBackup || (d >= 0 && d < 7)) return '';
  return `<div class="alert"><p>${d < 0 ? '資料還沒有備份過。' : `距離上次備份已經 ${d} 天，之後又有新的修改。`}筆記只存在這個瀏覽器，清除瀏覽資料就會消失。</p><button class="btn" data-act="backup">下載備份</button></div>`;
}
const PAGES = {
  home() {
    const all = live(), T = live('ticket'), done = T.filter(r => r.f.status === ST_DONE).length, todo = T.filter(r => r.f.status === STATUS[1]).length, win = T.filter(r => isWin(r)).length, lose = T.filter(r => isLoss(r)).length, late = T.filter(isOverdue).sort((a, b) => dueOf(a) < dueOf(b) ? -1 : 1);
    const top = L => [...L].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6), todos = live('live').flatMap(r => (r.todos || []).filter(t => !t.done).map(t => [r, t]));
    const stat = (n, l, h, c = '', i = '') => `<a href="${h}" class="${c}"><strong>${n}</strong><span>${l}</span><i aria-hidden="true">${i}</i></a>`;
    const list = (types, none) => { const L = all.filter(r => types.includes(r.type)); return L.length ? `<ul class="mini">${top(L).map(r => mini(r, 'createdAt')).join('')}</ul>` : `<p class="muted">${none}</p>`; };
    return head('🏠', '首頁') + backupNote() + `<div class="stats">${stat(live('live').length, '直播筆記', '#/live', 'm-live', '📺')}${stat(live('class').length, '上課筆記', '#/class', 'm-class', '🎓')}${stat(T.length, '交易單總數', '#/ticket', 'm-ticket', '📋')}${stat(todo, '持倉中', '#/ticket?st=' + STATUS[1], 'm-ticket', '⏳')}${stat(done, '已出場', '#/ticket?st=' + ST_DONE, 'm-ticket', '✅')}${stat(win + lose ? Math.round(win / (win + lose) * 100) + '%' : '—', '勝率', '#/ticket?st=' + ST_DONE, 'm-ticket', '🏆')}</div>
    <div class="btns quick">${Object.keys(MODULES).map(newBtn).join('')}<button type="button" class="btn quickbtn" data-act="quickTicket">⚡ 快速開單</button></div>
    ${late.length ? `<section class="panel late-p"><h2>逾期未完成（${late.length}）</h2><ul class="mini">${late.slice(0, 6).map(r => `<li><a href="#/ticket/${r.id}"><span class="dot m-ticket"></span><span class="t">${esc(titleOf(r))}</span><span class="late">期限 ${showDate(dueOf(r))}</span></a></li>`).join('')}</ul></section>` : ''}
    <div class="duo"><section class="panel"><h2>最近新增・開單</h2>${list(['ticket'], '還沒有交易單。按「⚡ 快速開單」開始。')}</section><section class="panel"><h2>最近新增・直播、上課</h2>${list(['live', 'class'], '還沒有直播或上課筆記。')}</section></div>
    ${todos.length ? `<section class="panel"><h2>直播待執行事項（${todos.length}）</h2><ul class="mini">${todos.slice(0, 8).map(([r, t]) => `<li><a href="#/live/${r.id}"><span class="t">☐ ${esc(t.t)}</span><span class="muted">${esc(titleOf(r))}</span></a></li>`).join('')}</ul></section>` : ''}`;
  },
  list(m, qs) {
    const M = MODULES[m], f = FLT[m] || (FLT[m] = { q: '', cat: '', tag: '', y: '', mo: '', d: '', st: '', unit: '', owner: '', sort: 'event', dir: 'desc', grp: '' });
    if (qs.has('st')) { Object.assign(f, { q: '', cat: '', tag: '', y: '', mo: '', d: '', unit: '', owner: '', st: qs.get('st') }); }
    const all = live(m), opt = (vals, cur, any) => `<option value="">${any}</option>` + [...new Set([...vals, ...(cur ? [cur] : [])].filter(Boolean))].map(v => `<option ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');
    const uniq = k => all.map(r => r.f[k]), n = s => s === '逾期' ? all.filter(isOverdue).length : s === '未結案' ? all.filter(r => r.f.status !== '已結案').length : all.filter(r => r.f.status === s).length;
    return head(M.icon, M.name, m === 'ticket' ? '' : newBtn(m)) + (m === 'ticket' ? winPanel() + fundPanel() : '') + `<div id="lst" data-m="${m}">${m === 'ticket' ? `<div class="chiprow"><div class="chips" role="group" aria-label="依狀態篩選">${['', ...STATUS].map(s => `<button data-act="chip" data-v="${s}" class="${f.st === s ? 'on' : ''}">${s || '全部'} ${s ? n(s) : all.length}</button>`).join('')}</div><div class="btns chipact"><button type="button" class="btn quickbtn" data-act="quickTicket">⚡ 快速開單</button>${newBtn(m)}</div></div>` : ''}
    <details class="filters" ${innerWidth > 900 || f.cat || f.tag || f.y || f.mo || f.d || f.unit || f.owner ? 'open' : ''}><summary>篩選與排序</summary><div class="fbar"><input data-f="q" type="search" value="${esc(f.q)}" placeholder="${m === 'ticket' ? '交易編號、商品或關鍵字' : '關鍵字'}" aria-label="關鍵字"><select data-f="cat" aria-label="分類">${opt([...CFG.cats[m], ...uniq('cat')], f.cat, m === 'ticket' ? '所有類別' : '所有分類')}</select>
    ${m === 'ticket' ? `<select data-f="unit" aria-label="商品">${opt(uniq('item'), f.unit, '所有商品')}</select><select data-f="owner" aria-label="結果">${opt([...RESULTS, ...uniq('result')], f.owner, '所有結果')}</select>` : ''}<select data-f="tag" aria-label="標籤">${opt(all.flatMap(r => r.tags), f.tag, '所有標籤')}</select>
    ${ymdSelects(f, 'f', M.dateLabel, yearList(all))}
    <select data-f="grp" aria-label="分組"><option value="">不分組</option>${Object.entries(GRP).map(([k, g]) => `<option value="${k}" ${f.grp === k ? 'selected' : ''}>${g[0]}分組</option>`).join('')}</select><select data-f="sort" aria-label="排序">${[['event', '依' + M.dateLabel], ['createdAt', '依新增日期'], ['updatedAt', '依修改日期']].map(o => `<option value="${o[0]}" ${o[0] === f.sort ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><select data-f="dir" aria-label="排序方向"><option value="desc" ${f.dir === 'desc' ? 'selected' : ''}>新的在前</option><option value="asc" ${f.dir === 'asc' ? 'selected' : ''}>舊的在前</option></select><button class="link" data-act="clearF">清除條件</button></div></details>${pickBar(m)}<div id="rows">${rowsHTML(m)}</div></div>`;
  },
  search(_, qs) {
    const q = (qs.get('q') || '').trim(), S = SFLT, any = q || S.y || S.mo || S.d, hit = any ? live().filter(r => (!q || matches(r, q)) && ymdHit(dateOf(r), S)).sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || b.updatedAt - a.updatedAt) : [];
    const when = [S.y && S.y + ' 年', S.mo && +S.mo + ' 月', S.d && +S.d + ' 日'].filter(Boolean).join('');
    return head('🔍', '搜尋結果') + `<div class="filters sdate"><div class="fbar"><input data-sq type="search" value="${esc(q)}" placeholder="關鍵字（可以不填）" aria-label="搜尋關鍵字">${ymdSelects(S, 'sf', '日期', yearList())}<button class="btn" data-act="sGo">搜尋</button>${S.y || S.mo || S.d ? '<button class="link" data-act="sClear">清除日期</button>' : ''}</div></div>` + (hit.length ? pickBar() : '') + (any ? `<p class="muted cnt">${q ? `「${esc(q)}」` : ''}${when ? (q ? '，' : '') + when : ''}找到 ${hit.length} 筆。${hit.length ? '' : '換個關鍵字或日期再試。'}</p>` + Object.keys(MODULES).map(m => { const h = hit.filter(r => r.type === m); return h.length ? `<h2 class="grp">${MODULES[m].icon} ${MODULES[m].name}（${h.length}）</h2><ul class="rows m-${m}">${h.map(r => rowHTML(r, q)).join('')}</ul>` : ''; }).join('') : '<p class="muted cnt">輸入關鍵字，或選年、月、日，可以同時搜尋三種筆記。多個關鍵字用空格分開。</p>');
  },
  async data() {
    const est = await navigator.storage?.estimate?.().catch(() => null), kept = await navigator.storage?.persisted?.().catch(() => false);
    return head('🗂️', '資料與備份') + `<section class="panel"><h2>資料存在哪裡</h2><p>筆記、圖片和附件都存在<b>這台裝置的這個瀏覽器</b>裡（IndexedDB），不會上傳。GitHub Pages 只負責提供網頁，沒有雲端資料庫，所以換手機、換電腦或換瀏覽器，都看不到這裡的資料。</p>
    <p>目前共 ${REC.size} 筆紀錄${est ? `，這個網域約使用 ${showSize(est.usage || 0)}` : ''}。${kept ? '瀏覽器已答應長期保留資料。' : ''}</p>${kept || !navigator.storage?.persist ? '' : '<button class="btn" data-act="persist">請瀏覽器長期保留資料</button>'}</section>
    <section class="panel"><h2>完整備份</h2><p>把所有文字、圖片、附件和設定存成一個 JSON 檔。${CFG.lastBackup ? `上次備份：${showDT(CFG.lastBackup)}。` : '還沒有備份過。'}</p><button class="btn pri" data-act="backup">下載備份</button></section>
    <section class="panel"><h2>還原備份</h2><p>選擇備份檔後，可以先看內容，再決定合併或完全取代。單筆匯出的 JSON、本網站匯出的 PDF 也可以從這裡匯入。</p><button class="btn" data-act="restore">選擇備份檔</button></section>
    <section class="panel"><h2>跨裝置同步</h2><p>尚未啟用。要在另一台裝置使用，請先下載備份，再到那台裝置還原。</p></section>`;
  },
  trash() {
    const L = [...REC.values()].filter(r => r.deletedAt).sort((a, b) => b.deletedAt - a.deletedAt);
    return head('🗑️', '回收桶', L.length ? '<button class="btn danger" data-act="emptyTrash">清空回收桶</button>' : '') + (L.length ? `<ul class="rows">${L.map(r => `<li class="trow"><span class="t">${MODULES[r.type].icon} ${esc(titleOf(r))}</span><span class="muted">刪除於 ${showDT(r.deletedAt)}</span><button class="btn" data-act="untrash" data-id="${r.id}">還原</button><button class="btn danger" data-act="kill" data-id="${r.id}">永久刪除</button></li>`).join('')}</ul>` : '<p class="muted">回收桶是空的。刪除的紀錄會先放在這裡。</p>');
  },
  settings() {
    fontPreviewLink();
    const lk = (on, inner, act, v, st = '') => `<button type="button" class="lk ${on ? 'on' : ''}" data-act="${act}" data-v="${v}" ${st} aria-pressed="${on}">${inner}${on ? '<em>✓ 使用中</em>' : ''}</button>`;
    const looks = `<section class="panel"><h2>外觀</h2><p class="muted">色調和字體只存在這台裝置，換手機或電腦要再選一次。</p>
    <h3>色調（每種都有自己的小吉祥物）</h3><div class="looks">${Object.entries(THEMES).map(([k, T]) => lk(LOOK.theme === k, `<img src="${petSrc(k)}" alt="" width="76" height="76"><b style="color:${T.brandD}">${T.n}</b><span class="pill" style="background:${T.soft};color:${T.brandD}">${T.pet}</span><span class="sw">${T.sw.map(c => `<i style="background:${c}"></i>`).join('')}</span><small>🐾 ${T.tag}</small>`, 'setTheme', k, `style="--lk:${T.brand};background:${T.bg}"`)).join('')}</div>
    <h3>字體</h3><div class="looks fonts">${Object.entries(FONTS).map(([k, F]) => lk(LOOK.font === k, `<span class="ic">${F.ic}</span><span class="pv" style='font-family:${F.pcss || F.css}'>0123456789</span><b>${F.n}</b><small>${F.d}</small>`, 'setFont', k)).join('')}</div>${bgSetHTML()}</section>`;
    return head('⚙️', '設定') + looks + `<section class="panel"><h2>一般</h2><div class="grid"><label class="fld"><span class="lab">交易編號開頭（選填，留空就是 20261223-001）</span><input data-cfg="ticketPrefix" value="${esc(CFG.ticketPrefix)}" maxlength="12"></label><label class="fld"><span class="lab">做多、做空的顏色</span><select data-cfg="sideColor">${[['gl', '做多綠、做空紅'], ['rl', '做多紅、做空綠']].map(o => `<option value="${o[0]}" ${(CFG.sideColor || 'gl') === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label><label class="fld"><span class="lab">文字大小</span><select data-cfg="fontSize">${[['s', '小'], ['m', '標準'], ['l', '大'], ['xl', '特大']].map(o => `<option value="${o[0]}" ${CFG.fontSize === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label></div><label class="opt"><input type="checkbox" data-cfg="compress" ${CFG.compress ? 'checked' : ''}><span><b>自動縮小大張照片</b><br>超過 1.5 MB 或長邊超過 2400 像素的照片會縮小再存。需要保留原始檔時請關閉。</span></label></section>
    <section class="panel"><h2>分類</h2>${Object.keys(MODULES).map(m => `<h3>${MODULES[m].icon} ${MODULES[m].name}</h3><div class="tags">${CFG.cats[m].map(c => `<span class="tag">${esc(c)}<button data-act="catDel" data-m="${m}" data-c="${esc(c)}" aria-label="移除分類 ${esc(c)}">×</button></span>`).join('')}<button class="btn" data-act="catAdd" data-m="${m}">＋ 新增分類</button></div>`).join('')}<p class="muted">移除分類不會改動已經使用它的紀錄。</p></section>
    <section class="panel"><h2>行情筆記</h2><div class="grid"><label class="fld full"><span class="lab">範本的預設商品（用頓號分開，順序就是筆記裡的順序）</span><input data-cfg="assets" value="${esc(CFG.assets)}"></label></div><h3>常用頻道或社群</h3><div class="tags">${CFG.hosts.map((c, i) => `<span class="tag">${esc(c)}<button data-act="hostDel" data-i="${i}" aria-label="移除 ${esc(c)}">×</button></span>`).join('') || '<span class="muted">在上課重點的「頻道或社群」按「＋ 新增常用」加入。</span>'}</div><h3>常用講者</h3><div class="tags">${CFG.speakers.map((c, i) => `<span class="tag">${esc(c)}<button data-act="speakerDel" data-i="${i}" aria-label="移除 ${esc(c)}">×</button></span>`).join('')}<button class="btn" data-act="speakerAdd">＋ 新增</button></div><p class="muted">直播主講者、上課講師會列出這些，點一下就填入。</p><h3>常用進場依據</h3><div class="tags">${CFG.setups.map((c, i) => `<span class="tag">${esc(c)}<button data-act="setupDel" data-i="${i}" aria-label="移除 ${esc(c)}">×</button></span>`).join('')}<button class="btn" data-act="setupAdd">＋ 新增</button></div><p class="muted">交易單的「進場依據」會列出這些，點一下就加入。</p></section>
    ${termsSetHTML()}
    `;
  },
  help() {
    return head('❓', '使用說明') + helpPage();
  }
};
/* 年、月、日三個下拉選單；月和日可以單獨選（例如每年的 12 月） */
const SFLT = { y: '', mo: '', d: '' };
function ymdSelects(f, attr, label, years) {
  const o = (v, cur, t) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${t}</option>`;
  return `<span class="ymd" role="group" aria-label="${esc(label)}"><span class="ymdl">${esc(label)}</span><select data-${attr}="y" aria-label="年">${o('', f.y, '所有年份')}${years.map(y => o(y, f.y, y + ' 年')).join('')}</select><select data-${attr}="mo" aria-label="月">${o('', f.mo, '所有月份')}${Array.from({ length: 12 }, (_, i) => { const v = String(i + 1).padStart(2, '0'); return o(v, f.mo, (i + 1) + ' 月'); }).join('')}</select><select data-${attr}="d" aria-label="日">${o('', f.d, '所有日期')}${Array.from({ length: 31 }, (_, i) => { const v = String(i + 1).padStart(2, '0'); return o(v, f.d, (i + 1) + ' 日'); }).join('')}</select></span>`;
}
const ymdHit = (ds, f) => { ds = ds || ''; return (!f.y || ds.slice(0, 4) === f.y) && (!f.mo || ds.slice(5, 7) === f.mo) && (!f.d || ds.slice(8, 10) === f.d); };
function filterRows(m) {
  const f = FLT[m], M = MODULES[m], key = r => f.sort === 'event' ? (r.f[M.dateKey] || '') : r[f.sort];
  return live(m).filter(r => (!f.st || (f.st === '逾期' ? isOverdue(r) : f.st === '未結案' ? r.f.status !== '已結案' : r.f.status === f.st)) && (!f.cat || r.f.cat === f.cat) && (!f.unit || r.f.item === f.unit) && (!f.owner || r.f.result === f.owner) && (!f.tag || r.tags.includes(f.tag))
    && ymdHit(r.f[M.dateKey], f) && (!f.q.trim() || matches(r, f.q)))
    .sort((a, b) => { const x = key(a), y = key(b), c = x < y ? -1 : x > y ? 1 : a.createdAt - b.createdAt; return f.dir === 'asc' ? c : -c; });
}
function rowsHTML(m) {
  const L = filterRows(m); if (!live(m).length) return `<div class="empty"><p>還沒有${MODULES[m].unit}。</p>${newBtn(m)}</div>`;
  return L.length ? `<p class="muted cnt">共 ${L.length} 筆</p>${groupRowsHTML(m, L, FLT[m].q)}` : '<p class="empty">沒有符合條件的紀錄。試著清除條件，或換個關鍵字。</p>';
}
function rowHTML(r, q) {
  const M = MODULES[r.type], bits = [showDate(r.f[M.dateKey]), r.f.cat, ...M.metaKeys.map(k => r.f[k]), ...extraTags(r)].filter(Boolean);
  return `<li class="row${PICK.has(r.id) ? ' picked' : ''}">${pickBox(r)}<a href="#/${r.type}/${r.id}"><span class="t">${r.type === 'ticket' ? `<span class="no">${hl(r.f.no, q)}</span>` : ''}${hl(titleOf(r), q)}${rowPL(r)}</span><span class="bd">${badge(r)}</span><span class="meta">${bits.map(b => { const c = r.type !== 'ticket' ? '' : b === r.f.result && RES_CLS[b] ? RES_CLS[b] : b === r.f.side && SIDE_CLS[b] ? SIDE_CLS[b] : b === r.f.cat ? catCls(b) : extraTags(r).includes(b) ? 'r-extra' : ''; return `<span${c ? ` class="rtag ${c}"` : ''}>${hl(b, q)}</span>`; }).join('')}${r.type === 'ticket' && dueOf(r) ? `<span class="${isOverdue(r) ? 'late' : ''}">期限 ${showDate(dueOf(r))}</span>` : ''}</span>${q ? `<span class="snip">${snippet(r, q)}</span>` : ''}${r.tags.length ? `<span class="tags">${r.tags.map(t => `<span class="tag">${hl(t, q)}</span>`).join('')}</span>` : ''}</a><button class="link" data-act="rowDel" data-id="${r.id}" aria-label="刪除 ${esc(titleOf(r))}">刪除</button></li>`;
}
/* 清單上幣種右邊的盈虧：已出場的單，有填損益金額用它，沒填就用本金和槓桿算；賺綠、虧紅 */
function rowPL(r) { if (r.type !== 'ticket' || !(r.f.result || r.f.status === ST_DONE) || typeof pnlOf !== 'function') return ''; const v = pnlOf(r); if (v === null) return ''; return `<span class="rpl ${v > 0 ? 'pos' : v < 0 ? 'neg' : 'zero'}">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('zh-TW', { maximumFractionDigits: 2 })} U</span>`; }
function hl(s, q) { s = String(s || ''); const w = (q || '').trim().split(/\s+/).filter(Boolean).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); if (!w.length) return esc(s); return s.split(new RegExp(`(${w.join('|')})`, 'gi')).map((x, i) => i % 2 ? `<mark>${esc(x)}</mark>` : esc(x)).join(''); }
function snippet(r, q) { const t = searchText(r).replace(/\n/g, '　'), i = t.toLowerCase().indexOf(q.trim().toLowerCase().split(/\s+/)[0]); const a = Math.max(0, i - 24); return (a ? '…' : '') + hl(t.slice(a, i + 70), q) + (t.length > i + 70 ? '…' : ''); }
Object.assign(ACT, {
  setTheme(b) { setLook('theme', b.dataset.v); route(); },
  setFont(b) { setLook('font', b.dataset.v); route(); },
  backup: () => backupAll().then(ok => ok && !V && route()), restore: restoreFlow,
  async persist() { const ok = await navigator.storage.persist(); toast(ok ? '瀏覽器會長期保留資料' : '瀏覽器暫時沒有同意。常用這個網站或裝到桌面後再試，並記得備份。', ok ? '' : 'bad'); route(); },
  chip(b) { const m = $('#lst').dataset.m; FLT[m].st = b.dataset.v; $$('.chips button').forEach(x => x.classList.toggle('on', x === b)); $('#rows').innerHTML = rowsHTML(m); },
  clearF() { const m = $('#lst').dataset.m; delete FLT[m]; location.hash.includes('?') ? location.hash = '#/' + m : route(); },
  rowDel: b => trashRecord(b.dataset.id),
  sGo() { const q = $('[data-sq]')?.value.trim() || ''; location.hash = '#/search' + (q ? '?q=' + encodeURIComponent(q) : ''); if (location.hash === shown) route(); },
  sClear() { Object.assign(SFLT, { y: '', mo: '', d: '' }); route(); },
  async untrash(b) { const r = clone(REC.get(b.dataset.id)); delete r.deletedAt; await saveRecord(r); toast('已還原'); route(); },
  async kill(b) { if (await confirmDlg('永久刪除？', `「${titleOf(REC.get(b.dataset.id))}」刪除後無法復原。`, '永久刪除')) { await purge([b.dataset.id]); route(); } },
  async emptyTrash() { const ids = [...REC.values()].filter(r => r.deletedAt).map(r => r.id); if (await confirmDlg('清空回收桶？', `${ids.length} 筆紀錄會永久刪除，無法復原。`, '全部永久刪除')) { await purge(ids); route(); } },
  async catAdd(b) { if (await newCategory(b.dataset.m)) route(); },
  async catDel(b) { CFG.cats[b.dataset.m] = CFG.cats[b.dataset.m].filter(c => c !== b.dataset.c); await saveCfg(); route(); }
});
const onFilter = e => { const k = e.target.dataset.f; if (!k || !$('#lst')) return; const m = $('#lst').dataset.m; FLT[m][k] = e.target.value; $('#rows').innerHTML = rowsHTML(m); };
document.addEventListener('input', onFilter);
document.addEventListener('change', e => { const k = e.target.dataset?.sf; if (!k) return; SFLT[k] = e.target.value; const q = $('[data-sq]')?.value.trim() || ''; location.hash = '#/search' + (q ? '?q=' + encodeURIComponent(q) : ''); if (location.hash === shown) route(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && 'sq' in e.target.dataset) ACT.sGo(); });
document.addEventListener('change', async e => { const k = e.target.dataset.cfg; if (!k) return; let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value.trim(); if (k === 'aiUrl' && v && !/^https:\/\/|^http:\/\/localhost[:/]/.test(v)) return toast('後端網址要用 https:// 開頭', 'bad'); if (k === 'aiUrl' && isChatSite(v)) { e.target.value = ''; CFG.aiUrl = ''; await saveCfg(); return toast('這裡不能填 ChatGPT 或 Claude 的網址。直接用「AI 整理」裡的「複製」就可以。', 'bad'); } CFG[k] = v; await saveCfg(); applyLook(); toast('設定已保存'); });

/* 設定 → 外觀 → 背景圖片（只存在這台裝置，不進備份檔） */
const bgSetHTML = () => `<h3>背景圖片</h3><p class="muted">可以放一張自己喜歡的圖當整頁背景，只存在這台裝置。</p><div class="bgset">${BGIMG ? `<img class="bgprev" src="${BGIMG}" alt="目前的背景">` : ''}<div class="btns"><button type="button" class="btn" data-act="bgPick">${BGIMG ? '換一張圖' : '選擇圖片'}</button>${BGIMG ? '<button type="button" class="btn danger" data-act="bgDel">移除背景</button>' : ''}<input type="file" id="bgFile" accept="image/*" class="hidepick" tabindex="-1" aria-hidden="true"></div>${BGIMG ? `<div class="sliders"><label class="fld"><span class="lab" id="lab-veil">${bgLab('veil')}</span><input type="range" min="0" max="90" step="5" value="${LOOK.veil}" data-look="veil"></label><label class="fld"><span class="lab" id="lab-clear">${bgLab('clear')}</span><input type="range" min="0" max="80" step="5" value="${LOOK.clear}" data-look="clear"></label></div>` : ''}</div>`;
const bgLab = k => k === 'veil' ? `背景淡化 ${LOOK.veil}%（越低，背景越清楚）` : `卡片透明度 ${LOOK.clear}%（越高，越看得到背景）`;
async function setBgFile(f) {
  if (!f || !/^image\//.test(f.type)) return toast('請選擇圖片檔', 'bad');
  try {
    const bmp = await createImageBitmap(f), s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    let q = .82, url = c.toDataURL('image/jpeg', q); while (url.length > 1.8e6 && q > .4) { q -= .12; url = c.toDataURL('image/jpeg', q); }
    localStorage.setItem(BG_KEY, url); BGIMG = url; paintLook(); toast('背景換好了'); route();
  } catch (e) { toast(e.name === 'QuotaExceededError' ? '圖片太大存不下，換一張小一點的圖試試' : '這張圖沒辦法當背景，換一張 JPG 或 PNG 試試', 'bad'); }
}
Object.assign(ACT, { bgPick() { $('#bgFile')?.click(); }, bgDel() { try { localStorage.removeItem(BG_KEY); } catch (e) { /* 無痕模式 */ } BGIMG = ''; paintLook(); toast('已移除背景'); route(); } });
document.addEventListener('change', e => { if (e.target.id === 'bgFile') { setBgFile(e.target.files[0]); e.target.value = ''; } });
document.addEventListener('input', e => { const k = e.target.dataset?.look; if (!k) return; setLook(k, e.target.value); const l = $('#lab-' + k); if (l) l.textContent = bgLab(k); });

Object.assign(ACT, {
  async setupAdd() { const { v, data } = await dialog({ title: '新增常用進場依據', body: '<label>名稱<input name="t" maxlength="30" autofocus></label>', buttons: [['ok', '新增', 'pri']] }); const t = (data.t || '').replace(/[,，、\n]/g, ' ').trim(); if (v !== 'ok' || !t || CFG.setups.includes(t)) return; CFG.setups.push(t); await saveCfg(); route(); },
  async setupDel(b) { CFG.setups.splice(+b.dataset.i, 1); await saveCfg(); route(); }
});

Object.assign(ACT, {
  async speakerAdd() { const { v, data } = await dialog({ title: '新增常用講者', body: '<label>講者名稱<input name="t" maxlength="30" autofocus></label>', buttons: [['ok', '新增', 'pri']] }); const t = (data.t || '').replace(/[,，、\n]/g, ' ').trim(); if (v !== 'ok' || !t || CFG.speakers.includes(t)) return; CFG.speakers.push(t); await saveCfg(); route(); },
  async hostDel(b) { CFG.hosts.splice(+b.dataset.i, 1); await saveCfg(); route(); },
  async speakerDel(b) { CFG.speakers.splice(+b.dataset.i, 1); await saveCfg(); route(); }
});

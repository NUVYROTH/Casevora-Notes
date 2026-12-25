/* 啟動、選單與頁面切換 */
'use strict';
const NAV = [['home', '🏠', '首頁'], ['live', '📺', '直播重點'], ['class', '🎓', '上課重點'], ['ticket', '📋', '開單紀錄'], ['stats', '📊', '統計分析']], NAV2 = [['data', '🗂️', '資料與備份'], ['trash', '🗑️', '回收桶'], ['settings', '⚙️', '設定'], ['help', '❓', '使用說明']];
const applyLook = () => { document.documentElement.dataset.fs = CFG.fontSize; document.documentElement.dataset.sc = CFG.sideColor === 'rl' ? 'rl' : 'gl'; applyZoom(); };
/* 整個畫面縮小／放大（只記在這台裝置） */
const ZOOMS = [60, 70, 80, 90, 100, 110, 125];
/* 筆記頁和其他頁面分開記：筆記裡縮小，首頁不會跟著變小 */
const zoomKey = () => /^#\/(live|class|ticket)\/[^?]/.test(location.hash) ? 'casevora-zoom' : 'casevora-zoom-page';
const zoomNow = () => { let z = 100; try { z = +localStorage.getItem(zoomKey()) || 100; } catch (e) { z = window[zoomKey()] || 100; } return ZOOMS.includes(z) ? z : 100; };
function applyZoom(z = zoomNow()) { const h = document.documentElement; h.style.zoom = z === 100 ? '' : String(z / 100); h.style.setProperty('--zm', String(z / 100)); h.classList.toggle('zoomed', z !== 100); $$('.zv').forEach(b => { b.textContent = z + '%'; }); }
function setZoom(d) {
  const i = ZOOMS.indexOf(zoomNow()), z = d === 0 ? 100 : ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + d))];
  try { localStorage.setItem(zoomKey(), String(z)); } catch (e) { window[zoomKey()] = z; }
  applyZoom(z); toast(`畫面 ${z}%`);
}
ACT.zoomOut = () => setZoom(-1); ACT.zoomIn = () => setZoom(1); ACT.zoomReset = () => setZoom(0);
function drawNav(cur) {
  const a = ([k, i, t]) => `<a href="#/${k}" class="n-${k} ${k === cur ? 'on' : ''}" ${k === cur ? 'aria-current="page"' : ''} title="${t}"><span aria-hidden="true">${i}</span><b>${t}</b></a>`;
  if (!$('#qfab')) document.body.insertAdjacentHTML('beforeend', '<button type="button" id="qfab" data-act="quickTicket" aria-label="快速開單"><span aria-hidden="true">⚡</span><b>快速開單</b></button>');
  $('#side').innerHTML = `<a class="sbrand" href="#/home" title="交易學習Notes 首頁"><img data-pet src="${petSrc()}" alt="" width="56" height="56"><span><b>交易學習Notes</b><small>外匯交易學習筆記</small></span></a><button type="button" class="sidetog" data-act="toggleSide" aria-label="收起或展開選單" title="收起／展開選單"><span aria-hidden="true">☰</span><b>收起選單</b></button><nav>${NAV.map(a).join('')}<button type="button" class="n-quick" data-act="quickTicket" title="⚡ 快速開單"><span aria-hidden="true">⚡</span><b>快速開單</b></button></nav><nav class="n2">${NAV2.map(a).join('')}</nav><p class="where">資料只存在這台裝置的這個瀏覽器</p>`;
  $('#pills').innerHTML = [...NAV, ...NAV2].filter(x => x[0] !== 'help').map(([k, i, t]) => `<a href="#/${k}" class="${k === cur ? 'on' : ''}" ${k === cur ? 'aria-current="page"' : ''}><span aria-hidden="true">${i}</span>${t}</a>`).join('');
  $('#pills .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  document.querySelectorAll('img[data-pet]').forEach(i => { i.src = petSrc(); });
  $('#bottom').innerHTML = NAV.map(([k, i, t]) => `<a href="#/${k}" class="${k === cur ? 'on' : ''}"><span aria-hidden="true">${i}</span>${t.slice(0, 2)}</a>`).join('') + '<button data-act="openSide"><span aria-hidden="true">☰</span>更多</button>';
}
Object.assign(ACT, { openSide() { document.body.classList.add('side'); }, closeSide() { document.body.classList.remove('side'); },
  toggleSide() { if (matchMedia('(max-width:820px)').matches) return ACT.closeSide(); const m = document.documentElement.classList.toggle('sidemini'); try { localStorage.setItem('casevoraNotes_side', m ? 'mini' : ''); } catch (e) { /* 存不了就只這次 */ } } });
try { if (localStorage.getItem('casevoraNotes_side') === 'mini') document.documentElement.classList.add('sidemini'); } catch (e) { /* 無痕模式 */ }
/* 手機版：長頁面的區塊收成一排標題，點一下才展開 */
const FOLD_OPEN = { stats: ['交易結果'], data: ['完整備份', '還原備份'], settings: [] }, FOLDED = new Map();
function foldPanels() {
  const page = (location.hash.slice(2) || 'home').split(/[/?]/)[0];
  if (!FOLD_OPEN[page] || !matchMedia('(max-width:820px)').matches) return;
  $$('#main section.panel:not(.fold)').forEach(p => {
    const h = p.querySelector(':scope > h2'); if (!h) return;
    const key = page + h.textContent, shut = FOLDED.has(key) ? FOLDED.get(key) : !FOLD_OPEN[page].some(t => h.textContent.includes(t));
    p.classList.add('fold'); p.classList.toggle('shut', shut); h.tabIndex = 0; h.setAttribute('role', 'button'); h.setAttribute('aria-expanded', String(!shut));
    const flip = () => { const s = p.classList.toggle('shut'); FOLDED.set(key, s); h.setAttribute('aria-expanded', String(!s)); };
    h.addEventListener('click', flip); h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  });
}
new MutationObserver(foldPanels).observe($('#main'), { childList: true, subtree: true });
let turn = 0, shown = '';
async function route() {
  const my = ++turn; await flush();
  if (my !== turn) return;
  if (V?.dirty && !await confirmDlg('這筆紀錄還沒有存到', '現在離開會失去最近的修改。', '仍要離開')) { history.replaceState(null, '', shown); return; }
  V = null; selectFig(null); freeURLs(); document.body.classList.remove('side');
  const [p, id] = (location.hash.slice(2) || 'home').split('?')[0].split('/'), prm = new URLSearchParams(location.hash.split('?')[1] || '');
  shown = location.hash || '#/home'; applyZoom(); drawNav(p); const M = $('#main');
  if (isType(p) && id) openRecord(p, id);
  else { const h = isType(p) ? PAGES.list(p, prm) : await (Object.prototype.hasOwnProperty.call(PAGES, p) && p !== 'list' ? PAGES[p] : PAGES.home)(p, prm); if (my !== turn) return; M.innerHTML = h + (p === 'help' ? '' : guideBox(isType(p) ? 'list_' + p : Object.prototype.hasOwnProperty.call(PAGES, p) && p !== 'list' ? p : 'home')); window.scrollTo(0, 0); }
  if (p !== 'search') $('#q').value = ''; else $('#q').value = prm.get('q') || '';
  const n = [...NAV, ...NAV2].find(x => x[0] === p); document.title = (n ? n[2] + '｜' : '') + '交易學習Notes';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act] && !b.disabled) { if (b.tagName === 'A' && !b.hasAttribute('href')) e.preventDefault(); ACT[b.dataset.act](b); return; } const im = e.target.closest('.reader figure[data-fid]'); if (im && e.target.tagName === 'IMG') zoomIn(im); });
$('#searchForm').addEventListener('submit', e => { e.preventDefault(); const q = $('#q').value.trim(); if (q) location.hash = '#/search?q=' + encodeURIComponent(q); });
addEventListener('hashchange', route);
addEventListener('pagehide', () => { keepDraft(); flush(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { keepDraft(); flush(); } else setToday(); });
addEventListener('beforeunload', e => { keepDraft(); if (V?.failed || V?.conflict) e.preventDefault(); });
const setToday = () => { const d = new Date(), t = $('#todayLabel'); t.textContent = `${d.getMonth() + 1} 月 ${d.getDate()} 日 星期${'日一二三四五六'[d.getDay()]}`; t.dateTime = ymd(d); };
if ('onmessage' in chan) chan.onmessage = async ({ data }) => {
  await loadAll(); TXT.clear();
  if (!V) return route();
  const cur = REC.get(V.rec.id); if (!V.isNew && !V.dirty && (data.all || data.id === V.rec.id) && (!cur || cur.rev !== V.rec.rev)) { toast('另一個分頁更新了這筆紀錄'); openRecord(V.rec.type, V.rec.id, V.mode); }
};
(async () => {
  try { await loadAll(); await recoverDraft(); }
  catch (e) { $('#main').innerHTML = `<h1>無法開啟筆記資料庫</h1><p>${esc(e.message || e)}</p><p>請確認沒有使用無痕視窗、瀏覽器允許儲存網站資料，再重新整理。</p>`; return; }
  applyLook(); setToday(); await route(); cleanFiles().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();

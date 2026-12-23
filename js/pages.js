/* 首頁、清單、搜尋、備份、回收桶、設定、使用說明 */
'use strict';
const FLT = {};
const badge = r => r.type === 'ticket' ? `<span class="st ${STATUS_CLS[r.f.status]}">${esc(r.f.status)}</span>${isOverdue(r) ? '<span class="st s-late">逾期</span>' : ''}` : '';
const mini = (r, k) => `<li><a href="#/${r.type}/${r.id}"><span class="dot m-${r.type}"></span><span class="t">${esc(titleOf(r))}</span>${badge(r)}<time>${showDT(r[k]).slice(5)}</time></a></li>`;
const head = (icon, t, right = '') => `<div class="ph"><h1><span aria-hidden="true">${icon}</span> ${t}</h1><div class="btns">${right}</div></div>` + helpBox(t);
/* 每一頁上方的「這頁怎麼用」，點開才看得到 */
const PAGE_HELP = {
  首頁: ['上面的數字卡點一下，會直接打開那一類的清單。', '按「新增直播筆記」「新增上課筆記」「新增交易單」開始寫。', '「最近新增」「最近更新」點標題就會打開那一篇。', '出現黃色提醒時，按「下載備份」把資料存一份到電腦。'],
  直播重點: ['每看完一場直播，按「新增直播筆記」寫一篇。分類預設是「復盤＋今日規劃」。', '上面的搜尋框可以找標題和內文，也可以篩選分類和日期。', '點標題打開，進去後可以切換「編輯」和「閱讀」。'],
  上課重點: ['每上完一堂課，按「新增上課筆記」寫一篇。', '上面可以搜尋、篩選分類和日期，點標題打開。'],
  開單紀錄: ['每做一筆交易，按「新增交易單」記一張。編號會自動用今天的日期加流水號。', '上面的標籤可以只看「計畫中」「持倉中」「已出場」。', '可以用商品和結果篩選，點商品名稱打開那張單。'],
  資料與備份: ['筆記和圖片只存在這台裝置的這個瀏覽器，清除瀏覽資料就會不見。', '建議每週按一次「下載備份」，把備份檔存到電腦或雲端硬碟。', '換電腦或換瀏覽器時，用「匯入備份」把資料搬過去。'],
  回收桶: ['刪除的筆記會先放在這裡。', '按「還原」就會回到原本的清單，按「永久刪除」就救不回來了。'],
  設定: ['「外觀」可以換色調、字體，還能放一張背景圖，用兩條拉桿調淡化和卡片透明度。', '「分類」管理三種筆記的分類。', '「常用進場依據」和「常用術語」可以自己加、改、刪、調順序。'],
  搜尋結果: ['會同時找三種筆記的標題、內文、分類和標籤。', '點標題打開那一篇。']
};
const REC_HELP = {
  live: ['分類預設是「復盤＋今日規劃」，標題可以寫日期或這場的重點。', '在「直播重點」裡可以直接 Ctrl+V 貼上老師的圖，或從電腦拖進來。', '工具列的「🏷️ 術語」先點分類再點術語，就會插入到游標的地方，用「✕ 收起」關掉。', '停下來約一秒會自動保存，也可以按「💾 儲存」。', '「盈虧比計算」填進場、停損、止盈價就會算出幾 R。'],
  class: ['填課程名稱和日期，重點寫在「上課重點」。', '圖片可以直接 Ctrl+V 貼上，或拖進來。', '停下來約一秒會自動保存，也可以按「💾 儲存」。'],
  ticket: ['交易編號會自動產生，交易類別預設「日內」。', '「進場依據」點常用選項就會加進去，再點一次拿掉。按「＋ 新增常用」可以加自己的。', '填進場價、停損價、止盈價，就會自動算出計畫盈虧比。手數不會算可以空著。', '截圖：點一下「進場截圖」那一格，再按 Ctrl+V 貼上；也可以按「上傳檔案」。', '日期欄空著時點一下，會先帶今天。', '出場後填出場價和結果，會算出實際盈虧比。']
};
function helpBox(t, list = PAGE_HELP[t]) { return list ? `<details class="phelp"><summary>❓ 這頁怎麼用</summary><ul>${list.map(x => `<li>${x}</li>`).join('')}</ul></details>` : ''; }
const newBtn = m => `<a class="btn pri m-${m}" href="#/${m}/new">＋ 新增${MODULES[m].unit}</a>`;
function backupNote() {
  if (!REC.size) return ''; const d = CFG.lastBackup ? Math.floor((Date.now() - CFG.lastBackup) / 864e5) : -1;
  if (CFG.lastChange <= CFG.lastBackup || (d >= 0 && d < 7)) return '';
  return `<div class="alert"><p>${d < 0 ? '資料還沒有備份過。' : `距離上次備份已經 ${d} 天，之後又有新的修改。`}筆記只存在這個瀏覽器，清除瀏覽資料就會消失。</p><button class="btn" data-act="backup">下載備份</button></div>`;
}
const PAGES = {
  home() {
    const all = live(), T = live('ticket'), done = T.filter(r => r.f.status === ST_DONE).length, todo = T.filter(r => r.f.status === STATUS[1]).length, win = T.filter(r => r.f.result === '止盈').length, lose = T.filter(r => r.f.result === '止損').length, late = T.filter(isOverdue).sort((a, b) => dueOf(a) < dueOf(b) ? -1 : 1);
    const top = k => [...all].sort((a, b) => b[k] - a[k]).slice(0, 6), todos = live('live').flatMap(r => (r.todos || []).filter(t => !t.done).map(t => [r, t]));
    const stat = (n, l, h, c = '', i = '') => `<a href="${h}" class="${c}"><strong>${n}</strong><span>${l}</span><i aria-hidden="true">${i}</i></a>`;
    const list = (k, none) => all.length ? `<ul class="mini">${top(k).map(r => mini(r, k)).join('')}</ul>` : `<p class="muted">${none}</p>`;
    return head('🏠', '首頁') + backupNote() + `<div class="stats">${stat(live('live').length, '直播筆記', '#/live', 'm-live', '📺')}${stat(live('class').length, '上課筆記', '#/class', 'm-class', '🎓')}${stat(T.length, '交易單總數', '#/ticket', 'm-ticket', '📋')}${stat(todo, '持倉中', '#/ticket?st=' + STATUS[1], 'm-ticket', '⏳')}${stat(done, '已出場', '#/ticket?st=' + ST_DONE, 'm-ticket', '✅')}${stat(win + lose ? Math.round(win / (win + lose) * 100) + '%' : '—', '勝率', '#/ticket?st=' + ST_DONE, 'm-ticket', '🏆')}</div>
    <div class="btns quick">${Object.keys(MODULES).map(newBtn).join('')}</div>
    ${late.length ? `<section class="panel late-p"><h2>逾期未完成（${late.length}）</h2><ul class="mini">${late.slice(0, 6).map(r => `<li><a href="#/ticket/${r.id}"><span class="dot m-ticket"></span><span class="t">${esc(titleOf(r))}</span><span class="late">期限 ${showDate(dueOf(r))}</span></a></li>`).join('')}</ul></section>` : ''}
    <div class="duo"><section class="panel"><h2>最近新增</h2>${list('createdAt', '還沒有紀錄。從上面選一種開始新增。')}</section><section class="panel"><h2>最近更新</h2>${list('updatedAt', '修改過的紀錄會出現在這裡。')}</section></div>
    ${todos.length ? `<section class="panel"><h2>直播待執行事項（${todos.length}）</h2><ul class="mini">${todos.slice(0, 8).map(([r, t]) => `<li><a href="#/live/${r.id}"><span class="t">☐ ${esc(t.t)}</span><span class="muted">${esc(titleOf(r))}</span></a></li>`).join('')}</ul></section>` : ''}`;
  },
  list(m, qs) {
    const M = MODULES[m], f = FLT[m] || (FLT[m] = { q: '', cat: '', tag: '', from: '', to: '', st: '', unit: '', owner: '', sort: 'event', dir: 'desc' });
    if (qs.has('st')) { Object.assign(f, { q: '', cat: '', tag: '', from: '', to: '', unit: '', owner: '', st: qs.get('st') }); }
    const all = live(m), opt = (vals, cur, any) => `<option value="">${any}</option>` + [...new Set([...vals, ...(cur ? [cur] : [])].filter(Boolean))].map(v => `<option ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');
    const uniq = k => all.map(r => r.f[k]), n = s => s === '逾期' ? all.filter(isOverdue).length : s === '未結案' ? all.filter(r => r.f.status !== '已結案').length : all.filter(r => r.f.status === s).length;
    return head(M.icon, M.name, newBtn(m)) + `<div id="lst" data-m="${m}">${m === 'ticket' ? `<div class="chips" role="group" aria-label="依狀態篩選">${['', ...STATUS].map(s => `<button data-act="chip" data-v="${s}" class="${f.st === s ? 'on' : ''}">${s || '全部'} ${s ? n(s) : all.length}</button>`).join('')}</div>` : ''}
    <details class="filters" ${innerWidth > 900 || f.cat || f.tag || f.from || f.to || f.unit || f.owner ? 'open' : ''}><summary>篩選與排序</summary><div class="fbar"><input data-f="q" type="search" value="${esc(f.q)}" placeholder="${m === 'ticket' ? '交易編號、商品或關鍵字' : '關鍵字'}" aria-label="關鍵字"><select data-f="cat" aria-label="分類">${opt([...CFG.cats[m], ...uniq('cat')], f.cat, m === 'ticket' ? '所有類別' : '所有分類')}</select>
    ${m === 'ticket' ? `<select data-f="unit" aria-label="商品">${opt(uniq('item'), f.unit, '所有商品')}</select><select data-f="owner" aria-label="結果">${opt([...RESULTS, ...uniq('result')], f.owner, '所有結果')}</select>` : ''}<select data-f="tag" aria-label="標籤">${opt(all.flatMap(r => r.tags), f.tag, '所有標籤')}</select>
    <label>${M.dateLabel} <input data-f="from" type="date" value="${f.from}" aria-label="開始日期"></label><label>到 <input data-f="to" type="date" value="${f.to}" aria-label="結束日期"></label>
    <select data-f="sort" aria-label="排序">${[['event', '依' + M.dateLabel], ['createdAt', '依新增日期'], ['updatedAt', '依修改日期']].map(o => `<option value="${o[0]}" ${o[0] === f.sort ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><select data-f="dir" aria-label="排序方向"><option value="desc" ${f.dir === 'desc' ? 'selected' : ''}>新的在前</option><option value="asc" ${f.dir === 'asc' ? 'selected' : ''}>舊的在前</option></select><button class="link" data-act="clearF">清除條件</button></div></details><div id="rows">${rowsHTML(m)}</div></div>`;
  },
  search(_, qs) {
    const q = (qs.get('q') || '').trim(), hit = q ? live().filter(r => matches(r, q)).sort((a, b) => b.updatedAt - a.updatedAt) : [];
    return head('🔍', '搜尋結果') + (q ? `<p class="muted">「${esc(q)}」找到 ${hit.length} 筆。${hit.length ? '' : '換個關鍵字，或減少字數再試。'}</p>` + Object.keys(MODULES).map(m => { const h = hit.filter(r => r.type === m); return h.length ? `<h2 class="grp">${MODULES[m].icon} ${MODULES[m].name}（${h.length}）</h2><ul class="rows m-${m}">${h.map(r => rowHTML(r, q)).join('')}</ul>` : ''; }).join('') : '<p class="muted">在上方輸入關鍵字，可以同時搜尋三個模組。多個關鍵字用空格分開。</p>');
  },
  async data() {
    const est = await navigator.storage?.estimate?.().catch(() => null), kept = await navigator.storage?.persisted?.().catch(() => false);
    return head('🗂️', '資料與備份') + `<section class="panel"><h2>資料存在哪裡</h2><p>筆記、圖片和附件都存在<b>這台裝置的這個瀏覽器</b>裡（IndexedDB），不會上傳。GitHub Pages 只負責提供網頁，沒有雲端資料庫，所以換手機、換電腦或換瀏覽器，都看不到這裡的資料。</p>
    <p>目前共 ${REC.size} 筆紀錄${est ? `，這個網域約使用 ${showSize(est.usage || 0)}` : ''}。${kept ? '瀏覽器已答應長期保留資料。' : ''}</p>${kept || !navigator.storage?.persist ? '' : '<button class="btn" data-act="persist">請瀏覽器長期保留資料</button>'}</section>
    <section class="panel"><h2>完整備份</h2><p>把所有文字、圖片、附件和設定存成一個 JSON 檔。${CFG.lastBackup ? `上次備份：${showDT(CFG.lastBackup)}。` : '還沒有備份過。'}</p><button class="btn pri" data-act="backup">下載備份</button></section>
    <section class="panel"><h2>還原備份</h2><p>選擇備份檔後，可以先看內容，再決定合併或完全取代。單筆匯出的 JSON 也從這裡匯入。</p><button class="btn" data-act="restore">選擇備份檔</button></section>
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
    return head('⚙️', '設定') + looks + `<section class="panel"><h2>一般</h2><div class="grid"><label class="fld"><span class="lab">交易編號開頭（選填，留空就是 20261223-001）</span><input data-cfg="ticketPrefix" value="${esc(CFG.ticketPrefix)}" maxlength="12"></label><label class="fld"><span class="lab">文字大小</span><select data-cfg="fontSize">${[['s', '小'], ['m', '標準'], ['l', '大']].map(o => `<option value="${o[0]}" ${CFG.fontSize === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label></div><label class="opt"><input type="checkbox" data-cfg="compress" ${CFG.compress ? 'checked' : ''}><span><b>自動縮小大張照片</b><br>超過 1.5 MB 或長邊超過 2400 像素的照片會縮小再存。需要保留原始檔時請關閉。</span></label></section>
    <section class="panel"><h2>分類</h2>${Object.keys(MODULES).map(m => `<h3>${MODULES[m].icon} ${MODULES[m].name}</h3><div class="tags">${CFG.cats[m].map(c => `<span class="tag">${esc(c)}<button data-act="catDel" data-m="${m}" data-c="${esc(c)}" aria-label="移除分類 ${esc(c)}">×</button></span>`).join('')}<button class="btn" data-act="catAdd" data-m="${m}">＋ 新增分類</button></div>`).join('')}<p class="muted">移除分類不會改動已經使用它的紀錄。</p></section>
    <section class="panel"><h2>行情筆記</h2><div class="grid"><label class="fld full"><span class="lab">範本的預設商品（用頓號分開）</span><input data-cfg="assets" value="${esc(CFG.assets)}"></label></div><h3>常用進場依據</h3><div class="tags">${CFG.setups.map((c, i) => `<span class="tag">${esc(c)}<button data-act="setupDel" data-i="${i}" aria-label="移除 ${esc(c)}">×</button></span>`).join('')}<button class="btn" data-act="setupAdd">＋ 新增</button></div><p class="muted">交易單的「進場依據」會列出這些，點一下就加入。</p></section>
    ${termsSetHTML()}
    <section class="panel"><h2>AI 整理</h2><p>不用設定就能用。在直播筆記按「AI 整理」，網站會把逐字稿和筆記組成一段提示詞。按「複製」，貼到 ChatGPT 或 Claude 的對話框，再把它整理好的內容貼回網站就好。</p><details class="adv"><summary>進階：自己架設的 AI 後端（一般不用填）</summary><p class="muted">這裡只能填自己另外架設的後端網址，做法在專案的 backend-example 資料夾。不能填 ChatGPT 或 Claude 的網址，填了也不會動。</p><div class="grid"><label class="fld full"><span class="lab">後端網址</span><input type="url" data-cfg="aiUrl" value="${esc(CFG.aiUrl)}" placeholder="https://"></label><label class="fld full"><span class="lab">後端通行碼</span><input type="password" data-cfg="aiToken" value="${esc(CFG.aiToken)}" autocomplete="off"></label></div><p class="muted">⚠️ 這裡只填自己後端的通行碼，不要填 AI 服務的 API Key。通行碼只存在這台裝置，不會寫進備份檔。</p></details></section>`;
  },
  help() {
    const H = [['開始使用', '左邊選「直播重點」「上課重點」或「開單紀錄」，按「新增」就能輸入。開單紀錄是每筆交易的紀錄。不用按儲存，停下來約一秒就會自動保存，上方會顯示保存時間。'], ['寫筆記與放圖片', '點一下內容區，再用上方工具列設定標題、顏色、清單、表格。圖片可以按「圖片」上傳、直接貼上截圖，或從電腦拖進來。點圖片會出現調整大小、位置、替換和刪除的按鈕；點兩下可以放大。'], ['直播逐字稿', '網站無法自動抓取 YouTube 逐字稿。請到 YouTube 影片說明欄按「顯示逐字稿」，複製後貼到「逐字稿」欄，或匯入 TXT、SRT、VTT 檔。部分影片沒有逐字稿。'], ['寫行情筆記', '在「直播重點」按「套用行情範本」，會依商品建立複盤、做多、做空三段。工具列的「術語」可以點一下插入週期、FVG 失衡區等常用字，內容可在設定修改。在編號中間插入圖片，後面的編號會自動接續。寫好價位後，按「從筆記帶入價位」就能直接拿來算盈虧比。'], ['算盈虧比', '在直播筆記的「盈虧比計算」按新增，上傳圖片，選做多或做空，再填進場、停損和止盈價，結果會立即更新。填手續費率可以看扣掉成本後的盈虧比；填最多願意賠的金額可以算倉位大小。「打平勝率」是長期不賺不賠需要的勝率。網站不會自動讀取圖片裡的價格，請自己填。結果只是算術，不是買賣建議。'], ['交易開單紀錄', '每筆交易開一張單：填商品、方向、進場價、停損價、止盈價，計畫盈虧比會自動算出來。持倉時加碼、減碼、移動停損，就在「持倉追蹤紀錄」加一筆；出場後填出場價和結果，實際盈虧比（R）也會自動算。首頁會依止盈和止損的筆數算出勝率。欄位的改動會記在最下方「修改歷史」。'], ['匯出 PDF', '打開紀錄，按「匯出／更多」再選「匯出 PDF」。在列印視窗把目的地改成「另存為 PDF」。iPhone 請在列印預覽按分享，再存到檔案。'], ['備份', '⚠️ 資料只在這台裝置的這個瀏覽器。請勿用無痕視窗，關掉資料就會消失。建議每週到「資料與備份」下載一次，並把檔案存到雲端硬碟或另一台電腦。'], ['清除瀏覽資料前要小心', '記帳幫手等其他 Casevora 網站和這裡在同一個網域。清除 nuvyroth.github.io 的網站資料時，這些網站的資料會一起被清掉，請先分別備份。'], ['裝到手機桌面', '用 Safari 按分享再選「加入主畫面」，或用 Chrome 選單的「安裝應用程式」。安裝後沒有網路也能開啟。iPhone 的桌面版和 Safari 可能各存各的資料，請固定用同一個入口。']];
    return head('❓', '使用說明') + H.map(h => `<section class="panel"><h2>${h[0]}</h2><p>${h[1]}</p></section>`).join('');
  }
};
function filterRows(m) {
  const f = FLT[m], M = MODULES[m], key = r => f.sort === 'event' ? (r.f[M.dateKey] || '') : r[f.sort];
  return live(m).filter(r => (!f.st || (f.st === '逾期' ? isOverdue(r) : f.st === '未結案' ? r.f.status !== '已結案' : r.f.status === f.st)) && (!f.cat || r.f.cat === f.cat) && (!f.unit || r.f.item === f.unit) && (!f.owner || r.f.result === f.owner) && (!f.tag || r.tags.includes(f.tag))
    && (!f.from || (r.f[M.dateKey] || '') >= f.from) && (!f.to || (r.f[M.dateKey] && r.f[M.dateKey] <= f.to)) && (!f.q.trim() || matches(r, f.q)))
    .sort((a, b) => { const x = key(a), y = key(b), c = x < y ? -1 : x > y ? 1 : a.createdAt - b.createdAt; return f.dir === 'asc' ? c : -c; });
}
function rowsHTML(m) {
  const L = filterRows(m); if (!live(m).length) return `<div class="empty"><p>還沒有${MODULES[m].unit}。</p>${newBtn(m)}</div>`;
  return L.length ? `<p class="muted cnt">共 ${L.length} 筆</p><ul class="rows m-${m}">${L.map(r => rowHTML(r, FLT[m].q)).join('')}</ul>` : '<p class="empty">沒有符合條件的紀錄。試著清除條件，或換個關鍵字。</p>';
}
function rowHTML(r, q) {
  const M = MODULES[r.type], bits = [showDate(r.f[M.dateKey]), r.f.cat, ...M.metaKeys.map(k => r.f[k])].filter(Boolean);
  return `<li class="row"><a href="#/${r.type}/${r.id}"><span class="t">${r.type === 'ticket' ? `<span class="no">${hl(r.f.no, q)}</span>` : ''}${hl(titleOf(r), q)}</span><span class="bd">${badge(r)}</span><span class="meta">${bits.map(b => `<span>${hl(b, q)}</span>`).join('')}${r.type === 'ticket' && dueOf(r) ? `<span class="${isOverdue(r) ? 'late' : ''}">期限 ${showDate(dueOf(r))}</span>` : ''}</span>${q ? `<span class="snip">${snippet(r, q)}</span>` : ''}${r.tags.length ? `<span class="tags">${r.tags.map(t => `<span class="tag">${hl(t, q)}</span>`).join('')}</span>` : ''}</a><button class="link" data-act="rowDel" data-id="${r.id}" aria-label="刪除 ${esc(titleOf(r))}">刪除</button></li>`;
}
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
  async untrash(b) { const r = clone(REC.get(b.dataset.id)); delete r.deletedAt; await saveRecord(r); toast('已還原'); route(); },
  async kill(b) { if (await confirmDlg('永久刪除？', `「${titleOf(REC.get(b.dataset.id))}」刪除後無法復原。`, '永久刪除')) { await purge([b.dataset.id]); route(); } },
  async emptyTrash() { const ids = [...REC.values()].filter(r => r.deletedAt).map(r => r.id); if (await confirmDlg('清空回收桶？', `${ids.length} 筆紀錄會永久刪除，無法復原。`, '全部永久刪除')) { await purge(ids); route(); } },
  async catAdd(b) { if (await newCategory(b.dataset.m)) route(); },
  async catDel(b) { CFG.cats[b.dataset.m] = CFG.cats[b.dataset.m].filter(c => c !== b.dataset.c); await saveCfg(); route(); }
});
const onFilter = e => { const k = e.target.dataset.f; if (!k) return; const m = $('#lst').dataset.m; FLT[m][k] = e.target.value; $('#rows').innerHTML = rowsHTML(m); };
document.addEventListener('input', onFilter);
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

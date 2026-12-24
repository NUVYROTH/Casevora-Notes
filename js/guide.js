/* 每一頁下方的使用說明（可收合）：左邊是畫面示意，金色數字對應右邊文字；上方「重要」提示列 */
'use strict';
const isCloud = () => typeof CSTORE !== 'undefined';
const gN = k => `<span class="gx-n">${k}</span>`;
const gB = (t, o = {}) => `<span class="gx-bn">${o.n ? gN(o.n) : ''}<span class="gx-b ${o.dk ? 'dk' : ''} ${o.ok ? 'ok' : ''} ${o.rd ? 'rd' : ''} ${o.hl ? 'hl' : ''}">${t}</span></span>`;
const gIn = (t, hl) => `<span class="gx-in ${hl ? 'hl' : ''}">${t || ''}</span>`;
const gC = (inner, title) => `<div class="gx-c">${title ? `<div class="gx-t">${title}</div>` : ''}${inner}</div>`;
const gR = inner => `<div class="gx-row">${inner}</div>`;
const gK = (n, l, c = '') => `<span class="gx-k ${c}">${n}<small>${l}</small></span>`;
const gStep = (n, t, mock, body) => `<div class="mg-step"><div class="gx">${mock}</div><div class="mg-txt"><div class="mg-h"><span class="no">${n}</span>${t}</div>${body}</div></div>`;
const gDash = t => `<div class="gx-dash">${t}</div>`;

/* 注意事項：每一頁說明最上面、使用說明頁最上面都會列 */
const NOTES = () => isCloud() ? [
  '這是 <b>claude.ai 雲端版</b>：筆記、圖片和附件存在你自己的 claude.ai 帳號，只有你看得到。電腦和手機登入同一個帳號、打開同一個網址，就是同一份。',
  '右下角會顯示「☁️ 已存到 claude.ai 帳號」。出現「⚠️」時表示有修改沒存上去，請檢查網路後再改一次。',
  '跟 <b>GitHub 網址版</b>的資料<b>不互通</b>。要搬資料：在一邊按「下載備份」，到另一邊「還原備份」。',
  '<b>標題寫法</b>：幣種（BTC、ETH、黃金）<b>整行</b>用<b>黃色標記</b>；小標（複盤、做多、做空）整行用<b>水藍色標記</b>。匯出 PDF 換頁時，抬頭會照這兩種標記寫。標題請在 20 個字以內。',
  '匯出的 <b>PDF</b> 是白色 A4，裡面附有那幾筆的備份資料，可以到「還原備份」選 PDF 匯回來（請選「合併到現有資料」）。舊版匯出的 PDF，或被其他程式重新存檔、列印過的 PDF，可能匯不回來。',
  '盈虧比、手數的計算只供記錄與比較，<b>不是買賣建議</b>。'
] : [
  '資料只存在<b>這台裝置的這個瀏覽器</b>，不會自動同步到其他電腦或手機。',
  '<b>請勿用無痕視窗</b>，關掉視窗資料就會不見；清除瀏覽資料前，先到「資料與備份」下載備份。',
  '建議每週按一次「下載備份」，把檔案存到雲端硬碟或另一台電腦。換電腦時用「還原備份」搬過去。',
  '<b>標題寫法</b>：幣種（BTC、ETH、黃金）<b>整行</b>用<b>黃色標記</b>；小標（複盤、做多、做空）整行用<b>水藍色標記</b>。匯出 PDF 換頁時，抬頭會照這兩種標記寫。標題請在 20 個字以內。',
  '匯出的 <b>PDF</b> 是白色 A4，裡面附有那幾筆的備份資料，可以到「還原備份」選 PDF 匯回來（請選「合併到現有資料」）。舊版匯出的 PDF，或被其他程式重新存檔、列印過的 PDF，可能匯不回來。',
  '盈虧比、手數的計算只供記錄與比較，<b>不是買賣建議</b>。'
];
const IMPORTANT = () => isCloud() ? '雲端版 · 存在你的 claude.ai 帳號 · 只有你看得到 · 跟 GitHub 網址版不互通' : '本機儲存 · 僅在此裝置此瀏覽器有效 · 請勿用無痕視窗 · 定期下載備份';
const importantBar = () => `<div class="alert alert1 imp" role="note"><span class="atag">重要</span><div class="a1">${IMPORTANT()}</div><button type="button" class="alink" data-act="openGuide">查看使用說明</button></div>`;
const notesBox = (list = NOTES()) => `<div class="gnote"><b>注意事項</b><ul>${list.map(x => `<li>${x}</li>`).join('')}</ul></div>`;

const saveStep = n => gStep(n, '存檔', gC(gR(`<span class="gx-s" style="flex:1">已保存 12:05</span>${gB('💾 儲存', { dk: 1, hl: 1, n: 1 })}`) + gR(`<span class="gx-seg"><i class="on">編輯</i><i>閱讀</i></span>${gN(2)}`)),
  `<p>停下來約一秒就會<b>自動保存</b>，上方會顯示保存時間；想確定存好，也可以按「💾 儲存」${gN(1)}。</p><p>「閱讀」${gN(2)}會用整理好的版面顯示，方便複習。</p><p class="muted small">還沒存好就離開，會先問你。</p>`);
const pasteStep = (n, title, where) => gStep(n, title, gC(gR(`${gB('＋ 上傳檔案', { n: 1 })}`) + gDash('📋 點一下這裡，再按 Ctrl+V 貼上') + gR(`${gN(2)}<span class="gx-ph"></span><span class="gx-ph b"></span>`)),
  `<p>按「＋ 上傳檔案」${gN(1)}選圖片，可以一次選好幾張，也可以把圖片拖進來。</p><p>💻 截圖後，<b>先點一下${where}那一格</b>，再按 <b>Ctrl+V</b> 就貼進來${gN(2)}。點圖片可以放大看。</p>`);

const grpStep = (n, m) => gStep(n, '分組，打勾匯出 Word／PDF', gC(gR(`${gIn('不分組 ▾')}${gIn('依月分組 ▾', 1)}${gN(1)}`) + gR(`${gB('全部選', { n: 2 })}${gB('全不選')}${gIn('2026 年 ▾')}${gIn('12 月 ▾', 1)}${gB('勾選這段', { dk: 1, n: 3 })}`) + gR(`<span class="gx-ck">✓</span><span class="gx-s" style="flex:1"><b>12/23 ${m}</b></span>${gN(4)}`) + gR(`${gB('📄 匯出 Word', { hl: 1, n: 5 })}${gB('📕 匯出 PDF', { hl: 1 })}`)),
  `<p>展開「篩選與排序」，「分組」選<b>依年、依月或依週</b>${gN(1)}，清單會照日期分成一段一段。</p><p>要匯出時，先勾選：按「全部選」${gN(2)}勾畫面上全部，「全不選」全部取消；想整段匯出，選年份和月份（月份選「全年」就是那一年全部月份），按「勾選這段」${gN(3)}；也可以在每一筆前面的方框${gN(4)}自己打勾。</p><p>勾好後按「📄 匯出 Word」或「📕 匯出 PDF」${gN(5)}，會下載一個檔案，每筆從新的一頁開始，圖片也會放進去。檔名會自動取好：只匯出一筆是「Casevora-Notes＋那篇的標題」，很多天一起匯出是「Casevora-Notes＋第一天-最後一天＋直播」，例如 Casevora-Notes20261201-20261223直播。匯出的 Word、PDF 會保留筆記裡的文字顏色、螢光標記、字的大小和置中，圖片用原圖放進去，比較清楚。筆記裡的網址（例如 YouTube 直播網址）在 PDF 和 Word 裡都是藍色底線的連結，點了就會打開。PDF 換頁時，新的一頁最上面會寫出接續的段落，例如「BTC ｜ 做多 ｜ 2.天圖…（接上頁）」，一看就知道是哪一段的續。要 Excel 或備份檔，按旁邊的「Excel／備份檔」。</p>`);
const imgStep = n => gStep(n, '調整筆記裡的圖片', gC(gR(`${gB('小')}${gB('中')}${gB('大', { hl: 1 })}${gB('滿版')}${gB('✂️ 裁切', { hl: 1, n: 3 })}${gB('剪下', { hl: 1, n: 4 })}${gB('刪除', { rd: 1 })}${gN(1)}`) + gR(`<span class="gx-ph" style="flex:1;height:46px;position:relative"><span style="position:absolute;right:-6px;bottom:-6px;width:16px;height:16px;border-radius:50%;background:var(--brand);border:2px solid #fff;box-shadow:0 0 0 2px var(--gold)"></span></span>${gN(2)}<span class="gx-s">65%</span>`)),
  `<p>點一下筆記裡的圖片，上面會出現工具列${gN(1)}：小、中、大、滿版、靠左／置中／靠右、上移下移、放大看、替換、刪除。</p><p>想要剛好的大小，<b>按住圖片右下角的圓點${gN(2)}往左右拖</b>，旁邊會顯示目前幾 %，放開就存好（每 5% 一格，最小 10%）。也可以點一下圓點，再按鍵盤的左右鍵調整。</p><p>圖片太大、只要其中一塊時，按「✂️ 裁切」${gN(3)}，在跳出來的圖上<b>拉一個框框住要的地方</b>（框可以搬、四個角可以拉），按「裁切」就只留框裡的部分。</p><p>要把圖片搬到別的地方：按「剪下」${gN(4)}（或選到圖片按 <b>Ctrl+X</b>），點到要放的位置再按 <b>Ctrl+V</b>（或按上方提示列的「貼到游標位置」），大小和說明都會保留；改變主意按「放回原處」。也可以直接把圖片拖過去。</p><p>要在圖上<b>框起重點</b>：點圖片按「🟥 框起來」，先選紅色或黃色，在圖上按住拖曳就畫出一個框，可以畫好幾個；畫錯按「↶ 復原上一個框」。按「存好」後框會畫進圖片裡，匯出 Word／PDF 也看得到。</p><p><b>字的大小</b>：打出來的字平常都是 15 號（手機上是 16 號，點進去畫面才不會自動放大）。之後想改：</p><ul><li>只改幾個字：選取那些字，按工具列的「A＋」放大（再按一次更大，最大到特大）、「A－」縮小；沒選字時整行一起變。</li><li>全部一起改：到左邊「設定」→「文字大小」，選小、標準、大或特大，整個網站的字一起變。</li></ul><p>清單：按 Enter 接下一號；在空的那一號再按一次 Enter 就跳出清單；空的點點或編號按 Backspace 就刪掉。有圖片的那一項，在圖片下面按 Enter 會直接開下一號；某一號最前面按 Backspace 會拿掉那個編號，字留在原地、後面的號碼自動往前補。圖片旁邊按 Backspace／Delete 不會把圖片刪掉，要刪圖片請點圖片再按「刪除」；圖片刪掉或移走後，只剩空點點的那一項也會一起拿掉。</p><p>存檔：按右上角「💾 儲存」或鍵盤 <b>Ctrl+S</b>（Mac 是 ⌘+S）都可以；平常停下來一秒也會自動存。</p><p>做錯了按 <b>Ctrl+Z</b> 復原（打字、移動圖片、改大小、並排、剪下、刪除、框起來都可以），按 <b>Ctrl+Y</b> 重做；上方工具列的「復原」「重做」也一樣。</p><p>圖片<b>一律自己一行</b>，放在你貼上的那一行下面，字不會繞到旁邊。「上移」「下移」一次往上或往下跳一行（例：從 1. 底下移到 2. 底下）。</p><p>兩張圖要<b>並排</b>：先放第一張，再放第二張，點第二張按「並排」，就會排在第一張旁邊（一列最多 4 張，寬度自動平分，還是可以拖圓點調大小）；再按一次「取消並排」就拆開。</p><p>在<b>編號清單</b>裡放圖，圖片會跟著那一項（例：1. 天圖 底下放圖），按 Enter 就接著下一號；按 Tab 縮排、Shift+Tab 退回。</p><p class="muted small">選到圖片時按 Delete 或 Backspace 也能刪除；刪掉後工具列會自動收起。</p>`);

const GUIDES = {
  home: { t: '首頁使用說明', steps: () => [
    gStep(1, '看數字卡', gC(gR(`${gK(2, '直播筆記')}${gK(1, '持倉中', 'b')}${gK('60%', '勝率', 'ok')}${gN(1)}`)),
      `<p>數字卡點一下${gN(1)}，就會打開那一類的清單（例：點「持倉中」只列持倉中的交易單）。</p><p class="muted small">勝率只算「已出場」而且結果是止盈或止損的單。</p>`),
    gStep(2, '新增筆記', gC(gR(`${gB('＋ 新增直播筆記', { dk: 1, hl: 1, n: 1 })}${gB('＋ 新增上課筆記')}${gB('＋ 新增交易單')}${gB('⚡ 快速開單', { n: 2 })}`)),
      `<p>看完直播按「＋ 新增直播筆記」${gN(1)}；上完課按「＋ 新增上課筆記」；每做一筆交易按「＋ 新增交易單」。</p><p>趕時間就按「⚡ 快速開單」${gN(2)}（左邊選單也有），只填商品、方向、價格、進場依據和截圖就能存。</p>`),
    gStep(3, '打開最近的紀錄', gC(gR(`<span class="gx-s" style="flex:1">20261223-001</span>${gB('持倉中')}<span class="gx-s">12/23</span>${gN(1)}`), '最近新增'),
      `<p>「最近新增」「最近更新」點標題${gN(1)}就會打開那一篇。</p><p class="muted small">直播筆記裡還沒打勾的「待執行事項」也會列在首頁下面。手機版的分頁按鈕在搜尋列下面。</p>`),
    gStep(4, '下載備份', gC(gR(`<span class="gx-s" style="flex:1">資料還沒有備份過</span>${gB('下載備份', { hl: 1, n: 1 })}`)),
      `<p>出現黃色提醒時，按「下載備份」${gN(1)}存一份到電腦。${isCloud() ? '雲端版會自動存到 claude.ai 帳號，備份是多留一份。' : '資料只在這個瀏覽器，備份很重要。'}</p>`)
  ] },
  list_live: { t: '直播重點清單使用說明', steps: () => [
    gStep(1, '新增直播筆記', gC(gR(`<b style="flex:1">直播重點</b>${gB('＋ 新增直播筆記', { dk: 1, hl: 1, n: 1 })}`)),
      `<p>每看完一場直播，按「＋ 新增直播筆記」${gN(1)}。分類預設是「<b>復盤＋今日規劃</b>」，日期預設今天。</p>`),
    gStep(2, '搜尋、篩選', gC(gR(gIn('🔍 搜尋標題、內文', 1) + gN(1)) + gR(`${gIn('分類 ▾')}${gIn('2026 年 ▾')}${gIn('12 月 ▾')}${gIn('23 日 ▾')}${gN(2)}`)),
      `<p>搜尋框${gN(1)}可以找標題和內文；展開篩選${gN(2)}可以只看某個分類，或<b>依序選年、月、日</b>（例：只選 2026 年就是那一年全部；選 12 月、不選年份，就是每一年的 12 月）。</p>`),
    gStep(3, '打開一篇', gC(gR(`<span class="gx-s" style="flex:1"><b>12/23 黃金復盤</b></span>${gN(1)}`)),
      `<p>點標題${gN(1)}打開。進去後上方可以切換「編輯」和「閱讀」。</p>`),
    grpStep(4, '直播筆記')
  ] },
  list_class: { t: '上課重點清單使用說明', steps: () => [
    gStep(1, '新增上課筆記', gC(gR(`<b style="flex:1">上課重點</b>${gB('＋ 新增上課筆記', { dk: 1, hl: 1, n: 1 })}`)),
      `<p>每上完一堂課，按「＋ 新增上課筆記」${gN(1)}，填課程名稱和日期。</p>`),
    gStep(2, '搜尋、篩選、打開', gC(gR(gIn('🔍 搜尋', 1) + gN(1)) + gR(`<span class="gx-s" style="flex:1"><b>SMC 基礎第 3 堂</b></span>${gN(2)}`)),
      `<p>搜尋框${gN(1)}可以找標題和內文，篩選可以選分類，也可以依序選<b>年、月、日</b>；點標題${gN(2)}打開。</p>`),
    grpStep(3, '上課筆記')
  ] },
  list_ticket: { t: '開單紀錄使用說明', steps: () => [
    gStep(1, '新增交易單', gC(gR(`<b style="flex:1">開單紀錄</b>${gB('＋ 新增交易單', { dk: 1, hl: 1, n: 1 })}`)),
      `<p>每做一筆交易，按「＋ 新增交易單」${gN(1)}。編號會自動用今天的日期加流水號（例：<b>20261223-001</b>）。</p>`),
    gStep(2, '⚡ 快速開單', gC(gR(`${gB('⚡ 快速開單', { hl: 1, n: 1 })}`) + gR(`${gB('BTC', { dk: 1 })}${gB('ETH')}${gB('黃金')}${gB('做多', { dk: 1 })}${gB('做空')}`) + gR(`${gIn('進場')}${gIn('停損')}${gIn('止盈')}${gN(2)}`) + gDash('📋 點一下再按 Ctrl+V 貼截圖') + gR(`${gB('存好', { dk: 1, n: 3 })}${gB('存好並打開完整單')}`)),
      `<p>趕時間時按「⚡ 快速開單」${gN(1)}（首頁、開單紀錄和左邊選單都有），跳出一個小視窗：點商品、選做多或做空、填進場／停損／止盈${gN(2)}，會馬上算出盈虧比。</p><p>進場依據點選項就好；截圖點一下虛線框再按 <b>Ctrl+V</b>。按「存好」${gN(3)}就建好一張交易單（編號、日期自動帶，狀態直接是<b>「持倉中」</b>）；想接著補細節按「存好並打開完整單」。</p>`),
    gStep(3, '依狀態看', gC(gR(`${gB('全部')}${gB('計畫中')}${gB('持倉中', { dk: 1, hl: 1, n: 1 })}${gB('已出場')}`)),
      `<p>上面的標籤${gN(1)}可以只看「計畫中」「持倉中」或「已出場」。</p><p class="muted small">「快速開單」建的單直接是持倉中。用「新增交易單」建的單，還沒進場是計畫中，加第一筆追蹤紀錄會自動變持倉中。填了出場結果會變已出場。</p>`),
    gStep(4, '篩選、打開', gC(gR(`${gIn('商品 ▾', 1)}${gIn('結果 ▾')}${gN(1)}`) + gR(`<span class="gx-s" style="flex:1"><b>USDJPY</b> 做空</span>${gN(2)}`)),
      `<p>可以用商品、結果篩選${gN(1)}；點商品名稱${gN(2)}打開那張單。</p>`),
    grpStep(5, '交易單'),
    gStep(6, '🏆 看勝率', gC(gR(`${gK('50%', '本月', 'ok')}${gK('67%', '本季', 'ok')}${gK('75%', '今年', 'ok')}${gN(1)}`) + gR(`<b class="gx-s">📊 統計分析：看以前的月、季、年</b>${gN(2)}`) + gR(`${gIn('2025 年 ▾', 1)}${gN(3)}`)),
      `<p>開單紀錄最上面有<b>本月、本季、今年</b>的勝率${gN(1)}和幾勝幾敗。</p><p>要看以前的，點「統計分析」${gN(2)}展開，選年份${gN(3)}，會列出那一年的全年、每一季和每個月。</p><p>勝率＝止盈 ÷（止盈＋止損）。保本、手動出場、還沒填結果的單不算；看出場日期分月份，沒填出場日期就看進場日期。「—」代表那段期間沒有止盈或止損的單。</p>`)
  ] },
  stats: { t: '統計分析使用說明', note: ['統計只供複習自己的紀錄，不是買賣建議。'], steps: () => [
    gStep(1, '選期間', gC(gR(`${gN(1)}<span class="gx-seg"><i>年度</i><i class="on">每月</i><i>每週</i></span>`) + gR(`${gN(2)}${gB('◀')}${gIn('2026 年 ▾')}${gIn('12 月 ▾')}${gB('▶')}`) + gR(`${gB('今天這一期', { n: 3 })}`)),
      `<p>先選「年度／每月／每週」${gN(1)}，再選年份、月份或第幾週${gN(2)}，下面的數字、圖表和清單都會跟著換。</p><p>按 <b>◀ ▶</b> 跳上一期／下一期（例：1 月按 ◀ 會到去年 12 月）。按「今天這一期」${gN(3)}回到今天所在的那一期。</p><p class="muted small">每筆依它的直播日期、上課日期、交易單的進場日期分到各期；沒填日期的不會算進來。</p>`),
    gStep(2, '看數字卡、點開', gC(gR(`${gK(3, '直播筆記')}${gK(5, '交易單')}${gN(1)}`) + gR(`${gK('60%', '勝率', 'ok')}<span class="gx-k">+250<small>損益合計<br><b style="color:#1b8a4a">▲ +20%</b></small></span>${gN(2)}`)),
      `<p>數字卡${gN(1)}點一下會列出是哪幾筆，再點標題就打開。</p><p>卡片上的 <b>▲▼</b>${gN(2)} 是比上一期（去年／上月／上週）；這一期還沒過完時，上一期只算到同一天，不會拿半個月比整個月。</p><p><b style="color:#1b8a4a">綠色＝變好</b>（勝率、損益、筆記變多），<b style="color:#c8372d">紅色＝變差</b>；交易單數量只看多少，用灰色。</p><p class="muted small">勝率只算止盈和止損；損益合計只算已出場、有填「損益金額」的單；平均實際盈虧比要有出場價。</p>`),
    gStep(3, '交易結果、依商品、依進場依據', gC(gR(`<span class="gx-donut" style="width:56px;height:56px;flex:none"></span><span class="gx-s">止盈 3　止損 2　保本 1</span>${gN(1)}`)) + gC(gR(`<span class="gx-s" style="width:60px">EURUSD</span><span class="gx-bar" style="width:70%"></span>${gN(2)}`) + gR(`<span class="gx-s" style="width:60px">CISD</span><span class="gx-bar" style="width:45%"></span>`)),
      `<p>圓餅圖${gN(1)}是這段期間交易單的結果；點右邊的一列，列出那些單。</p><p>「依商品」「依進場依據」「交易類別」${gN(2)}每一列寫幾筆、勝率和損益，點一列就列出那些單，看哪個商品或哪個進場依據最常賺。</p><p>「直播分類」「講者」可以看這段期間看了哪些直播、上了誰的課。</p>`),
    gStep(4, '趨勢圖', gC(`<svg viewBox="0 0 200 70" style="width:100%;height:auto;display:block"><line x1="10" x2="190" y1="60" y2="60" stroke="#c9bda6"/><polyline points="10,40 40,35 70,28 100,38 130,20 160,12 190,30" fill="none" stroke="#d9534f" stroke-width="2"/><polyline points="10,50 40,44 70,46 100,30 130,34 160,26 190,40" fill="none" stroke="#2a78d6" stroke-width="2"/></svg>` + gR(`${gB('看數字表格', { n: 1 })}`), '📈 趨勢'),
      `<p>選年度看<b>每個月</b>、選每月看<b>每一週</b>、選每週看<b>每一天</b>：上面是直播、上課、交易單的數量，下面是損益（綠＝賺、紅＝賠）。滑鼠移到點或長條上看數字。</p><p>「看數字表格」${gN(1)}會列出每一段的數字。</p>`),
    gStep(5, '依年、月、週分組的紀錄', gC(gR(`<b class="gx-s" style="color:var(--ink)">▾ 12/21–12/27 那週</b><span class="gx-s">📺 2　📋 3</span>${gN(1)}`) + gR(`<span class="gx-s" style="flex:1">📋 USDJPY　止盈 +120</span><span class="gx-s">12/23</span>`)),
      `<p>最下面把這段期間的紀錄分好組${gN(1)}：年度依月份、每月依週、每週依日期。點組名展開或收起，點標題打開那一筆。</p>`),
    gStep(6, '可選項目匯出', gC(gR(`${gB('⬇ 匯出', { dk: 1, hl: 1, n: 1 })}`) + gR(`${gIn('期間：目前統計的期間', 1)}${gN(2)}`) + gR(`<span class="gx-ck">✓</span><span class="gx-s">直播</span><span class="gx-ck">✓</span><span class="gx-s">交易單</span>${gIn('依週分類 ▾')}${gN(3)}`) + gR(`${gB('Excel', { hl: 1, n: 4 })}${gB('備份檔')}`)),
      `<p>按「⬇ 匯出」${gN(1)}，依序選：</p><p><b>期間</b>${gN(2)}：目前統計的期間、全部或自訂日期。<b>要匯出哪些</b>${gN(3)}：直播、上課、交易單可以只勾幾種。<b>分類方式</b>：依年、依月或依週。<b>內容</b>：要不要含筆記內文。</p><p><b>格式</b>${gN(4)}：Excel 會有「統計摘要」（每一期一列：筆數、勝率、損益）和每種筆記一張表，每列都有「期間」欄；備份檔含圖片，可以用「還原備份」匯回來。下面會先顯示符合幾筆。</p>${isCloud() ? '<p class="muted small">雲端版按下載後會先跳出確認視窗，按同意才會存到電腦。</p>' : ''}`)
  ] },
  rec_live: { t: '直播筆記使用說明', note: ['盈虧比計算只供記錄與比較，不是買賣建議。'], steps: () => [
    gStep(1, '填直播資料', gC(gR(gIn('直播標題：12/23 黃金復盤', 1)) + gR(`${gIn('2026/12/23')}${gIn('復盤＋今日規劃 ▾', 1)}${gN(1)}`)),
      `<p>填標題和 YouTube 網址。主講者點上面的常用講者就會填入，按「＋ 新增常用」可以加。分類預設「<b>復盤＋今日規劃</b>」${gN(1)}，日期預設今天。</p>`),
    gStep(2, '寫重點、貼老師的圖', gC(gR(`${gB('📈 套用行情範本', { n: 2 })}`) + gDash('📋 點進「直播重點」，再按 Ctrl+V 貼上') + gR(`${gN(1)}<span class="gx-ph"></span>`)),
      `<p>點進「直播重點」的框，截圖或複製老師的圖後按 <b>Ctrl+V</b>${gN(1)}，圖就會貼在游標的位置。也可以按工具列的「🖼️ 圖片」或把圖拖進來。</p><p>「📈 套用行情範本」${gN(2)}會跳出商品欄（預設 <b>BTC、ETH、黃金</b>，可以自己改），照你打的順序替每個商品建立複盤、做多、做空三段。</p><p>之後想再加一個商品：按工具列「標題」，打商品名稱（例：SOL）再按 <b>Enter</b>，下面會自動跳出複盤、做多、做空。</p>`),
    gStep(3, '插入術語', gC(gR(`${gB('🏷️ 術語', { hl: 1, n: 1 })}`) + gR(`${gB('✕ 收起')}${gB('時間週期', { dk: 1, n: 2 })}${gB('市場結構')}`) + gR(`${gB('1H')}${gB('15m', { hl: 1, n: 3 })}${gB('4H')}`)),
      `<p>按工具列的「🏷️ 術語」${gN(1)}，先點分類${gN(2)}，再點術語${gN(3)}，就會插入到游標的位置。用完按「✕ 收起」。</p><p class="muted small">術語可以在「設定 → 常用術語」自己加、改、刪、調順序。</p>`),
    gStep(4, '算盈虧比', gC(gR(`${gIn('進場 1.0850')}${gIn('停損 1.0830')}${gIn('止盈 1.0900')}`) + gR(`<b class="gx-s" style="color:var(--ink)">盈虧比 2.5：1</b>${gN(1)}`)),
      `<p>在「盈虧比計算」按新增，選做多或做空，填進場、停損、止盈價，就會算出盈虧比${gN(1)}和打平勝率。</p><p>填「最多願意賠多少」會幫你算倉位；不填也可以。按「🎯 從筆記帶入價位」可以把筆記裡寫的價位直接帶進來。</p>`),
    gStep(5, '待執行事項', gC(gR(`${gIn('要做什麼？按 Enter 新增', 1)}${gN(1)}`) + gR(`<span class="gx-ck">✓</span><span class="gx-s">回測這週的 FVG 進場</span>`)),
      `<p>看完直播想做的事（例：回測某個進場方式、下週要看的價位）寫在這裡${gN(1)}，按 Enter 新增，做完打勾。</p><p class="muted small">還沒打勾的會列在首頁。用不到可以不寫。</p>`),
    gStep(6, '逐字稿與 AI 整理', gC(gR(gIn('貼上逐字稿', 1)) + gR(`${gB('✨ AI 整理', { hl: 1, n: 1 })}${gB('📋 複製', { n: 2 })}`)),
      `<p>到 YouTube 影片說明欄按「顯示逐字稿」，複製後貼進來。</p><p>按「✨ AI 整理」${gN(1)}，網站會把逐字稿和筆記組成一段提示詞；按「複製」${gN(2)}，貼到 ChatGPT 或 Claude 的對話框，再把它整理好的內容貼回筆記。</p>`),
    imgStep(7),
    saveStep(8)
  ] },
  rec_class: { t: '上課筆記使用說明', steps: () => [
    gStep(1, '填課程資料', gC(gR(gIn('課程名稱：SMC 基礎第 3 堂', 1)) + gR(`${gIn('2026/12/23')}${gIn('分類 ▾')}${gN(1)}`)),
      `<p>填課程名稱、日期，講師點常用講者就會填入，選分類${gN(1)}。日期欄空著時點一下會先帶今天。</p>`),
    gStep(2, '寫上課重點', gC(gDash('📋 點進「上課重點」，再按 Ctrl+V 貼上') + gR(`${gB('標題')}${gB('• 清單')}${gB('▦ 表格')}${gN(1)}`)),
      `<p>重點寫在「上課重點」。工具列${gN(1)}可以設定標題、顏色、清單、表格；截圖可以直接 <b>Ctrl+V</b> 貼進來。</p>`),
    imgStep(3),
    pasteStep(4, '放課程截圖、講義', '圖片欄'),
    saveStep(5)
  ] },
  rec_ticket: { t: '交易單使用說明', note: ['盈虧比、手數的計算只供記錄與比較，不是買賣建議。'], steps: () => [
    gStep(1, '基本資料', gC(gR(`${gIn('20261223-001')}${gIn('日內 ▾', 1)}${gN(1)}`) + gR(`${gB('做多')}${gB('做空', { dk: 1, n: 2 })}${gIn('USDJPY')}`)),
      `<p>交易編號會自動產生，交易類別預設「<b>日內</b>」${gN(1)}，可以改。選做多或做空${gN(2)}，填商品和週期。</p>`),
    gStep(2, '進場依據', gC(gR(`${gB('CISD', { dk: 1, n: 1 })}${gB('流動性獵取')}${gB('3m 結構改變')}`) + gR(`${gB('看 4 分位')}${gB('＋ 新增常用', { hl: 1, n: 2 })}`)),
      `<p>點選項${gN(1)}就會選起來（變色），可以選好幾個；再點一次拿掉。</p><p>按「＋ 新增常用」${gN(2)}可以加自己的選項，下次就能直接點。也可以到「設定 → 常用進場依據」管理。</p>`),
    gStep(3, '價位與手數', gC(gR(`${gIn('進場 150.20')}${gIn('停損 150.50')}${gIn('止盈 149.60')}`) + gR(`<b class="gx-s" style="color:var(--ink)">計畫盈虧比 2 R</b>${gN(1)}${gIn('手數（選填）')}${gN(2)}`)),
      `<p>填進場價、停損價、止盈價，就會自動算出計畫盈虧比${gN(1)}。</p><p>下單手數${gN(2)}是<b>選填</b>，不會算可以空著，不影響盈虧比。</p>`),
    pasteStep(4, '進場截圖', '「進場截圖」'),
    gStep(5, '持倉追蹤', gC(gR(`${gIn('2026/12/23')}${gIn('移動停損 ▾', 1)}`) + gR(gIn('價格回到 FVG，停損移到進場價')) + gR(`${gB('加入追蹤紀錄', { dk: 1, hl: 1, n: 1 })}`)),
      `<p>加碼、減碼、移動停損時，寫一句再按「加入追蹤紀錄」${gN(1)}，會依時間排好。加第一筆後狀態會變「持倉中」。</p>`),
    gStep(6, '出場結果', gC(gR(`${gIn('出場價 149.90', 1)}`) + gR(`${gB('止盈', { ok: 1, n: 1 })}${gB('止損')}${gB('保本')}${gB('手動出場')}`) + gR(`<b class="gx-s" style="color:var(--ink)">實際盈虧比 1 R</b>${gN(2)}`)),
      `<p>出場後填出場價，選結果${gN(1)}，會算出實際盈虧比${gN(2)}。出場日期還沒填時會先顯示<b>今天</b>，填了出場價或選了結果才存下來，也可以自己改。「出場截圖」一樣可以 Ctrl+V 貼上。</p>`),
    gStep(7, '交易檢討', gC(gR(gIn('做對的地方', 1)) + gR(gIn('做錯的地方')) + gR(gIn('下次要改進'))),
      `<p>寫下做對、做錯和下次要改進的地方，複習時最有用。</p>`),
    imgStep(8),
    saveStep(9)
  ] },
  data: { t: '資料與備份使用說明', steps: () => [
    gStep(1, '下載備份', gC(gR(`${gB('下載備份', { dk: 1, hl: 1, n: 1 })}`)),
      `<p>按「下載備份」${gN(1)}，所有文字、圖片、附件和設定會存成一個 JSON 檔。${isCloud() ? '雲端版會先跳出確認視窗，按同意才會下載。' : '建議每週一次，存到雲端硬碟或另一台電腦。'}</p>`),
    gStep(2, '還原備份', gC(gR(`${gB('選擇備份檔', { hl: 1, n: 1 })}`) + gR(`${gB('合併', { n: 2 })}${gB('完全取代', { rd: 1 })}`)),
      `<p>按「選擇備份檔」${gN(1)}（JSON 備份檔，或本網站匯出的 PDF），可以先看內容，再選「合併」${gN(2)}（保留現有的，加上備份裡的）或「完全取代」。</p><p class="muted small">在 GitHub 網址版和 claude.ai 雲端版之間搬資料，也是用這兩個按鈕。</p>`)
  ] },
  trash: { t: '回收桶使用說明', steps: () => [
    gStep(1, '還原或永久刪除', gC(gR(`<span class="gx-s" style="flex:1">📋 USDJPY</span>${gB('還原', { hl: 1, n: 1 })}${gB('永久刪除', { rd: 1, n: 2 })}`)),
      `<p>刪除的紀錄會先放在這裡。按「還原」${gN(1)}會回到原本的清單；「永久刪除」${gN(2)}就救不回來了。</p>`)
  ] },
  settings: { t: '設定使用說明', steps: () => [
    gStep(1, '色調、字體', gC(gR(`${gB('🦎 森林綠', { hl: 1, n: 1 })}${gB('🌸 櫻花粉')}`) + gR(`${gB('全瀨體', { n: 2 })}${gB('馬路口圓體')}`)),
      `<p>點色調${gN(1)}會換整個網站的顏色和吉祥物；點字體${gN(2)}換字型。只存在這台裝置。</p>`),
    gStep(2, '背景圖片', gC(gR(`${gB('選擇圖片', { hl: 1, n: 1 })}`) + gR(`<span class="gx-s">背景淡化</span><span class="gx-bar" style="width:50%"></span>${gN(2)}`) + gR(`<span class="gx-s">卡片透明度</span><span class="gx-bar" style="width:30%"></span>${gN(3)}`)),
      `<p>按「選擇圖片」${gN(1)}放一張背景圖。「背景淡化」${gN(2)}越低背景越清楚；「卡片透明度」${gN(3)}越高越看得到背景。</p>`),
    gStep(3, '分類、常用進場依據', gC(gR(`${gB('復盤＋今日規劃 ×')}${gB('＋ 新增分類', { n: 1 })}`) + gR(`${gB('CISD ×')}${gB('＋ 新增', { n: 2 })}`)),
      `<p>三種筆記的分類${gN(1)}、常用講者、交易單的常用進場依據${gN(2)}都在這裡加或移除。移除不會改到已經寫好的紀錄。</p>`),
    gStep(4, '常用術語', gC(gR(`<b class="gx-s" style="color:var(--ink);flex:1">時間週期</b>${gB('改名', { n: 1 })}`) + gR(`<span class="gx-s" style="flex:1">15m</span>${gB('↑')}${gB('↓')}${gB('編輯', { n: 2 })}${gB('刪除', { rd: 1 })}`) + gR(`${gIn('新增術語', 1)}${gB('＋ 加入', { n: 3 })}`)),
      `<p>術語分成幾類，分類可以改名、上下移${gN(1)}；每個術語可以上下移、編輯、刪除${gN(2)}；在下面的框打字按「＋ 加入」${gN(3)}。</p>`),
    gStep(5, 'AI 整理', gC(gR(`<span class="gx-s">進階：自己架設的 AI 後端（一般不用填）</span>${gN(1)}`)),
      `<p>AI 整理<b>不用設定</b>就能用。「進階」${gN(1)}只給自己另外架設的後端用，<b>不能填 ChatGPT 或 Claude 的網址</b>。</p>`)
  ] },
  search: { t: '搜尋使用說明', steps: () => [
    gStep(1, '全文搜尋', gC(gR(`${gIn('FVG', 1)}${gB('搜尋', { dk: 1, n: 1 })}`) + gR(`<span class="gx-s" style="flex:1">📺 12/23 黃金復盤</span>${gN(2)}`)),
      `<p>在最上面的搜尋框打字，按「搜尋」${gN(1)}，會同時找三種筆記的標題、內文、分類和標籤；點標題${gN(2)}打開。</p>`),
    gStep(2, '選幾月幾日', gC(gR(`${gIn('2026 年 ▾')}${gIn('12 月 ▾', 1)}${gIn('23 日 ▾')}${gN(1)}`) + gR(`${gB('全部選')}${gB('📄 匯出 Word', { hl: 1, n: 2 })}${gB('📕 匯出 PDF')}`)),
      `<p>搜尋結果頁上方可以<b>選年、月、日</b>${gN(1)}，關鍵字可以不填：例如選 12 月 23 日，就列出那一天所有的筆記。</p><p>找到的紀錄一樣可以打勾，匯出 Word 或 PDF${gN(2)}。</p>`)
  ] }
};
const GUIDE_KEY = 'casevoraNotes_guide_';
function guideBox(k, forceOpen = false) {
  const g = GUIDES[k]; if (!g) return '';
  let open = forceOpen; if (!open) try { open = localStorage.getItem(GUIDE_KEY + k) === '1'; } catch (e) { open = false; }
  const notes = [...(['home', 'data'].includes(k) ? NOTES() : []), ...(g.note || [])];
  return `<div class="gcard" id="guideCard"><details class="gdet" data-guide="${k}" ${open ? 'open' : ''}><summary><b>📖 ${g.t}</b><span class="muted small">（點這裡展開／收合）</span></summary>${notes.length ? notesBox(notes) : ''}<div class="mg-grid">${g.steps().join('')}</div></details></div>`;
}
document.addEventListener('toggle', e => { const k = e.target.dataset?.guide; if (k) try { localStorage.setItem(GUIDE_KEY + k, e.target.open ? '1' : '0'); } catch (x) { /* 無痕模式 */ } }, true);
Object.assign(ACT, { openGuide() { const d = $('details.gdet'); if (!d) return; d.open = true; $('#guideCard').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
/* 使用說明頁：注意事項＋全部說明 */
const helpPage = () => `<section class="panel"><h2>注意事項</h2><ul class="nlist">${NOTES().map(x => `<li>${x}</li>`).join('')}</ul></section>`
  + ['home', 'list_live', 'rec_live', 'list_class', 'rec_class', 'list_ticket', 'rec_ticket', 'data', 'settings', 'trash', 'search'].map(k => guideBox(k).replace(' id="guideCard"', '')).join('');

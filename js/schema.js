/* 三大模組的欄位定義。要增減欄位，改這個檔案就好，表單、閱讀、搜尋與匯出都會跟著變 */
'use strict';
const STATUS = ['計畫中', '持倉中', '已出場'];
const STATUS_CLS = { '計畫中': 's-todo', '持倉中': 's-doing', '已出場': 's-done' };
const ST_DONE = STATUS[2];
const TRACK_STAGES = ['進場', '加碼', '減碼', '移動停損', '部分止盈', '出場', '其他'];
const RESULTS = ['止盈', '止損', '保本', '手動出場'];
const KINDS = ['合約', '現貨', '理財'], FUNDS = ['本金', '贈金', '倉位券'];
/* 勝率只算用自己本金做的交易：贈金、倉位券和理財不算 */
const inRate = r => r.f.kind !== '理財' && r.f.fund !== '贈金' && r.f.fund !== '倉位券';
/* BingX 的贈金、倉位券：賺的歸自己，虧的由平台承擔（自己虧 0）；倉位券不收手續費 */
const isFree = f => f.fund === '贈金' || f.fund === '倉位券';
/* 黃金、白銀、原油在 BingX 不收手續費（使用者的實際情況）：沒自己選手續費時用 0 */
const noFeeItem = s => /黃金|白銀|原油|XAU|XAG|GOLD|SILVER|WTI|BRENT|USOIL|UKOIL/i.test(String(s || ''));
/* 清單上的小標籤：只標跟平常不一樣的 */
/* 勝敗：止盈＝勝、止損＝敗；手動出場看賺賠，賺＝勝、賠＝敗、剛好打平不算；保本不算 */
const wlOf = r => { const s = r.f.result; if (s === '止盈') return 1; if (s === '止損') return -1; if (s !== '手動出場') return 0; let v = typeof pnlRaw === 'function' ? pnlRaw(r) : null; if (v === null) { const p = plOf(r.f, r.f.exit); v = p ? p.pct : null; } if (v === null) v = rrOf(r.f, 'realRR'); return v > 0 ? 1 : v < 0 ? -1 : 0; };
const isWin = r => inRate(r) && wlOf(r) > 0, isLoss = r => inRate(r) && wlOf(r) < 0;
const extraTags = r => r.type === 'ticket' ? [r.f.kind !== '合約' && r.f.kind, r.f.fund !== '本金' && r.f.fund].filter(Boolean) : [];
const RES_CLS = { 止盈: 'r-tp', 止損: 'r-sl', 保本: 'r-be', 手動出場: 'r-man' }; // 出場結果的底色
const SIDE_CLS = { 做多: 'sd-long', 做空: 'sd-short' }; // 做多做空的顏色，設定裡可以對調
const catCls = c => { const i = (CFG.cats.ticket || []).indexOf(c); return i < 0 ? 'cat-x' : 'cat-' + (i % 8); }; // 交易類別依順序各一個顏色
const DEFAULT_CATS = {
  live: ['復盤＋今日規劃', 'SMC 教學', '交易心法', '其他'],
  class: ['SMC 基礎課程', '外匯課程', '直播課程', '其他'],
  ticket: ['日內', '波段', '短線', '其他']
};
const PREV_CATS = { live: ['行情復盤', '今日規劃', 'SMC 教學', '交易心法', '其他'] };
const OLD_CATS = { live: ['知識學習', '投資理財', '工作技能', '產業趨勢', '其他'], class: ['實體課程', '線上課程', '教育訓練', '專業研習', '其他'], ticket: ['不具合點指摘', '異常矯正與處理', '客訴案件', '內部稽核缺失', '外部稽核缺失', '現場衛生缺失', '設備異常', '文件修訂', '其他'] };
const F = (k, label, type = 'text', o = {}) => ({ k, label, type, ...o });
const PIC_PH = '截圖後點這裡按 Ctrl+V 貼上，或按上方「🖼️ 圖片」；可以在圖下面打字說明。';
const MODULES = {
  live: {
    name: '直播重點', icon: '📺', unit: '直播筆記', titleKey: 'title', dateKey: 'date', dateLabel: '直播日期', metaKeys: ['speaker'],
    sections: [
      { id: 'info', title: '直播資料', fields: [
        F('title', '直播標題', 'text', { full: 1, ph: '這場直播在講什麼？' }), F('url', 'YouTube 直播網址', 'url', { full: 1, ph: 'https://youtube.com/live/…' }),
        F('date', '直播日期', 'date'), F('speaker', '直播主講者', 'text', { suggest: 1, people: 1, full: 1 }), F('cat', '直播分類', 'cat')] },
      { id: 'points', title: '直播重點', fields: [F('points', '直播重點', 'rich', { main: 1, ph: '邊看邊記。可以貼上截圖、插入表格與連結。' })] },
      { id: 'trade', title: '盈虧比計算', fields: [F('trades', '盈虧比計算', 'trades')] },
      { id: 'mind', title: '個人心得', fields: [F('mind', '個人心得', 'rich', { main: 1, ph: '哪裡有收穫？哪裡不同意？' })] },
      { id: 'todos', title: '待執行事項', fields: [F('todos', '待執行事項', 'todos')] },
      { id: 'files', title: '相關圖片及附件', fields: [F('files', '圖片及附件', 'files')] },
      { id: 'script', title: '逐字稿', fields: [F('transcript', '逐字稿', 'transcript')] }]
  },
  class: {
    name: '上課重點', icon: '🎓', unit: '上課筆記', titleKey: 'title', dateKey: 'date', dateLabel: '上課日期', metaKeys: ['teacher', 'host'],
    sections: [
      { id: 'info', title: '課程資料', fields: [
        F('title', '課程名稱', 'text', { full: 1, ph: '課程名稱' }), F('date', '上課日期', 'date'), F('time', '課程時間', 'text', { ph: '例：20:00' }),
        F('teacher', '講師姓名', 'text', { suggest: 1, people: 1, full: 1 }), F('host', '頻道或社群', 'text', { hosts: 1, full: 1 }), F('cat', '課程分類', 'cat'), F('place', '上課方式', 'text', { suggest: 1, ph: '例：VooV會議、YouTube 直播' }),
        F('intro', '課程簡介', 'area', { full: 1 })] },
      { id: 'content', title: '第一部分：課程內容', fields: [F('chapters', '章節', 'chapters')] },
      { id: 'learn', title: '第二部分：學習重點', fields: [
        F('learned', '今日學到什麼', 'rich', { main: 1 }), F('keyIdeas', '重要觀念整理', 'rich'), F('unclear', '自己不懂的地方', 'rich'),
        F('verify', '需要回測或驗證的內容', 'rich'), F('apply', '可以用在交易上的做法', 'rich')] },
      { id: 'files', title: '第三部分：圖表及教材', fields: [
        F('slides', '課程畫面截圖', 'rich', { open: 1, ph: PIC_PH }), F('board', '圖表標註截圖', 'rich', { open: 1, ph: PIC_PH }), F('site', '實盤範例截圖', 'rich', { open: 1, ph: PIC_PH }), F('handout', '講義或教材', 'files'), F('files', '其他附件', 'files')] },
      { id: 'script', title: '逐字稿', fields: [F('transcript', '課堂逐字稿（選填）', 'transcript')] }]
  },
  ticket: {
    name: '開單紀錄', icon: '📋', unit: '交易單', titleKey: 'item', dateKey: 'date', dateLabel: '進場日期', metaKeys: ['side', 'result'],
    sections: [
      { id: 'info', title: '交易基本資料', fields: [
        F('no', '交易編號'), F('status', '目前狀態', 'status'), F('item', '商品', 'text', { suggest: 1, ph: '例：EURUSD、XAUUSD、BTC' }), F('date', '進場日期', 'date'),
        F('kind', '類型', 'pick', { opts: KINDS, def: '合約' }), F('fund', '資金來源', 'pick', { opts: FUNDS, def: '本金' }), F('side', '方向', 'pick', { opts: ['做多', '做空'] }), F('cat', '交易類別', 'cat'), F('tf', '週期', 'text', { suggest: 1, ph: '例：1H 看方向、15m 進場' }),
        F('setup', '進場依據', 'area', { full: 1, chips: 1 }), F('plan', '進場前的想法', 'rich', { main: 1, ph: '為什麼進場？看到什麼訊號？' }), F('files', '進場截圖', 'files')] },
      { id: 'price', title: '價位與倉位', fields: [
        F('entry', '進場價', 'text', { ph: '例：1.0850' }), F('target', '止盈價', 'text'), F('stop', '停損價', 'text'), F('lev', '槓桿倍數', 'text', { lev: 1 }), F('margin', '本金（U）', 'text', { ph: '選填，例：100' }), F('fee', '手續費', 'text', { feePick: 1 }), F('apy', '年化報酬率 %', 'text', { ph: '例：8' }), F('lots', '下單手數（lot）', 'text', { ph: '選填，不會算可以空著' }), F('risk', '打到停損會賠多少', 'text', { ph: '填本金和停損價就會自動算' }), F('plannedRR', '計畫盈虧比', 'calc'), F('plannedPL', '停損虧多少、止盈賺多少', 'calc')] },
      { id: 'tracks', title: '持倉追蹤紀錄', fields: [F('tracks', '追蹤紀錄', 'tracks')] },
      { id: 'exit', title: '出場結果', fields: [
        F('exitDate', '出場日期', 'date'), F('exit', '出場價', 'text'), F('result', '結果', 'pick', { opts: RESULTS }), F('pnl', '損益金額', 'text', { ph: '填本金和出場價就會自動算' }), F('realRR', '實際盈虧比（R）', 'calc'), F('realPL', '實際賺賠（本金 %、U）', 'calc'), F('exitPics', '出場截圖', 'files')] },
      { id: 'review', title: '交易檢討', fields: [F('good', '做對的地方', 'rich', { main: 1 }), F('bad', '做錯的地方', 'rich'), F('lesson', '下次要改進', 'rich')] },
      { id: 'log', title: '修改歷史', fields: [F('log', '修改歷史', 'log')] }]
  }
};
const CH_FIELDS = [F('teach', '老師講解內容', 'rich', { main: 1, ph: '邊聽邊記。可以貼上截圖（Ctrl+V），打錯按 Ctrl+Z 復原。' }), F('concept', '重要觀念', 'rich'), F('know', '在圖上怎麼辨認', 'rich'), F('law', '進出場與停損規則', 'rich'), F('cases', '圖表範例', 'rich')];
/* 盈虧比自動計算：計畫用止盈價，實際用出場價 */
function rrOf(f, k) {
  const e = num(f.entry), s = num(f.stop), x = num(k === 'realRR' ? f.exit : f.target); if (!(e > 0 && s > 0 && x > 0) || e === s) return null;
  const short = f.side === '做空' || (f.side !== '做多' && s > e), risk = short ? s - e : e - s; if (risk <= 0) return null;
  return (short ? e - x : x - e) / risk;
}
const rrText = (f, k) => { const v = rrOf(f, k); return v === null ? '' : `${v >= 0 ? '' : '−'}${Math.abs(v).toLocaleString('zh-TW', { maximumFractionDigits: 2 })} R`; };
/* 加上槓桿後賺賠本金幾 %、幾 U：價格變動 % × 倍數（沒填倍數當 1 倍），扣掉開倉和平倉手續費（BingX 合約一般會員：市價 0.05%、限價 0.02%，空著用 0.05），虧損照實算，可能超過本金（全倉會扣到帳戶其他餘額；逐倉會先被強平）。資金費率會一直變，不算 */
function plOf(f, price) {
  const e = num(f.entry), x = num(price), s = num(f.stop); if (!(e > 0 && x > 0)) return null;
  const spot = f.kind === '現貨', short = !spot && (f.side === '做空' || (f.side !== '做多' && s > e)), lev = !spot && num(f.lev) > 0 ? num(f.lev) : 1, m = num(f.margin);
  const rate = f.fund === '倉位券' ? 0 : spot ? .1 : String(f.fee ?? '').trim() && num(f.fee) >= 0 && num(f.fee) < 10 ? num(f.fee) : noFeeItem(f.item) ? 0 : .05, keep = 1 / (1 + rate * lev / 100); // 開倉手續費從本金扣，剩下的才是保證金（例：5 U、100 倍 → 4.76 U）
  const cost = rate * lev * (1 + x / e) * keep; // 開倉＋平倉手續費占本金 %
  const raw = (short ? e - x : x - e) / e * lev * 100 * keep - cost, pct = raw;
  const gpct = (short ? e - x : x - e) / e * lev * 100; // 未扣手續費、對保證金的 %（跟 BingX 的收益率、預估盈虧一樣）
  if (isFree(f) && pct < 0) return { pct: 0, gpct: 0, lev, rate, borne: true, net: m > 0 ? m * keep : null, pos: m > 0 ? m * keep * lev : null, u: m > 0 ? 0 : null, gu: m > 0 ? 0 : null, fee: m > 0 ? 0 : null, ofee: m > 0 ? 0 : null, wiped: false };
  return { pct, gpct, lev, rate, net: m > 0 ? m * keep : null, pos: m > 0 ? m * keep * lev : null, u: m > 0 ? m * pct / 100 : null, gu: m > 0 ? m * keep * gpct / 100 : null, fee: m > 0 ? m * cost / 100 : null, ofee: m > 0 ? m * keep * lev * rate / 100 : null, wiped: raw <= -100 };
}
const plNum = v => Math.abs(v).toLocaleString('zh-TW', { maximumFractionDigits: 2 });
function plLine(p) {
  if (!p) return '';
  if (p.borne) return '虧損由平台承擔，你虧 0 U';
  const sg = v => (v < 0 ? '−' : '+') + plNum(v);
  return p.gu === null ? `${sg(p.gpct)}%` : `${sg(p.gu)} U`;
}
/* 手續費單獨一行，賺賠那幾行才不會擠在一起 */
const feeLine = L => { L = L.filter(p => !p.borne); if (!L.length) return ''; if (!L[0].rate) return '不收手續費'; if (L[0].fee === null) return ''; const v = [...new Set(L.map(p => p.fee).sort((a, b) => a - b).map(plNum))]; return `手續費約 ${v.join('～')} U`; };
const hasPL = f => num(f.lev) > 0 || num(f.margin) > 0;
function calcText(f, k) {
  if (k === 'plannedPL') {
    if (!hasPL(f)) return '';
    const L = [['止盈', f.target], ['停損', f.stop]].map(([l, p]) => [l, plOf(f, p)]).filter(x => x[1]); if (!L.length) return '';
    return [...L.map(([l, p]) => `${l}：${plLine(p)}`), feeLine(L.map(x => x[1]))].filter(Boolean).join('\n');
  }
  if (k === 'realPL') { const p = hasPL(f) && plOf(f, f.exit); return p ? [plLine(p), feeLine([p])].filter(Boolean).join('\n') : ''; }
  return rrText(f, k);
}
const calcHint = k => k.endsWith('PL') ? '填槓桿或本金，加上價位就會自動算' : '填好價位就會自動算';
const fieldsOf = m => MODULES[m].sections.flatMap(s => s.fields);
const fieldLabel = (m, k) => (fieldsOf(m).find(f => f.k === k) || {}).label || k;
const isType = t => Object.prototype.hasOwnProperty.call(MODULES, t);

/* 上課重點的課程畫面、圖表標註、實盤範例截圖改成直接放在筆記內容裡：舊的上傳圖片搬進去，不是圖片的檔案搬到「其他附件」 */
const CLASS_PICS = ['slides', 'board', 'site'];
function migrateRec(r) {
  if (!r || r.type !== 'class' || !r.files) return r;
  for (const k of CLASS_PICS) {
    const L = r.files[k]; if (!Array.isArray(L)) continue;
    const pics = L.filter(isImg), docs = L.filter(x => !isImg(x)); r.f = r.f || {};
    if (pics.length) r.f[k] = (r.f[k] || '') + pics.map(x => `<figure data-fid="${x.id}" data-w="100" data-align="center"><img data-fid="${x.id}"><figcaption>${esc(x.caption || '')}</figcaption></figure>`).join('');
    if (docs.length) r.files.files = [...(r.files.files || []), ...docs];
    delete r.files[k]; if (r.cols) delete r.cols[k];
  }
  return r;
}
function newRecord(type) {
  const now = Date.now(), r = { id: uid('r'), type, rev: 0, createdAt: now, updatedAt: now, f: { [MODULES[type].dateKey]: ymd() }, tags: [], files: {}, cols: {} };
  if (type === 'live') { r.todos = []; r.trades = []; if (CFG.cats.live.includes(DEFAULT_CATS.live[0])) r.f.cat = DEFAULT_CATS.live[0]; }
  if (type === 'class') { r.chapters = [{ id: uid('c'), title: '', f: {} }]; r.f.time = '20:00'; r.f.place = 'VooV會議'; }
  if (type === 'ticket') { Object.assign(r, { tracks: [], log: [], rounds: [], draft: {} }); r.f.status = STATUS[0]; r.f.lev = typeof defLev === 'function' ? defLev() : '500'; r.f.no = nextTicketNo(); if (CFG.cats.ticket.includes('日內')) r.f.cat = '日內'; }
  return r;
}
function nextTicketNo(day = ymd(), self = '') {
  const pre = `${CFG.ticketPrefix ? CFG.ticketPrefix + '-' : ''}${day.replace(/-/g, '')}-`;
  let n = 0;
  for (const r of REC.values()) if (r.type === 'ticket' && r.id !== self && (r.f.no || '').startsWith(pre)) n = Math.max(n, parseInt(r.f.no.slice(pre.length), 10) || 0);
  return pre + String(n + 1).padStart(3, '0');
}
const titleOf = r => r.f[MODULES[r.type].titleKey] || (r.type === 'ticket' && r.f.no) || '未命名';
const dueOf = r => r.f.due || r.f.fixDue || '';
const isOverdue = () => false; // 交易單沒有期限

/* 全文搜尋用的文字；依版本號快取，改過才重算 */
const TXT = new Map();
function searchText(r) {
  const c = TXT.get(r.id); if (c && c.rev === r.rev) return c.t;
  const out = [MODULES[r.type].name, ...r.tags.map(t => '#' + t)];
  const htmlKeys = new Set(fieldsOf(r.type).filter(f => f.type === 'rich').map(f => f.k));
  const add = (o, rich) => { for (const [k, v] of Object.entries(o || {})) if (typeof v === 'string') out.push(rich(k) ? textOf(v) : /^\d{4}-\d\d-\d\d$/.test(v) ? v + ' ' + showDate(v) : v); };
  add(r.f, k => htmlKeys.has(k));
  (r.chapters || []).forEach(c => { out.push(c.title); add(c.f, () => true); });
  (r.todos || []).forEach(t => out.push(t.t));
  (r.trades || []).forEach(t => out.push(t.name, t.side === 'short' ? '做空' : '做多', t.entry, t.stop, ...t.targets));
  (r.tracks || []).forEach(t => out.push(t.by, t.stage, t.text));
  (r.rounds || []).forEach(o => add(o.f, k => htmlKeys.has(k)));
  for (const g of [...Object.values(r.files || {}), ...[...(r.tracks || []), ...(r.trades || [])].map(t => t.files || [])]) g.forEach(x => out.push(x.caption, x.name));
  const t = out.filter(Boolean).join('\n'); TXT.set(r.id, { rev: r.rev, t }); return t;
}
const matches = (r, q) => { const t = searchText(r).toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => t.includes(w)); };

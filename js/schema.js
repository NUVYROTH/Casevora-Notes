/* 三大模組的欄位定義。要增減欄位，改這個檔案就好，表單、閱讀、搜尋與匯出都會跟著變 */
'use strict';
const STATUS = ['待處理', '處理中', '待效果確認', '改善無效／重新改善', '已結案'];
const STATUS_CLS = { '待處理': 's-todo', '處理中': 's-doing', '待效果確認': 's-check', '改善無效／重新改善': 's-redo', '已結案': 's-done' };
const TRACK_STAGES = ['現場查核', '當下處理', '矯正措施', '預防措施', '效果確認', '聯繫溝通', '其他'];
const DEFAULT_CATS = {
  live: ['行情復盤', '今日規劃', 'SMC 教學', '交易心法', '其他'],
  class: ['SMC 基礎課程', '外匯課程', '直播課程', '其他'],
  ticket: ['不具合點指摘', '異常矯正與處理', '客訴案件', '內部稽核缺失', '外部稽核缺失', '現場衛生缺失', '設備異常', '文件修訂', '其他']
};
const OLD_CATS = { live: ['知識學習', '投資理財', '工作技能', '產業趨勢', '其他'], class: ['實體課程', '線上課程', '教育訓練', '專業研習', '其他'] };
const F = (k, label, type = 'text', o = {}) => ({ k, label, type, ...o });
const MODULES = {
  live: {
    name: '直播重點', icon: '📺', unit: '直播筆記', titleKey: 'title', dateKey: 'date', dateLabel: '直播日期', metaKeys: ['speaker'],
    sections: [
      { id: 'info', title: '直播資料', fields: [
        F('title', '直播標題', 'text', { full: 1, ph: '這場直播在講什麼？' }), F('url', 'YouTube 直播網址', 'url', { full: 1, ph: 'https://youtube.com/live/…' }),
        F('date', '直播日期', 'date'), F('speaker', '直播主講者', 'text', { suggest: 1 }), F('cat', '直播分類', 'cat'), F('intro', '直播簡介', 'area', { full: 1 })] },
      { id: 'points', title: '直播重點', fields: [F('points', '直播重點', 'rich', { main: 1, ph: '邊看邊記。可以貼上截圖、插入表格與連結。' })] },
      { id: 'trade', title: '盈虧比計算', fields: [F('trades', '盈虧比計算', 'trades')] },
      { id: 'mind', title: '個人心得', fields: [F('mind', '個人心得', 'rich', { main: 1, ph: '哪裡有收穫？哪裡不同意？' })] },
      { id: 'todos', title: '待執行事項', fields: [F('todos', '待執行事項', 'todos')] },
      { id: 'files', title: '相關圖片及附件', fields: [F('files', '圖片及附件', 'files')] },
      { id: 'script', title: '逐字稿與 AI 整理', fields: [F('transcript', '逐字稿', 'transcript')] }]
  },
  class: {
    name: '上課重點', icon: '🎓', unit: '上課筆記', titleKey: 'title', dateKey: 'date', dateLabel: '上課日期', metaKeys: ['teacher', 'host'],
    sections: [
      { id: 'info', title: '課程資料', fields: [
        F('title', '課程名稱', 'text', { full: 1, ph: '課程名稱' }), F('date', '上課日期', 'date'), F('time', '課程時間', 'text', { ph: '例：09:00–12:00' }),
        F('teacher', '講師姓名', 'text', { suggest: 1 }), F('host', '頻道或社群', 'text', { suggest: 1, ph: '例：韭菜方舟' }), F('cat', '課程分類', 'cat'), F('place', '上課方式', 'text', { suggest: 1, ph: '例：YouTube 直播、Discord' }),
        F('intro', '課程簡介', 'area', { full: 1 })] },
      { id: 'content', title: '第一部分：課程內容', fields: [F('chapters', '章節', 'chapters')] },
      { id: 'learn', title: '第二部分：學習重點', fields: [
        F('learned', '今日學到什麼', 'rich', { main: 1 }), F('keyIdeas', '重要觀念整理', 'rich'), F('unclear', '自己不懂的地方', 'rich'),
        F('verify', '需要回測或驗證的內容', 'rich'), F('apply', '可以用在交易上的做法', 'rich')] },
      { id: 'files', title: '第三部分：圖表及教材', fields: [
        F('slides', '課程畫面截圖', 'files'), F('board', '圖表標註截圖', 'files'), F('handout', '講義或教材', 'files'), F('site', '實盤範例截圖', 'files'), F('files', '其他附件', 'files')] },
      { id: 'script', title: '逐字稿與 AI 整理', fields: [F('transcript', '課堂逐字稿（選填）', 'transcript')] }]
  },
  ticket: {
    name: '開單紀錄', icon: '📋', unit: '開單', titleKey: 'item', dateKey: 'date', dateLabel: '開單日期', metaKeys: ['unit', 'owner'],
    sections: [
      { id: 'info', title: '開單基本資料', fields: [
        F('no', '開單編號'), F('status', '目前處理狀態', 'status'), F('item', '異常項目', 'text', { full: 1, ph: '用一句話說明這件事' }), F('date', '開單日期', 'date'),
        F('cat', '開單類別', 'cat'), F('unit', '開單單位', 'text', { suggest: 1 }), F('owner', '負責人', 'text', { suggest: 1 }),
        F('occur', '異常發生日期', 'date'), F('place', '異常地點', 'text', { suggest: 1 }), F('due', '改善期限', 'date'),
        F('desc', '異常內容', 'rich', { main: 1 }), F('files', '相關照片', 'files')] },
      { id: 'tracks', title: '改善追蹤紀錄', fields: [F('tracks', '追蹤紀錄', 'tracks')] },
      { id: 'a', title: 'A. 異常說明', fields: [F('story', '發生經過', 'rich'), F('check', '現場查核結果', 'rich'), F('cause', '可能原因', 'rich'), F('badPics', '異常照片', 'files')] },
      { id: 'b', title: 'B. 矯正措施', round: 1, fields: [F('instant', '當下處理方式', 'rich'), F('fix', '異常改善措施', 'rich'), F('fixOwner', '改善負責人', 'text', { suggest: 1 }), F('fixDue', '預計完成日期', 'date')] },
      { id: 'c', title: 'C. 預防措施', round: 1, fields: [F('prevent', '防止再次發生的措施', 'rich'), F('control', '管制方式', 'rich'), F('follow', '後續追蹤規劃', 'rich')] },
      { id: 'd', title: 'D. 效果確認', round: 1, fields: [F('okDate', '確認日期', 'date'), F('okWay', '確認方式', 'text', { ph: '例：連續三天現場抽查' }), F('effective', '是否有效', 'pick', { opts: ['有效', '無效'] }), F('redo', '是否需要再次改善', 'pick', { opts: ['不需要', '需要'] }), F('okResult', '確認結果', 'rich')] },
      { id: 'e', title: 'E. 結案紀錄', fields: [F('closeDate', '結案日期', 'date'), F('closer', '結案人員', 'text', { suggest: 1 }), F('final', '最終處理結果', 'rich'), F('closeFiles', '相關照片及附件', 'files')] },
      { id: 'log', title: '修改歷史', fields: [F('log', '修改歷史', 'log')] }]
  }
};
const CH_FIELDS = [F('teach', '老師講解內容', 'rich', { main: 1 }), F('concept', '重要觀念', 'rich'), F('know', '在圖上怎麼辨認', 'rich'), F('law', '進出場與停損規則', 'rich'), F('cases', '圖表範例', 'rich')];
const fieldsOf = m => MODULES[m].sections.flatMap(s => s.fields);
const fieldLabel = (m, k) => (fieldsOf(m).find(f => f.k === k) || {}).label || k;
const isType = t => Object.prototype.hasOwnProperty.call(MODULES, t);

function newRecord(type) {
  const now = Date.now(), r = { id: uid('r'), type, rev: 0, createdAt: now, updatedAt: now, f: { [MODULES[type].dateKey]: ymd() }, tags: [], files: {}, cols: {} };
  if (type === 'live') { r.todos = []; r.trades = []; }
  if (type === 'class') r.chapters = [{ id: uid('c'), title: '', f: {} }];
  if (type === 'ticket') { Object.assign(r, { tracks: [], log: [], rounds: [], draft: {} }); r.f.status = STATUS[0]; r.f.no = nextTicketNo(); }
  return r;
}
function nextTicketNo() {
  const pre = `${CFG.ticketPrefix}-${ymd().replace(/-/g, '')}-`;
  let n = 0;
  for (const r of REC.values()) if (r.type === 'ticket' && (r.f.no || '').startsWith(pre)) n = Math.max(n, parseInt(r.f.no.slice(pre.length), 10) || 0);
  return pre + p2(n + 1);
}
const titleOf = r => r.f[MODULES[r.type].titleKey] || (r.type === 'ticket' && r.f.no) || '未命名';
const dueOf = r => r.f.due || r.f.fixDue || '';
const isOverdue = r => r.type === 'ticket' && r.f.status !== '已結案' && !!dueOf(r) && dueOf(r) < ymd();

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

/* AI 整理。沒有後端時可複製提示詞到任何 AI；設定後端網址後可直接送出。
   API Key 一律放在後端（見 backend-example/），這裡不會也不可以存 Key */
'use strict';
const AI_TASKS = {
  live: [['整理成行情筆記', '依商品分段，商品名稱用「## 」開頭；每個商品底下固定三段「### 複盤」「### 做多」「### 做空」，每段用「1. 」編號條列。週期、區間與價位照原文數字寫，不可以自行推算或補上沒提到的價位；沒提到的段落寫「原文未說明」。', 'points'], ['整理成條列重點', '把內容整理成有標題的條列式重點。', 'points'], ['歸納核心觀念', '歸納這場直播的核心觀念，每個觀念用一兩句話說明。', 'points'], ['擷取重要觀念與實務案例', '擷取重要觀念，並列出內容中實際提到的案例。', 'points'], ['整理可執行事項', '列出內容中可以實際執行的事項，每行一項，用「- 」開頭。', 'todos'], ['摘要與心得草稿', '先寫 200 字以內摘要，再寫一段學習心得草稿，心得標明是草稿。', 'mind']],
  class: [['整理成 SMC 觀念筆記', '把課程中講到的每個觀念（例如市場結構、訂單塊、價值缺口、流動性、折價區／溢價區）各寫成一段，觀念名稱用「## 」開頭，底下用「- 」條列：定義、在圖上怎麼辨認、課程怎麼用它找進場／停損／目標、要注意的地方。課程沒講到的項目寫「原文未說明」。', 'keyIdeas'], ['課程內容摘要', '寫出課程內容摘要。', 'keyIdeas'], ['整理成系統化知識', '把課堂筆記整理成有層次的知識架構。', 'keyIdeas'], ['術語解釋', '列出內容中的交易術語並解釋；若解釋超出原文，標示「補充，需查證」。', 'keyIdeas'], ['重點及注意事項', '整理課程中的重點與注意事項。', 'keyIdeas'], ['產生課後複習題', '依內容出 8 題複習題，附答案與對應的原文段落。', 'learned'], ['整理成交易檢查清單', '把課程內容整理成下單前可以逐項確認的檢查清單，每行一項，用「- 」開頭，只寫課程裡講到的條件。', 'apply']]
};
const AI_RULE = '請用繁體中文。只能根據下方提供的內容整理，不可以補充或捏造內容中沒有的事；內容不足或聽不清楚的地方，請直接註明「原文未說明」。';
function aiSource(r) {
  const p = []; if (r.f.transcript) p.push('【逐字稿】\n' + r.f.transcript);
  const notes = fieldsOf(r.type).filter(f => f.type === 'rich' && !isBlankHTML(r.f[f.k])).map(f => `〔${f.label}〕\n${textOf(r.f[f.k])}`);
  (r.chapters || []).forEach(c => { CH_FIELDS.forEach(f => { if (!isBlankHTML(c.f[f.k])) notes.push(`〔${c.title || '章節'}｜${f.label}〕\n${textOf(c.f[f.k])}`); }); });
  if (notes.length) p.push('【我的筆記】\n' + notes.join('\n\n')); return p.join('\n\n');
}
async function aiCall(prompt) {
  const r = await fetch(CFG.aiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(CFG.aiToken ? { Authorization: 'Bearer ' + CFG.aiToken } : {}) }, body: JSON.stringify({ prompt }) });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.text) throw new Error(j.error || `後端回應 ${r.status}`); return j.text;
}
function aiDialog() {
  const r = V.rec, tasks = AI_TASKS[r.type], src = aiSource(r);
  if (!src.trim()) { toast('請先貼上或匯入逐字稿，或寫一些筆記。沒有內容就不能整理。', 'bad'); return $('[data-path="f.transcript"]').focus(); }
  const mk = i => `${tasks[i][1]}\n${AI_RULE}\n\n標題：${titleOf(r)}\n\n${src}`;
  return dialog({ title: 'AI 整理', wide: true, body: `<label>要整理成什麼<select id="aiTask">${tasks.map((t, i) => `<option value="${i}">${t[0]}</option>`).join('')}</select></label><p class="muted">來源共 ${src.length.toLocaleString()} 字，來自這筆紀錄的逐字稿與筆記。</p>
    ${CFG.aiUrl ? `<button type="button" class="btn pri" id="aiSend">送出整理</button><p class="muted">內容會送到你設定的 AI 服務。</p>` : `<ol class="steps"><li><button type="button" class="btn" id="aiCopy">複製提示詞與內容</button></li><li>貼到你慣用的 AI（例如 Claude），再把結果貼回下面。</li></ol><p class="muted">設定 AI 後端後，就能在這裡直接送出。</p>`}
    <label>整理結果（可以先修改）<textarea id="aiOut" rows="10"></textarea></label>`, buttons: [['ok', '加入筆記', 'pri']], onOpen(d) {
      const cp = $('#aiCopy', d), sd = $('#aiSend', d);
      if (cp) cp.onclick = async () => { const t = mk(+$('#aiTask', d).value); try { await navigator.clipboard.writeText(t); toast('已複製'); } catch (e) { $('#aiOut', d).value = t; $('#aiOut', d).select(); toast('瀏覽器不允許自動複製，請從下方框手動複製', 'bad'); } };
      if (sd) sd.onclick = async () => { sd.disabled = true; sd.textContent = '整理中…'; try { $('#aiOut', d).value = await aiCall(mk(+$('#aiTask', d).value)); } catch (e) { toast('AI 整理失敗：' + e.message, 'bad'); } sd.disabled = false; sd.textContent = '送出整理'; };
    } }).then(({ v, el }) => {
    const out = $('#aiOut', el).value.trim(); if (v !== 'ok' || !out || !V || V.rec.id !== r.id) return;
    const t = tasks[+$('#aiTask', el).value];
    if (t[2] === 'todos') { const it = out.split('\n').map(l => l.replace(/^\s*(?:[-*•]|\d+[.)、])\s*/, '').replace(/\*\*/g, '').trim()).filter(l => l && !/^#/.test(l)); it.forEach(x => V.rec.todos.push({ id: uid('d'), t: x, done: false })); redraw('todos', todosHTML()); }
    else { const opener = $(`.opener[data-path="f.${t[2]}"]`); if (opener) ACT.openRich(opener); const ed = $(`.rich[data-path="f.${t[2]}"]`); ed.insertAdjacentHTML('beforeend', `<h2>${esc(t[0])}</h2><aside class="note"><p>AI 整理草稿，請對照原文確認。</p></aside>${mdToHTML(out)}`); prepFigs(ed); edChanged(ed); }
    dirty(); toast(`已加入「${fieldLabel(r.type, t[2])}」`);
  });
}

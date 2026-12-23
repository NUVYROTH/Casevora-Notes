/* claude.ai 裡的網頁有時不能用 localStorage，換成只在這次開啟有效的暫存，外觀設定就不會出錯 */
(() => {
  try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return; } catch (e) { /* 改用暫存 */ }
  const m = new Map(), s = { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } };
  try { Object.defineProperty(window, 'localStorage', { value: s, configurable: true }); } catch (e) { /* 沒辦法就算了 */ }
})();

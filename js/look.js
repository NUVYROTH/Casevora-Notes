/* 外觀：色調與字體，跟「記帳幫手」同一套。只存在這台裝置（localStorage），不進備份檔。
   放在 <head> 先跑，畫面出來前就套好顏色，不會先閃出別的色調 */
'use strict';
const THEMES = {
  ocean: { n: '海洋藍', pet: '小鯨魚', tag: '清爽可愛・療癒滿分', bg: '#f1f8fb', ink: '#1f3a4a', muted: '#5d7a89', line: '#d3e8f0', brand: '#1e94c2', brandD: '#16769b', soft: '#dcf1f8', tint: '#eef8fc', hd1: '#7fd6ec', hd2: '#2a90cf', sw: ['#0f7fd0', '#4ab2ef', '#a8daf7', '#e3f3fd'] },
  sakura: { n: '櫻花粉', pet: '小六角恐龍', tag: '呆萌療癒・超級吸睛', bg: '#fff5f7', ink: '#4a2f35', muted: '#86646b', line: '#f6d6de', brand: '#d9577a', brandD: '#b83f5f', soft: '#fbdde4', tint: '#fff0f3', hd1: '#ffc4d0', hd2: '#ee7f99', sw: ['#e35d7b', '#f19aac', '#f9cdd6', '#fdeef0'] },
  forest: { n: '森林綠', pet: '守宮', tag: '活潑俏皮・自然可愛', bg: '#f3faf2', ink: '#1f3a2b', muted: '#55745f', line: '#cde8cf', brand: '#2f9457', brandD: '#237446', soft: '#dcf2dd', tint: '#ecf7eb', hd1: '#a8e0a9', hd2: '#3a9d5d', sw: ['#3a9d5d', '#7ccb7f', '#bfe6bf', '#e8f6e6'] },
  banana: { n: '奶黃黃', pet: '球蟒', tag: '溫柔呆萌・超療癒', bg: '#fffbef', ink: '#3d2e10', muted: '#76623a', line: '#f3e2b0', brand: '#b07f00', brandD: '#835f00', soft: '#fcefc8', tint: '#fff6dc', hd1: '#fff0b8', hd2: '#f0c45a', hdInk: '#5a3d00', sw: ['#f0c45a', '#f5d37a', '#fbe8b8', '#fdf5e2'] },
  violet: { n: '夜空紫', pet: '小貓頭鷹', tag: '神秘溫柔・超有氣質', bg: '#f6f3fd', ink: '#2c2645', muted: '#686289', line: '#ded6f5', brand: '#7357cc', brandD: '#5a40ad', soft: '#ebe4fb', tint: '#f2eefc', hd1: '#c2b2f4', hd2: '#6a4fc9', sw: ['#7451c2', '#9b7fd8', '#d4c6f3', '#f0ebfb'] },
  latte: { n: '奶茶棕', pet: '小水獺', tag: '暖暖療癒・抱抱魚魚', bg: '#fdf6ee', ink: '#3d2e22', muted: '#7a6656', line: '#ecd9c4', brand: '#a86f45', brandD: '#855330', soft: '#f5e2cf', tint: '#faefe3', hd1: '#ecd0b2', hd2: '#b07c58', sw: ['#b07c58', '#d2a27f', '#f3dcc4', '#fdf3e8'] }
};
const FONTS = {
  sans: { n: '隨峰體', ic: '🏔️', d: '鋼筆手寫感・清秀好讀', css: '"ThePeak","Noto Sans TC","Microsoft JhengHei","PingFang TC",system-ui,sans-serif', pcss: '"ThePeakPrev","Noto Sans TC",sans-serif', local: 'fonts/thepeak.css' },
  bold: { n: '馬路口圓體', ic: '🍩', d: '圓潤厚實・很好讀', css: '"Maruko","Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif', pcss: '"MarukoPrev","Noto Sans TC",sans-serif', local: 'fonts/maruko.css' },
  zhuque: { n: '朱雀仿宋', ic: '📜', d: '仿宋・古典書卷氣', css: '"Zhuque","Noto Sans TC","Microsoft JhengHei","PingFang TC",serif', pcss: '"ZhuquePrev","Noto Sans TC",serif', local: 'fonts/zhuque.css' },
  kai: { n: '霞鶩文楷', ic: '🖌️', d: '手寫書法感', css: '"LXGW WenKai TC","DFKai-SB","BiauKai","標楷體","Noto Sans TC",serif', gf: 'LXGW+WenKai+TC:wght@400;700' },
  iansui: { n: '芫荽手寫', ic: '✏️', d: '活潑筆記風', css: '"Iansui","Noto Sans TC",sans-serif', gf: 'Iansui' },
  seto: { n: '全瀨體', ic: '🌊', d: '清秀有個性・不一樣的字', css: '"AllSeto","Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif', pcss: '"AllSetoPrev","Noto Sans TC",sans-serif', local: 'fonts/allseto.css' }
};
const LOOK_KEY = 'casevoraNotes_look';
const LOOK = (() => {
  let o = {}; try { o = JSON.parse(localStorage.getItem(LOOK_KEY)) || {}; } catch (e) { o = {}; }
  const n = (v, d, lo, hi) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d;
  return { theme: THEMES[o.theme] ? o.theme : 'sakura', font: FONTS[o.font] ? o.font : 'seto', veil: n(o.veil, 30, 0, 90), clear: n(o.clear, 20, 0, 80) };
})();
const BG_KEY = 'casevoraNotes_bg';
let BGIMG = ''; try { BGIMG = localStorage.getItem(BG_KEY) || ''; } catch (e) { BGIMG = ''; }
if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(BGIMG)) BGIMG = '';
const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
const petSrc = (k = LOOK.theme) => `icons/pets/${k}.webp`;
function addCSS(id, href) { if (document.getElementById(id)) return; const l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }
function paintLook() {
  const T = THEMES[LOOK.theme], F = FONTS[LOOK.font], st = document.documentElement.style;
  [['--ground', T.bg], ['--ink', T.ink], ['--soft', T.muted], ['--line', T.line], ['--brand', T.brand], ['--brand-d', T.brandD], ['--brand-soft', T.soft], ['--tint', T.tint], ['--hd1', T.hd1], ['--hd2', T.hd2], ['--hdink', T.hdInk || '#fff'], ['--font', F.css]].forEach(([k, v]) => st.setProperty(k, v));
  st.setProperty('--ground-rgb', rgbOf(T.bg)); st.setProperty('--veil', (LOOK.veil / 100).toFixed(2)); st.setProperty('--cardA', (1 - LOOK.clear / 100 * .45).toFixed(2));
  if (BGIMG) st.setProperty('--bgimg', `url("${BGIMG}")`); else st.removeProperty('--bgimg');
  document.documentElement.classList.toggle('hasbg', !!BGIMG);
  if (F.local) addCSS('lf-' + LOOK.font, F.local);
  if (F.gf) addCSS('gf-' + LOOK.font, `https://fonts.googleapis.com/css2?family=${F.gf}&display=swap`);
  const mc = document.querySelector('meta[name=theme-color]'); if (mc) mc.content = T.brand;
  document.querySelectorAll('img[data-pet]').forEach(i => { i.src = petSrc(); });
}
function setLook(k, v) {
  if (k === 'veil' || k === 'clear') LOOK[k] = Math.round(+v) || 0; else if (!(k === 'theme' ? THEMES : FONTS)[v]) return; else LOOK[k] = v;
  try { localStorage.setItem(LOOK_KEY, JSON.stringify(LOOK)); } catch (e) { /* 無痕模式存不了，這次仍會套用 */ }
  paintLook();
}
/* 設定頁的字體預覽：霞鶩文楷、芫荽手寫沒有本機預覽檔，只抓數字的小字型 */
const fontPreviewLink = () => addCSS('gf-preview', 'https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC&family=Iansui&text=0123456789&display=swap');
paintLook();

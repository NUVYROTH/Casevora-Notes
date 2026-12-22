/* AI 後端範例（Cloudflare Workers）。API Key 只放在 Worker 的 Secret，不會出現在網頁。
   需要的 Secret：
     ANTHROPIC_API_KEY  AI 服務的 API Key
     APP_TOKEN          自己取的長通行碼，填到網站「設定」的「後端通行碼」
   需要的變數：
     ALLOW_ORIGIN       例如 https://nuvyroth.github.io
     MODEL              例如 claude-sonnet-5-6 */
const same = async (a, b) => { // 固定時間比對通行碼
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0;
};
export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': env.ALLOW_ORIGIN, 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' };
    const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return out({ error: '只接受 POST' }, 405);
    if (!env.APP_TOKEN || !await same(req.headers.get('Authorization') || '', 'Bearer ' + env.APP_TOKEN)) return out({ error: '通行碼不正確' }, 401);
    const { prompt } = await req.json().catch(() => ({}));
    if (typeof prompt !== 'string' || !prompt.trim()) return out({ error: '沒有內容' }, 400);
    if (prompt.length > 200000) return out({ error: '內容太長，請分段整理' }, 413);
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: env.MODEL, max_tokens: 4096, messages: [{ role: 'user', content: prompt }] }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return out({ error: 'AI 服務回應錯誤 ' + r.status }, 502);
    return out({ text: (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n') });
  }
};

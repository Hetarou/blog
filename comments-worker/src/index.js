// ブログのコメント欄用 API（Cloudflare Workers + D1）
//   GET  /api/comments?slug=xxx   承認済みコメントの一覧
//   POST /api/comments            コメント投稿（承認待ちとして保存）
//   GET  /admin                   承認用の管理ページ（パスワード: ADMIN_PASSWORD）
//   GET  /api/admin/comments      管理用一覧
//   POST /api/admin/approve       承認   { id }
//   POST /api/admin/delete        削除   { id }

const MAX_NAME = 40;
const MAX_BODY = 2000;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const cors = {
      'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0] || '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };
    const json = (data, status = 200, extra = {}) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra },
      });

    try {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

      // --- 公開API ---
      if (url.pathname === '/api/comments' && request.method === 'GET') {
        const slug = url.searchParams.get('slug') || '';
        const { results } = await env.DB.prepare(
          'SELECT id, name, body, created_at FROM comments WHERE slug = ? AND approved = 1 ORDER BY created_at ASC',
        ).bind(slug).all();
        return json({ comments: results }, 200, cors);
      }

      if (url.pathname === '/api/comments' && request.method === 'POST') {
        if (allowed.length && !allowed.includes(origin)) return json({ error: 'このサイトからは投稿できません' }, 403, cors);
        const data = await request.json().catch(() => ({}));
        // ハニーポット（人には見えない欄。ここに入力があればロボット）
        if (data.website) return json({ ok: true, pending: true }, 200, cors);
        const slug = String(data.slug || '').slice(0, 200);
        const name = String(data.name || '').trim().slice(0, MAX_NAME) || '名無しさん';
        const body = String(data.body || '').trim();
        if (!slug || !body) return json({ error: 'コメントを入力してください' }, 400, cors);
        if (body.length > MAX_BODY) return json({ error: `コメントは${MAX_BODY}文字までです` }, 400, cors);

        const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
        const ipHash = await sha256(ip + (env.ADMIN_PASSWORD || ''));
        const since = new Date(Date.now() - 60_000).toISOString();
        const recent = await env.DB.prepare(
          'SELECT COUNT(*) AS n FROM comments WHERE ip_hash = ? AND created_at > ?',
        ).bind(ipHash, since).first();
        if (recent && recent.n >= 3) return json({ error: '少し時間をおいてから投稿してください' }, 429, cors);

        // REQUIRE_APPROVAL = "true" のときだけ承認制。それ以外は投稿後すぐ表示
        const pending = env.REQUIRE_APPROVAL === 'true';
        await env.DB.prepare(
          'INSERT INTO comments (slug, name, body, created_at, approved, ip_hash) VALUES (?, ?, ?, ?, ?, ?)',
        ).bind(slug, name, body, new Date().toISOString(), pending ? 0 : 1, ipHash).run();
        return json({ ok: true, pending }, 200, cors);
      }

      // --- 管理 ---
      if (url.pathname === '/admin' || url.pathname === '/admin/') {
        return new Response(ADMIN_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }

      if (url.pathname.startsWith('/api/admin/')) {
        const auth = request.headers.get('Authorization') || '';
        if (!env.ADMIN_PASSWORD || !(await safeEqual(auth, `Bearer ${env.ADMIN_PASSWORD}`))) {
          return json({ error: 'パスワードが違います' }, 401);
        }
        if (url.pathname === '/api/admin/comments' && request.method === 'GET') {
          const { results } = await env.DB.prepare(
            'SELECT id, slug, name, body, created_at, approved FROM comments ORDER BY approved ASC, created_at DESC LIMIT 200',
          ).all();
          return json({ comments: results });
        }
        if (request.method === 'POST') {
          const { id } = await request.json().catch(() => ({}));
          if (!Number.isInteger(id)) return json({ error: 'id が必要です' }, 400);
          if (url.pathname === '/api/admin/approve') {
            await env.DB.prepare('UPDATE comments SET approved = 1 WHERE id = ?').bind(id).run();
            return json({ ok: true });
          }
          if (url.pathname === '/api/admin/delete') {
            await env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(id).run();
            return json({ ok: true });
          }
        }
      }

      return json({ error: 'not found' }, 404, cors);
    } catch (err) {
      console.error(err);
      return json({ error: 'サーバーでエラーが起きました' }, 500, cors);
    }
  },
};

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function safeEqual(a, b) {
  const [ha, hb] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
}

const ADMIN_HTML = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>コメント管理</title>
<style>
:root{--bg:#faf7f2;--card:#fff;--text:#2b2724;--muted:#8a817a;--line:#e7e0d6;--accent:#b5532f;--ok:#2f7d4f;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#1c1a18;--card:#252220;--text:#e9e3dc;--muted:#9c938b;--line:#3a3531;--accent:#e08a62;--ok:#6cc18f;color-scheme:dark}}
[hidden]{display:none!important}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:system-ui,'Hiragino Sans','Yu Gothic',sans-serif;line-height:1.7}
.wrap{max-width:44rem;margin:0 auto;padding:2rem 16px}h1{font-size:1.4rem;margin:0 0 1.5rem}
h2{font-size:1.05rem;margin:2rem 0 .8rem;color:var(--muted)}
input,button{font:inherit}input{padding:.6rem .8rem;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--text);width:100%;max-width:20rem}
button{padding:.45rem 1rem;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--text);cursor:pointer}
button.primary{background:var(--accent);border-color:var(--accent);color:#fff}button.ok{background:var(--ok);border-color:var(--ok);color:#fff}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:1rem;margin-bottom:.8rem}
.meta{font-size:.8rem;color:var(--muted);display:flex;gap:.8rem;flex-wrap:wrap}.body{white-space:pre-wrap;margin:.5rem 0 .8rem;word-break:break-word}
.actions{display:flex;gap:.5rem}.empty{color:var(--muted)}.err{color:var(--accent)}#login{display:flex;gap:.5rem;flex-wrap:wrap}
</style></head><body><div class="wrap">
<h1>コメント管理</h1>
<form id="login"><input type="password" id="pw" placeholder="管理パスワード" autocomplete="current-password"><button class="primary">ログイン</button></form>
<p id="msg" class="err"></p>
<div id="list" hidden>
<h2>承認待ち</h2><div id="pending"></div>
<h2>公開中</h2><div id="approved"></div>
<p><button id="logout">ログアウト</button></p>
</div></div>
<script>
let pw='';try{pw=sessionStorage.getItem('pw')||''}catch(e){}
const $=(s)=>document.querySelector(s);
async function api(path,opts={}){const r=await fetch(path,{...opts,headers:{'Content-Type':'application/json',Authorization:'Bearer '+pw}});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'エラー');return d}
function card(c){const el=document.createElement('div');el.className='card';
const meta=document.createElement('div');meta.className='meta';
const fmt=new Date(c.created_at).toLocaleString('ja-JP');
meta.textContent='';[c.name,fmt,'記事: '+c.slug].forEach(t=>{const s=document.createElement('span');s.textContent=t;meta.appendChild(s)});
const body=document.createElement('div');body.className='body';body.textContent=c.body;
const act=document.createElement('div');act.className='actions';
if(!c.approved){const b=document.createElement('button');b.className='ok';b.textContent='承認して公開';b.onclick=()=>act_(c.id,'approve');act.appendChild(b)}
const d=document.createElement('button');d.textContent='削除';d.onclick=()=>{if(confirm('このコメントを削除しますか？'))act_(c.id,'delete')};act.appendChild(d);
el.append(meta,body,act);return el}
async function act_(id,kind){try{await api('/api/admin/'+kind,{method:'POST',body:JSON.stringify({id})});load()}catch(e){$('#msg').textContent=e.message}}
async function load(){try{const {comments}=await api('/api/admin/comments');$('#msg').textContent='';$('#login').hidden=true;$('#list').hidden=false;
const p=$('#pending'),a=$('#approved');p.replaceChildren();a.replaceChildren();
comments.forEach(c=>(c.approved?a:p).appendChild(card(c)));
if(!p.children.length)p.innerHTML='<p class="empty">承認待ちのコメントはありません</p>';
if(!a.children.length)a.innerHTML='<p class="empty">まだありません</p>';
}catch(e){$('#msg').textContent=pw?e.message:'';$('#login').hidden=false;$('#list').hidden=true}}
$('#login').onsubmit=(e)=>{e.preventDefault();pw=$('#pw').value;try{sessionStorage.setItem('pw',pw)}catch(e){}load()};
$('#logout').onclick=()=>{pw='';try{sessionStorage.removeItem('pw')}catch(e){}load()};
load();
</script></body></html>`;

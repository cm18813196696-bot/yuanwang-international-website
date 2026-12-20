// 泉叔聊天框的令牌服务（部署在 Render，Root Directory = token-server）
//
// 作用：用 OAuth 服务类应用的私钥签 JWT，向 TRAE轻量版（原扣子）换一个 15 分钟有效的临时令牌，
// 发给官网上的聊天框。私钥只存在 Render 的环境变量里，不进代码、不进网页。
//
// 需要在 Render 上设置的环境变量：
//   COZE_APP_ID       OAuth 应用 ID
//   COZE_KID          OAuth 应用的公钥指纹
//   COZE_PRIVATE_KEY  private_key.pem 的全部内容（含 BEGIN/END 两行）
// 可选：
//   ALLOWED_ORIGINS   允许调用的网站，逗号分隔；默认 https://www.yuanwangspa.com,https://yuanwangspa.com
//   MAX_PER_HOUR      每个 IP 每小时最多领几次令牌，默认 30
//
// 不依赖任何第三方包，Node 18+ 即可运行。

const http = require('http');
const crypto = require('crypto');

const API_HOST = 'api-lite.trae.cn';
const APP_ID = process.env.COZE_APP_ID || '';
const KID = process.env.COZE_KID || '';
const PRIVATE_KEY = (process.env.COZE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
const ALLOWED = (process.env.ALLOWED_ORIGINS || 'https://www.yuanwangspa.com,https://yuanwangspa.com')
  .split(',').map(s => s.trim()).filter(Boolean);
const MAX_PER_HOUR = Number(process.env.MAX_PER_HOUR || 30);
const PORT = Number(process.env.PORT || 10000);

// 自检：用私钥推出公钥，算两种常见指纹，看是否和 COZE_KID 一致（只返回 true/false，不暴露密钥）
function keyCheck() {
  try {
    const pub = crypto.createPublicKey(crypto.createPrivateKey(PRIVATE_KEY));
    const jwk = pub.export({ format: 'jwk' });
    const thumb = crypto.createHash('sha256').update(JSON.stringify({ e: jwk.e, kty: jwk.kty, n: jwk.n })).digest();
    const spki = crypto.createHash('sha256').update(pub.export({ type: 'spki', format: 'der' })).digest();
    const enc = b => b.toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
    return { keyParsed: true, kidMatchesJwkThumbprint: enc(thumb) === KID, kidMatchesSpkiSha256: enc(spki) === KID };
  } catch (e) {
    return { keyParsed: false };
  }
}

const b64url = buf => Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

function signJwt(sessionName, aud = API_HOST) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT', kid: KID };
  const payload = {
    iss: APP_ID,
    aud,
    iat: now,
    exp: now + 300,
    jti: crypto.randomBytes(24).toString('hex'),
    session_name: sessionName
  };
  const body = b64url(JSON.stringify(header)) + '.' + b64url(JSON.stringify(payload));
  const sig = crypto.createSign('RSA-SHA256').update(body).sign(PRIVATE_KEY);
  return body + '.' + b64url(sig);
}

async function fetchAccessToken(sessionName) {
  const res = await fetch(`https://${API_HOST}/api/permission/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + signJwt(sessionName) },
    body: JSON.stringify({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', duration_seconds: 900 })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    const err = new Error('token request failed: ' + res.status + ' ' + (data.error_code || data.error || ''));
    throw err;
  }
  return { access_token: data.access_token, expires_in: data.expires_in };
}

// 简单的按 IP 限流，防止别人反复领令牌消耗额度
const hits = new Map();
function allow(ip) {
  const hour = Math.floor(Date.now() / 3600000);
  const key = ip + '|' + hour;
  const n = (hits.get(key) || 0) + 1;
  hits.set(key, n);
  if (hits.size > 5000) for (const k of hits.keys()) if (!k.endsWith('|' + hour)) hits.delete(k);
  return n <= MAX_PER_HOUR;
}

function send(res, status, obj, origin) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS';
  }
  res.writeHead(status, headers);
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const origin = req.headers.origin && ALLOWED.includes(req.headers.origin) ? req.headers.origin : '';

  if (req.method === 'OPTIONS') return send(res, 204, {}, origin);
  if (url.pathname === '/health') return send(res, 200, { ok: true, configured: Boolean(APP_ID && KID && PRIVATE_KEY), appIdLength: APP_ID.length, ...keyCheck() }, origin);
  // 临时诊断：试几种 API 地址组合，只返回状态码和错误码，不返回令牌。排查完删除。
  if (url.pathname === '/diag') {
    const out = [];
    for (const host of ['api-lite.trae.cn', 'api.coze.cn']) {
      for (const aud of ['api-lite.trae.cn', 'api.coze.cn']) {
        try {
          const r = await fetch(`https://${host}/api/permission/oauth2/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + signJwt('diag_check', aud) },
            body: JSON.stringify({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', duration_seconds: 900 })
          });
          const d = await r.json().catch(() => ({}));
          out.push({ host, aud, status: r.status, ok: Boolean(d.access_token), error: d.error_code || d.error || '', msg: String(d.error_message || d.msg || '').slice(0, 120) });
        } catch (e) { out.push({ host, aud, fail: e.message }); }
      }
    }
    return send(res, 200, out, origin);
  }
  if (url.pathname !== '/token' || req.method !== 'GET') return send(res, 404, { error: 'not found' }, origin);

  if (!origin) return send(res, 403, { error: 'origin not allowed' }, '');
  if (!APP_ID || !KID || !PRIVATE_KEY) return send(res, 503, { error: 'not configured' }, origin);

  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (!allow(ip)) return send(res, 429, { error: 'too many requests' }, origin);

  // 每个访客一个会话标识，避免不同访客的聊天记录混在一起
  const visitor = String(url.searchParams.get('visitor') || '');
  const sessionName = /^[A-Za-z0-9_-]{8,64}$/.test(visitor) ? 'web_' + visitor : 'web_' + crypto.randomBytes(12).toString('hex');

  try {
    send(res, 200, await fetchAccessToken(sessionName), origin);
  } catch (e) {
    console.error(e.message);
    send(res, 502, { error: 'upstream error' }, origin);
  }
});

server.listen(PORT, () => console.log('quanshu token server on :' + PORT));

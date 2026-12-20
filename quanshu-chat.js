/*
 * 泉叔 · 温泉总工：官网右下角聊天框（TRAE轻量版 / 扣子 Chat SDK）
 *
 * 网页里不放任何令牌。聊天框打开前，先向令牌服务（token-server，部署在 Render）
 * 要一个 15 分钟有效的临时令牌；过期后 SDK 会自动再要一个。
 *
 * 只需要改 TOKEN_URL：填 Render 上令牌服务的地址 + /token。
 * TOKEN_URL 为空或令牌服务出错时，聊天框不出现，网站其他部分不受影响。
 */
(() => {
  const TOKEN_URL = 'https://quanshu-token.onrender.com/token';

  const BOT_ID = '7721278108246474787';
  const SDK_URL = 'https://lf-lite-trae.toscdn.com/obj/unpkg/flow-platform/chat-app-sdk/1.2.0-beta.19/libs/cn/index.js';

  if (!TOKEN_URL || window.__quanshuChatLoaded) return;
  window.__quanshuChatLoaded = true;

  // 每个访客一个随机标识，让不同访客的聊天记录分开
  let visitor = '';
  try {
    visitor = localStorage.getItem('quanshu_visitor') || '';
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(visitor)) {
      visitor = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9_-]/g, '');
      localStorage.setItem('quanshu_visitor', visitor);
    }
  } catch (e) { /* 隐私模式下 localStorage 不可用，服务端会随机生成 */ }

  const getToken = async () => {
    const res = await fetch(TOKEN_URL + '?visitor=' + encodeURIComponent(visitor), { credentials: 'omit' });
    if (!res.ok) throw new Error('token ' + res.status);
    const data = await res.json();
    if (!data.access_token) throw new Error('no token');
    return data.access_token;
  };

  const loadSdk = () => new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SDK_URL;
    s.async = true;
    s.onload = resolve;
    s.onerror = reject;
    document.body.appendChild(s);
  });

  const start = async () => {
    let token;
    try {
      [token] = await Promise.all([getToken(), loadSdk()]);
    } catch (e) {
      return; // 令牌服务没配好或暂时不可用：不显示聊天框
    }
    if (!window.CozeWebSDK) return;

    // 聊天图标占右下角，把原来的“免费体检”浮动按钮往上挪，避免叠在一起
    const style = document.createElement('style');
    style.textContent = '.ai-fab{bottom:100px!important}';
    document.head.appendChild(style);

    const title = '泉叔 · 温泉总工 | Ask our hot spring engineer';
    const mobile = window.innerWidth < 600;
    new window.CozeWebSDK.WebChatClient({
      config: { bot_id: BOT_ID },
      componentProps: { title },
      ui: {
        base: { layout: mobile ? 'mobile' : 'pc', lang: 'zh-CN', zIndex: 1000 },
        chatBot: { title, width: mobile ? window.innerWidth : 420 }
      },
      auth: {
        type: 'token',
        token,
        onRefreshToken: () => getToken()
      }
    });
  };

  start();
})();
